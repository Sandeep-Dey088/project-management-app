import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { useNotification } from './NotificationContext';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showSuccess, showError } = useNotification();

  // Load current user profile if logged in
  useEffect(() => {
    const fetchMe = async () => {
      try {
        const res = await api.get('/auth/me');
        if (res.data.success) {
          setUser(res.data.user);
        }
      } catch (err) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    fetchMe();
  }, []);

  const login = async (email, password) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/login', { email, password });
      if (res.data.success) {
        setUser(res.data.user);
        showSuccess(`Welcome back, ${res.data.user.name}!`);
        return true;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Login failed';
      showError(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (name, email, password) => {
    try {
      setLoading(true);
      const res = await api.post('/auth/signup', { name, email, password });
      if (res.data.success) {
        setUser(res.data.user);
        showSuccess('Account created successfully! Please check your email for verification.');
        return true;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Signup failed';
      showError(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
      showSuccess('Logged out successfully');
    } catch (err) {
      showError('Logout failed');
    }
  };

  const verifyEmail = async (token) => {
    try {
      const res = await api.post('/auth/verify-email', { token });
      if (res.data.success) {
        showSuccess('Email verified successfully!');
        // Refresh local user state
        const meRes = await api.get('/auth/me');
        if (meRes.data.success) {
          setUser(meRes.data.user);
        }
        return true;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Email verification failed';
      showError(errorMsg);
      return false;
    }
  };

  const forgotPassword = async (email) => {
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.success) {
        showSuccess('Reset instructions sent to your email.');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Request failed');
      return false;
    }
  };

  const resetPassword = async (token, password) => {
    try {
      const res = await api.post(`/auth/reset-password/${token}`, { password });
      if (res.data.success) {
        showSuccess('Password reset successful! You can now log in.');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Password reset failed');
      return false;
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      const res = await api.put('/auth/change-password', { currentPassword, newPassword });
      if (res.data.success) {
        showSuccess('Password updated successfully!');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to update password');
      return false;
    }
  };

  const updateProfile = async (formData) => {
    try {
      const res = await api.put('/auth/profile', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      if (res.data.success) {
        setUser(res.data.user);
        showSuccess('Profile updated successfully!');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to update profile');
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        verifyEmail,
        forgotPassword,
        resetPassword,
        changePassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
