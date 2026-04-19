/* ─────────────────────────────────────────
   Modern Tic Tac Toe — Game Logic (JS)
   ───────────────────────────────────────── */

'use strict';

// ── STATE ──────────────────────────────────────────────────────────────────
const state = {
  mode: 'pvp',          // 'pvp' | 'pvc' | 'online' | 'cash'
  difficulty: 'hard',   // 'easy' | 'medium' | 'hard'
  board: Array(9).fill(null),
  current: 'X',         // 'X' | 'O'
  scores: { X: 0, O: 0, draw: 0 },
  gameOver: false,
  cpuThinking: false,
  // Online state
  roomCode: null,
  onlinePlayer: null, // 'X' or 'O'
  opponentName: null,
  currentBet: 0
};

// Initialize Socket
const socket = typeof io !== 'undefined' ? io() : null;

const WIN_COMBOS = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

// ── DOM REFS ───────────────────────────────────────────────────────────────
const modeScreen    = document.getElementById('modeScreen');
const gameScreen    = document.getElementById('gameScreen');
const lobbyScreen   = document.getElementById('lobbyScreen');
const waitingOverlay= document.getElementById('waitingOverlay');
const resultOverlay = document.getElementById('resultOverlay');
const resultCard    = document.getElementById('resultCard');

const btnPvP        = document.getElementById('btnPvP');
const btnPvC        = document.getElementById('btnPvC');
const btnOnline     = document.getElementById('btnOnline');
const btnCashMode   = document.getElementById('btnCashMode');
const difficultyRow = document.getElementById('difficultyRow');
const diffBtns      = document.querySelectorAll('.diff-btn');
const btnStart      = document.getElementById('btnStart');

// Lobby Refs
const btnCreateRoom = document.getElementById('btnCreateRoom');
const btnJoinRoom   = document.getElementById('btnJoinRoom');
const btnLobbyBack  = document.getElementById('btnLobbyBack');
const btnCancelRoom = document.getElementById('btnCancelRoom');
const inputLobbyName= document.getElementById('inputLobbyName');
const inputRoomCode = document.getElementById('inputRoomCode');
const displayRoomCode=document.getElementById('displayRoomCode');
const inputBetAmount = document.getElementById('inputBetAmount');
const walletDisplay  = document.getElementById('walletDisplay');
const walletBalance  = document.getElementById('walletBalance');
const resultBetText  = document.getElementById('resultBetText');

// Cash Lobby Refs
const cashLobbyScreen = document.getElementById('cashLobbyScreen');
const btnDepositFunds = document.getElementById('btnDepositFunds');
const inputCashName = document.getElementById('inputCashName');
const inputCashBetAmount = document.getElementById('inputCashBetAmount');
const btnCreateCashRoom = document.getElementById('btnCreateCashRoom');
const inputCashRoomCode = document.getElementById('inputCashRoomCode');
const btnJoinCashRoom = document.getElementById('btnJoinCashRoom');
const btnCashLobbyBack = document.getElementById('btnCashLobbyBack');
const cashWalletDisplay = document.getElementById('cashWalletDisplay');
const cashWalletBalance = document.getElementById('cashWalletBalance');

// Deposit Modal Refs
const depositOverlay = document.getElementById('depositOverlay');
const inputDepositAmount = document.getElementById('inputDepositAmount');
const btnConfirmDeposit = document.getElementById('btnConfirmDeposit');
const btnCancelDeposit = document.getElementById('btnCancelDeposit');

const inputNameX    = document.getElementById('inputNameX');
const inputNameO    = document.getElementById('inputNameO');
const nameFieldO    = document.getElementById('nameFieldO');

const cells         = document.querySelectorAll('.cell');
const turnIndicator = document.getElementById('turnIndicator');
const turnText      = document.getElementById('turnText');
const turnMark      = document.getElementById('turnMark');

