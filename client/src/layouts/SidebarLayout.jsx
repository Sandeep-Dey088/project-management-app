import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

import {
  LayoutDashboard,
  Trello,
  Calendar as CalendarIcon,
  BarChart3,
  Settings as SettingsIcon,
  ShieldCheck,
  ChevronDown,
  Bell,
  MessageSquare,
  Sparkles,
  LogOut,
  Sun,
  Moon,
  Search,
  Plus,
  Hash,
  Menu,
  X,
  Send,
  User as UserIcon,
  FileSpreadsheet
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const SidebarLayout = () => {
  const { user, logout } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    selectWorkspace,
    projects,
    tasks,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    setProjects,
  } = useWorkspace();
  const { onlineUsers, typingUsers, startTyping, stopTyping, isUserOnline } = useSocket();
  const { theme, toggleTheme, isDark } = useTheme();
  const { showSuccess, showError } = useNotification();
  
  const navigate = useNavigate();
  const location = useLocation();

  // Component UI States
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isWorkspaceDropdownOpen, setIsWorkspaceDropdownOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Drawers
  const [isNotificationTrayOpen, setIsNotificationTrayOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);

  // Search query
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ tasks: [], projects: [] });

  // Chat message state
  const [chatMessages, setChatMessages] = useState([]);
  const [newChatMessage, setNewChatMessage] = useState('');
  const [chatFile, setChatFile] = useState(null);
  const chatEndRef = useRef(null);

  // AI chat state
  const [aiHistory, setAiHistory] = useState([
    { sender: 'ai', text: "Hello! I am your Zenith AI assistant. I can help write task descriptions, summarize progress, suggest priority, or coordinate workloads. Ask me anything about this workspace!" }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  // Create project states
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjPriority, setNewProjPriority] = useState('medium');
  const [newProjStartDate, setNewProjStartDate] = useState('');
  const [newProjEndDate, setNewProjEndDate] = useState('');
  const [newProjCover, setNewProjCover] = useState(null);
  const [creatingProject, setCreatingProject] = useState(false);


  // Active navigation items
  const menuItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Kanban Board', path: '/board', icon: Trello },
    { name: 'Calendar', path: '/calendar', icon: CalendarIcon },
    { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    { name: 'Settings', path: '/settings', icon: SettingsIcon },
  ];

  // Socket triggers for Workspace Chat History loading
  useEffect(() => {
    if (isChatOpen && activeWorkspace) {
      const fetchChat = async () => {
        try {
          const res = await api.get(`/chat/${activeWorkspace._id}`);
          if (res.data.success) {
            setChatMessages(res.data.messages);
          }
        } catch (err) {
          console.error(err);
        }
      };
      fetchChat();
    }
  }, [isChatOpen, activeWorkspace]);

  // Scroll chat drawer to bottom on new messages
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  // Socket chat broadcast listener
  const { socket } = useSocket();
  useEffect(() => {
    if (!socket) return;

    socket.on('chat_message_received', (msg) => {
      if (activeWorkspace && msg.workspace === activeWorkspace._id) {
        setChatMessages(prev => [...prev, msg]);
      }
    });

    socket.on('chat_reaction_toggled', (updatedMsg) => {
      setChatMessages(prev => prev.map(m => m._id === updatedMsg._id ? updatedMsg : m));
    });

    return () => {
      socket.off('chat_message_received');
      socket.off('chat_reaction_toggled');
    };
  }, [socket, activeWorkspace]);

  // Global search trigger
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults({ tasks: [], projects: [] });
      return;
    }
    const delayDebounce = setTimeout(() => {
      const filteredTasks = tasks.filter(t => 
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
      const filteredProjects = projects.filter(p =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setSearchResults({ tasks: filteredTasks, projects: filteredProjects });
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, tasks, projects]);

  // Chat message submit handler
  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!newChatMessage.trim() && !chatFile) return;

    try {
      stopTyping(activeWorkspace._id);
      const formData = new FormData();
      formData.append('workspaceId', activeWorkspace._id);
      if (newChatMessage) formData.append('content', newChatMessage);
      if (chatFile) formData.append('file', chatFile);

      setNewChatMessage('');
      setChatFile(null);

      await api.post('/chat', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    } catch (err) {
      showError('Failed to send chat message');
    }
  };

  // Chat typing status triggers
  const handleChatInputChange = (e) => {
    setNewChatMessage(e.target.value);
    if (e.target.value.length > 0) {
      startTyping(activeWorkspace._id);
    } else {
      stopTyping(activeWorkspace._id);
    }
  };

  // Chat emoji reaction
  const handleChatReact = async (msgId, emoji) => {
    try {
      await api.put(`/chat/${msgId}/react`, { emoji });
    } catch (err) {
      console.error(err);
    }
  };

  // AI query submit handler
  const handleSendAI = async (e) => {
    e.preventDefault();
    if (!aiInput.trim() || aiGenerating) return;

    const userQuery = aiInput;
    setAiInput('');
    setAiHistory(prev => [...prev, { sender: 'user', text: userQuery }]);
    setAiGenerating(true);

    try {
      const res = await api.post('/ai/chat', {
        message: userQuery,
        chatHistory: aiHistory,
        workspaceId: activeWorkspace?._id
      });

      if (res.data.success) {
        setAiHistory(prev => [...prev, { sender: 'ai', text: res.data.response }]);
      }
    } catch (err) {
      setAiHistory(prev => [...prev, { sender: 'ai', text: "Sorry, I am having trouble connecting to my cognitive networks. Please try again." }]);
    } finally {
      setAiGenerating(false);
    }
  };

  // AI Quick Actions
  const runAIQuickAction = async (promptText) => {
    setAiInput(promptText);
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjName.trim() || !activeWorkspace) return;

    setCreatingProject(true);
    try {
      const formData = new FormData();
      formData.append('name', newProjName);
      formData.append('description', newProjDesc);
      formData.append('workspaceId', activeWorkspace._id);
      formData.append('status', 'active');
      formData.append('priority', newProjPriority);
      if (newProjStartDate) formData.append('startDate', newProjStartDate);
      if (newProjEndDate) formData.append('endDate', newProjEndDate);
      if (newProjCover) formData.append('coverImage', newProjCover);

      const res = await api.post('/projects', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        showSuccess(`Project "${newProjName}" created!`);
        if (res.data.project) {
          setProjects(prev => {
            if (prev.some(p => p._id === res.data.project._id)) return prev;
            return [res.data.project, ...prev];
          });
        }
        setIsCreateProjectOpen(false);
        setNewProjName('');
        setNewProjDesc('');
        setNewProjPriority('medium');
        setNewProjStartDate('');
        setNewProjEndDate('');
        setNewProjCover(null);
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to create project');
    } finally {
      setCreatingProject(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const activeNotificationsCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className={`min-h-screen flex ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-300 font-sans`}>
      
      {/* 1. Sidebar Navigation Pane */}
      <aside
        className={`fixed md:sticky top-0 left-0 h-screen z-40 transition-all duration-300 flex-shrink-0 border-r border-slate-200/10 backdrop-blur-xl
          ${isSidebarOpen ? 'w-64' : 'w-16'}
          ${isMobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'}
          ${isDark ? 'bg-slate-900/40 border-white/5' : 'bg-white/70 border-slate-200'}
        `}
      >
        <div className="flex flex-col h-full justify-between">
          <div>
            {/* Sidebar header (Logo / Workspace Selection) */}
            <div className="p-4 flex items-center justify-between relative">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-md text-white">
                  Z
                </div>
                {isSidebarOpen && (
                  <span className="font-semibold tracking-wide text-md bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                    Zenith
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {/* Connection Status indicator */}
                <div className={`w-2.5 h-2.5 rounded-full ${socket ? 'bg-emerald-500 online-dot' : 'bg-rose-500'}`} title={socket ? 'Connected to Live Updates' : 'Sync Offline'} />
                
                {/* Collapse button */}
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="hidden md:flex p-1.5 rounded-md hover:bg-slate-800/50 cursor-pointer text-slate-400 hover:text-white"
                >
                  <Menu className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Workspace Selector Dropdown */}
            {isSidebarOpen && activeWorkspace && (
              <div className="px-4 py-2 relative">
                <button
                  onClick={() => setIsWorkspaceDropdownOpen(!isWorkspaceDropdownOpen)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-sm font-medium cursor-pointer transition-all duration-200
                    ${isDark ? 'bg-slate-950/40 border-white/5 hover:bg-slate-900/60' : 'bg-slate-100 border-slate-200 hover:bg-slate-200/50'}
                  `}
                >
                  <div className="flex items-center gap-2">
                    {activeWorkspace.logo ? (
                      <img src={activeWorkspace.logo} alt="logo" className="w-5 h-5 rounded-md object-cover" />
                    ) : (
                      <div className="w-5 h-5 rounded-md bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-xs font-semibold">
                        {activeWorkspace.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span className="truncate max-w-[120px]">{activeWorkspace.name}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isWorkspaceDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Workspace dropdown list */}
                <AnimatePresence>
                  {isWorkspaceDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`absolute left-4 right-4 mt-2 p-2 rounded-xl border shadow-xl z-50 backdrop-blur-xl
                        ${isDark ? 'bg-slate-950/90 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'}
                      `}
                    >
                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {workspaces.map((ws) => (
                          <button
                            key={ws._id}
                            onClick={() => {
                              selectWorkspace(ws);
                              setIsWorkspaceDropdownOpen(false);
                            }}
                            className={`w-full flex items-center gap-2 p-2 rounded-lg text-left text-xs font-medium cursor-pointer transition-colors
                              ${activeWorkspace._id === ws._id ? 'bg-indigo-500/10 text-indigo-400' : 'hover:bg-slate-800/40'}
                            `}
                          >
                            {ws.name}
                          </button>
                        ))}
                      </div>
                      <div className="border-t border-slate-800 mt-2 pt-2">
                        <Link
                          to="/workspace-setup"
                          onClick={() => setIsWorkspaceDropdownOpen(false)}
                          className="w-full flex items-center gap-2 p-2 rounded-lg text-xs font-semibold text-indigo-400 hover:bg-slate-800/40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          New Workspace
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Navigation Routes */}
            <nav className="mt-4 px-3 space-y-1">
              {menuItems.map((item) => {
                const isActive = location.pathname === item.path;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 text-sm font-medium
                      ${isActive ? 'bg-indigo-500/10 text-indigo-400 shadow-sm' : 'text-slate-400 hover:bg-slate-800/40 hover:text-white'}
                    `}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {isSidebarOpen && <span>{item.name}</span>}
                  </Link>
                );
              })}

              {/* Global Admin Link */}
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 text-sm font-medium
                    ${location.pathname === '/admin' ? 'bg-rose-500/10 text-rose-400' : 'text-slate-400 hover:bg-slate-800/40 hover:text-white'}
                  `}
                >
                  <ShieldCheck className="w-5 h-5 flex-shrink-0 text-rose-400" />
                  {isSidebarOpen && <span>Admin Suite</span>}
                </Link>
              )}
            </nav>

            {/* Active Projects section */}
            {isSidebarOpen && (
              <div className="mt-6 px-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">
                    Projects
                  </span>
                  <button
                    onClick={() => setIsCreateProjectOpen(true)}
                    className="p-1 hover:bg-slate-800 rounded-md cursor-pointer text-slate-400 hover:text-white"
                    title="Create Project"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="mt-2 space-y-1 max-h-48 overflow-y-auto">
                  {projects.length === 0 ? (
                    <p className="text-[10px] text-slate-500 italic pl-2 py-1">No projects. Click + to create.</p>
                  ) : (
                    projects.map((project) => (
                      <div
                        key={project._id}
                        onClick={() => navigate('/board', { state: { projectId: project._id } })}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/30 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Hash className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                          <span className="truncate">{project.name}</span>
                        </div>
                        <span className="text-[10px] font-semibold bg-slate-950/40 px-1.5 py-0.5 rounded text-indigo-400 border border-white/5">
                          {project.progress}%
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Footer (Profile / Theme / Collapsing) */}
          <div className="p-4 border-t border-slate-200/10 flex flex-col gap-3">
            {/* Theme switcher */}
            <button
              onClick={toggleTheme}
              className={`w-full flex items-center justify-between p-2 rounded-xl transition-colors cursor-pointer
                ${isDark ? 'bg-slate-950/50 hover:bg-slate-950' : 'bg-slate-100 hover:bg-slate-200'}
              `}
            >
              <div className="flex items-center gap-2">
                {isDark ? (
                  <>
                    <Moon className="w-4 h-4 text-indigo-400" />
                    {isSidebarOpen && <span className="text-xs font-semibold text-slate-300">Dark Mode</span>}
                  </>
                ) : (
                  <>
                    <Sun className="w-4 h-4 text-amber-500" />
                    {isSidebarOpen && <span className="text-xs font-semibold text-slate-600">Light Mode</span>}
                  </>
                )}
              </div>
              {isSidebarOpen && (
                <span className="text-[10px] font-bold text-slate-500 uppercase px-1.5 py-0.5 rounded bg-slate-800/30">
                  Switch
                </span>
              )}
            </button>

            {/* Profile trigger */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  className="w-full flex items-center gap-3 p-1.5 rounded-xl hover:bg-slate-800/40 text-left cursor-pointer"
                >
                  {user.avatar ? (
                    <img src={user.avatar} alt="avatar" className="w-8 h-8 rounded-lg object-cover border border-white/10" />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-indigo-500 text-white font-semibold flex items-center justify-center text-sm shadow-md">
                      {user.name.substring(0, 1).toUpperCase()}
                    </div>
                  )}
                  {isSidebarOpen && (
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate leading-none mb-1">{user.name}</p>
                      <p className="text-[10px] text-slate-500 truncate leading-none">{user.email}</p>
                    </div>
                  )}
                </button>

                <AnimatePresence>
                  {isProfileDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className={`absolute bottom-full left-0 right-0 mb-2 p-2 rounded-xl border shadow-2xl z-50 backdrop-blur-xl
                        ${isDark ? 'bg-slate-950/95 border-white/10' : 'bg-white border-slate-200'}
                      `}
                    >
                      <Link
                        to="/settings"
                        onClick={() => setIsProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 p-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/40"
                      >
                        <UserIcon className="w-4 h-4" />
                        My Profile
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar overlay toggles */}
      {isMobileMenuOpen && (
        <div
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-30 md:hidden"
        />
      )}

      {/* 2. Main Content Board Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Sticky Header Row */}
        <header className={`sticky top-0 z-30 border-b flex-shrink-0 flex items-center justify-between px-6 py-3.5 backdrop-blur-xl
          ${isDark ? 'bg-slate-950/60 border-white/5' : 'bg-slate-50/70 border-slate-200'}
        `}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>Zenith</span>
              <span>/</span>
              <span className="text-slate-300 truncate max-w-[140px]">{activeWorkspace?.name || 'Workspace'}</span>
              <span>/</span>
              <span className="capitalize text-indigo-400 font-bold">{location.pathname.replace('/', '')}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Global Search Button */}
            <div className="relative">
              <button
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                className={`p-2.5 rounded-xl border hover:text-white cursor-pointer transition-colors
                  ${isDark ? 'bg-slate-900/40 border-white/5 hover:bg-slate-900/80 text-slate-400' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-500'}
                `}
              >
                <Search className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {isSearchOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={`absolute right-0 mt-2 w-80 p-3 rounded-xl border shadow-2xl z-50 backdrop-blur-xl
                      ${isDark ? 'bg-slate-950/95 border-white/10' : 'bg-white border-slate-200'}
                    `}
                  >
                    <div className="relative">
                      <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Search tasks, projects..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={`w-full pl-9 pr-4 py-2 rounded-lg text-xs border focus:outline-none
                          ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                        `}
                      />
                    </div>
                    {searchQuery.trim().length >= 2 && (
                      <div className="mt-3 max-h-60 overflow-y-auto space-y-3">
                        {searchResults.projects.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1">Projects</p>
                            {searchResults.projects.map(p => (
                              <button
                                key={p._id}
                                onClick={() => {
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('/board');
                                }}
                                className="w-full text-left p-1.5 rounded hover:bg-slate-800/40 text-xs text-slate-300 font-medium truncate block"
                              >
                                📂 {p.name}
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.tasks.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1">Tasks</p>
                            {searchResults.tasks.map(t => (
                              <button
                                key={t._id}
                                onClick={() => {
                                  setIsSearchOpen(false);
                                  setSearchQuery('');
                                  navigate('/board'); // Kanban cards will trigger drawers
                                }}
                                className="w-full text-left p-1.5 rounded hover:bg-slate-800/40 text-xs text-slate-300 font-medium truncate block"
                              >
                                📋 {t.title}
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.projects.length === 0 && searchResults.tasks.length === 0 && (
                          <p className="text-xs text-slate-500 text-center py-2">No matching records found.</p>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notification Tray Bell */}
            <button
              onClick={() => setIsNotificationTrayOpen(!isNotificationTrayOpen)}
              className={`p-2.5 rounded-xl border relative hover:text-white cursor-pointer transition-colors
                ${isDark ? 'bg-slate-900/40 border-white/5 hover:bg-slate-900/80 text-slate-400' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-500'}
              `}
            >
              <Bell className="w-4 h-4" />
              {activeNotificationsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-indigo-600 rounded-full text-[9px] font-bold flex items-center justify-center text-white border-2 border-slate-950">
                  {activeNotificationsCount}
                </span>
              )}
            </button>

            {/* Workspace Chat Toggle */}
            <button
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`p-2.5 rounded-xl border hover:text-white cursor-pointer transition-colors
                ${isDark ? 'bg-slate-900/40 border-white/5 hover:bg-slate-900/80 text-slate-400' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-500'}
              `}
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            {/* AI assistant sidebar toggle */}
            <button
              onClick={() => setIsAIOpen(!isAIOpen)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all duration-200 hover:shadow-indigo-500/10 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Assistant
            </button>
          </div>
        </header>

        {/* Dynamic Inner Outlet views */}
        <main className="flex-1 overflow-y-auto relative">
          <Outlet />
        </main>
      </div>

      {/* ================================================== */}
      {/* 3. SLIDE OVER DRAWER COMPONENT POPUPS */}
      {/* ================================================== */}

      {/* A. NOTIFICATIONS TRAY */}
      <AnimatePresence>
        {isNotificationTrayOpen && (
          <>
            <div onClick={() => setIsNotificationTrayOpen(false)} className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50" />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className={`fixed top-0 right-0 h-screen w-80 z-50 shadow-2xl p-6 border-l flex flex-col justify-between
                ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'}
              `}
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                  <h3 className="font-bold text-sm">Notifications</h3>
                  <div className="flex items-center gap-2">
                    {activeNotificationsCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[10px] font-semibold text-indigo-400 hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                    <button onClick={() => setIsNotificationTrayOpen(false)} className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-white">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3 overflow-y-auto max-h-[80vh] pr-1">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-8">Inbox is clean! No notifications.</p>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif._id}
                        onClick={() => markNotificationRead(notif._id)}
                        className={`p-3 rounded-xl border transition-colors cursor-pointer text-xs
                          ${notif.isRead 
                            ? 'bg-slate-900/10 border-slate-800/40 text-slate-500' 
                            : 'bg-indigo-500/5 border-indigo-500/20 text-slate-200 hover:bg-indigo-500/10'}
                        `}
                      >
                        <p className="font-medium leading-relaxed">{notif.content}</p>
                        <span className="text-[9px] text-slate-500 block mt-1.5">
                          {new Date(notif.createdAt).toLocaleDateString()} at {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* B. TEAM CHAT DRAWER */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            <div onClick={() => setIsChatOpen(false)} className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50" />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className={`fixed top-0 right-0 h-screen w-96 z-50 shadow-2xl p-4 border-l flex flex-col justify-between
                ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'}
              `}
            >
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 flex-shrink-0">
                  <div>
                    <h3 className="font-bold text-sm">Team Chat</h3>
                    <p className="text-[10px] text-indigo-400 font-semibold">{activeWorkspace?.name}</p>
                  </div>
                  <button onClick={() => setIsChatOpen(false)} className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Messages stream */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-2">
                  {chatMessages.map((msg) => {
                    const isSelf = msg.user?._id === user?._id;
                    const isOnline = isUserOnline(msg.user?._id);
                    return (
                      <div key={msg._id} className={`flex items-start gap-2.5 ${isSelf ? 'flex-row-reverse' : ''}`}>
                        <div className="relative">
                          {msg.user?.avatar ? (
                            <img src={msg.user.avatar} alt="avatar" className="w-8 h-8 rounded-lg object-cover" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-xs text-white">
                              {msg.user?.name.substring(0, 1).toUpperCase()}
                            </div>
                          )}
                          {isOnline && <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-slate-950" />}
                        </div>
                        <div className="max-w-[70%]">
                          <div className={`p-3 rounded-xl text-xs leading-relaxed
                            ${isSelf 
                              ? 'bg-indigo-600 text-white rounded-tr-none' 
                              : 'bg-slate-900 border border-slate-800 rounded-tl-none'}
                          `}>
                            {!isSelf && <p className="font-semibold text-[10px] text-slate-400 mb-1">{msg.user?.name}</p>}
                            <p>{msg.content}</p>

                            {/* Message attachments */}
                            {msg.attachments && msg.attachments.map(att => (
                              <div key={att.url} className="mt-2 p-1.5 rounded bg-slate-950/30 border border-white/5 flex items-center gap-1">
                                <span className="text-[10px] truncate max-w-[120px] text-slate-400">📂 {att.name}</span>
                                <a href={att.url} target="_blank" rel="noreferrer" className="text-[9px] text-indigo-400 hover:underline">View</a>
                              </div>
                            ))}
                          </div>

                          {/* Message Reactions */}
                          <div className={`flex items-center gap-1.5 mt-1 ${isSelf ? 'justify-end' : ''}`}>
                            <button
                              onClick={() => handleChatReact(msg._id, '👍')}
                              className="text-[10px] hover:scale-110 active:scale-95 transition-transform"
                            >
                              👍 {msg.reactions?.find(r => r.emoji === '👍')?.users.length || ''}
                            </button>
                            <button
                              onClick={() => handleChatReact(msg._id, '🔥')}
                              className="text-[10px] hover:scale-110 active:scale-95 transition-transform"
                            >
                              🔥 {msg.reactions?.find(r => r.emoji === '🔥')?.users.length || ''}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>
              </div>

              {/* Chat Input panel */}
              <div className="border-t border-slate-800 pt-3 flex-shrink-0 space-y-1">
                {/* Typing indicators */}
                {activeWorkspace && typingUsers[activeWorkspace._id] && Object.keys(typingUsers[activeWorkspace._id]).length > 0 && (
                  <span className="text-[9px] text-indigo-400 italic block mb-1">
                    {Object.values(typingUsers[activeWorkspace._id]).join(', ')} typing...
                  </span>
                )}
                
                <form onSubmit={handleSendChatMessage} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Message team..."
                    value={newChatMessage}
                    onChange={handleChatInputChange}
                    className={`flex-1 px-3.5 py-2 rounded-xl text-xs focus:outline-none
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                    `}
                  />
                  
                  {/* File Upload button inside Chat input */}
                  <label className={`p-2.5 rounded-xl border flex items-center justify-center cursor-pointer hover:text-white transition-colors
                    ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'}
                  `}>
                    <input
                      type="file"
                      onChange={(e) => setChatFile(e.target.files[0])}
                      className="hidden"
                    />
                    <span className="text-[10px] font-bold">{chatFile ? '✓' : '+'}</span>
                  </label>

                  <button
                    type="submit"
                    className="p-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 shadow-md cursor-pointer flex items-center justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* C. ZENITH AI ASSISTANT PANEL */}
      <AnimatePresence>
        {isAIOpen && (
          <>
            <div onClick={() => setIsAIOpen(false)} className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50" />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className={`fixed top-0 right-0 h-screen w-96 z-50 shadow-2xl p-4 border-l flex flex-col justify-between
                ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'}
              `}
            >
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    <div>
                      <h3 className="font-bold text-sm">Zenith AI Copilot</h3>
                      <p className="text-[9px] text-slate-500 font-medium">Equipped with workspace analytics</p>
                    </div>
                  </div>
                  <button onClick={() => setIsAIOpen(false)} className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* AI Dialogue logs */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-2 text-xs leading-relaxed">
                  {aiHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border
                        ${msg.sender === 'ai' 
                          ? 'bg-slate-900/40 border-indigo-500/10 text-slate-300' 
                          : 'bg-indigo-600/10 border-indigo-500/30 text-indigo-200'}
                      `}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-wider block mb-1 text-slate-500">
                        {msg.sender === 'ai' ? '✦ AI Assistant' : '👤 You'}
                      </span>
                      <p className="whitespace-pre-line">{msg.text}</p>
                    </div>
                  ))}
                  
                  {/* Generation spinner loader */}
                  {aiGenerating && (
                    <div className="p-3 bg-slate-900/30 border border-slate-800/40 rounded-xl flex items-center gap-2">
                      <div className="w-3.5 h-3.5 rounded-full border border-indigo-500 border-t-transparent animate-spin" />
                      <span className="text-[10px] text-indigo-400 font-semibold italic">Zenith reasoning active...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick actions & AI Prompt Box */}
              <div className="border-t border-slate-800 pt-3 flex-shrink-0 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => runAIQuickAction("Analyze my active workload issues in this workspace.")}
                    className="text-[9px] font-bold text-slate-400 bg-slate-900 hover:text-indigo-400 border border-white/5 px-2 py-1 rounded hover:bg-slate-800"
                  >
                    🔍 Workload Issues
                  </button>
                  <button
                    onClick={() => runAIQuickAction("Give me a high priority summary of what I should do next.")}
                    className="text-[9px] font-bold text-slate-400 bg-slate-900 hover:text-indigo-400 border border-white/5 px-2 py-1 rounded hover:bg-slate-800"
                  >
                    ⚡ Next Priority
                  </button>
                  <button
                    onClick={() => runAIQuickAction("Summarize current workspace status.")}
                    className="text-[9px] font-bold text-slate-400 bg-slate-900 hover:text-indigo-400 border border-white/5 px-2 py-1 rounded hover:bg-slate-800"
                  >
                    📊 Workspace Status
                  </button>
                </div>

                <form onSubmit={handleSendAI} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ask AI Assistant..."
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    className={`flex-1 px-3.5 py-2.5 rounded-xl text-xs focus:outline-none
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  />
                  <button
                    type="submit"
                    className="p-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 shadow-md cursor-pointer flex items-center justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* D. CREATE PROJECT MODAL */}
      {isCreateProjectOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl relative
            ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-900'}
          `}>
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-sm">Create New Project</h3>
              <button
                onClick={() => setIsCreateProjectOpen(false)}
                className="p-1 hover:bg-slate-850 rounded-md cursor-pointer text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              {/* Name input */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Project Name</label>
                <input
                  type="text"
                  placeholder="e.g. Website Redesign, Mobile App"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                  required
                />
              </div>

              {/* Description input */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Description</label>
                <textarea
                  placeholder="What is this project about?"
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  rows={2}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none resize-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                />
              </div>

              {/* Priority select */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Priority</label>
                <select
                  value={newProjPriority}
                  onChange={(e) => setNewProjPriority(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              {/* Dates grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">Start Date</label>
                  <input
                    type="date"
                    value={newProjStartDate}
                    onChange={(e) => setNewProjStartDate(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">End Date</label>
                  <input
                    type="date"
                    value={newProjEndDate}
                    onChange={(e) => setNewProjEndDate(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  />
                </div>
              </div>

              {/* Cover Image upload */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Cover Image</label>
                <input
                  type="file"
                  onChange={(e) => setNewProjCover(e.target.files[0])}
                  className="w-full text-xs text-slate-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[10px] file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 file:cursor-pointer cursor-pointer"
                />
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={creatingProject}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {creatingProject ? 'Creating Project...' : 'Create Project'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SidebarLayout;
