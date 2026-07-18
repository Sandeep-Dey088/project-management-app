import React from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTheme } from '../context/ThemeContext';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

import {
  TrendingUp,
  Inbox,
  Award,
  Layers,
  FolderOpen
} from 'lucide-react';

const COLORS = ['#6366f1', '#38bdf8', '#fbbf24', '#f87171', '#34d399'];

const Analytics = () => {
  const { tasks, projects } = useWorkspace();
  const { isDark } = useTheme();

  // 1. Task distribution by Status
  const statusCounts = { backlog: 0, todo: 0, in_progress: 0, in_review: 0, done: 0 };
  tasks.forEach((t) => {
    if (statusCounts[t.status] !== undefined) {
      statusCounts[t.status]++;
    }
  });

  const statusChartData = [
    { name: 'Backlog', value: statusCounts.backlog },
    { name: 'To Do', value: statusCounts.todo },
    { name: 'In Progress', value: statusCounts.in_progress },
    { name: 'In Review', value: statusCounts.in_review },
    { name: 'Done', value: statusCounts.done },
  ];

  // 2. Task distribution by Priority
  const priorityCounts = { low: 0, medium: 0, high: 0, urgent: 0 };
  tasks.forEach((t) => {
    if (priorityCounts[t.priority] !== undefined) {
      priorityCounts[t.priority]++;
    }
  });

  const priorityChartData = [
    { name: 'Low', count: priorityCounts.low, fill: '#64748b' },
    { name: 'Medium', count: priorityCounts.medium, fill: '#6366f1' },
    { name: 'High', count: priorityCounts.high, fill: '#fbbf24' },
    { name: 'Urgent', count: priorityCounts.urgent, fill: '#f87171' },
  ];

  // 3. Project Progress comparison
  const projectChartData = projects.map((p) => {
    const pTasks = tasks.filter((t) => t.project === p._id);
    const completed = pTasks.filter((t) => t.status === 'done').length;
    return {
      name: p.name,
      total: pTasks.length,
      completed: completed,
    };
  });

  // Aggregated workload statistics
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.status === 'done').length;
  const activeTasksCount = totalTasksCount - completedTasksCount;
  const completionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return (
    <div className="p-6 md:p-8 space-y-6 select-none">
      
      {/* Analytics Page Title */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
          Productivity Analytics
        </h2>
        <p className="text-slate-400 text-xs mt-1 font-medium">
          Workspace distribution diagnostics and milestones velocity logs.
        </p>
      </div>

      {/* Overview Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5">
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex items-center gap-4
          ${isDark ? 'bg-slate-900/40 border-white/5 shadow-xl' : 'bg-white border-slate-200 shadow-sm'}
        `}>
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/10">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Tasks Logged</span>
            <p className="text-xl font-bold mt-0.5">{totalTasksCount}</p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl border backdrop-blur-md flex items-center gap-4
          ${isDark ? 'bg-slate-900/40 border-white/5 shadow-xl' : 'bg-white border-slate-200 shadow-sm'}
        `}>
          <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/10">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Incomplete Tasks</span>
            <p className="text-xl font-bold mt-0.5">{activeTasksCount}</p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl border backdrop-blur-md flex items-center gap-4
          ${isDark ? 'bg-slate-900/40 border-white/5 shadow-xl' : 'bg-white border-slate-200 shadow-sm'}
        `}>
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/10">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Overall Completion Rate</span>
            <p className="text-xl font-bold mt-0.5">{completionRate}%</p>
          </div>
        </div>
      </div>

      {/* Comparative Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Project Comparison Bar chart */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div className="flex items-center gap-2 mb-4 border-b border-slate-800/20 pb-3">
            <FolderOpen className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Project Completions</h3>
          </div>

          <div className="h-64 w-full text-xs">
            {projectChartData.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-20">Create projects and tasks to populate comparisons.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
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
                  <Legend iconSize={8} iconType="circle" />
                  <Bar name="Total Tasks" dataKey="total" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar name="Completed Tasks" dataKey="completed" fill="#34d399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Task Priorities distribution */}
        <div className={`p-5 rounded-2xl border backdrop-blur-md flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div className="flex items-center gap-2 mb-4 border-b border-slate-800/20 pb-3">
            <TrendingUp className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Priority Balance</h3>
          </div>

          <div className="h-64 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityChartData} layout="vertical" margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.03)"} />
                <XAxis type="number" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                    borderRadius: '0.75rem',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {priorityChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Task status split pie chart row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className={`p-5 rounded-2xl border backdrop-blur-md lg:col-span-3 flex flex-col justify-between
          ${isDark ? 'bg-slate-900/20 border-white/5' : 'bg-white border-slate-200'}
        `}>
          <div className="flex items-center gap-2 mb-4 border-b border-slate-800/20 pb-3">
            <Layers className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-bold text-slate-400 tracking-wide uppercase">Workflow Status Split</h3>
          </div>

          <div className="h-64 w-full flex items-center justify-center">
            {totalTasksCount === 0 ? (
              <p className="text-xs text-slate-500">Create tasks to populate statuses.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData.filter(d => d.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                      borderRadius: '0.75rem',
                      color: isDark ? '#f8fafc' : '#0f172a',
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconSize={8} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

export default Analytics;
