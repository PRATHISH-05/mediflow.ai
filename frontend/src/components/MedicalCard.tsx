import React from 'react';
import { FileText, Eye, Download, Info } from 'lucide-react';

interface MedicalCardProps {
  title: string;
  date: string;
  details: string;
  status: 'stable' | 'observation' | 'critical';
  onView: () => void;
  onDownload?: () => void;
  onSummaryClick?: () => void;
}

export default function MedicalCard({ title, date, details, status, onView, onDownload, onSummaryClick }: MedicalCardProps) {
  const getBadgeStyle = () => {
    switch (status) {
      case 'critical':
        return 'bg-red-500/10 border-red-500/20 text-accent-red';
      case 'observation':
        return 'bg-yellow-500/10 border-yellow-500/20 text-accent-yellow';
      default:
        return 'bg-emerald-500/10 border-emerald-500/20 text-accent-green';
    }
  };

  return (
    <div className="glass-card p-5 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-zinc-800 transition-all border-border-light bg-zinc-950/20">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-border-light flex items-center justify-center text-accent-yellow shrink-0">
          <FileText className="w-5 h-5" />
        </div>
        <div className="flex flex-col">
          <h4 className="text-sm font-extrabold tracking-tight">{title}</h4>
          <span className="text-[10px] text-secondary-muted font-mono mt-0.5">{date}</span>
          <p className="text-xs text-secondary-muted mt-1.5 leading-relaxed">{details}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-2 md:mt-0 self-end md:self-center shrink-0">
        <span className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase border ${getBadgeStyle()}`}>
          {status}
        </span>
        
        <button 
          onClick={onView}
          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-border-light text-secondary-muted hover:text-white transition-all"
          title="View detailed findings"
        >
          <Eye className="w-4 h-4" />
        </button>

        {onSummaryClick && (
          <button 
            onClick={onSummaryClick}
            className="p-2 rounded-lg bg-accent-blue/10 hover:bg-accent-blue hover:text-black border border-accent-blue/20 transition-all text-accent-blue"
            title="Ask AI Companion to summarize"
          >
            <Info className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
