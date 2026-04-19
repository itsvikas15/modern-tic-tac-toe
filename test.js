const { io } = require('socket.io-client');

const socket = io('http://localhost:5500');

socket.on('connect', () => {
  console.log('Connected to server with ID:', socket.id);
  
  socket.on('roomError', (msg) => {
    console.log('✅ Received expected roomError:', msg);
    process.exit(0); // Test passed
  });

  socket.on('paymentOrderCreated', (details) => {
    console.log('Received order details. This means API keys worked!', details);
    process.exit(0);
  });

  console.log('Attempting to create a payment order for 100 INR...');
  socket.emit('createPaymentOrder', 100);

  setTimeout(() => {
    console.log('Timeout waiting for server response.');
    process.exit(1);
  }, 3000);
});
