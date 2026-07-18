import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

let io = null;
const onlineUsers = new Map(); // Map of userId -> Set of socketIds

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token;

      // Extract cookie token if auth token not provided (for browser websocket fallback)
      if (!token && socket.handshake.headers.cookie) {
        const cookies = socket.handshake.headers.cookie.split(';');
        const tokenCookie = cookies.find(c => c.trim().startsWith('token='));
        if (tokenCookie) {
          token = tokenCookie.split('=')[1];
        }
      }

      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      if (user.status === 'suspended') {
        return next(new Error('Authentication error: User account suspended'));
      }

      socket.user = user;
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    console.log(`🔌 Socket Connected: ${socket.user.name} (${userId})`);

    // Track online user
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Join personal room for direct alerts
    socket.join(`user:${userId}`);

    // Broadcast updated online list to client
    sendOnlineUsersList();

    // Join workspace rooms
    socket.on('join_workspace', (workspaceId) => {
      socket.join(`workspace:${workspaceId}`);
      console.log(`👥 User ${socket.user.name} joined workspace room: ${workspaceId}`);
    });

    socket.on('leave_workspace', (workspaceId) => {
      socket.leave(`workspace:${workspaceId}`);
      console.log(`👥 User ${socket.user.name} left workspace room: ${workspaceId}`);
    });

    // Chat Typing indicators
    socket.on('typing_start', ({ workspaceId }) => {
      socket.to(`workspace:${workspaceId}`).emit('typing_status', {
        userId,
        name: socket.user.name,
        isTyping: true,
      });
    });

    socket.on('typing_stop', ({ workspaceId }) => {
      socket.to(`workspace:${workspaceId}`).emit('typing_status', {
        userId,
        name: socket.user.name,
        isTyping: false,
      });
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Socket Disconnected: ${socket.user.name} (${socket.id})`);
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      sendOnlineUsersList();
    });
  });

  return io;
};

const sendOnlineUsersList = () => {
  if (io) {
    const list = Array.from(onlineUsers.keys());
    io.emit('online_users_list', list);
  }
};

// Global Emitter Helpers (Exposed to controllers)
export const socketEmitter = {
  // Emit to specific workspace
  toWorkspace: (workspaceId, event, data) => {
    if (io) {
      io.to(`workspace:${workspaceId}`).emit(event, data);
    }
  },

  // Emit direct notification to user
  toUser: (userId, event, data) => {
    if (io) {
      io.to(`user:${userId}`).emit(event, data);
    }
  },

  // Get active online list
  isUserOnline: (userId) => {
    return onlineUsers.has(userId.toString());
  },
};
