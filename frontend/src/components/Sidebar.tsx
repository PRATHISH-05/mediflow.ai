import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  BrainCircuit, 
  FileSpreadsheet, 
  MessageSquare, 
  Settings, 
  UserSquare2,
  Calendar,
  Layers,
  LineChart
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userName: string;
  role: string;
  dutyStatus?: string;
  room?: string;
}

export default function Sidebar({ activeTab, setActiveTab, userName, role, dutyStatus = 'available', room = 'Room 408' }: SidebarProps) {
  const getStatusColorClass = () => {
    switch (dutyStatus) {
      case 'surgery': return 'bg-accent-red text-accent-red';
      case 'oncall': return 'bg-accent-yellow text-accent-yellow';
      default: return 'bg-accent-green text-accent-green';
    }
  };

  const getStatusText = () => {
    switch (dutyStatus) {
      case 'surgery': return 'In Surgery';
      case 'oncall': return 'On Call';
      default: return 'Available';
    }
  };

  const menuItems = role === 'doctor' ? [
    { id: 'overview', name: 'Overview', icon: LayoutDashboard },
    { id: 'patients', name: 'Patients Registry', icon: Users },
    { id: 'predictor', name: 'ML Risk Predictor', icon: BrainCircuit },
    { id: 'report-creator', name: 'Report Creator', icon: FileSpreadsheet },
    { id: 'assistant-chat', name: 'AI Assistant Chat', icon: MessageSquare },
    { id: 'settings', name: 'Settings', icon: Settings }
  ] : [
    { id: 'health-center', name: 'Health Center', icon: LayoutDashboard },
    { id: 'my-records', name: 'My Records', icon: FileSpreadsheet },
    { id: 'ai-companion', name: 'AI Companion', icon: MessageSquare },
    { id: 'settings', name: 'Settings', icon: Settings }
  ];

  return (
    <aside className="w-64 glass-card p-6 flex flex-col justify-between rounded-xl h-[calc(100vh-2rem)] border-border-light no-print shrink-0 sticky top-4">
      <div className="flex flex-col gap-8">
        {/* Brand */}
        <div className="flex items-center gap-2">
          <div className="text-xl font-display font-black tracking-tight">
            MediFlow <span className="text-accent-yellow font-extrabold">{role === 'doctor' ? 'Clinical' : 'Patient'}</span>
          </div>
        </div>

        {/* Menu Navigation */}
        <nav className="flex flex-col gap-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold tracking-tight transition-all duration-200 ${
                  isActive 
                    ? 'bg-accent-yellow text-black shadow-glowYellow' 
                    : 'text-secondary-muted hover:bg-zinc-900/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Practitioner / Patient Profile Display */}
      <div className="border-t border-border-light pt-6 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-border-light flex items-center justify-center font-bold text-accent-yellow">
            {userName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div className="flex flex-col truncate">
            <span className="text-sm font-bold truncate">{userName}</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`status-dot ${getStatusColorClass()}`}></span>
              <span className="text-[10px] text-secondary-muted font-medium">
                {role === 'doctor' ? `${getStatusText()} • ${room}` : `ID: #904-ET`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
