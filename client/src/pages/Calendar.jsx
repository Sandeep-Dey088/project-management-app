import React, { useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTheme } from '../context/ThemeContext';
import { ChevronLeft, ChevronRight, Inbox, Trello } from 'lucide-react';
import TaskDrawer from './TaskDrawer';
import { AnimatePresence } from 'framer-motion';

const Calendar = () => {
  const { tasks } = useWorkspace();
  const { isDark } = useTheme();

  // Selected date pointers
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  // Month navigation helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Get total days in month & starting day offset
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Compile calendar day cells
  const calendarCells = [];
  
  // Pad offset days from previous month
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }

  // Populate days of month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarCells.push(day);
  }

  // Weekdays names
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="p-6 md:p-8 flex flex-col h-full min-h-0 select-none">
      
      {/* Calendar Header with Navigation controls */}
      <div className="flex items-center justify-between mb-6 flex-shrink-0">
        <div>
          <h2 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
            Task Calendar
          </h2>
          <p className="text-slate-400 text-xs mt-1 font-medium">
            Schedule deliverables and monitor deadlines.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            className={`p-2.5 rounded-xl border hover:text-white cursor-pointer transition-colors
              ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'}
            `}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold w-32 text-center uppercase tracking-wide">
            {monthNames[month]} {year}
          </span>
          <button
            onClick={handleNextMonth}
            className={`p-2.5 rounded-xl border hover:text-white cursor-pointer transition-colors
              ${isDark ? 'bg-slate-900/40 border-white/5 text-slate-400 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'}
            `}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Monthly Calendar Grid Sheet */}
      <div className={`flex-1 grid grid-cols-7 border rounded-2xl overflow-hidden backdrop-blur-xl min-h-[500px]
        ${isDark ? 'bg-slate-900/10 border-white/5' : 'bg-white border-slate-200'}
      `}>
        {/* Weekday Titles */}
        {weekdays.map((day) => (
          <div
            key={day}
            className={`py-3 text-center text-[10px] font-bold uppercase tracking-wider border-b
              ${isDark ? 'border-white/5 bg-slate-950/40 text-slate-500' : 'border-slate-200 bg-slate-50 text-slate-500'}
            `}
          >
            {day}
          </div>
        ))}

        {/* Calendar Day boxes */}
        {calendarCells.map((day, idx) => {
          if (day === null) {
            return (
              <div
                key={`empty-${idx}`}
                className={`border-b border-r min-h-[90px]
                  ${isDark ? 'border-white/5' : 'border-slate-200'}
                `}
              />
            );
          }

          // Filter tasks due on this day
          const dayDateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayTasks = tasks.filter((t) => {
            if (!t.dueDate) return false;
            return t.dueDate.startsWith(dayDateString) && t.status !== 'done';
          });

          const isToday = new Date().toDateString() === new Date(year, month, day).toDateString();

          return (
            <div
              key={`day-${day}`}
              className={`border-b border-r p-2 min-h-[90px] flex flex-col gap-1.5 transition-colors overflow-hidden
                ${isDark ? 'border-white/5 hover:bg-slate-900/20' : 'border-slate-200 hover:bg-slate-50'}
              `}
            >
              {/* Day numeric label */}
              <div className="flex justify-between items-center mb-1">
                <span className={`text-[10px] font-bold w-5.5 h-5.5 rounded-full flex items-center justify-center
                  ${isToday 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : isDark ? 'text-slate-500' : 'text-slate-400'}
                `}>
                  {day}
                </span>
                {dayTasks.length > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                )}
              </div>

              {/* Day Task lists */}
              <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
                {dayTasks.slice(0, 3).map((task) => (
                  <button
                    key={task._id}
                    onClick={() => setSelectedTaskId(task._id)}
                    className={`w-full text-left px-1.5 py-0.5 rounded text-[9px] font-semibold truncate block cursor-pointer transition-transform hover:translate-x-0.5
                      ${task.priority === 'urgent' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/10' : ''}
                      ${task.priority === 'high' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10' : ''}
                      ${task.priority === 'medium' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10' : ''}
                      ${task.priority === 'low' ? 'bg-slate-800 text-slate-400 border border-white/5' : ''}
                    `}
                    title={task.title}
                  >
                    {task.title}
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <span className="text-[8px] font-bold text-slate-500 italic block pl-1">
                    + {dayTasks.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Task detail slide-over Drawer */}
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

export default Calendar;
