import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

import {
  X,
  Trash2,
  Sparkles,
  CheckSquare,
  Plus,
  Paperclip,
  Trash,
  Send,
  Calendar,
  AlertTriangle,
  User as UserIcon,
  Smile,
  Loader
} from 'lucide-react';
import { motion } from 'framer-motion';

const TaskDrawer = ({ taskId, onClose }) => {
  const { user } = useAuth();
  const { activeWorkspace, selectWorkspace } = useWorkspace();
  const { isDark } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);

  // Editable fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [dueDate, setDueDate] = useState('');

  // Subtask & Checklist input
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newChecklistText, setNewChecklistText] = useState('');

  // Comments state
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');

  // UI state
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  // Fetch Task Details on mount/taskId change
  const fetchTaskDetails = async () => {
    try {
      setLoading(true);
      const [taskRes, commentRes] = await Promise.all([
        api.get(`/tasks/${taskId}`),
        api.get(`/comments/task/${taskId}`),
      ]);

      if (taskRes.data.success) {
        const tData = taskRes.data.task;
        setTask(tData);
        setTitle(tData.title);
        setDescription(tData.description || '');
        setStatus(tData.status);
        setPriority(tData.priority);
        setDueDate(tData.dueDate ? tData.dueDate.split('T')[0] : '');
      }

      if (commentRes.data.success) {
        setComments(commentRes.data.comments);
      }
    } catch (err) {
      showError('Failed to load task details');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTaskDetails();
  }, [taskId]);

  // Handle Socket broadcasts inside the task drawer
  const { socket } = useWorkspace();
  // We can hook up local socket listener for comment sync
  const { socket: socketClient } = useAuth();
  useEffect(() => {
    if (!socketClient) return;

    socketClient.on('comment_added', (newComment) => {
      if (newComment.task === taskId) {
        setComments(prev => [...prev, newComment]);
      }
    });

    socketClient.on('comment_reaction_toggled', (updatedComment) => {
      if (updatedComment.task === taskId) {
        setComments(prev => prev.map(c => c._id === updatedComment._id ? updatedComment : c));
      }
    });

    socketClient.on('comment_deleted', ({ commentId }) => {
      setComments(prev => prev.filter(c => c._id !== commentId));
    });

    return () => {
      socketClient.off('comment_added');
      socketClient.off('comment_reaction_toggled');
      socketClient.off('comment_deleted');
    };
  }, [socketClient, taskId]);

  // Update task generic details (blurs / dropdown selects)
  const handleFieldUpdate = async (field, value) => {
    try {
      const payload = {
        title,
        description,
        status,
        priority,
        dueDate: dueDate || null,
        [field]: value,
      };

      const res = await api.put(`/tasks/${taskId}`, payload);
      if (res.data.success) {
        setTask(res.data.task);
      }
    } catch (err) {
      showError('Failed to update task field');
    }
  };

  // AI Generate description
  const handleAIGenerateDesc = async () => {
    setIsAiGenerating(true);
    try {
      const res = await api.post('/ai/generate-description', {
        title,
        context: activeWorkspace?.name,
      });

      if (res.data.success) {
        setDescription(res.data.description);
        await handleFieldUpdate('description', res.data.description);
        showSuccess('AI Description generated!');
      }
    } catch (err) {
      showError('Failed to generate description');
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Task deletion
  const handleDeleteTask = async () => {
    if (!window.confirm('Are you sure you want to delete this task permanently?')) return;
    try {
      const res = await api.delete(`/tasks/${taskId}`);
      if (res.data.success) {
        showSuccess('Task deleted successfully');
        onClose();
      }
    } catch (err) {
      showError('Failed to delete task');
    }
  };

  // ==========================================
  // SUBTASKS ACTIONS
  // ==========================================
  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;

    try {
      const res = await api.post(`/tasks/${taskId}/subtasks`, { title: newSubtaskTitle });
      if (res.data.success) {
        setTask(res.data.task);
        setNewSubtaskTitle('');
      }
    } catch (err) {
      showError('Failed to add subtask');
    }
  };

  const handleToggleSubtask = async (subId) => {
    try {
      const res = await api.put(`/tasks/${taskId}/subtasks/${subId}`);
      if (res.data.success) {
        setTask(res.data.task);
      }
    } catch (err) {
      showError('Failed to toggle subtask');
    }
  };

  const handleDeleteSubtask = async (subId) => {
    try {
      const res = await api.delete(`/tasks/${taskId}/subtasks/${subId}`);
      if (res.data.success) {
        setTask(res.data.task);
      }
    } catch (err) {
      showError('Failed to delete subtask');
    }
  };

  // ==========================================
  // CHECKLIST ACTIONS
  // ==========================================
  const handleAddChecklist = async (e) => {
    e.preventDefault();
    if (!newChecklistText.trim()) return;

    try {
      const res = await api.post(`/tasks/${taskId}/checklists`, { item: newChecklistText });
      if (res.data.success) {
        setTask(res.data.task);
        setNewChecklistText('');
      }
    } catch (err) {
      showError('Failed to add checklist item');
    }
  };

  const handleToggleChecklist = async (checkId) => {
    try {
      const res = await api.put(`/tasks/${taskId}/checklists/${checkId}`);
      if (res.data.success) {
        setTask(res.data.task);
      }
    } catch (err) {
      showError('Failed to toggle checklist item');
    }
  };

  const handleDeleteChecklist = async (checkId) => {
    try {
      const res = await api.delete(`/tasks/${taskId}/checklists/${checkId}`);
      if (res.data.success) {
        setTask(res.data.task);
      }
    } catch (err) {
      showError('Failed to delete checklist item');
    }
  };

  // ==========================================
  // ATTACHMENTS ACTIONS
  // ==========================================
  const handleUploadAttachment = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingAttachment(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post(`/tasks/${taskId}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        setTask(res.data.task);
        showSuccess('File uploaded successfully!');
      }
    } catch (err) {
      showError('File upload failed');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleRemoveAttachment = async (attId) => {
    try {
      const res = await api.delete(`/tasks/${taskId}/attachments/${attId}`);
      if (res.data.success) {
        setTask(res.data.task);
        showSuccess('Attachment removed');
      }
    } catch (err) {
      showError('Failed to remove attachment');
    }
  };

  // ==========================================
  // COMMENTS ACTIONS
  // ==========================================
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const res = await api.post('/comments', {
        taskId,
        content: newComment,
      });
      if (res.data.success) {
        setNewComment('');
      }
    } catch (err) {
      showError('Failed to add comment');
    }
  };

  const handleCommentReact = async (commentId, emoji) => {
    try {
      await api.put(`/comments/${commentId}/react`, { emoji });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const res = await api.delete(`/comments/${commentId}`);
      if (res.data.success) {
        showSuccess('Comment removed');
      }
    } catch (err) {
      showError('Failed to delete comment');
    }
  };

  if (loading) {
    return (
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className="fixed top-0 right-0 h-screen w-full sm:w-[500px] md:w-[600px] z-50 shadow-2xl border-l bg-slate-950 border-white/10 flex items-center justify-center"
      >
        <Loader className="w-8 h-8 text-indigo-500 animate-spin" />
      </motion.div>
    );
  }

  return (
    <>
      {/* Background click to close backdrop */}
      <div onClick={onClose} className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 animate-fade-in" />
      
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'tween', duration: 0.25 }}
        className={`fixed top-0 right-0 h-screen w-full sm:w-[500px] md:w-[600px] z-50 shadow-2xl border-l flex flex-col justify-between overflow-y-auto p-6
          ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'}
        `}
      >
        <div className="space-y-6">
          
          {/* Drawer Top Navigation bar */}
          <div className="flex items-center justify-between border-b border-slate-800/20 pb-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Task Details</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleDeleteTask}
                className="p-2 hover:bg-rose-500/10 text-rose-400 hover:text-rose-300 rounded-xl transition-all cursor-pointer"
                title="Delete Task"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-slate-800 rounded-xl transition-all text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Editable Title input */}
          <div className="space-y-1">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => handleFieldUpdate('title', title)}
              className={`w-full px-2 py-1 bg-transparent border border-transparent rounded-lg font-bold text-md focus:border-indigo-500/30 focus:outline-none transition-all
                ${isDark ? 'text-white' : 'text-slate-950'}
              `}
            />
          </div>

          {/* Quick Info Field options */}
          <div className="grid grid-cols-2 gap-4.5 p-4.5 rounded-2xl bg-slate-900/20 border border-white/5">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  handleFieldUpdate('status', e.target.value);
                }}
                className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                `}
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Priority</label>
              <select
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  handleFieldUpdate('priority', e.target.value);
                }}
                className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                `}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  handleFieldUpdate('dueDate', e.target.value);
                }}
                className={`w-full p-2 rounded-xl border text-xs focus:outline-none cursor-pointer
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                `}
              />
            </div>
          </div>

          {/* AI Generator & Description Field */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-slate-400">Description</label>
              <button
                onClick={handleAIGenerateDesc}
                disabled={isAiGenerating}
                className="text-[10px] font-bold text-indigo-400 flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                {isAiGenerating ? 'AI Writing...' : 'AI Generate Description'}
              </button>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => handleFieldUpdate('description', description)}
              rows={4}
              placeholder="Add detailed task specs here. Autosaver enabled."
              className={`w-full p-3 rounded-xl border text-xs focus:outline-none resize-none
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
              `}
            />
          </div>

          {/* Subtasks block */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400">Subtasks</label>
            <div className="space-y-2">
              {task?.subtasks?.map((sub) => (
                <div key={sub._id} className="flex items-center justify-between p-2 bg-slate-900/30 rounded-xl border border-white/5 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={sub.isCompleted}
                      onChange={() => handleToggleSubtask(sub._id)}
                      className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-600 w-4 h-4 cursor-pointer"
                    />
                    <span className={`text-slate-300 ${sub.isCompleted ? 'line-through text-slate-500' : ''}`}>
                      {sub.title}
                    </span>
                  </div>
                  <button onClick={() => handleDeleteSubtask(sub._id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            
            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <input
                type="text"
                placeholder="Add subtask..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                className={`flex-1 px-3 py-1.5 rounded-xl border text-xs focus:outline-none
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                `}
              />
              <button type="submit" className="p-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Checklist Block */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400">Task Checklist</label>
            <div className="space-y-2">
              {task?.checklists?.map((item) => (
                <div key={item._id} className="flex items-center justify-between p-2 bg-slate-900/30 rounded-xl border border-white/5 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.isCompleted}
                      onChange={() => handleToggleChecklist(item._id)}
                      className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-600 w-4 h-4 cursor-pointer"
                    />
                    <span className={`text-slate-300 ${item.isCompleted ? 'line-through text-slate-500' : ''}`}>
                      {item.item}
                    </span>
                  </div>
                  <button onClick={() => handleDeleteChecklist(item._id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            
            <form onSubmit={handleAddChecklist} className="flex gap-2">
              <input
                type="text"
                placeholder="Add checklist item..."
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                className={`flex-1 px-3 py-1.5 rounded-xl border text-xs focus:outline-none
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                `}
              />
              <button type="submit" className="p-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Attachments Section */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400">Attachments</label>
            <div className="space-y-2">
              {task?.attachments?.map((att) => (
                <div key={att._id} className="p-2.5 rounded-xl bg-slate-900/30 border border-white/5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold truncate text-slate-300 max-w-[200px]">{att.name}</p>
                      <span className="text-[9px] text-slate-500 block">Size: {(att.size / 1024).toFixed(1)} KB</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] font-bold text-indigo-400 hover:underline"
                    >
                      View
                    </a>
                    <button onClick={() => handleRemoveAttachment(att._id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <label className={`w-full flex items-center justify-center gap-2 p-3.5 rounded-xl border border-dashed text-xs font-semibold cursor-pointer transition-colors
              ${isDark ? 'border-slate-800 bg-slate-950 hover:bg-slate-900 text-slate-400' : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600'}
            `}>
              <input
                type="file"
                onChange={handleUploadAttachment}
                className="hidden"
                disabled={uploadingAttachment}
              />
              <Plus className="w-4 h-4" />
              {uploadingAttachment ? 'Uploading Attachment...' : 'Upload File Attachment'}
            </label>
          </div>

          {/* Task comments timeline */}
          <div className="space-y-4 pt-4 border-t border-slate-800/20">
            <label className="text-xs font-bold text-slate-400">Collaboration Comments</label>

            {/* Comment boxes list */}
            <div className="space-y-3.5 max-h-60 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No discussions. Start a thread below!</p>
              ) : (
                comments.map((c) => (
                  <div key={c._id} className="p-3.5 rounded-xl bg-slate-900/20 border border-white/5 flex gap-2.5 items-start text-xs">
                    {c.user?.avatar ? (
                      <img src={c.user.avatar} alt="avatar" className="w-7 h-7 rounded-lg object-cover" />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
                        {c.user?.name.substring(0, 1)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-200">{c.user?.name}</span>
                        {c.user?._id === user?._id && (
                          <button onClick={() => handleDeleteComment(c._id)} className="text-slate-500 hover:text-rose-400 cursor-pointer">
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-slate-300 leading-relaxed break-words">{c.content}</p>

                      {/* Comment Emojis Reactions */}
                      <div className="flex items-center gap-1.5 mt-2">
                        <button
                          onClick={() => handleCommentReact(c._id, '👍')}
                          className="hover:scale-110 active:scale-95 transition-transform"
                        >
                          👍 {c.reactions?.find(r => r.emoji === '👍')?.users.length || ''}
                        </button>
                        <button
                          onClick={() => handleCommentReact(c._id, '👀')}
                          className="hover:scale-110 active:scale-95 transition-transform"
                        >
                          👀 {c.reactions?.find(r => r.emoji === '👀')?.users.length || ''}
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Comment Input */}
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                placeholder="Write a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                  ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                `}
              />
              <button
                type="submit"
                className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-md cursor-pointer flex items-center justify-center animate-pulse-slow"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

        </div>
      </motion.div>
    </>
  );
};

export default TaskDrawer;
