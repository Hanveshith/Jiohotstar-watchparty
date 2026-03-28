import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';

const app = express();
app.use(cors());

// Log all incoming requests to help debug connection issues
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true
  },
  allowEIO3: true,
  transports: ['websocket'],
  cookie: {
    name: "io",
    path: "/",
    httpOnly: true,
    sameSite: "lax"
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "OK", service: "jio-hotstar-party" });
});

const PORT = 3000;

io.on('connection', (socket) => {
  console.log('New socket connection:', socket.id);

  socket.on('joinRoom', ({ roomId, username }) => {
    socket.join(roomId);
    console.log(`User ${username} joined room: ${roomId}`);
    
    // Notify others in the room
    io.to(roomId).emit('message', {
      username: 'System',
      text: `${username} has joined the party!`,
      timestamp: new Date().toLocaleTimeString()
    });
  });

  socket.on('message', ({ roomId, username, text }) => {
    console.log(`Message from ${username} in ${roomId}: ${text}`);
    const messageData = {
      username,
      text,
      timestamp: new Date().toLocaleTimeString()
    };
    io.to(roomId).emit('message', messageData);
  });

  socket.on('reaction', ({ roomId, username, type }) => {
    console.log(`Reaction ${type} from ${username} in ${roomId}`);
    io.to(roomId).emit('reaction', { username, type });
  });

  socket.on('disconnect', (reason) => {
    console.log(`Socket ${socket.id} disconnected. Reason: ${reason}`);
  });
});

// Serve a simple health check or instructions page
app.get('/', (req, res) => {
  res.send('<h1>Watch Party Backend is Running</h1><p>Connect your Chrome Extension to this server.</p>');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
