import React, { useState, useEffect } from 'react';
import { 
  Heart, 
  Activity, 
  Dribbble, 
  ActivitySquare, 
  ChevronRight, 
  CheckCircle,
  HelpCircle,
  AlertTriangle,
  Loader,
  FileText
} from 'lucide-react';
import api from '../../api';
import Charts from '../../components/Charts';
import Chatbot from '../../components/Chatbot';
import MedicalCard from '../../components/MedicalCard';

interface PatientDashboardProps {
  activeTab: 'health-center' | 'my-records' | 'ai-companion';
}

export default function PatientDashboard({ activeTab: patientActiveTab }: PatientDashboardProps) {
  const [metricTab, setMetricTab] = useState<'bp' | 'glucose' | 'weight'>('bp');
  const [healthScore, setHealthScore] = useState({ score: 78, status_text: 'Glycemic levels are normal. Keep daily logs.', status: 'stable' });
  const [vitalsHistory, setVitalsHistory] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Forms logs inputs
  const [logGlucose, setLogGlucose] = useState('');
  const [logSys, setLogSys] = useState('');
  const [logDia, setLogDia] = useState('');

  // Symptom checkers
  const [dizzy, setDizzy] = useState(false);
  const [thirst, setThirst] = useState(false);
  const [vision, setVision] = useState(false);
  const [fatigue, setFatigue] = useState(false);
  const [triageOutput, setTriageOutput] = useState<any>(null);

  // Modal Record State
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  // Dosage states
  const [metforminCheck, setMetforminCheck] = useState(true);
  const [lisinoprilCheck, setLisinoprilCheck] = useState(true);

  // Mock charts trends
  const [trendsData, setTrendsData] = useState<any>({
    bp: [
      { label: 'Mon', systolic: 130, diastolic: 84 },
      { label: 'Tue', systolic: 138, diastolic: 90 },
      { label: 'Wed', systolic: 148, diastolic: 95 },
      { label: 'Thu', systolic: 136, diastolic: 88 },
      { label: 'Fri', systolic: 142, diastolic: 92 },
      { label: 'Sat', systolic: 145, diastolic: 94 }
    ],
    glucose: [
      { label: 'Mon', value: 175 },
      { label: 'Tue', value: 192 },
      { label: 'Wed', value: 214 },
      { label: 'Thu', value: 180 },
      { label: 'Fri', value: 201 },
      { label: 'Sat', value: 230 }
    ],
    weight: [
      { label: 'Wk 1', value: 81.5 },
      { label: 'Wk 2', value: 81.0 },
      { label: 'Wk 3', value: 80.6 },
      { label: 'Wk 4', value: 79.9 },
      { label: 'Wk 5', value: 79.7 },
      { label: 'Wk 6', value: 81.0 }
    ]
  });

  const fetchPatientData = async () => {
    setLoading(true);
    try {
      const scoreRes = await api.get('/patient/health-score');
      setHealthScore(scoreRes.data);

      const vitalsRes = await api.get('/patient/vitals/history');
      setVitalsHistory(vitalsRes.data);

      // Fetch profile to get patient user_id
      const profileRes = await api.get('/patient/profile');
      const userId = profileRes.data.user_id;

      // Fetch real clinical records
      const recordsRes = await api.get(`/reports/patient/${userId}`);
      setRecords(recordsRes.data);
      
      if (vitalsRes.data.length > 0) {
        // Map raw database logs to Recharts format
        const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const mappedGlucose = vitalsRes.data.slice(0, 7).reverse().map((log: any, idx: number) => ({
          label: labels[idx % 7] || `Day ${idx + 1}`,
          value: log.glucose
        }));
        const mappedBP = vitalsRes.data.slice(0, 7).reverse().map((log: any, idx: number) => ({
          label: labels[idx % 7] || `Day ${idx + 1}`,
          systolic: log.systolic_bp,
          diastolic: log.diastolic_bp
        }));

        setTrendsData((prev: any) => ({
          ...prev,
          glucose: mappedGlucose.length > 0 ? mappedGlucose : prev.glucose,
          bp: mappedBP.length > 0 ? mappedBP : prev.bp
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientData();
  }, []);

  const handleLogVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logGlucose || !logSys || !logDia) {
      alert("Please enter glucose, systolic and diastolic values.");
      return;
    }

    try {
      await api.post('/patient/vitals', {
        glucose: parseFloat(logGlucose),
        systolic_bp: parseFloat(logSys),
        diastolic_bp: parseFloat(logDia)
      });

      // Clear inputs
      setLogGlucose('');
      setLogSys('');
      setLogDia('');
      
      // Refresh
      fetchPatientData();
      alert("Vitals parameters successfully logged in secure clinical ledger.");
    } catch (err) {
      console.error(err);
      // Client-side simulation fallback
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const nextDay = days[trendsData.glucose.length % 7] || 'Sun';
      const gl = parseFloat(logGlucose);
      const sys = parseFloat(logSys);
      const dia = parseFloat(logDia);

      setTrendsData((prev: any) => ({
        ...prev,
        glucose: [...prev.glucose, { label: nextDay, value: gl }],
        bp: [...prev.bp, { label: nextDay, systolic: sys, diastolic: dia }]
      }));

      if (gl >= 250) {
        setHealthScore(prev => ({ ...prev, status: 'critical' }));
      }

      setLogGlucose('');
      setLogSys('');
      setLogDia('');
      alert("Vitals parameters synced locally successfully.");
    }
  };

  const handleTriage = () => {
    const symptoms = [];
    if (dizzy) symptoms.push("Dizziness");
    if (thirst) symptoms.push("Extreme Thirst");
    if (vision) symptoms.push("Blurred Vision");
    if (fatigue) symptoms.push("Chronic Fatigue");

    if (symptoms.length === 0) {
      setTriageOutput({
        type: 'normal',
        message: 'AI TRIAGE NORMAL: No acute clinical symptoms checked. Maintain baseline logs.'
      });
      return;
    }

    if (thirst || vision) {
      setTriageOutput({
        type: 'danger',
        message: `AI TRIAGE WARNING: HYPERGLYCEMIC RISK. Checked symptoms (${symptoms.join(', ')}) suggest glucose fluctuations. Log sugar immediately and contact your attending room team.`
      });
    } else {
      setTriageOutput({
        type: 'warning',
        message: `AI TRIAGE ADVISORY: SYMPTOMATIC. Checked symptoms (${symptoms.join(', ')}) require monitoring. Rest, hydrate, and log vitals.`
      });
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 font-display animate-slideup print:bg-white print:text-black">
      
      {/* Critical sugar alert banner */}
      {healthScore.status === 'critical' && (
        <div className="lg:col-span-12 glass-card border-accent-red/20 bg-accent-red/5 p-5 rounded-xl flex items-start gap-4 text-xs">
          <AlertTriangle className="w-5 h-5 text-accent-red shrink-0 animate-bounce" />
          <div>
            <h4 className="font-extrabold text-accent-red uppercase tracking-wider">Critical Sugar Alert: Extreme Glucose Level Detected</h4>
            <p className="text-secondary-muted mt-1 leading-normal">
              Your recent logs register hyperglycemic strain. Please rest, remain hydrated, verify your daily prescribed Metformin, and contact your attending clinic team immediately.
            </p>
          </div>
        </div>
      )}

      {patientActiveTab === 'health-center' && (
        <>
          {/* Main Grid: Left Overview */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* Welcome and radial health score */}
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="relative w-16 h-16 shrink-0">
                  <svg className="transform -rotate-90 w-full h-full">
                    <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="4" />
                    <circle 
                      cx="32" 
                      cy="32" 
                      r="28" 
                      fill="none" 
                      stroke="#10b981" 
                      strokeWidth="4" 
                      strokeDasharray="175.8" 
                      strokeDashoffset={175.8 - (175.8 * healthScore.score) / 100}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center font-mono font-black text-white text-base">
                    {healthScore.score}
                  </div>
                </div>

                <div>
                  <span className="text-[9px] font-mono tracking-widest text-accent-green font-bold uppercase">My Health Score</span>
                  <h3 className="text-base font-extrabold text-white mt-1">Metabolic Baseline Sync</h3>
                  <p className="text-xs text-secondary-muted mt-1.5 leading-relaxed">{healthScore.status_text}</p>
                </div>
              </div>
              <button 
                onClick={() => alert("Decrypting Private EHR Log streams...")}
                className="bg-zinc-900 border border-border-light hover:bg-zinc-800 text-secondary-muted hover:text-white px-4 py-2.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all"
              >
                Review Logs
              </button>
            </div>

            {/* Recharts tab dashboard metrics */}
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
              <div className="flex items-center justify-between border-b border-border-light pb-4 mb-6">
                <h3 className="text-sm font-extrabold tracking-tight">Health Metrics Telemetry</h3>
                
                <div className="flex gap-2">
                  {(['bp', 'glucose', 'weight'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setMetricTab(tab)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-tight font-bold border transition-all ${
                        metricTab === tab
                          ? 'bg-accent-yellow text-black border-accent-yellow shadow-glowYellow'
                          : 'bg-zinc-900 border-border-light text-secondary-muted hover:text-white'
                      }`}
                    >
                      {tab.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <Charts metric={metricTab} data={trendsData[metricTab]} />
            </div>

            {/* AI symptom triage check boxes */}
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20 space-y-4">
              <h3 className="text-sm font-extrabold tracking-tight border-b border-border-light pb-3 mb-2">AI Symptom Triage Checker</h3>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-bold uppercase tracking-wider select-none font-mono">
                <label className="flex items-center gap-2 p-3 bg-zinc-900 border border-border-light rounded-lg cursor-pointer">
                  <input type="checkbox" checked={dizzy} onChange={(e) => setDizzy(e.target.checked)} className="w-4 h-4 accent-accent-yellow" />
                  <span>Dizziness</span>
                </label>
                <label className="flex items-center gap-2 p-3 bg-zinc-900 border border-border-light rounded-lg cursor-pointer">
                  <input type="checkbox" checked={thirst} onChange={(e) => setThirst(e.target.checked)} className="w-4 h-4 accent-accent-yellow" />
                  <span>Extreme Thirst</span>
                </label>
                <label className="flex items-center gap-2 p-3 bg-zinc-900 border border-border-light rounded-lg cursor-pointer">
                  <input type="checkbox" checked={vision} onChange={(e) => setVision(e.target.checked)} className="w-4 h-4 accent-accent-yellow" />
                  <span>Blurred Vision</span>
                </label>
                <label className="flex items-center gap-2 p-3 bg-zinc-900 border border-border-light rounded-lg cursor-pointer">
                  <input type="checkbox" checked={fatigue} onChange={(e) => setFatigue(e.target.checked)} className="w-4 h-4 accent-accent-yellow" />
                  <span>Fatigue</span>
                </label>
              </div>

              <button
                onClick={handleTriage}
                className="px-4 py-2.5 rounded-lg bg-accent-blue hover:bg-blue-600 text-white font-extrabold uppercase text-[10px] tracking-widest transition-all"
              >
                Evaluate Symptoms
              </button>

              {triageOutput && (
                <div className={`p-4 border rounded-lg text-xs leading-relaxed ${
                  triageOutput.type === 'danger'
                    ? 'bg-red-500/10 border-red-500/20 text-accent-red'
                    : (triageOutput.type === 'warning' ? 'bg-yellow-500/10 border-yellow-500/20 text-accent-yellow' : 'bg-emerald-500/10 border-emerald-500/20 text-accent-green')
                }`}>
                  {triageOutput.message}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Vitals logger & Daily Prescription Checklist */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Vitals logs inputs */}
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
              <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-4">
                <Activity className="w-4 h-4 text-accent-yellow" />
                <h3 className="text-sm font-extrabold tracking-tight">Vitals Telemetry Logger</h3>
              </div>

              <form onSubmit={handleLogVitals} className="space-y-4 text-xs">
                <div className="space-y-2">
                  <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Fasting Glucose (mg/dL)</label>
                  <input type="number" value={logGlucose} onChange={(e) => setLogGlucose(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white" placeholder="110" />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Systolic BP (mmHg)</label>
                    <input type="number" value={logSys} onChange={(e) => setLogSys(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white" placeholder="120" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Diastolic BP (mmHg)</label>
                    <input type="number" value={logDia} onChange={(e) => setLogDia(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white" placeholder="80" />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-accent-yellow text-black font-extrabold uppercase text-[10px] tracking-widest hover:bg-yellow-500 hover:shadow-glowYellow transition-all"
                >
                  Log Vitals
                </button>
              </form>
            </div>

            {/* Checklists daily prescriptions */}
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
              <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-4">
                <CheckCircle className="w-4 h-4 text-accent-green animate-pulse" />
                <h3 className="text-sm font-extrabold tracking-tight">Daily Prescription Checklist</h3>
              </div>

              <div className="space-y-3 font-mono text-xs uppercase select-none">
                <label className="flex items-center justify-between p-3.5 bg-zinc-900/50 border border-border-light rounded-lg cursor-pointer font-bold">
                  <span>Metformin 500mg (Dinner)</span>
                  <input type="checkbox" checked={metforminCheck} onChange={(e) => setMetforminCheck(e.target.checked)} className="w-5 h-5 rounded border-border-light accent-accent-green" />
                </label>
                <label className="flex items-center justify-between p-3.5 bg-zinc-900/50 border border-border-light rounded-lg cursor-pointer font-bold">
                  <span>Lisinopril 10mg (Morning)</span>
                  <input type="checkbox" checked={lisinoprilCheck} onChange={(e) => setLisinoprilCheck(e.target.checked)} className="w-5 h-5 rounded border-border-light accent-accent-green" />
                </label>
              </div>
            </div>
          </div>
        </>
      )}

      {patientActiveTab === 'my-records' && (
        <div className="lg:col-span-12 flex flex-col gap-6">
          <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20 space-y-6">
            <div className="flex items-center justify-between border-b border-border-light pb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-accent-yellow" />
                <h3 className="text-base font-extrabold tracking-tight">EHR Private Clinical Records</h3>
              </div>
              <span className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase">Secure Decrypted Files Ledger</span>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {records.length > 0 ? (
                records.map((rec) => (
                  <MedicalCard
                    key={rec.id}
                    title={rec.title}
                    date={new Date(rec.upload_date).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                    details={rec.normal_comparison || "All parameters normal."}
                    status={rec.risk_prediction?.toLowerCase() === "high" ? "critical" : "stable"}
                    onView={() => setSelectedRecord({
                      title: rec.title,
                      body: `
                        <div class="space-y-4">
                          <p class="text-xs text-zinc-400 font-mono"><strong>GENERATED TIMESTAMP:</strong> ${new Date(rec.upload_date).toLocaleString()}</p>
                          <p class="text-xs text-zinc-400 font-mono"><strong>PREDICTIVE RISK RATING:</strong> <span class="font-black ${rec.risk_prediction === 'HIGH' ? 'text-red-500' : 'text-emerald-500'}">${rec.risk_prediction}</span></p>
                          <div class="border-t border-zinc-800 pt-3">
                            <h5 class="text-xs font-bold text-accent-yellow uppercase tracking-wider mb-1.5">Diagnostic Evaluation Notes</h5>
                            <p class="text-xs leading-relaxed text-zinc-200 font-display">${rec.ai_summary || "No diagnostic notes logged."}</p>
                          </div>
                          <div class="border-t border-zinc-800 pt-3">
                            <h5 class="text-xs font-bold text-accent-yellow uppercase tracking-wider mb-1.5">EHR Telemetry Attributions</h5>
                            <p class="text-xs leading-relaxed text-zinc-200 font-display">${rec.normal_comparison || "All parameters normal."}</p>
                          </div>
                        </div>
                      `
                    })}
                  />
                ))
              ) : (
                <div className="col-span-2 text-center py-12 bg-zinc-950/20 border border-border-light rounded-xl">
                  <FileText className="w-8 h-8 text-zinc-700 mx-auto mb-3" />
                  <p className="text-xs text-secondary-muted uppercase tracking-widest font-mono">No laboratory files currently synchronized in EHR.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {patientActiveTab === 'ai-companion' && (
        <div className="lg:col-span-12">
          <div className="h-[calc(100vh-10rem)] max-w-4xl mx-auto">
            <Chatbot role="patient" />
          </div>
        </div>
      )}

      {/* Detail Record Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-[2000] p-4">
          <div className="glass-card max-w-lg w-full rounded-xl border-accent-blue/30 overflow-hidden shadow-premium">
            <div className="px-5 py-4 border-b border-border-light flex justify-between items-center bg-zinc-900/40">
              <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">{selectedRecord.title}</h3>
              <button 
                onClick={() => setSelectedRecord(null)}
                className="text-secondary-muted hover:text-white font-bold font-mono text-base"
              >
                &times;
              </button>
            </div>
            <div className="p-6 text-zinc-100 font-display" dangerouslySetInnerHTML={{ __html: selectedRecord.body }} />
            <div className="px-5 py-4 border-t border-border-light bg-zinc-900/20 flex justify-end">
              <button 
                onClick={() => setSelectedRecord(null)}
                className="bg-accent-yellow hover:bg-yellow-500 text-black px-4 py-2.5 rounded-lg text-[10px] font-mono uppercase tracking-widest font-extrabold"
              >
                Acknowledge
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
