import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Loader2 } from 'lucide-react';

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const Signup = () => {
  const { signup, loading } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data) => {
    const success = await signup(data.name, data.email, data.password);
    if (success) {
      navigate('/workspace-setup');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Name Field */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-400">Full Name</label>
          <input
            type="text"
            placeholder="John Doe"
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

        {/* Email Field */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-400">Email Address</label>
          <input
            type="email"
            placeholder="john@example.com"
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

        {/* Password Field */}
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-400">Password</label>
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
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-98 text-white font-semibold text-xs transition-all duration-200 shadow-md shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Creating account...
            </>
          ) : (
            'Create Account'
          )}
        </button>
      </form>

      <div className="border-t border-slate-800 pt-4 text-center">
        <p className="text-xs text-slate-400 font-medium">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-indigo-400 hover:text-indigo-300 hover:underline font-bold"
          >
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
