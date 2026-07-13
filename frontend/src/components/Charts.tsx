import React from 'react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  BarChart, 
  Bar,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  LabelList
} from 'recharts';

interface ChartProps {
  metric: 'bp' | 'glucose' | 'weight' | 'recovery';
  data: any;
}

export default function Charts({ metric, data }: ChartProps) {
  if (metric === 'recovery') {
    // Expected data structure: [{ day: 'Mon', rate: 40 }, ...]
    // Use a fixed height so layout is consistent across screens
    return (
      <div className="w-full h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 6 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
            <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
            <Tooltip 
              contentStyle={{ background: '#0b0c10', borderColor: 'rgba(255,255,255,0.08)', borderRadius: '8px' }}
              labelStyle={{ color: '#94a3b8' }}
              itemStyle={{ color: '#facc15' }}
            />
            <Bar dataKey="rate" fill="#facc15" radius={[6, 6, 2, 2]} barSize={26}>
              <LabelList dataKey="rate" position="top" style={{ fill: '#f8f8f8', fontSize: 11, fontWeight: 700 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (metric === 'bp') {
    return (
      <div className="w-full h-full min-h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} />
            <YAxis domain={[60, 180]} stroke="#94a3b8" fontSize={9} />
            <Tooltip 
              contentStyle={{ background: '#0b0c10', borderColor: 'rgba(255,255,255,0.08)', borderRadius: '8px' }}
              labelStyle={{ color: '#94a3b8' }}
            />
            <Legend verticalAlign="top" height={24} iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
            <Line type="monotone" dataKey="systolic" name="Systolic BP" stroke="#3b82f6" strokeWidth={2.5} activeDot={{ r: 6 }} />
            <Line type="monotone" dataKey="diastolic" name="Diastolic BP" stroke="#ef4444" strokeWidth={2.5} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const lineColor = metric === 'glucose' ? '#facc15' : '#10b981';
  const name = metric === 'glucose' ? 'Fasting Glucose (mg/dL)' : 'Weight (kg)';

  return (
    <div className="w-full h-full min-h-[180px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} />
          <YAxis stroke="#94a3b8" fontSize={9} />
          <Tooltip 
            contentStyle={{ background: '#0b0c10', borderColor: 'rgba(255,255,255,0.08)', borderRadius: '8px' }}
            labelStyle={{ color: '#94a3b8' }}
          />
          <Line type="monotone" dataKey="value" name={name} stroke={lineColor} strokeWidth={2.5} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