const nameX         = document.getElementById('nameX');
const nameO         = document.getElementById('nameO');
const pointsX       = document.getElementById('pointsX');
const pointsO       = document.getElementById('pointsO');
const pointsDraw    = document.getElementById('pointsDraw');
const scoreCardX    = document.getElementById('scoreX');
const scoreCardO    = document.getElementById('scoreO');

const btnRestart    = document.getElementById('btnRestart');
const btnMenu       = document.getElementById('btnMenu');
const btnPlayAgain  = document.getElementById('btnPlayAgain');
const btnResultMenu = document.getElementById('btnResultMenu');

const resultEmoji   = document.getElementById('resultEmoji');
const resultTitle   = document.getElementById('resultTitle');
const resultSub     = document.getElementById('resultSub');

// ── PARTICLES ──────────────────────────────────────────────────────────────
(function spawnParticles() {
  const container = document.getElementById('bgParticles');
  const colors = ['#a78bfa','#818cf8','#34d399','#60a5fa','#f472b6'];
  for (let i = 0; i < 24; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 6 + 3;
    p.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${Math.random()*100}%;
      bottom: -20px;
      background: ${colors[Math.floor(Math.random()*colors.length)]};
      animation-duration: ${Math.random()*12+8}s;
      animation-delay: ${Math.random()*10}s;
    `;
    container.appendChild(p);
  }
})();

// ── MODE SELECTION ─────────────────────────────────────────────────────────
btnPvP.addEventListener('click', () => {
  state.mode = 'pvp';
  btnPvP.classList.add('selected');
  btnPvC.classList.remove('selected');
  btnOnline.classList.remove('selected');
  btnCashMode.classList.remove('selected');
  difficultyRow.classList.add('hidden');
  nameFieldO.classList.remove('hidden');
  inputNameO.placeholder = 'Enter name\u2026';
});

btnPvC.addEventListener('click', () => {
  state.mode = 'pvc';
  btnPvC.classList.add('selected');
  btnPvP.classList.remove('selected');
  btnOnline.classList.remove('selected');
  btnCashMode.classList.remove('selected');
  difficultyRow.classList.remove('hidden');
  nameFieldO.classList.add('hidden');
});

btnOnline.addEventListener('click', () => {
  if (!socket) return alert("Server not running or Socket.io missing.");
  state.mode = 'online';
  btnOnline.classList.add('selected');
  btnPvP.classList.remove('selected');
  btnPvC.classList.remove('selected');
  btnCashMode.classList.remove('selected');
  
  // Transition to Lobby Screen
  walletDisplay.classList.remove('hidden');
  setTimeout(() => showScreen('lobby'), 300);
});

btnCashMode.addEventListener('click', () => {
  if (!socket) return alert("Server not running or Socket.io missing.");
  state.mode = 'cash';
  btnCashMode.classList.add('selected');
  btnPvP.classList.remove('selected');
  btnPvC.classList.remove('selected');
  btnOnline.classList.remove('selected');
  
  cashWalletDisplay.classList.remove('hidden');
  setTimeout(() => showScreen('cashLobby'), 300);
});

diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.difficulty = btn.dataset.diff;
  });
});

btnStart.addEventListener('click', startGame);

// Allow Enter key inside name inputs to start
[inputNameX, inputNameO].forEach(inp => {
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') startGame();
  });
});

function startGame() {
  initAudio(); // Initialize audio context on first user click
  if (!btnPvP.classList.contains('selected') && !btnPvC.classList.contains('selected')) {
    state.mode = 'pvp';
    btnPvP.classList.add('selected');
    nameFieldO.classList.remove('hidden');
  }

  // Validate Player 1 name
  const rawX = inputNameX.value.trim();
  if (!rawX) {
    shakeInput(inputNameX);
    inputNameX.focus();
    return;
  }

  // Validate Player 2 name (only in PvP)
  if (state.mode === 'pvp') {
    const rawO = inputNameO.value.trim();
    if (!rawO) {
      shakeInput(inputNameO);
      inputNameO.focus();
      return;
    }
  }

  state.scores = { X: 0, O: 0, draw: 0 };
  updateNames();
  updateScores();
  showScreen('game');
  resetBoard();
}

function shakeInput(el) {
  el.classList.remove('shake');
  void el.offsetWidth; // reflow to restart animation
  el.classList.add('shake');
  el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true });
}

// ── LOBBY LOGIC ────────────────────────────────────────────────────────────
btnLobbyBack.addEventListener('click', () => {
  showScreen('mode');
  walletDisplay.classList.add('hidden');
  btnOnline.classList.remove('selected');
  state.mode = 'pvp';
  btnPvP.classList.add('selected');
});

btnCreateRoom.addEventListener('click', () => {
  const name = inputLobbyName.value.trim() || 'Player 1';
  const betAmount = parseInt(inputBetAmount.value) || 0;
  state.onlinePlayer = 'X'; 
  socket.emit('createRoom', { name, betAmount });
});

btnJoinRoom.addEventListener('click', () => {
  const name = inputLobbyName.value.trim() || 'Player 2';
  const code = inputRoomCode.value.trim();
  if (code.length !== 4) return shakeInput(inputRoomCode);
  
  state.onlinePlayer = 'O';
  socket.emit('joinRoom', { code, name });
});

btnCancelRoom.addEventListener('click', () => {
  if (state.roomCode) socket.emit('leaveRoom', state.roomCode);
  waitingOverlay.classList.add('hidden');
});

// ── CASH LOBBY & DEPOSIT LOGIC ─────────────────────────────────────────────
btnCashLobbyBack.addEventListener('click', () => {
  showScreen('mode');
  cashWalletDisplay.classList.add('hidden');
  btnCashMode.classList.remove('selected');
  state.mode = 'pvp';
  btnPvP.classList.add('selected');
});

btnCreateCashRoom.addEventListener('click', () => {
  const name = inputCashName.value.trim() || 'Player 1';
  const betAmount = parseInt(inputCashBetAmount.value) || 0;
  state.onlinePlayer = 'X'; 
  socket.emit('createCashRoom', { name, betAmount });
});

btnJoinCashRoom.addEventListener('click', () => {
  const name = inputCashName.value.trim() || 'Player 2';
  const code = inputCashRoomCode.value.trim();
  if (code.length !== 4) return shakeInput(inputCashRoomCode);
  
  state.onlinePlayer = 'O';
  socket.emit('joinCashRoom', { code, name });
});

btnDepositFunds.addEventListener('click', () => {
  depositOverlay.classList.remove('hidden');
});
btnCancelDeposit.addEventListener('click', () => {
  depositOverlay.classList.add('hidden');
});
btnConfirmDeposit.addEventListener('click', () => {
  const amount = parseInt(inputDepositAmount.value) || 0;
  if(amount > 0) {
    btnConfirmDeposit.textContent = 'Processing...';
    btnConfirmDeposit.disabled = true;
    socket.emit('createPaymentOrder', amount);
  }
});

if (socket) {
  socket.on('paymentOrderCreated', (details) => {
    const options = {
      key: details.key,
      amount: details.amount, // in paise
      currency: details.currency,
      name: "Vikas Tic Tac Toe",
      description: "Deposit Cash",
      order_id: details.id,
      handler: function (response) {
        socket.emit('verifyPayment', {
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_signature: response.razorpay_signature
        });
        depositOverlay.classList.add('hidden');
        btnConfirmDeposit.textContent = 'Pay Securely';
        btnConfirmDeposit.disabled = false;
        inputDepositAmount.value = '';
      },
      theme: { color: "#ff0055" }
    };
    const rzp1 = new window.Razorpay(options);
    rzp1.on('payment.failed', function (response){
      alert("Payment failed. Please try again.");
      btnConfirmDeposit.textContent = 'Pay Securely';
      btnConfirmDeposit.disabled = false;
    });
    rzp1.open();
  });

  socket.on('paymentSuccess', (amount) => {
    alert(`Successfully deposited ₹${amount}!`);
  });

  socket.on('walletUpdate', (balance) => {
    walletBalance.textContent = balance;
    walletDisplay.classList.remove('hidden');
    walletDisplay.classList.remove('flash');
    void walletDisplay.offsetWidth;
    walletDisplay.classList.add('flash');
    setTimeout(() => walletDisplay.classList.remove('flash'), 300);
  });

  socket.on('cashWalletUpdate', (balance) => {
    cashWalletBalance.textContent = `₹${balance}`;
    cashWalletDisplay.classList.remove('hidden');
    cashWalletDisplay.classList.remove('flash');
    void cashWalletDisplay.offsetWidth;
    cashWalletDisplay.classList.add('flash');
    setTimeout(() => cashWalletDisplay.classList.remove('flash'), 300);
  });

  socket.on('roomCreated', (code) => {
    state.roomCode = code;
    displayRoomCode.textContent = code;
    waitingOverlay.classList.remove('hidden');
  });

  socket.on('roomError', (msg) => {
    alert(msg);
    shakeInput(inputRoomCode);
  });

  socket.on('gameStart', ({ players, currentTurn, betAmount }) => {
    waitingOverlay.classList.add('hidden');
    
    state.currentBet = betAmount || 0;

    // Set room code if joining
    if (!state.roomCode) {
      state.roomCode = inputRoomCode.value.trim();
    }
    
    // Set names locally from server object
    state.opponentName = state.onlinePlayer === 'X' ? players.O.name : players.X.name;
    const myName = state.onlinePlayer === 'X' ? players.X.name : players.O.name;
    
    inputNameX.value = state.onlinePlayer === 'X' ? myName : state.opponentName;
    inputNameO.value = state.onlinePlayer === 'O' ? myName : state.opponentName;

    state.scores = { X: 0, O: 0, draw: 0 };
    updateNames();
    updateScores();
    showScreen('game');
    resetBoard();
  });

  socket.on('syncMove', ({ idx, player, nextTurn }) => {
    state.current = player;
    makeMove(idx, true); // true = from network
  });

  socket.on('syncReset', ({ nextTurn }) => {
    resultOverlay.classList.add('hidden');
    resetBoard();
  });

  socket.on('opponentLeft', () => {
    alert("Opponent disconnected.");
    state.roomCode = null;
    resultOverlay.classList.add('hidden');
    showScreen('mode');
  });
}

// ── SCREEN MANAGEMENT ──────────────────────────────────────────────────────
function showScreen(name) {
  modeScreen.classList.add('hidden');
  gameScreen.classList.add('hidden');
  lobbyScreen.classList.add('hidden');
  cashLobbyScreen.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  if (name === 'mode') modeScreen.classList.remove('hidden');
  if (name === 'game') gameScreen.classList.remove('hidden');
  if (name === 'lobby') lobbyScreen.classList.remove('hidden');
  if (name === 'cashLobby') cashLobbyScreen.classList.remove('hidden');
}

// ── AUDIO EFFECTS ────────────────────────────────────────────────────────────
let audioCtx;
let activeLoop = null;
let activeOscillators = [];

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(freq, type, duration, startTimeOffset = 0) {
  initAudio();
  const t = audioCtx.currentTime + startTimeOffset;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.1, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);

  activeOscillators.push(osc);
  osc.onended = () => {
    activeOscillators = activeOscillators.filter(o => o !== osc);
  };
}

function stopAudio() {
  if (activeLoop) clearInterval(activeLoop);
  activeLoop = null;
  activeOscillators.forEach(osc => {
    try { osc.stop(); } catch(e) {}
  });
  activeOscillators = [];
}

function playMelody(notes) {
  let t = 0;
  notes.forEach(n => {
    if (n.freq > 0) playTone(n.freq, n.type, n.dur, t);
    t += n.step;
  });
  return t; // total duration
}

function loopMelody(notes) {
  stopAudio();
  const durationMs = playMelody(notes) * 1000;
  activeLoop = setInterval(() => playMelody(notes), durationMs);
}

function playMoveSound(player) {
  if (player === 'X') {
    playTone(600, 'triangle', 0.05, 0); // "Tic" (higher)
  } else {
    playTone(400, 'triangle', 0.05, 0); // "Tac" (lower)
  }
}

function playWinSound() {
  // Upbeat Victory Fanfare (Cheers)
  const notes = [
    { freq: 392.00, type: 'sine', dur: 0.15, step: 0.15 }, // G4
    { freq: 523.25, type: 'sine', dur: 0.15, step: 0.15 }, // C5
    { freq: 659.25, type: 'sine', dur: 0.15, step: 0.15 }, // E5
    { freq: 783.99, type: 'sine', dur: 0.40, step: 0.45 }, // G5
    { freq: 659.25, type: 'sine', dur: 0.15, step: 0.15 }, // E5
    { freq: 783.99, type: 'sine', dur: 0.60, step: 1.00 }, // G5
    { freq: 0, type: 'sine', dur: 0, step: 0.5 } // pause before loop
  ];
  loopMelody(notes);
}

function playLoseSound() {
  // Sad "Womp Womp Womp Woooomp"
  const notes = [
    { freq: 261.63, type: 'sawtooth', dur: 0.3, step: 0.4 }, // C4
    { freq: 246.94, type: 'sawtooth', dur: 0.3, step: 0.4 }, // B3
    { freq: 233.08, type: 'sawtooth', dur: 0.3, step: 0.4 }, // Bb3
    { freq: 220.00, type: 'sawtooth', dur: 0.8, step: 1.2 }, // A3
    { freq: 0, type: 'sawtooth', dur: 0, step: 0.5 } // pause before loop
  ];
  loopMelody(notes);
}

function playDrawSound() {
  // Neutral "Tick-Tock" pending tune
  const notes = [
    { freq: 349.23, type: 'square', dur: 0.1, step: 0.4 }, // F4
    { freq: 261.63, type: 'square', dur: 0.1, step: 0.4 }, // C4
    { freq: 349.23, type: 'square', dur: 0.1, step: 0.4 }, // F4
    { freq: 261.63, type: 'square', dur: 0.1, step: 0.4 }, // C4
    { freq: 0, type: 'square', dur: 0, step: 0.8 } // longer pause
  ];
  loopMelody(notes);
}

function showResult(winner) {
  // winner: 'X' | 'O' | 'draw'
  resultTitle.className = 'result-title';
  resultBetText.classList.add('hidden');
  resultBetText.textContent = '';

  if (winner === 'draw') {
    resultEmoji.textContent = '🤝';
    resultTitle.textContent = "It's a Draw!";
    resultTitle.classList.add('draw-title');
    resultSub.textContent = 'A perfectly balanced game.';
    if ((state.mode === 'online' || state.mode === 'cash') && state.currentBet > 0) {
      const cur = state.mode === 'cash' ? '₹' : '';
      const tail = state.mode === 'cash' ? '' : ' Coins';
      resultBetText.textContent = `Refunded ${cur}${state.currentBet}${tail}`;
      resultBetText.classList.remove('hidden');
    }
    playDrawSound();
  } else {
    const winName = winner === 'X' ? nameX.textContent : nameO.textContent;
    resultEmoji.textContent = winner === 'X' ? '🎉' : '🏆';
    resultTitle.textContent = `${winName} Wins!`;
    if (winner === 'O') resultTitle.classList.add('winner-o');
    resultSub.textContent = winner === 'X' ? 'Brilliantly played!' : (state.mode === 'pvc' ? 'The AI strikes again! 🤖' : 'Well played!');
    
    // Play sound based on mode and winner
    if (state.mode === 'pvc' && winner === 'O') {
      playLoseSound(); // CPU won
    } else {
      playWinSound(); // Human won
    }

    if ((state.mode === 'online' || state.mode === 'cash') && state.currentBet > 0) {
      const pot = state.currentBet * 2;
      const cur = state.mode === 'cash' ? '₹' : '';
      const tail = state.mode === 'cash' ? '' : ' Coins';
      if (winner === state.onlinePlayer) {
        resultBetText.textContent = `Won ${cur}${pot}${tail}!`;
      } else {
        resultBetText.textContent = `Lost ${cur}${state.currentBet}${tail}...`;
      }
      resultBetText.classList.remove('hidden');
    }
  }
  resultOverlay.classList.remove('hidden');
}

// ── BOARD RESET ────────────────────────────────────────────────────────────
function resetBoard() {
  state.board = Array(9).fill(null);
  state.current = 'X';
  state.gameOver = false;
  state.cpuThinking = false;

  cells.forEach(cell => {
    cell.textContent = '';
    cell.innerHTML = '';
    cell.className = 'cell';
  });

  gameScreen.classList.remove('thinking');
  updateTurnIndicator();
  updateScoreCards();
  stopAudio(); // Stop any result music
}

// ── NAMES ──────────────────────────────────────────────────────────────────
function updateNames() {
  if (state.mode === 'online' || state.mode === 'cash') {
    const fallbackX = state.mode === 'cash' ? inputCashName.value : inputNameX.value;
    const fallbackO = state.mode === 'cash' ? inputCashName.value : inputNameO.value;
    nameX.textContent = state.onlinePlayer === 'X' ? fallbackX || 'Player 1' : state.opponentName || 'Player 1';
    nameO.textContent = state.onlinePlayer === 'O' ? fallbackO || 'Player 2' : state.opponentName || 'Player 2';
    return;
  }
  
  const xName = inputNameX.value.trim() || 'Player 1';
  const oName = state.mode === 'pvc'
    ? 'CPU \uD83E\uDD16'
    : (inputNameO.value.trim() || 'Player 2');
  nameX.textContent = xName;
  nameO.textContent = oName;
}

// ── TURN INDICATOR ─────────────────────────────────────────────────────────
function updateTurnIndicator() {
  const isX = state.current === 'X';
  const name = isX ? nameX.textContent : nameO.textContent;
  
  let labelText = `${name}'s Turn`;
  if (state.mode === 'online' || state.mode === 'cash') {
    labelText = state.current === state.onlinePlayer ? 'Your Turn' : `${name}'s Turn`;
  }
  
  turnText.textContent = labelText;
  turnMark.textContent = isX ? '✕' : '◯';
  turnMark.style.color = isX ? 'var(--x-color)' : 'var(--o-color)';
  turnIndicator.style.borderColor = isX ? 'rgba(167,139,250,0.35)' : 'rgba(52,211,153,0.35)';
}

function updateScoreCards() {
  scoreCardX.classList.toggle('active-player', state.current === 'X');
  scoreCardO.classList.toggle('active-player', state.current === 'O');
}

// ── SCORES ─────────────────────────────────────────────────────────────────
function updateScores() {
  pointsX.textContent    = state.scores.X;
  pointsO.textContent    = state.scores.O;
  pointsDraw.textContent = state.scores.draw;
}

// ── CELL HOVER PREVIEW ─────────────────────────────────────────────────────
cells.forEach(cell => {
  cell.addEventListener('mouseenter', () => {
    if (state.gameOver || state.cpuThinking) return;
    const idx = +cell.id.split('-')[1];
    if (state.board[idx]) return;
    cell.classList.add(state.current === 'X' ? 'preview-x' : 'preview-o');
  });
  cell.addEventListener('mouseleave', () => {
    cell.classList.remove('preview-x','preview-o');
  });
});

// ── CELL CLICK ─────────────────────────────────────────────────────────────
cells.forEach(cell => {
  cell.addEventListener('click', () => handleCellClick(cell));
  cell.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') handleCellClick(cell);
  });
});

