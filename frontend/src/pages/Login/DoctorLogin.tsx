import React, { useState } from 'react';
import { ShieldCheck, Activity, ShieldAlert, KeyRound, Lock, UserCircle } from 'lucide-react';

interface DoctorLoginProps {
  onLoginSuccess: (token: string, name: string, email: string, role: string) => void;
  onSwitchPortal: () => void;
  onLoginSubmit: (usernameOrId: string, pass: string) => Promise<any>;
}

export default function DoctorLogin({ onLoginSuccess, onSwitchPortal, onLoginSubmit }: DoctorLoginProps) {
  const [username, setUsername] = useState('DR-9923481');
  const [password, setPassword] = useState('password');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('Please fill in both Practitioner ID / Email and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await onLoginSubmit(username, password);
      onLoginSuccess(data.access_token, data.name, data.email, data.role);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 md:p-8 font-display">
      <div className="w-full max-w-5xl grid md:grid-cols-12 rounded-2xl overflow-hidden border border-border-light shadow-premium">
        
        {/* Left Side: Medical AI telemetry illustration overlay */}
        <div className="md:col-span-6 bg-gradient-to-br from-blue-950/40 via-black to-zinc-950 p-8 flex flex-col justify-between relative border-r border-border-light">
          <div className="absolute inset-0 opacity-10 bg-[repeating-linear-gradient(45deg,#000,#000_10px,#111_10px,#111_20px)] pointer-events-none"></div>
          
          <div className="relative z-10">
            <span className="font-mono text-[10px] tracking-widest text-accent-blue bg-accent-blue/10 px-3 py-1.5 rounded-full border border-accent-blue/20 uppercase font-black">
              MediFlow Clinical Suite 01
            </span>
            <h1 className="text-4xl font-extrabold tracking-tighter text-white mt-6 leading-tight">
              PRECISION<br />IN EVERY<br /><span className="text-accent-blue">PULSE.</span>
            </h1>
            <p className="text-xs text-secondary-muted mt-4 max-w-sm leading-relaxed">
              Access clinical decision support systems, review machine learning risk predictions, generate print-ready reports, and manage ward admissions folders.
            </p>
          </div>

          {/* Telemetry details */}
          <div className="relative z-10 grid grid-cols-2 gap-4 bg-zinc-950/80 border border-border-light p-5 rounded-xl backdrop-blur-md my-8">
            <div>
              <span className="text-[9px] font-bold text-accent-blue tracking-widest uppercase block">Active Patients</span>
              <span className="text-lg font-mono font-black text-white">24 Records</span>
            </div>
            <div>
              <span className="text-[9px] font-bold text-accent-yellow tracking-widest uppercase block">Critical Alerts</span>
              <span className="text-lg font-mono font-black text-accent-red animate-pulse">08 Signals</span>
            </div>
            <div>
              <span className="text-[9px] font-bold text-secondary-muted tracking-widest uppercase block">Secure Channel</span>
              <span className="text-lg font-mono font-black text-accent-green">AES-256</span>
            </div>
            <div>
              <span className="text-[9px] font-bold text-secondary-muted tracking-widest uppercase block">HIPAA Security</span>
              <span className="text-lg font-mono font-black text-accent-green">Enforced</span>
            </div>
          </div>

          <div className="relative z-10 text-[10px] text-secondary-muted font-mono uppercase tracking-widest">
            Form follows function. Attending portal active.
          </div>
        </div>

        {/* Right Side: Doctor login credentials input card */}
        <div className="md:col-span-6 bg-zinc-950 p-8 flex flex-col justify-center">
          <div className="max-w-md mx-auto w-full">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-black tracking-tight">Doctor Login</h2>
                <p className="text-xs text-secondary-muted mt-1">Enter credentials to open hospital dashboard.</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent-blue/10 border border-accent-blue/20 flex items-center justify-center text-accent-blue">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-950/20 border border-red-500/20 rounded-lg flex items-center gap-3 text-xs text-accent-red">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Professional ID / Email
                </label>
                <div className="relative">
                  <UserCircle className="absolute left-3 top-3.5 w-4 h-4 text-zinc-500" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg pl-10 pr-4 py-3 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-mono"
                    placeholder="e.g. DR-9923481 or email"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                    Security Password
                  </label>
                  <button 
                    type="button"
                    onClick={() => alert("Please contact hospital IT administration at support@mediflow.io to reset practitioner tokens.")}
                    className="text-[10px] font-mono tracking-widest text-accent-blue uppercase hover:underline"
                  >
                    Forgot Token?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 w-4 h-4 text-zinc-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg pl-10 pr-4 py-3 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-mono"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between py-2">
                <label className="flex items-center gap-2 text-xs text-secondary-muted font-bold cursor-pointer uppercase tracking-wider select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded bg-black border-border-light text-accent-blue focus:ring-0 focus:ring-offset-0 focus:outline-none cursor-pointer accent-accent-blue"
                  />
                  Remember this machine
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-lg bg-accent-yellow text-black font-extrabold tracking-wide uppercase hover:bg-yellow-500 hover:shadow-glowYellow active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-xs"
              >
                {loading ? 'Decrypting Secure Files...' : 'Enter Clinical Portal →'}
              </button>
            </form>

            <div className="mt-6 p-4 bg-zinc-900/40 border border-border-light rounded-lg flex items-start gap-3 text-[10px] text-zinc-500 leading-normal uppercase">
              <KeyRound className="w-4 h-4 text-accent-yellow shrink-0 mt-0.5" />
              <span>
                HIPAA compliant clinical database access. All read logs, file decryptions, and ML scoring assessments are monitored under compliance standards.
              </span>
            </div>

            <div className="text-center mt-6">
              <button 
                onClick={onSwitchPortal}
                className="text-xs text-accent-blue font-bold tracking-wider hover:underline uppercase"
              >
                Access Patient Portal instead →
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
