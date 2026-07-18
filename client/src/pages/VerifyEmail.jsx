import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const { verifyEmail } = useAuth();
  
  const [verifying, setVerifying] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      verifyEmail(token)
        .then((result) => {
          setSuccess(!!result);
          setVerifying(false);
        })
        .catch(() => {
          setSuccess(false);
          setVerifying(false);
        });
    } else {
      setVerifying(false);
      setSuccess(false);
    }
  }, [searchParams, verifyEmail]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-panel p-8 rounded-2xl border border-white/10 shadow-2xl text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-xl text-white">
            Z
          </div>
        </div>

        {verifying ? (
          <div className="space-y-3 py-4 flex flex-col items-center">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            <h2 className="text-lg font-bold text-slate-200">Verifying Email Address</h2>
            <p className="text-xs text-slate-400">Verifying registration token. Please wait...</p>
          </div>
        ) : success ? (
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <CheckCircle2 className="w-16 h-16 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Email Address Verified!</h2>
            <p className="text-xs text-slate-400">
              Your email is confirmed. Your account is fully active.
            </p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md transition-all duration-200 cursor-pointer"
            >
              Go to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <XCircle className="w-16 h-16 text-rose-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Verification Failed</h2>
            <p className="text-xs text-slate-400">
              The link has expired or the verification token is invalid.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-block px-6 py-2.5 rounded-xl bg-slate-900 border border-white/10 hover:bg-slate-800 text-slate-300 font-semibold text-xs transition-all duration-200 cursor-pointer"
            >
              Back to Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
