import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const { addToast } = useNotification();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({}); // workspaceId -> { userId: isTyping }
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user) {
      // Disconnect socket if user logs out
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      return;
    }

    // Initialize socket connection using backend API URL in production or standard path in dev
    const socketUrl = import.meta.env.VITE_API_URL || '';
    const socketInstance = io(socketUrl, {
      auth: {
        token: document.cookie.split('; ').find(row => row.startsWith('token='))?.split('=')[1] || '',
      },
    });

    socketRef.current = socketInstance;
    setSocket(socketInstance);

    // Core Socket Event Listeners
    socketInstance.on('connect', () => {
      console.log('🔌 Connected to Socket Server');
    });

    socketInstance.on('online_users_list', (usersList) => {
      setOnlineUsers(usersList);
    });

    // Real-time direct notifications
    socketInstance.on('notification_received', (notification) => {
      addToast(notification.content, 'info');
    });

    // Real-time typing indicators
    socketInstance.on('typing_status', ({ userId, name, isTyping, workspaceId }) => {
      setTypingUsers((prev) => {
        const workspaceTypers = prev[workspaceId] || {};
        if (isTyping) {
          workspaceTypers[userId] = name;
        } else {
          delete workspaceTypers[userId];
        }
        return { ...prev, [workspaceId]: { ...workspaceTypers } };
      });
    });

    socketInstance.on('disconnect', () => {
      console.log('🔌 Disconnected from Socket Server');
    });

    return () => {
      socketInstance.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, [user, addToast]);

  // Join/Leave room helper controls
  const joinWorkspace = (workspaceId) => {
    if (socketRef.current) {
      socketRef.current.emit('join_workspace', workspaceId);
    }
  };

  const leaveWorkspace = (workspaceId) => {
    if (socketRef.current) {
      socketRef.current.emit('leave_workspace', workspaceId);
    }
  };

  const startTyping = (workspaceId) => {
    if (socketRef.current) {
      socketRef.current.emit('typing_start', { workspaceId });
    }
  };

  const stopTyping = (workspaceId) => {
    if (socketRef.current) {
      socketRef.current.emit('typing_stop', { workspaceId });
    }
  };

  const isUserOnline = (userId) => {
    return onlineUsers.includes(userId?.toString());
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineUsers,
        typingUsers,
        joinWorkspace,
        leaveWorkspace,
        startTyping,
        stopTyping,
        isUserOnline,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
