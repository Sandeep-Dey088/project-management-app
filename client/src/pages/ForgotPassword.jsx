import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Loader2, ArrowLeft } from 'lucide-react';

const forgotSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

const ForgotPassword = () => {
  const { forgotPassword } = useAuth();
  const { isDark } = useTheme();
  
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (data) => {
    setSubmitting(true);
    const success = await forgotPassword(data.email);
    if (success) {
      setDone(true);
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      {done ? (
        <div className="text-center py-4 space-y-4">
          <h2 className="text-lg font-bold text-white">Check your Inbox</h2>
          <p className="text-xs text-slate-400">
            We've sent password reset instructions to your email address if a registered account matches it.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-400 hover:text-indigo-300 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed font-medium mb-2">
            Enter your email and we'll transmit a link to reset your password.
          </p>
          
          {/* Email Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-400">Email Address</label>
            <input
              type="email"
              placeholder="you@example.com"
              {...register('email')}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none transition-all duration-200
                ${isDark ? 'glass-input text-white' : 'glass-input-light text-slate-900'}
                ${errors.email ? 'border-rose-500/50 focus:border-rose-500' : ''}
              `}
            />
            {errors.email && (
              <p className="text-[10px] text-rose-500 font-semibold mt-1">
                {errors.email.message}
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
                Sending link...
              </>
            ) : (
              'Send Reset Link'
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

export default ForgotPassword;