function handleCellClick(cell) {
  if (state.gameOver || state.cpuThinking) return;
  if (state.mode === 'pvc' && state.current === 'O') return; // CPU's turn
  if (state.mode === 'online' && state.current !== state.onlinePlayer) return; // Not your turn online
  
  const idx = +cell.id.split('-')[1];
  if (state.board[idx]) return;
  
  if (state.mode === 'online' || state.mode === 'cash') {
    // Optimistic lock or wait for sync? We'll emit and wait for syncMove.
    socket.emit('move', { code: state.roomCode, idx, player: state.onlinePlayer });
    return;
  }
  
  makeMove(idx);
}

// ── MAKE MOVE ──────────────────────────────────────────────────────────────
function makeMove(idx, fromNetwork = false) {
  const player = state.current;
  state.board[idx] = player;

  playMoveSound(player);

  const cell = document.getElementById(`cell-${idx}`);
  cell.classList.remove('preview-x','preview-o');
  cell.classList.add('taken', player === 'X' ? 'x-cell' : 'o-cell');

  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.textContent = player === 'X' ? '✕' : '◯';
  mark.style.color = player === 'X' ? 'var(--x-color)' : 'var(--o-color)';
  cell.appendChild(mark);

  const result = checkResult();
  if (result) {
    handleEndGame(result);
    return;
  }

  state.current = state.current === 'X' ? 'O' : 'X';
  updateTurnIndicator();
  updateScoreCards();

  if (state.mode === 'pvc' && state.current === 'O') {
    scheduleCPU();
  }
}

