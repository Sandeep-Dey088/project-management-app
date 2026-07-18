import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Loader2, ArrowLeft } from 'lucide-react';

const resetSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const ResetPassword = () => {
  const { resetPassword } = useAuth();
  const { isDark } = useTheme();
  
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const token = searchParams.get('token');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (data) => {
    if (!token) return;
    setSubmitting(true);
    const success = await resetPassword(token, data.password);
    if (success) {
      navigate('/login');
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      {!token ? (
        <div className="text-center py-4 space-y-4">
          <p className="text-xs text-rose-500 font-semibold">
            Missing or invalid reset token. Please request another reset link.
          </p>
          <Link
            to="/forgot-password"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white font-semibold"
          >
            Request Link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed font-medium mb-2">
            Enter your new password below. Ensure it is at least 6 characters.
          </p>

          {/* Password Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">New Password</label>
            <input
              type="password"
              placeholder="••••••••"
              {...register('password')}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none transition-all duration-200
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                ${errors.password ? 'border-rose-500/50 focus:border-rose-500' : ''}
              `}
            />
            {errors.password && (
              <p className="text-[10px] text-rose-500 font-semibold mt-1">
                {errors.password.message}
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
                Resetting password...
              </>
            ) : (
              'Reset Password'
            )}
          </button>

          <div className="text-center pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ResetPassword;
