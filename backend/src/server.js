const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.CLIENT_URL,
    credentials: true,
  },
});

// Attach Socket.io to Express app so services/controllers can emit events via req.app.get('io').
app.set('io', io);

// Room-based subscriptions: kitchen sees all tickets; waiters/tables get targeted updates.
io.on('connection', (socket) => {
  socket.on('join:kitchen', () => socket.join('kitchen'));
  socket.on('join:waiter', (waiterId) => {
    if (waiterId) socket.join(`waiter:${waiterId}`);
  });
  socket.on('join:table', (tableId) => {
    if (tableId) socket.join(`table:${tableId}`);
  });
});

async function start() {
  await connectDB();
  server.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});

module.exports = { server, io };

