import React from 'react';
import { Activity, ShieldAlert, LogOut } from 'lucide-react';

interface NavbarProps {
  userName: string;
  role: string;
  onLogout: () => void;
}

export default function Navbar({ userName, role, onLogout }: NavbarProps) {
  return (
    <header className="glass-card flex items-center justify-between px-6 py-4 rounded-xl mb-6 border-border-light no-print">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-accent-yellow flex items-center justify-center font-display font-black text-black text-sm tracking-wider">
          M
        </div>
        <div>
          <span className="font-display font-black text-lg tracking-tight">MediFlow</span>
          <span className="text-accent-yellow font-display font-extrabold text-xs ml-1 uppercase tracking-widest bg-accent-yellow/10 px-1.5 py-0.5 rounded">
            {role} Suite
          </span>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="hidden md:flex items-center gap-2 font-mono text-[10px] bg-accent-blue/10 border border-accent-blue/20 text-accent-blue font-bold px-3 py-1.5 rounded uppercase tracking-wider">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          FACILITY ID: STJ-METABOLIC
        </div>

        <div className="flex items-center gap-3">
          <div className="flex flex-col items-end">
            <span className="text-sm font-semibold">{userName}</span>
            <span className="text-[10px] text-secondary-muted font-mono uppercase tracking-wider">
              {role === 'doctor' ? 'Senior Attending Clinician' : 'Private Health Account'}
            </span>
          </div>
          <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-border-light flex items-center justify-center text-xs font-bold text-accent-yellow font-mono">
            {userName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          
          <button 
            onClick={onLogout}
            className="p-2 rounded-lg bg-red-950/20 border border-red-500/20 hover:bg-red-500 hover:text-black transition-all text-accent-red ml-2"
            title="Logout and lock file channels"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
