import React, { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

import {
  Users,
  Settings as SettingsIcon,
  Activity,
  UserCheck,
  UserMinus,
  Search,
  FolderLock,
  Layers,
  Inbox
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const AdminDashboard = () => {
  const { isDark } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [activeSubTab, setActiveSubTab] = useState('stats');

  // Stats aggregate state
  const [stats, setStats] = useState(null);
  
  // Users state
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  
  // Workspaces state
  const [workspaces, setWorkspaces] = useState([]);
  
  // Audit Logs state
  const [logs, setLogs] = useState([]);

  const [loading, setLoading] = useState(true);

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      if (activeSubTab === 'stats') {
        const res = await api.get('/admin/stats');
        if (res.data.success) setStats(res.data.stats);
      } else if (activeSubTab === 'users') {
        const res = await api.get(`/admin/users?search=${userSearch}`);
        if (res.data.success) setUsers(res.data.users);
      } else if (activeSubTab === 'workspaces') {
        const res = await api.get('/admin/workspaces');
        if (res.data.success) setWorkspaces(res.data.workspaces);
      } else if (activeSubTab === 'logs') {
        const res = await api.get('/admin/logs');
        if (res.data.success) setLogs(res.data.logs);
      }
    } catch (err) {
      showError('Failed to retrieve admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [activeSubTab, userSearch]);

  // Handle User status suspension toggles
  const handleToggleStatus = async (userId, currentStatus) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    if (!window.confirm(`Are you sure you want to change user status to ${nextStatus}?`)) return;

    try {
      const res = await api.put(`/admin/users/${userId}/status`, { status: nextStatus });
      if (res.data.success) {
        showSuccess(`User status changed to ${nextStatus}`);
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, status: nextStatus } : u));
      }
    } catch (err) {
      showError('Failed to alter user status');
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 select-text">
      
      {/* Admin Title Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-rose-400 via-rose-300 to-indigo-400 bg-clip-text text-transparent">
          Admin Control Center
        </h2>
        <p className="text-slate-400 text-xs mt-1 font-medium">
          System-wide diagnostic console and user registries.
        </p>
      </div>

      {/* Sub Tabs bar */}
      <div className="flex gap-2.5 overflow-x-auto pb-1.5 flex-shrink-0">
        <button
          onClick={() => setActiveSubTab('stats')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors
            ${activeSubTab === 'stats' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 bg-slate-900/20 hover:bg-slate-900/40 border border-white/5'}
          `}
        >
          📈 System Diagnostics
        </button>

        <button
          onClick={() => setActiveSubTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors
            ${activeSubTab === 'users' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 bg-slate-900/20 hover:bg-slate-900/40 border border-white/5'}
          `}
        >
          👤 User Directory
        </button>

        <button
          onClick={() => setActiveSubTab('workspaces')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors
            ${activeSubTab === 'workspaces' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 bg-slate-900/20 hover:bg-slate-900/40 border border-white/5'}
          `}
        >
          👥 Workspaces Registry
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors
            ${activeSubTab === 'logs' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 bg-slate-900/20 hover:bg-slate-900/40 border border-white/5'}
          `}
        >
          📋 Operations Audit
        </button>
      </div>

      {loading && (
        <div className="h-60 bg-slate-900/10 border border-white/5 rounded-2xl flex items-center justify-center animate-pulse">
          <div className="w-8 h-8 rounded-full border border-indigo-500 border-t-transparent animate-spin" />
        </div>
      )}

      {!loading && (
        <>
          {/* A. SYSTEM DIAGNOSTICS STATS VIEW */}
          {activeSubTab === 'stats' && stats && (
            <div className="space-y-6">
              {/* Stats KPI grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}`}>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Registered Accounts</span>
                  <p className="text-xl font-bold mt-1">{stats.totalUsers} ({stats.activeUsers} active)</p>
                </div>
                <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}`}>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Suspended Users</span>
                  <p className="text-xl font-bold mt-1">{stats.suspendedUsers} accounts</p>
                </div>
                <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}`}>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Total Workspaces</span>
                  <p className="text-xl font-bold mt-1">{stats.totalWorkspaces} organizations</p>
                </div>
                <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}`}>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Global Deliverables</span>
                  <p className="text-xl font-bold mt-1">{stats.totalTasks} cards</p>
                </div>
              </div>

              {/* Task statuses distribution block */}
              <div className={`p-5 rounded-2xl border backdrop-blur-md
                ${isDark ? 'bg-slate-900/10 border-white/5' : 'bg-white border-slate-200'}
              `}>
                <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase mb-4">Task Deliverables Matrix</h3>
                <div className="h-64 text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[
                      { name: 'To Do', value: stats.taskDistribution.todo },
                      { name: 'In Progress', value: stats.taskDistribution.inProgress },
                      { name: 'Completed', value: stats.taskDistribution.completed },
                    ]} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)"} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? '#0f172a' : '#ffffff',
                          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                          borderRadius: '0.75rem',
                          color: isDark ? '#f8fafc' : '#0f172a',
                        }}
                      />
                      <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* B. USER DIRECTORY */}
          {activeSubTab === 'users' && (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search user email or name..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                  `}
                />
              </div>

              <div className="space-y-3">
                {users.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-10">No users found.</p>
                ) : (
                  users.map((item) => (
                    <div key={item._id} className="flex items-center justify-between p-3.5 rounded-xl border border-white/5 bg-slate-950/20 text-xs">
                      <div className="flex items-center gap-3">
                        {item.avatar ? (
                          <img src={item.avatar} alt="avatar" className="w-8 h-8 rounded-lg object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center font-bold uppercase">
                            {item.name.substring(0, 1)}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-200">{item.name}</p>
                          <span className="text-[10px] text-slate-500">{item.email}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 font-semibold">
                        <span className={`text-[10px] px-2 py-0.5 rounded border uppercase
                          ${item.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'}
                        `}>
                          {item.status}
                        </span>

                        <button
                          onClick={() => handleToggleStatus(item._id, item.status)}
                          className={`px-3 py-1.5 rounded-lg border text-[10px] cursor-pointer flex items-center gap-1
                            ${item.status === 'active' 
                              ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/20' 
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20'}
                          `}
                        >
                          {item.status === 'active' ? (
                            <>
                              <UserMinus className="w-3.5 h-3.5" /> Suspend
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Activate
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* C. WORKSPACES REGISTRY */}
          {activeSubTab === 'workspaces' && (
            <div className="space-y-3">
              {workspaces.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">No workspaces registered.</p>
              ) : (
                workspaces.map((ws) => (
                  <div key={ws._id} className="p-4.5 rounded-xl border border-white/5 bg-slate-950/20 text-xs space-y-2">
                    <div className="flex justify-between items-center">
                      <h4 className="font-bold text-slate-200 text-sm">{ws.name}</h4>
                      <span className="text-[10px] text-slate-500 bg-slate-900 border border-white/5 px-2 py-0.5 rounded-full font-semibold">
                        slug: {ws.slug}
                      </span>
                    </div>
                    <p className="text-slate-400">{ws.description || 'No description provided.'}</p>
                    <div className="flex gap-4 pt-1.5 border-t border-slate-900 text-[10px] font-bold text-slate-500">
                      <span>Owner: <strong className="text-slate-300 font-semibold">{ws.owner?.name}</strong></span>
                      <span>Members: <strong className="text-slate-300 font-semibold">{ws.membersCount}</strong></span>
                      <span>Projects: <strong className="text-slate-300 font-semibold">{ws.projectsCount}</strong></span>
                      <span>Tasks: <strong className="text-slate-300 font-semibold">{ws.tasksCount}</strong></span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* D. OPERATIONS AUDIT LOGS */}
          {activeSubTab === 'logs' && (
            <div className="space-y-4 pr-1">
              {logs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">No global activities logged.</p>
              ) : (
                logs.map((log) => (
                  <div key={log._id} className="p-3.5 rounded-xl border border-white/5 bg-slate-950/20 text-xs flex gap-3 items-start leading-relaxed">
                    <div className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold flex-shrink-0 mt-0.5 uppercase">
                      {log.user?.name.substring(0, 1)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-300">
                        <strong className="text-slate-100 font-semibold">{log.user?.name || 'System Account'}</strong>{' '}
                        {log.action} {log.entityType}{' '}
                        <strong className="text-indigo-400 font-medium truncate inline-block max-w-[120px] align-bottom">
                          {log.details?.title || log.details?.name || ''}
                        </strong>{' '}
                        in workspace <strong className="text-slate-100 font-semibold">{log.workspace?.name}</strong>
                      </p>
                      <span className="text-[9px] text-slate-500 block mt-1 font-semibold">
                        {new Date(log.createdAt).toLocaleDateString()} at {new Date(log.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

    </div>
  );
};

export default AdminDashboard;
