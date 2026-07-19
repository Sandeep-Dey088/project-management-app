import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import api from '../services/api';

import {
  DndContext,
  useSensor,
  useSensors,
  PointerSensor,
  closestCorners
} from '@dnd-kit/core';

import {
  Plus,
  Search,
  Filter,
  Users,
  CheckSquare,
  Paperclip,
  Calendar,
  Sparkles,
  Inbox,
  AlertCircle
} from 'lucide-react';

import TaskDrawer from './TaskDrawer';
import { AnimatePresence } from 'framer-motion';

const COLUMNS = [
  { id: 'backlog', title: 'Backlog', color: 'border-slate-800 text-slate-500' },
  { id: 'todo', title: 'To Do', color: 'border-indigo-500/20 text-indigo-400' },
  { id: 'in_progress', title: 'In Progress', color: 'border-amber-500/20 text-amber-400' },
  { id: 'in_review', title: 'In Review', color: 'border-sky-500/20 text-sky-400' },
  { id: 'done', title: 'Done', color: 'border-emerald-500/20 text-emerald-400' },
];

const Board = () => {
  const { user } = useAuth();
  const { activeWorkspace, projects, tasks, setTasks } = useWorkspace();
  const { isDark } = useTheme();
  const { showSuccess, showError } = useNotification();
  const location = useLocation();

  // Kanban and Filters State
  const [selectedProjectId, setSelectedProjectId] = useState(location.state?.projectId || 'all');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  
  // Modal creation states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  const [newAssignees, setNewAssignees] = useState([]);
  const [newPriority, setNewPriority] = useState('medium');
  const [newStatus, setNewStatus] = useState('todo');
  const [newDueDate, setNewDueDate] = useState('');

  // AI Suggestion State
  const [aiSuggesting, setAiSuggesting] = useState(false);

  // Sync state if navigation location.state changes
  useEffect(() => {
    if (location.state?.projectId) {
      setSelectedProjectId(location.state.projectId);
    }
  }, [location.state]);

  // Set default project ID once loaded / changed
  useEffect(() => {
    if (projects.length > 0) {
      if (!newProjectId || !projects.some(p => p._id === newProjectId)) {
        setNewProjectId(projects[0]._id);
      }
    } else {
      setNewProjectId('');
    }
  }, [projects, newProjectId]);

  // Filters application
  const filteredTasks = tasks.filter(task => {
    const matchProject = selectedProjectId === 'all' || task.project === selectedProjectId;
    const matchAssignee = selectedAssigneeId === 'all' || task.assignees.some(a => a._id === selectedAssigneeId);
    const matchPriority = selectedPriority === 'all' || task.priority === selectedPriority;
    const matchSearch = !searchQuery || task.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchProject && matchAssignee && matchPriority && matchSearch;
  });

  // dnd-kit sensors config
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Requires moving 8px before dragging starts to allow normal clicks
      },
    })
  );

  // Handle Drag Over / Drop Kanban cards
  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id;
    const overId = over.id; // Could be column ID or another task card ID

    // Find dropped column status
    let targetStatus = overId;
    if (!['backlog', 'todo', 'in_progress', 'in_review', 'done'].includes(overId)) {
      // If dropped over a card, find that card's status column
      const targetCard = tasks.find(t => t._id === overId);
      if (targetCard) {
        targetStatus = targetCard.status;
      }
    }

    const task = tasks.find(t => t._id === taskId);
    if (!task) return;

    // Filter tasks currently in the target column
    const columnTasks = tasks
      .filter(t => t.status === targetStatus && t._id !== taskId)
      .sort((a, b) => a.position - b.position);

    // Calculate new position
    let newPosition = 1000;
    if (columnTasks.length > 0) {
      // Dropping over cards: append to end for simplicity or insert
      const lastTask = columnTasks[columnTasks.length - 1];
      newPosition = lastTask.position + 1000;
    }

    try {
      // Optimistic update locally
      task.status = targetStatus;
      task.position = newPosition;

      await api.put(`/tasks/${taskId}/position`, {
        status: targetStatus,
        position: newPosition,
      });
    } catch (err) {
      showError('Failed to move task');
    }
  };

  // Submit new task details
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (!newProjectId) {
      showError('Please select a project first.');
      return;
    }

    try {
      const res = await api.post('/tasks', {
        title: newTitle,
        projectId: newProjectId,
        workspaceId: activeWorkspace._id,
        status: newStatus,
        priority: newPriority,
        dueDate: newDueDate || null,
        assignees: newAssignees,
      });

      if (res.data.success) {
        showSuccess('Task created successfully!');
        if (res.data.task) {
          setTasks(prev => {
            if (prev.some(t => t._id === res.data.task._id)) return prev;
            return [...prev, res.data.task];
          });
        }
        setIsCreateOpen(false);
        setNewTitle('');
        setNewAssignees([]);
        setNewDueDate('');
      }
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to create task');
    }
  };

  // AI Suggest Priority using title
  const handleAISuggestPriority = async () => {
    if (!newTitle.trim()) {
      showError('Please enter a task title first');
      return;
    }
    setAiSuggesting(true);
    try {
      const res = await api.post('/ai/suggest-priority', {
        title: newTitle,
      });
      if (res.data.success && res.data.suggestion) {
        setNewPriority(res.data.suggestion.priority);
        showSuccess(`AI Suggested Priority: ${res.data.suggestion.priority} (${res.data.suggestion.reasoning})`);
      }
    } catch (err) {
      showError('AI Priority suggestion failed');
    } finally {
      setAiSuggesting(false);
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 select-none">
      
      {/* Search & Filters Controls header */}
      <div className={`p-4 md:p-6 border-b flex flex-wrap items-center justify-between gap-4 flex-shrink-0
        ${isDark ? 'bg-slate-900/10 border-white/5' : 'bg-white border-slate-200'}
      `}>
        <div className="flex flex-wrap items-center gap-3">
          {/* Project filter */}
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none border cursor-pointer
              ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
            `}
          >
            <option value="all">📂 All Projects</option>
            {projects.map(p => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>

          {/* Priority filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none border cursor-pointer
              ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
            `}
          >
            <option value="all">⚡ All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          {/* Search box filter */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Filter tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none border w-48
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
              `}
            />
          </div>
        </div>

        {/* Task Creation Modal trigger */}
        <button
          onClick={() => {
            if (projects.length === 0) {
              showError('You must create a project first before creating a task.');
              return;
            }
            if (selectedProjectId !== 'all') {
              setNewProjectId(selectedProjectId);
            } else if (projects.length > 0 && (!newProjectId || !projects.some(p => p._id === newProjectId))) {
              setNewProjectId(projects[0]._id);
            }
            setIsCreateOpen(true);
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-500/10 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Task
        </button>
      </div>

      {/* ================================================== */}
      {/* 2. DRAG AND DROP KANBAN BOARD CONTAINER GRID */}
      {/* ================================================== */}
      <div className="flex-1 overflow-x-auto p-4 md:p-6 select-text">
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-4.5 h-full items-start min-w-[1000px]">
            {COLUMNS.map((column) => {
              const columnTasks = filteredTasks.filter(t => t.status === column.id);
              
              // Custom Droppable Column Wrapper
              return (
                <div
                  key={column.id}
                  id={column.id}
                  className={`w-64 flex flex-col h-full rounded-2xl p-3 border flex-shrink-0
                    ${isDark ? 'bg-slate-900/15 border-white/5' : 'bg-slate-100 border-slate-200'}
                  `}
                >
                  {/* Column Title header */}
                  <div className="flex items-center justify-between mb-3.5 px-1.5 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full border-2 ${column.color}`} />
                      <h4 className="text-xs font-bold text-slate-400 tracking-wide uppercase">{column.title}</h4>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-800/30 border border-white/5 px-2 py-0.5 rounded-full">
                      {columnTasks.length}
                    </span>
                  </div>

                  {/* Tasks Cards Stream (Droppable area) */}
                  <div
                    id={column.id}
                    className="flex-1 overflow-y-auto space-y-3 min-h-[400px] select-none"
                    onDragOver={(e) => e.preventDefault()}
                  >
                    {columnTasks.length === 0 ? (
                      <div className="border border-dashed border-slate-800/40 rounded-xl p-6 text-center text-slate-500 text-[10px] select-none pointer-events-none mt-2">
                        No Tasks
                      </div>
                    ) : (
                      columnTasks.map((task) => {
                        // Pointer elements for Draggable card item
                        const subtaskCompletedCount = task.subtasks?.filter(s => s.isCompleted).length || 0;
                        const subtaskTotalCount = task.subtasks?.length || 0;

                        return (
                          <div
                            key={task._id}
                            onClick={() => setSelectedTaskId(task._id)}
                            className={`p-4 rounded-xl border flex flex-col gap-2 cursor-grab active:cursor-grabbing transition-all
                              ${isDark 
                                ? 'bg-slate-950/70 border-white/5 hover:border-indigo-500/30' 
                                : 'bg-white border-slate-200 hover:border-indigo-500/20 shadow-sm'}
                            `}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', task._id);
                              active.id = task._id;
                            }}
                          >
                            {/* Card priority badge */}
                            <div className="flex items-center justify-between">
                              <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border
                                ${task.priority === 'urgent' ? 'bg-rose-500/5 text-rose-400 border-rose-500/20' : ''}
                                ${task.priority === 'high' ? 'bg-amber-500/5 text-amber-400 border-amber-500/20' : ''}
                                ${task.priority === 'medium' ? 'bg-indigo-500/5 text-indigo-400 border-indigo-500/20' : ''}
                                ${task.priority === 'low' ? 'bg-slate-500/5 text-slate-400 border-slate-500/20' : ''}
                              `}>
                                {task.priority}
                              </span>

                              {/* Member Avatar */}
                              <div className="flex -space-x-1.5 overflow-hidden">
                                {task.assignees?.map(assignee => (
                                  <img
                                    key={assignee._id}
                                    src={assignee.avatar || '/placeholder.png'}
                                    alt="avatar"
                                    className="w-5.5 h-5.5 rounded-full object-cover border border-slate-950"
                                    title={assignee.name}
                                  />
                                ))}
                              </div>
                            </div>

                            {/* Card title */}
                            <p className="text-xs font-semibold text-slate-200 leading-snug break-words">
                              {task.title}
                            </p>

                            {/* Card checklists/subtasks icons */}
                            <div className="flex items-center gap-3 mt-1.5 text-[9px] text-slate-500 font-bold flex-wrap">
                              {subtaskTotalCount > 0 && (
                                <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-white/5">
                                  <CheckSquare className="w-3 h-3 text-slate-400" />
                                  <span>{subtaskCompletedCount}/{subtaskTotalCount}</span>
                                </div>
                              )}
                              {task.attachments?.length > 0 && (
                                <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-white/5">
                                  <Paperclip className="w-3 h-3 text-slate-400" />
                                  <span>{task.attachments.length}</span>
                                </div>
                              )}
                              {task.dueDate && (
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border
                                  ${new Date(task.dueDate) < new Date() && task.status !== 'done'
                                    ? 'bg-rose-500/5 text-rose-400 border-rose-500/20'
                                    : 'bg-slate-900 border-white/5'}
                                `}>
                                  <Calendar className="w-3 h-3" />
                                  <span>{new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </DndContext>
      </div>

      {/* ================================================== */}
      {/* 3. MODALS AND DETAILS DRAWERS */}
      {/* ================================================== */}

      {/* A. TASK CREATION MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl relative
            ${isDark ? 'bg-slate-950 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-900'}
          `}>
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-sm">Create New Task</h3>
              <button onClick={() => setIsCreateOpen(false)} className="p-1 hover:bg-slate-800 rounded text-slate-500 hover:text-white cursor-pointer">
                <Plus className="w-4 h-4 rotate-45" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              {/* Title input */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-semibold text-slate-400">Task Title</label>
                  <button
                    type="button"
                    onClick={handleAISuggestPriority}
                    disabled={aiSuggesting}
                    className="text-[9px] font-bold text-indigo-400 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    AI Suggest Priority
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="What needs to be done?"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                  required
                />
              </div>

              {/* Project selector */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Associated Project</label>
                <select
                  value={newProjectId}
                  onChange={(e) => setNewProjectId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                  required
                >
                  {projects.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Priority & Status columns */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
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

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400">Initial Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                      ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                    `}
                  >
                    <option value="backlog">Backlog</option>
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                  </select>
                </div>
              </div>

              {/* Due Date field */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Due Date</label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none cursor-pointer
                    ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-950'}
                  `}
                />
              </div>

              {/* Submit button */}
              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-1.5"
              >
                Create Ticket
              </button>
            </form>
          </div>
        </div>
      )}

      {/* B. SLIDE-OVER DETAIL PANEL */}
      <AnimatePresence>
        {selectedTaskId && (
          <TaskDrawer
            taskId={selectedTaskId}
            onClose={() => setSelectedTaskId(null)}
          />
        )}
      </AnimatePresence>

    </div>
  );
};

export default Board;
