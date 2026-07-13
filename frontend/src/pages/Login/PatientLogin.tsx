import React, { useState } from 'react';
import { Sparkles, Heart, Activity, Milestone, ShieldCheck, Mail, Lock } from 'lucide-react';

interface PatientLoginProps {
  onLoginSuccess: (token: string, name: string, email: string, role: string) => void;
  onSwitchPortal: () => void;
  onLoginSubmit: (usernameOrId: string, pass: string) => Promise<any>;
}

export default function PatientLogin({ onLoginSuccess, onSwitchPortal, onLoginSubmit }: PatientLoginProps) {
  const [email, setEmail] = useState('emily.thorne@mediflow.io');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please fill in both email address and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await onLoginSubmit(email, password);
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
        
        {/* Left Side: Hero and chatbot mockups */}
        <div className="md:col-span-6 bg-gradient-to-br from-yellow-950/20 via-black to-zinc-950 p-8 flex flex-col justify-between relative border-r border-border-light">
          <div className="absolute inset-0 opacity-10 bg-[repeating-linear-gradient(-45deg,#000,#000_10px,#111_10px,#111_20px)] pointer-events-none"></div>

          <div className="relative z-10">
            <span className="font-mono text-[10px] tracking-widest text-accent-yellow bg-accent-yellow/10 px-3 py-1.5 rounded-full border border-accent-yellow/20 uppercase font-black">
              Patient Hub 02
            </span>
            <h1 className="text-4xl font-extrabold tracking-tighter text-white mt-6 leading-tight">
              YOUR HEALTH.<br />YOUR AI<br /><span className="text-accent-yellow">ASSISTANT.</span>
            </h1>
            <p className="text-xs text-secondary-muted mt-4 max-w-sm leading-relaxed">
              Access your personal clinical laboratory files, consult with your companion bot, log daily prescription dose logs, and track blood sugar trends.
            </p>
          </div>

          {/* AI Chatbot Mockup preview */}
          <div className="relative z-10 bg-zinc-950/80 border border-border-light rounded-xl p-4 backdrop-blur-md space-y-3 shadow-premium my-6 max-w-sm">
            <div className="flex items-center justify-between border-b border-border-light pb-2 text-[10px] text-accent-yellow font-bold uppercase tracking-wider font-mono">
              <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 animate-pulse" /> Health Companion</span>
              <span>Online</span>
            </div>
            <div className="space-y-2">
              <div className="bg-zinc-900/50 p-2.5 rounded-lg border border-border-light text-[10px] text-secondary-muted">
                <strong>Emily:</strong> What does my glucose level mean?
              </div>
              <div className="bg-accent-blue/10 p-2.5 rounded-lg border border-accent-blue/20 text-[10px] text-white">
                <strong>Companion:</strong> Your glucose of 214 mg/dL is high. Please avoid carbohydrates, stay hydrated, and verify your Metformin dose.
              </div>
            </div>
          </div>

          {/* Statistics widgets */}
          <div className="relative z-10 flex gap-4">
            <div className="bg-zinc-950/40 border border-border-light px-4 py-3 rounded-lg text-center flex-1">
              <span className="text-xs font-mono font-black text-white">99.9%</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Uptime</span>
            </div>
            <div className="bg-zinc-950/40 border border-border-light px-4 py-3 rounded-lg text-center flex-1">
              <span className="text-xs font-mono font-black text-white">2.4k</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Active Users</span>
            </div>
          </div>

          <div className="relative z-10 text-[10px] text-secondary-muted font-mono uppercase tracking-widest mt-4">
            Secured patient intake. End-to-end encrypted.
          </div>
        </div>

        {/* Right Side: Sign-in details */}
        <div className="md:col-span-6 bg-zinc-950 p-8 flex flex-col justify-center">
          <div className="max-w-md mx-auto w-full">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-black tracking-tight">Patient Login</h2>
                <p className="text-xs text-secondary-muted mt-1">Enter details to access your personal dashboard.</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent-yellow/10 border border-accent-yellow/20 flex items-center justify-center text-accent-yellow">
                <Heart className="w-5 h-5 text-accent-yellow" />
              </div>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-950/20 border border-red-500/20 rounded-lg text-xs text-accent-red">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-4 h-4 text-zinc-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg pl-10 pr-4 py-3 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-mono"
                    placeholder="e.g. emily.thorne@mediflow.io"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                    Password
                  </label>
                  <button 
                    type="button" 
                    onClick={() => alert("Please request password reset token at support@mediflow.io.")}
                    className="text-[10px] font-mono tracking-widest text-accent-yellow uppercase hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 w-4 h-4 text-zinc-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg pl-10 pr-4 py-3 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-mono"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-lg bg-accent-blue text-white font-extrabold tracking-wide uppercase hover:bg-blue-600 hover:shadow-glowBlue active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-xs"
              >
                {loading ? 'Decrypting Private Profile...' : 'Sign In →'}
              </button>
            </form>

            <div className="text-center text-[10px] font-mono tracking-widest text-secondary-muted uppercase my-4">
              OR CONTINUE WITH
            </div>

            <button
              onClick={() => alert("Connecting to Google Credential sync...")}
              className="w-full py-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-border-light text-xs font-bold text-white transition-all flex items-center justify-center gap-2"
            >
              Sign in with Google
            </button>

            <div className="text-center mt-6 text-xs text-secondary-muted font-bold uppercase tracking-wider">
              New to MediFlow?{' '}
              <button 
                onClick={() => alert("Signup functionality seeded! Please register patient card in Doctor Registry first.")}
                className="text-accent-yellow hover:underline"
              >
                CREATE ACCOUNT
              </button>
            </div>

            <div className="text-center mt-4">
              <button 
                onClick={onSwitchPortal}
                className="text-xs text-accent-yellow font-bold tracking-wider hover:underline uppercase"
              >
                Access Doctor Suite Portal instead →
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
