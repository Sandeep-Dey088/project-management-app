import React from 'react';

const AuthLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden font-sans select-none">
      {/* Background radial gradient glow */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-indigo-500/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-purple-500/10 blur-[150px] pointer-events-none" />
      
      {/* Floating glass orb decorations */}
      <div className="absolute top-1/4 left-1/10 w-24 h-24 rounded-full bg-indigo-500/5 border border-white/5 backdrop-blur-3xl animate-pulse-slow pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/10 w-32 h-32 rounded-full bg-purple-500/5 border border-white/5 backdrop-blur-3xl animate-pulse-slow pointer-events-none" />

      {/* Main glass box container */}
      <div className="w-full max-w-md glass-panel p-8 rounded-2xl border border-white/10 shadow-2xl relative z-10 select-text">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xl shadow-lg shadow-indigo-500/20 mb-3 text-white">
            Z
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
            Welcome to Zenith
          </h1>
          <p className="text-slate-400 text-xs mt-1 text-center font-medium">
            Manage projects, speed up tasks, collaborate in real time.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
};

export default AuthLayout;
