import React from 'react';

interface RiskScoreProps {
  score: number; // 0 to 10
  size?: number;
  showText?: boolean;
}

export default function RiskScore({ score, size = 120, showText = true }: RiskScoreProps) {
  const radius = size * 0.4;
  const strokeWidth = size * 0.08;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * score) / 10;

  const getColor = () => {
    if (score >= 7.0) return '#ef4444'; // Red (Danger)
    if (score >= 4.0) return '#facc15'; // Yellow (Warning)
    return '#10b981'; // Green (Stable)
  };

  const getLabel = () => {
    if (score >= 7.0) return 'HIGH';
    if (score >= 4.0) return 'MEDIUM';
    return 'LOW';
  };

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="transform -rotate-90 w-full h-full">
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.04)"
            strokeWidth={strokeWidth}
          />
          {/* Progress fill */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={getColor()}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        {/* Core Text Info overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
          <span className="text-2xl font-black tracking-tight" style={{ color: getColor() }}>
            {score.toFixed(1)}
          </span>
          <span className="text-[8px] font-bold text-secondary-muted tracking-widest uppercase">
            Score
          </span>
        </div>
      </div>
      
      {showText && (
        <div className="mt-4 text-center">
          <span className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase">Risk Profile</span>
          <h4 className="text-sm font-extrabold tracking-tight mt-0.5" style={{ color: getColor() }}>
            {getLabel()} RISK
          </h4>
        </div>
      )}
    </div>
  );
}
