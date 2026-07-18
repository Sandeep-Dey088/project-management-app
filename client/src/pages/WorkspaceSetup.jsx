import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTheme } from '../context/ThemeContext';
import { Loader2 } from 'lucide-react';

const workspaceSchema = z.object({
  name: z.string().min(2, 'Workspace name must be at least 2 characters').max(50),
  description: z.string().max(200).optional(),
});

const WorkspaceSetup = () => {
  const { createWorkspace } = useWorkspace();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(workspaceSchema),
  });

  const onSubmit = async (data) => {
    setSubmitting(true);
    const workspace = await createWorkspace(data.name, data.description);
    if (workspace) {
      navigate('/dashboard');
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background decoration blur bubbles */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/10 blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-500/10 blur-[120px]" />

      <div className="w-full max-w-md glass-panel p-8 rounded-2xl border border-white/10 shadow-2xl relative z-10">
        <div className="text-center mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-lg text-white mx-auto mb-3 shadow-md">
            Z
          </div>
          <h2 className="text-xl font-bold text-white">Create a Workspace</h2>
          <p className="text-slate-400 text-xs mt-1">
            Workspaces organize projects, tasks, and teams under one roof.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Name Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Workspace Name</label>
            <input
              type="text"
              placeholder="e.g. Acme Corp, Design Team"
              {...register('name')}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none transition-all duration-200
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                ${errors.name ? 'border-rose-500/50 focus:border-rose-500' : ''}
              `}
            />
            {errors.name && (
              <p className="text-[10px] text-rose-500 font-semibold mt-1">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Description Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Description (Optional)</label>
            <textarea
              placeholder="Briefly describe what this workspace coordinates..."
              {...register('description')}
              rows={3}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none transition-all duration-200 resize-none
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                ${errors.description ? 'border-rose-500/50 focus:border-rose-500' : ''}
              `}
            />
            {errors.description && (
              <p className="text-[10px] text-rose-500 font-semibold mt-1">
                {errors.description.message}
              </p>
            )}
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white font-semibold text-xs transition-all duration-200 shadow-md shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Setting up workspace...
              </>
            ) : (
              'Create Workspace & Continue'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default WorkspaceSetup;
