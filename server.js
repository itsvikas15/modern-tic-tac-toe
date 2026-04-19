require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');
const Razorpay = require('razorpay');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummy',
  key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret',
});

// Serve static files from the current directory
app.use(express.static(__dirname));

const rooms = {};
const wallets = {};
const cashWallets = {};
const pendingOrders = {};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  wallets[socket.id] = 1000;
  cashWallets[socket.id] = 0;
  socket.emit('walletUpdate', wallets[socket.id]);
  socket.emit('cashWalletUpdate', cashWallets[socket.id]);
  
  socket.on('createPaymentOrder', async (amount) => {
    if (!amount || amount <= 0) return;
    try {
      const options = {
        amount: parseInt(amount) * 100, // paise
        currency: "INR",
        receipt: `rcpt_${socket.id.substring(0,5)}_${Date.now()}`
      };
      
      const order = await razorpay.orders.create(options);
      
      pendingOrders[order.id] = {
        socketId: socket.id,
        amount: parseInt(amount)
      };

      socket.emit('paymentOrderCreated', {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        key: process.env.RAZORPAY_KEY_ID || 'dummy'
      });
    } catch (err) {
      console.error(err);
      socket.emit('roomError', 'Payment Gateway Error: Invalid configuration or network issue.');
    }
  });

  socket.on('verifyPayment', (payload) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payload;
    const secret = process.env.RAZORPAY_KEY_SECRET || 'dummy_secret';

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature === razorpay_signature) {
      const pendingInfo = pendingOrders[razorpay_order_id];
      if (pendingInfo && pendingInfo.socketId === socket.id) {
        cashWallets[socket.id] += pendingInfo.amount;
        socket.emit('cashWalletUpdate', cashWallets[socket.id]);
        socket.emit('paymentSuccess', pendingInfo.amount);
        delete pendingOrders[razorpay_order_id];
      }
    } else {
      socket.emit('roomError', 'Payment Verification Failed: Invalid Signature!');
    }
  });

  socket.on('createRoom', ({ name, betAmount }) => {
    betAmount = parseInt(betAmount) || 0;
    if (betAmount < 0) betAmount = 0;
    
    if (wallets[socket.id] < betAmount) {
      return socket.emit('roomError', 'Not enough coins to create room with that bet.');
    }

    wallets[socket.id] -= betAmount;
    socket.emit('walletUpdate', wallets[socket.id]);

    // Generate a 4-digit numeric room code
    let code;
    do {
      code = Math.floor(1000 + Math.random() * 9000).toString();
    } while (rooms[code]); // ensure uniqueness

    rooms[code] = {
      players: { X: { id: socket.id, name } },
      board: Array(9).fill(null),
      currentTurn: 'X',
      scores: { X: 0, O: 0, draw: 0 },
      betAmount,
      pot: betAmount
    };
    socket.join(code);
    socket.emit('roomCreated', code);
  });

  socket.on('createCashRoom', ({ name, betAmount }) => {
    betAmount = parseInt(betAmount) || 0;
    if (betAmount < 0) betAmount = 0;
    
    if (cashWallets[socket.id] < betAmount) {
      return socket.emit('roomError', 'Not enough cash to create room with that bet. Please add funds.');
    }

    cashWallets[socket.id] -= betAmount;
    socket.emit('cashWalletUpdate', cashWallets[socket.id]);

    let code;
    do {
      code = Math.floor(1000 + Math.random() * 9000).toString();
    } while (rooms[code]); // ensure uniqueness

    rooms[code] = {
      isCash: true,
      players: { X: { id: socket.id, name } },
      board: Array(9).fill(null),
      currentTurn: 'X',
      scores: { X: 0, O: 0, draw: 0 },
      betAmount,
      pot: betAmount
    };
    socket.join(code);
    socket.emit('roomCreated', code);
  });

  socket.on('joinRoom', ({ code, name }) => {
    const room = rooms[code];
    if (room) {
      if (!room.players.O) {
        if (wallets[socket.id] < room.betAmount) {
          return socket.emit('roomError', `You need ${room.betAmount} coins to join.`);
        }
        
        wallets[socket.id] -= room.betAmount;
        socket.emit('walletUpdate', wallets[socket.id]);
        room.pot += room.betAmount;

        room.players.O = { id: socket.id, name };
        socket.join(code);
        // Both players are present, start game
        io.to(code).emit('gameStart', {
          players: room.players,
          currentTurn: room.currentTurn,
          betAmount: room.betAmount
        });
      } else {
        socket.emit('roomError', 'Room is currently full.');
      }
    } else {
      socket.emit('roomError', 'Invalid Room Code. It might have expired or does not exist.');
    }
  });

  socket.on('joinCashRoom', ({ code, name }) => {
    const room = rooms[code];
    if (room && room.isCash) {
      if (!room.players.O) {
        if (cashWallets[socket.id] < room.betAmount) {
          return socket.emit('roomError', `You need ₹${room.betAmount} to join. Please add funds.`);
        }
        
        cashWallets[socket.id] -= room.betAmount;
        socket.emit('cashWalletUpdate', cashWallets[socket.id]);
        room.pot += room.betAmount;

        room.players.O = { id: socket.id, name };
        socket.join(code);
        // Both players are present, start game
        io.to(code).emit('gameStart', {
          players: room.players,
          currentTurn: room.currentTurn,
          betAmount: room.betAmount
        });
      } else {
        socket.emit('roomError', 'Room is currently full.');
      }
    } else {
      socket.emit('roomError', 'Invalid Room Code or not a Cash Match.');
    }
  });

  socket.on('move', ({ code, idx, player }) => {
    const room = rooms[code];
    if (room && room.board[idx] === null && room.currentTurn === player) {
      room.board[idx] = player;
      room.currentTurn = player === 'X' ? 'O' : 'X';
      io.to(code).emit('syncMove', { idx, player, nextTurn: room.currentTurn });
    }
  });

  socket.on('scoreUpdate', ({ code, scores }) => {
    const room = rooms[code];
    if (room) {
      room.scores = scores; // keep track of scores on server if needed
    }
  });

  socket.on('gameEnded', ({ code, winner }) => {
    const room = rooms[code];
    if (room && room.pot > 0) {
      const activeWallets = room.isCash ? cashWallets : wallets;
      const updateEvt = room.isCash ? 'cashWalletUpdate' : 'walletUpdate';

      if (winner === 'X' && room.players.X) {
        activeWallets[room.players.X.id] += room.pot;
        io.to(room.players.X.id).emit(updateEvt, activeWallets[room.players.X.id]);
      } else if (winner === 'O' && room.players.O) {
        activeWallets[room.players.O.id] += room.pot;
        io.to(room.players.O.id).emit(updateEvt, activeWallets[room.players.O.id]);
      } else if (winner === 'draw') {
        const refund = Math.floor(room.pot / 2);
        if (room.players.X) {
          activeWallets[room.players.X.id] += refund;
          io.to(room.players.X.id).emit(updateEvt, activeWallets[room.players.X.id]);
        }
        if (room.players.O) {
          activeWallets[room.players.O.id] += refund;
          io.to(room.players.O.id).emit(updateEvt, activeWallets[room.players.O.id]);
        }
      }
      room.pot = 0; // Empty the pot
    }
  });

  socket.on('restartRound', (code) => {
    const room = rooms[code];
    if (room) {
      const activeWallets = room.isCash ? cashWallets : wallets;
      const updateEvt = room.isCash ? 'cashWalletUpdate' : 'walletUpdate';
      const xId = room.players.X.id;
      const oId = room.players.O.id;
      
      if (activeWallets[xId] < room.betAmount || activeWallets[oId] < room.betAmount) {
        return io.to(code).emit('roomError', 'A player does not have enough balance for a rematch.');
      }
      
      activeWallets[xId] -= room.betAmount;
      activeWallets[oId] -= room.betAmount;
      io.to(xId).emit(updateEvt, activeWallets[xId]);
      io.to(oId).emit(updateEvt, activeWallets[oId]);
      room.pot = room.betAmount * 2;

      room.board = Array(9).fill(null);
      room.currentTurn = 'X';
      io.to(code).emit('syncReset', { nextTurn: room.currentTurn });
    }
  });

  socket.on('leaveRoom', (code) => {
    socket.leave(code);
    if (rooms[code]) {
      io.to(code).emit('opponentLeft');
      delete rooms[code];
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    for (const code in rooms) {
      const p = rooms[code].players;
      if (p.X?.id === socket.id || p.O?.id === socket.id) {
        io.to(code).emit('opponentLeft');
        delete rooms[code];
      }
    }
  });
});

const PORT = process.env.PORT || 5500;
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