// ── CPU MOVE ───────────────────────────────────────────────────────────────
function scheduleCPU() {
  state.cpuThinking = true;
  gameScreen.classList.add('thinking');

  const delay = state.difficulty === 'easy' ? 400 : state.difficulty === 'medium' ? 700 : 900;
  setTimeout(() => {
    if (state.gameOver) return;
    const idx = getCPUMove();
    state.cpuThinking = false;
    gameScreen.classList.remove('thinking');
    if (idx !== -1) makeMove(idx);
  }, delay);
}

function getCPUMove() {
  const board = state.board;
  const empties = board.map((v,i) => v === null ? i : -1).filter(i => i !== -1);
  if (!empties.length) return -1;

  if (state.difficulty === 'easy') {
    return empties[Math.floor(Math.random() * empties.length)];
  }
  if (state.difficulty === 'medium') {
    // 60% minimax, 40% random
    if (Math.random() < 0.6) return minimax(board, 'O', 0, -Infinity, Infinity).index;
    return empties[Math.floor(Math.random() * empties.length)];
  }
  // hard: full minimax (unbeatable)
  return minimax(board, 'O', 0, -Infinity, Infinity).index;
}

// ── MINIMAX WITH ALPHA-BETA ────────────────────────────────────────────────
function minimax(board, player, depth, alpha, beta) {
  const winner = getWinner(board);
  if (winner === 'O') return { score: 10 - depth };
  if (winner === 'X') return { score: depth - 10 };
  const empties = board.map((v,i) => v === null ? i : -1).filter(i => i !== -1);
  if (!empties.length) return { score: 0 };

  let best = player === 'O'
    ? { score: -Infinity, index: -1 }
    : { score:  Infinity, index: -1 };

  for (const idx of empties) {
    board[idx] = player;
    const result = minimax(board, player === 'O' ? 'X' : 'O', depth + 1, alpha, beta);
    board[idx] = null;

    if (player === 'O') {
      if (result.score > best.score) { best = { score: result.score, index: idx }; }
      alpha = Math.max(alpha, best.score);
    } else {
      if (result.score < best.score) { best = { score: result.score, index: idx }; }
      beta = Math.min(beta, best.score);
    }
    if (beta <= alpha) break;
  }
  return best;
}

