import React, { useEffect, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

import {
  FolderKanban,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Users,
  Activity,
  ArrowRight,
  TrendingUp,
  Inbox
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from 'recharts';

const Dashboard = () => {
  const { activeWorkspace } = useWorkspace();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    if (!activeWorkspace) return;
    try {
      setLoading(true);
      const res = await api.get(`/dashboard/${activeWorkspace._id}`);
      if (res.data.success) {
        setDashboardData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [activeWorkspace]);

  if (loading || !activeWorkspace) {
    return (
      <div className="p-8 space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-slate-800 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(idx => (
            <div key={idx} className="h-28 bg-slate-900 border border-white/5 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 lg:col-span-2 bg-slate-900 border border-white/5 rounded-2xl" />
          <div className="h-80 bg-slate-900 border border-white/5 rounded-2xl" />
        </div>
      </div>
    );
  }

  const { summary, upcomingDeadlines, activeProjects, recentActivity, productivityChart, teamWorkload } = dashboardData || {
    summary: { activeProjects: 0, assignedTasks: 0, completedTasks: 0, overdueTasks: 0 },
    upcomingDeadlines: [],
    activeProjects: [],
    recentActivity: [],
    productivityChart: [],
    teamWorkload: []
  };

  const overviewCards = [
    { label: 'Active Projects', value: summary.activeProjects, icon: FolderKanban, color: 'text-indigo-400', bg: 'bg-indigo-500/10 border-indigo-500/10' },
    { label: 'My Incomplete Tasks', value: summary.assignedTasks, icon: Inbox, color: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/10' },
    { label: 'Overdue Items', value: summary.overdueTasks, icon: AlertTriangle, color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/10' },
    { label: 'Completed Tasks', value: summary.completedTasks, icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/10' },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6">
      
      {/* Dashboard Greetings header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
            Workspace Overview
          </h2>
          <p className="text-slate-400 text-xs mt-1 font-medium">
            Here is the progress report for {activeWorkspace.name} this week.
          </p>
        </div>
      </div>

      {/* 1. Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {overviewCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`p-5 rounded-2xl border transition-all duration-300 backdrop-blur-md flex items-center justify-between
                ${isDark ? 'bg-slate-900/40 border-white/5 shadow-xl hover:bg-slate-900/60' : 'bg-white border-slate-200 shadow-sm hover:shadow-md'}
              `}
            >
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{card.label}</span>
                <p className="text-2xl font-bold">{card.value}</p>
              </div>
              <div className={`p-3 rounded-xl border ${card.bg} ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Charts & Analytics Grid Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Productivity Recharts Area */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md lg:col-span-2 flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Workspace Velocity</h3>
            </div>
            <span className="text-[9px] font-semibold text-slate-500 bg-slate-800/30 px-2 py-0.5 rounded border border-white/5">Last 7 Days</span>
          </div>

          <div className="h-64 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={productivityChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)"} />
                <XAxis dataKey="day" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDark ? '#0f172a' : '#ffffff', 
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                    borderRadius: '0.75rem',
                    color: isDark ? '#f8fafc' : '#0f172a'
                  }} 
                />
                <Legend iconSize={8} iconType="circle" />
                <Area name="Completed Tasks" type="monotone" dataKey="completed" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" />
                <Area name="Created Tasks" type="monotone" dataKey="created" stroke="#38bdf8" strokeWidth={2} fillOpacity={1} fill="url(#colorCreated)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Deadlines list */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div>
            <div className="flex items-center gap-2 border-b border-slate-800/20 pb-3 mb-3">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">My Deadlines</h3>
            </div>
            
            <div className="space-y-3 overflow-y-auto max-h-[17rem]">
              {upcomingDeadlines.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <Inbox className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-500">No deadlines in the next 14 days!</p>
                </div>
              ) : (
                upcomingDeadlines.map((task) => (
                  <div
                    key={task._id}
                    className="p-3 rounded-xl border border-white/5 hover:border-indigo-500/20 bg-slate-950/20 flex flex-col gap-1 transition-all"
                  >
                    <span className="text-[10px] font-semibold text-indigo-400">{task.project?.name}</span>
                    <p className="text-xs font-medium text-slate-200 truncate">{task.title}</p>
                    <div className="flex justify-between items-center mt-1 text-[9px] text-slate-500 font-semibold">
                      <span className="text-rose-400 bg-rose-500/5 px-1.5 py-0.5 rounded border border-rose-500/10">
                        Due: {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                      <span className="uppercase text-slate-400">{task.priority} Priority</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>

      {/* 3. Bottom Row (Active Projects / Team Workload / Audit Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Active Projects Tracker */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div>
            <div className="flex items-center justify-between border-b border-slate-800/20 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Active Projects</h3>
              </div>
              <ArrowRight 
                className="w-4 h-4 text-slate-500 cursor-pointer hover:text-indigo-400 transition-colors" 
                onClick={() => navigate('/board')}
              />
            </div>

            <div className="space-y-4">
              {activeProjects.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">No active projects created.</p>
              ) : (
                activeProjects.map((proj) => (
                  <div 
                    key={proj._id} 
                    className="space-y-1.5 cursor-pointer hover:bg-indigo-500/5 p-2 rounded-xl border border-transparent hover:border-indigo-500/10 transition-all"
                    onClick={() => navigate('/board', { state: { projectId: proj._id } })}
                  >
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-200 truncate max-w-[150px]">{proj.name}</span>
                      <span className="text-indigo-400 font-semibold text-[10px]">{proj.progress}%</span>
                    </div>
                    {/* Visual Progress bar */}
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden border border-white/5">
                      <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${proj.progress}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Team Workload chart */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div>
            <div className="flex items-center gap-2 border-b border-slate-800/20 pb-3 mb-3">
              <Users className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Team Workload</h3>
            </div>

            <div className="space-y-3.5 max-h-[14rem] overflow-y-auto pr-1">
              {teamWorkload.map((member, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {member.user.avatar ? (
                      <img src={member.user.avatar} alt="avatar" className="w-7.5 h-7.5 rounded-lg object-cover" />
                    ) : (
                      <div className="w-7.5 h-7.5 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs uppercase flex-shrink-0">
                        {member.user.name.substring(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate leading-none mb-1">{member.user.name}</p>
                      <span className="text-[9px] text-slate-500 leading-none">{member.role}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0 text-[10px] font-bold">
                    <span className="bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/10">
                      {member.activeTasks} Active
                    </span>
                    <span className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/10">
                      {member.completedTasks} Done
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Activity Timeline Feed */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div>
            <div className="flex items-center gap-2 border-b border-slate-800/20 pb-3 mb-3">
              <Activity className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Recent Activity</h3>
            </div>

            <div className="space-y-3.5 max-h-[14rem] overflow-y-auto timeline-scroll pr-1">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">No recent activity logs.</p>
              ) : (
                recentActivity.map((log) => (
                  <div key={log._id} className="flex gap-2.5 items-start text-[11px] leading-relaxed">
                    <div className="w-5.5 h-5.5 rounded bg-slate-800 flex items-center justify-center font-bold text-[9px] uppercase text-indigo-400 mt-0.5 flex-shrink-0">
                      {log.user?.name.substring(0, 1)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-300">
                        <strong className="text-slate-100 font-semibold">{log.user?.name || 'Someone'}</strong>{' '}
                        {log.action} {log.entityType}{' '}
                        <strong className="text-indigo-400 font-medium truncate inline-block max-w-[120px] align-bottom">
                          {log.details?.title || log.details?.name || ''}
                        </strong>
                      </p>
                      <span className="text-[9px] text-slate-500">
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};

export default Dashboard;
