import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';
import { useNotification } from './NotificationContext';

const WorkspaceContext = createContext();

export const WorkspaceProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket, joinWorkspace, leaveWorkspace } = useSocket();
  const { showSuccess, showError } = useNotification();

  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  // 1. Fetch user workspaces
  const fetchWorkspaces = async () => {
    if (!user) return;
    try {
      const res = await api.get('/workspaces');
      if (res.data.success) {
        setWorkspaces(res.data.workspaces);
        // Default to first active workspace if none selected
        if (res.data.workspaces.length > 0 && !activeWorkspace) {
          selectWorkspace(res.data.workspaces[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load workspaces:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkspaces();
  }, [user]);

  // 2. Select / Join active workspace
  const selectWorkspace = async (ws) => {
    if (activeWorkspace) {
      leaveWorkspace(activeWorkspace._id);
    }
    joinWorkspace(ws._id);
    localStorage.setItem('zenith_active_workspace_id', ws._id);

    try {
      const res = await api.get(`/workspaces/${ws._id}`);
      if (res.data.success) {
        setActiveWorkspace(res.data.workspace);
      } else {
        setActiveWorkspace(ws);
      }
    } catch (err) {
      console.error('Failed to load full workspace details:', err);
      setActiveWorkspace(ws);
    }
  };

  const selectWorkspaceById = (wsId) => {
    const ws = workspaces.find((w) => w._id === wsId || w.slug === wsId);
    if (ws) {
      selectWorkspace(ws);
    }
  };

  // 3. Load projects and tasks when active workspace changes
  useEffect(() => {
    if (!activeWorkspace) return;

    const loadWorkspaceData = async () => {
      try {
        const [projRes, taskRes] = await Promise.all([
          api.get(`/projects/workspace/${activeWorkspace._id}`),
          api.get(`/tasks?workspaceId=${activeWorkspace._id}`),
        ]);

        if (projRes.data.success) setProjects(projRes.data.projects);
        if (taskRes.data.success) setTasks(taskRes.data.tasks);
      } catch (err) {
        console.error('Failed to load workspace data:', err);
      }
    };

    loadWorkspaceData();
  }, [activeWorkspace]);

  // 4. Load system notifications
  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setNotifications(res.data.notifications);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  // 5. Real-time WebSocket Listeners for sync
  useEffect(() => {
    if (!socket) return;

    socket.on('task_created', (newTask) => {
      setTasks((prev) => {
        if (prev.some(t => t._id === newTask._id)) return prev;
        return [...prev, newTask];
      });
    });

    socket.on('task_updated', (updatedTask) => {
      setTasks((prev) => prev.map((t) => (t._id === updatedTask._id ? updatedTask : t)));
    });

    socket.on('task_position_updated', ({ taskId, status, position }) => {
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? { ...t, status, position } : t))
      );
    });

    socket.on('task_deleted', ({ taskId }) => {
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
    });

    socket.on('project_created', (newProj) => {
      setProjects((prev) => {
        if (prev.some(p => p._id === newProj._id)) return prev;
        return [...prev, newProj];
      });
    });

    socket.on('project_updated', (updatedProj) => {
      setProjects((prev) => prev.map((p) => (p._id === updatedProj._id ? updatedProj : p)));
    });

    socket.on('project_deleted', ({ projectId }) => {
      setProjects((prev) => prev.filter((p) => p._id !== projectId));
      setTasks((prev) => prev.filter((t) => t.project !== projectId));
    });

    socket.on('workspace_updated', (updatedWs) => {
      setWorkspaces((prev) => prev.map((w) => (w._id === updatedWs._id ? updatedWs : w)));
      if (activeWorkspace && activeWorkspace._id === updatedWs._id) {
        setActiveWorkspace(updatedWs);
      }
    });

    socket.on('notification_received', (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev]);
    });

    socket.on('removed_from_workspace', ({ workspaceId }) => {
      showError('You have been removed from a workspace');
      setWorkspaces((prev) => prev.filter((w) => w._id !== workspaceId));
      if (activeWorkspace?._id === workspaceId) {
        setActiveWorkspace(null);
      }
    });

    return () => {
      socket.off('task_created');
      socket.off('task_updated');
      socket.off('task_position_updated');
      socket.off('task_deleted');
      socket.off('project_created');
      socket.off('project_updated');
      socket.off('project_deleted');
      socket.off('workspace_updated');
      socket.off('notification_received');
      socket.off('removed_from_workspace');
    };
  }, [socket, activeWorkspace, showError]);

  // 6. Action handlers
  const createWorkspace = async (name, description) => {
    try {
      const res = await api.post('/workspaces', { name, description });
      if (res.data.success) {
        setWorkspaces((prev) => [res.data.workspace, ...prev]);
        selectWorkspace(res.data.workspace);
        showSuccess(`Workspace "${name}" created successfully!`);
        return res.data.workspace;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to create workspace');
      return null;
    }
  };

  const updateWorkspace = async (wsId, formData) => {
    try {
      const res = await api.put(`/workspaces/${wsId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        setWorkspaces((prev) => prev.map((w) => (w._id === wsId ? res.data.workspace : w)));
        setActiveWorkspace(res.data.workspace);
        showSuccess('Workspace details updated.');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Update failed');
      return false;
    }
  };

  const inviteMember = async (wsId, email, role) => {
    try {
      const res = await api.post(`/workspaces/${wsId}/invite`, { email, role });
      if (res.data.success) {
        showSuccess(res.data.message);
        if (res.data.workspace) {
          setActiveWorkspace(res.data.workspace);
          setWorkspaces((prev) => prev.map((w) => (w._id === wsId ? res.data.workspace : w)));
        }
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Invitation failed');
      return false;
    }
  };

  const respondInvite = async (wsId, action) => {
    try {
      const res = await api.post(`/workspaces/${wsId}/respond-invite`, { action });
      if (res.data.success) {
        if (action === 'accept') {
          showSuccess('Joined workspace successfully!');
          fetchWorkspaces();
        } else {
          showSuccess('Invitation declined.');
          setWorkspaces((prev) => prev.filter((w) => w._id !== wsId));
        }
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to respond to invitation');
      return false;
    }
  };

  const changeMemberRole = async (wsId, userId, role) => {
    try {
      const res = await api.put(`/workspaces/${wsId}/members/role`, { userId, role });
      if (res.data.success) {
        showSuccess('Member role updated.');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to change role');
      return false;
    }
  };

  const removeMember = async (wsId, userId) => {
    try {
      const res = await api.delete(`/workspaces/${wsId}/members/${userId}`);
      if (res.data.success) {
        showSuccess('Member removed successfully.');
        return true;
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to remove member');
      return false;
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const res = await api.put(`/notifications/${id}/read`);
      if (res.data.success) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      const res = await api.put('/notifications/read-all');
      if (res.data.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        showSuccess('All notifications marked as read');
      }
    } catch (err) {
      showError('Failed to clear notifications');
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        projects,
        tasks,
        notifications,
        loading,
        selectWorkspace,
        selectWorkspaceById,
        createWorkspace,
        updateWorkspace,
        inviteMember,
        respondInvite,
        changeMemberRole,
        removeMember,
        fetchWorkspaces,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        setProjects,
        setTasks,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