// ── WIN / DRAW CHECK ───────────────────────────────────────────────────────
function getWinner(board) {
  for (const [a,b,c] of WIN_COMBOS) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

function checkResult() {
  for (const [a,b,c] of WIN_COMBOS) {
    if (state.board[a] && state.board[a] === state.board[b] && state.board[a] === state.board[c]) {
      return { type: 'win', winner: state.board[a], combo: [a,b,c] };
    }
  }
  if (state.board.every(v => v !== null)) return { type: 'draw' };
  return null;
}

// ── END GAME ───────────────────────────────────────────────────────────────
function handleEndGame(result) {
  state.gameOver = true;

  if (state.mode === 'online' || state.mode === 'cash') {
    if (state.onlinePlayer === 'X') {
      socket.emit('gameEnded', { code: state.roomCode, winner: result.type === 'win' ? result.winner : 'draw' });
    }
  }

  if (result.type === 'win') {
    result.combo.forEach(idx => {
      const cell = document.getElementById(`cell-${idx}`);
      cell.classList.add('winner');
    });
    state.scores[result.winner]++;
    updateScores();
    setTimeout(() => showResult(result.winner), 800);
  } else {
    state.scores.draw++;
    updateScores();
    // Flash all cells grey briefly
    cells.forEach(c => c.style.opacity = '0.5');
    setTimeout(() => {
      cells.forEach(c => c.style.opacity = '');
      showResult('draw');
    }, 500);
  }
}

// ── BUTTONS ────────────────────────────────────────────────────────────────
btnRestart.addEventListener('click', () => {
  if (state.mode === 'online' || state.mode === 'cash') {
    socket.emit('restartRound', state.roomCode);
  } else {
    resetBoard();
  }
});

btnMenu.addEventListener('click', goToMenu);

btnPlayAgain.addEventListener('click', () => {
  if (state.mode === 'online' || state.mode === 'cash') {
    socket.emit('restartRound', state.roomCode);
  } else {
    resultOverlay.classList.add('hidden');
    resetBoard();
  }
});

btnResultMenu.addEventListener('click', () => {
  resultOverlay.classList.add('hidden');
  goToMenu();
});

function goToMenu() {
  if ((state.mode === 'online' || state.mode === 'cash') && state.roomCode) {
    socket.emit('leaveRoom', state.roomCode);
    state.roomCode = null;
  }
  
  showScreen('mode');
  btnPvP.classList.remove('selected');
  btnPvC.classList.remove('selected');
  btnOnline.classList.remove('selected');
  btnCashMode.classList.remove('selected');
  
  nameFieldO.classList.remove('hidden');
  inputNameX.value = nameX.textContent !== 'Player 1' ? nameX.textContent : inputNameX.value;
  if (state.mode === 'pvp') {
    inputNameO.value = nameO.textContent !== 'Player 2' ? nameO.textContent : inputNameO.value;
  }
  walletDisplay.classList.add('hidden');
  diffBtns.forEach(b => b.classList.toggle('active', b.dataset.diff === state.difficulty));
  stopAudio();
}

// ── KEYBOARD GLOBAL ────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !resultOverlay.classList.contains('hidden')) {
    resultOverlay.classList.add('hidden');
  }
});

// ── INIT ───────────────────────────────────────────────────────────────────
// Default select PvP on load
btnPvP.click();

// ── THEME TOGGLE LOGIC ───────────────────────────────────────────────────────
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeToggleIcon= document.getElementById('themeToggleIcon');

const savedTheme = localStorage.getItem('vtt_theme') || 'dark';
if (savedTheme === 'light') {
  document.body.setAttribute('data-theme', 'light');
  if (themeToggleIcon) themeToggleIcon.textContent = '🌙';
}

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.body.setAttribute('data-theme', 'light');
      themeToggleIcon.textContent = '🌙';
      localStorage.setItem('vtt_theme', 'light');
    } else {
      document.body.setAttribute('data-theme', 'dark');
      themeToggleIcon.textContent = '☀️';
      localStorage.setItem('vtt_theme', 'dark');
    }
  });
}
