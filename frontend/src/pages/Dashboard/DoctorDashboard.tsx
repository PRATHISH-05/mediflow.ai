import React, { useState, useEffect } from 'react';
import { 
  Users, 
  ShieldAlert, 
  FileText, 
  Calendar, 
  TrendingUp, 
  Activity, 
  ArrowRight,
  Clock,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import api from '../../api';
import Charts from '../../components/Charts';
import { PieChart, Pie, Cell, ResponsiveContainer as RechartsResponsiveContainer } from 'recharts';
import Chatbot from '../../components/Chatbot';

interface DoctorDashboardProps {
  onSelectPatient: (id: number) => void;
  activePatientId: number | null;
  onNavigateToTab: (tab: string) => void;
}

interface PatientOption {
  id: number;
  name: string;
  email: string;
  age: number;
  sex: string;
  history: string;
  status: string;
  room: string;
}

interface AppointmentItem {
  id: number;
  patient: number;
  patient_name: string;
  patient_email: string;
  doctor_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
}

export default function DoctorDashboard({ onSelectPatient, activePatientId, onNavigateToTab }: DoctorDashboardProps) {
  const [stats, setStats] = useState({
    total_patients: 24,
    critical_cases: 8,
    pending_reports: 3,
    today_appointments: 5
  });
  
  const [priorityQueue, setPriorityQueue] = useState<PatientOption[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [isRecoveryMinimized, setIsRecoveryMinimized] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingPatientId, setBookingPatientId] = useState<number | string>(activePatientId || '');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [clinicalEvents, setClinicalEvents] = useState<any[]>([
    {
      id: 1,
      time: "10 mins ago",
      text: "Critical value logged: Glucose 290 mg/dL for Emily Thorne card.",
      type: "critical"
    },
    {
      id: 2,
      time: "1 hour ago",
      text: "Lab panel PDF uploaded and analyzed via clinical NLP OCR scanner.",
      type: "info"
    }
  ]);

  const handleAttendAppointment = (patientName: string, visitType: string) => {
    setToastMessage(`Starting appointment: Attending ${visitType} for ${patientName}`);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);

    const newEvent = {
      id: Date.now(),
      time: "Just now",
      text: `Attending visit with ${patientName} (${visitType}) has started.`,
      type: "info"
    };
    setClinicalEvents(prev => [newEvent, ...prev]);
  };

  const fetchStatsAndQueue = async () => {
    setLoading(true);
    try {
      const [statsRes, patientsRes, appointmentsRes] = await Promise.all([
        api.get('/doctor/dashboard-stats'),
        api.get('/doctor/patients'),
        api.get('/doctor/appointments')
      ]);

      setStats(statsRes.data);
      setPatients(patientsRes.data);
      setAppointments(appointmentsRes.data);

      // Sort patients: critical first, then observation, then stable
      const sorted = [...patientsRes.data].sort((a, b) => {
        const order: Record<string, number> = { critical: 0, observation: 1, stable: 2 };
        return (order[a.status.toLowerCase()] ?? 2) - (order[b.status.toLowerCase()] ?? 2);
      });
      setPriorityQueue(sorted.slice(0, 4));
    } catch (err) {
      console.error("Dashboard data fetching failed, loading mock parameters:", err);
      // seed mock priority queue
      setPriorityQueue([
        { id: 1, name: 'Emily Thorne', status: 'critical', history: 'Type 2 Diabetes, Stage 1 Hypertension', room: 'Room 101' },
        { id: 2, name: 'Marcus Eliza', status: 'observation', history: 'Coronary Artery Disease, Post-op Recovery', room: 'Room 102' },
        { id: 3, name: 'Chen Wei', status: 'stable', history: 'Allergic Asthma, Acute ER Intake', room: 'Room 103' },
        { id: 4, name: "O'Neill Sarah", status: 'stable', history: 'Joint Osteoarthritis, Rehab Therapy', room: 'Room 104' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bookingPatientId || !bookingDate || !bookingTime) {
      alert('Please select a patient, date, and time for the appointment.');
      return;
    }

    try {
      await api.post('/doctor/appointments', {
        patient_id: bookingPatientId,
        appointment_date: bookingDate,
        appointment_time: bookingTime
      });

      setShowBookingModal(false);
      setBookingDate('');
      setBookingTime('');
      setToastMessage('Appointment booked and confirmation email sent to the patient.');
      setTimeout(() => setToastMessage(null), 4000);
      await fetchStatsAndQueue();
    } catch (err: any) {
      console.error(err);
      alert(err?.response?.data?.detail || 'Unable to book appointment. Check SMTP and backend logs.');
    }
  };

  useEffect(() => {
    fetchStatsAndQueue();
  }, [activePatientId]);

  useEffect(() => {
    const refreshAppointments = () => {
      fetchStatsAndQueue();
    };

    window.addEventListener('appointmentsUpdated', refreshAppointments);
    return () => window.removeEventListener('appointmentsUpdated', refreshAppointments);
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case 'critical':
        return 'bg-red-500/10 border-red-500/20 text-accent-red';
      case 'observation':
        return 'bg-yellow-500/10 border-yellow-500/20 text-accent-yellow';
      default:
        return 'bg-emerald-500/10 border-emerald-500/20 text-accent-green';
    }
  };

  // Recharts recovery statistics
  const recoveryData = [
    { day: 'Mon', rate: 40 },
    { day: 'Tue', rate: 70 },
    { day: 'Wed', rate: 55 },
    { day: 'Thu', rate: 95 },
    { day: 'Fri', rate: 45 },
    { day: 'Sat', rate: 80 }
  ];

  // Breakdown for critical vs others (used for dynamic small pie chart)
  const breakdownData = [
    { name: 'Critical', value: stats.critical_cases || 0 },
    { name: 'Others', value: Math.max(0, (stats.total_patients || 0) - (stats.critical_cases || 0)) }
  ];

  return (
    <div className="grid lg:grid-cols-12 gap-6 font-display animate-slideup">
      {/* Clinician overview cards */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        
        {/* Welcome Block banner */}
        <div className="glass-card p-8 rounded-xl bg-gradient-to-br from-zinc-900/60 to-black border-border-light relative overflow-hidden">
          <div className="absolute right-0 top-0 w-32 h-32 bg-accent-blue/5 rounded-full blur-2xl pointer-events-none"></div>
          
          <span className="font-mono text-[9px] tracking-widest text-accent-yellow bg-accent-yellow/10 px-2.5 py-1 rounded-full border border-accent-yellow/20 uppercase font-black">
            AI Clinical Assistant Active
          </span>
          <h2 className="text-2xl font-black text-white mt-4">Good Morning Attending Doctor</h2>
          <p className="text-xs text-secondary-muted mt-2 max-w-md leading-relaxed">
            Metabolic telemetry monitoring system sync active. Review machine learning risk evaluations and generated laboratory summaries below.
          </p>

          {/* Core metrics counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 border-t border-border-light/40 pt-6">
            <div className="bg-zinc-950/40 border border-border-light p-3.5 rounded-lg text-center">
              <span className="text-xl font-mono font-black text-white">{stats.total_patients}</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Total Patients</span>
            </div>
            <div className="bg-zinc-950/40 border border-border-light p-3.5 rounded-lg text-center">
              <span className="text-xl font-mono font-black text-accent-red animate-pulse">{stats.critical_cases}</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Critical Alerts</span>
            </div>
            <div className="bg-zinc-950/40 border border-border-light p-3.5 rounded-lg text-center">
              <span className="text-xl font-mono font-black text-accent-yellow">{stats.pending_reports}</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Pending Reports</span>
            </div>
            <div className="bg-zinc-950/40 border border-border-light p-3.5 rounded-lg text-center">
              <span className="text-xl font-mono font-black text-accent-blue">{stats.today_appointments}</span>
              <span className="text-[8px] text-secondary-muted uppercase font-bold block mt-1">Appointments</span>
            </div>
          </div>
        </div>

        {/* Priority Case table list */}
        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4.5 h-4.5 text-accent-red animate-pulse" />
              <h3 className="text-sm font-extrabold tracking-tight">Patient Priority Queue</h3>
            </div>
            <button 
              onClick={() => onNavigateToTab('patients')}
              className="text-[10px] font-mono tracking-widest text-accent-yellow uppercase font-bold hover:underline flex items-center gap-1"
            >
              View Registry <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="overflow-x-auto text-xs">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-light/60 text-secondary-muted pb-2">
                  <th className="py-2.5 font-semibold">Patient Name</th>
                  <th className="py-2.5 font-semibold">Clinical Condition</th>
                  <th className="py-2.5 font-semibold">Ward Room</th>
                  <th className="py-2.5 font-semibold">Risk Alert</th>
                  <th className="py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {priorityQueue.map((pat) => (
                  <tr key={pat.id} className="border-b border-border-light/20 last:border-0 hover:bg-zinc-900/10 transition-all">
                    <td className="py-3 font-bold text-white">{pat.name}</td>
                    <td className="py-3 text-secondary-muted truncate max-w-[180px]">{pat.history}</td>
                    <td className="py-3 font-mono">{pat.room}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold border font-mono ${getStatusBadge(pat.status)}`}>
                        {pat.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => {
                          onSelectPatient(pat.id);
                          onNavigateToTab('predictor');
                        }}
                        className="bg-zinc-900 border border-border-light text-secondary-muted hover:text-white px-2.5 py-1.5 rounded text-[9px] font-bold uppercase transition-all"
                      >
                        Evaluate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick actions launchers */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Risk assessment widget */}
          <div className="glass-card p-6 rounded-xl border-accent-yellow/20 bg-accent-yellow/5 flex flex-col justify-between h-48">
            <div>
              <span className="text-[9px] font-mono tracking-widest text-accent-yellow font-bold uppercase">Decision Support</span>
              <h4 className="text-base font-extrabold text-white mt-2">Evaluate Patients via ML</h4>
              <p className="text-xs text-secondary-muted mt-1 leading-normal">
                Submit clinical lab telemetry into XGBoost classification models to render attributions.
              </p>
            </div>
            <button 
              onClick={() => onNavigateToTab('predictor')}
              className="bg-accent-yellow text-black font-extrabold tracking-wide uppercase px-4 py-2.5 rounded-lg text-[10px] w-fit hover:bg-yellow-500 hover:shadow-glowYellow flex items-center gap-1.5 transition-all mt-4"
            >
              Open ML Risk Predictor <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Report Analyzer launcher */}
          <div className="glass-card p-6 rounded-xl border-accent-blue/20 bg-accent-blue/5 flex flex-col justify-between h-48">
            <div>
              <span className="text-[9px] font-mono tracking-widest text-accent-blue font-bold uppercase">OCR Parser</span>
              <h4 className="text-base font-extrabold text-white mt-2">OCR Extract Reports</h4>
              <p className="text-xs text-secondary-muted mt-1 leading-normal">
                Drag-and-drop clinical lab PDFs or images to parse raw metrics and ranges automatically.
              </p>
            </div>
            <button 
              onClick={() => onNavigateToTab('report-creator')}
              className="bg-accent-blue text-white font-extrabold tracking-wide uppercase px-4 py-2.5 rounded-lg text-[10px] w-fit hover:bg-blue-600 hover:shadow-glowBlue flex items-center gap-1.5 transition-all mt-4"
            >
              Open OCR Analyzer <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>

      {/* Right Column: Timelines & Calendar lists */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 glass-card p-4 rounded-lg border-l-4 border-accent-blue bg-zinc-950 text-white text-xs shadow-2xl animate-slidedown flex items-center gap-2.5 max-w-sm">
            <Activity className="w-4 h-4 text-accent-blue animate-pulse" />
            <div>
              <p className="font-extrabold tracking-wide uppercase text-[8px] text-accent-blue">Notification Alert</p>
              <p className="font-semibold mt-0.5 text-zinc-100">{toastMessage}</p>
            </div>
          </div>
        )}

        {/* Appointments calendar */}
        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-4">
            <Calendar className="w-4 h-4 text-accent-yellow" />
            <h3 className="text-sm font-extrabold tracking-tight">ATTENDING VISITS</h3>
            <button
              onClick={() => {
                setBookingPatientId(activePatientId || patients[0]?.id || '');
                setShowBookingModal(true);
              }}
              className="ml-auto text-[10px] font-mono tracking-widest text-accent-blue uppercase font-bold hover:underline"
            >
              Book Appointment
            </button>
          </div>

          <div className="space-y-3.5 text-xs">
            {appointments.length > 0 ? (
              appointments.map((appointment) => (
                <div
                  key={appointment.id}
                  onClick={() => handleAttendAppointment(appointment.patient_name, `${appointment.appointment_date} ${appointment.appointment_time}`)}
                  className="flex justify-between items-start border-b border-border-light/40 pb-2.5 hover:bg-white/5 p-2 rounded-lg cursor-pointer transition-all hover:scale-[1.01]"
                >
                  <div>
                    <h4 className="font-bold text-white">{appointment.patient_name}</h4>
                    <p className="text-[10px] text-secondary-muted font-mono mt-0.5">
                      {appointment.doctor_name} • {appointment.status}
                    </p>
                  </div>
                  <span className="font-mono text-[9px] text-accent-yellow bg-accent-yellow/5 px-2 py-0.5 border border-accent-yellow/10 rounded font-bold">
                    {appointment.appointment_time}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-xs text-secondary-muted py-4">
                No booked appointments yet.
              </div>
            )}
          </div>
          
          <button 
            onClick={() => alert("Telehealth hub scheduling online. Synchronizing video rooms...")}
            className="w-full py-2.5 rounded-lg bg-zinc-900 border border-border-light text-[10px] text-secondary-muted hover:text-white font-mono uppercase tracking-widest mt-4 transition-all"
          >
            Launch Telehealth Suite
          </button>
        </div>

        {/* CSS Recovery index rate */}
        <div className={`glass-card p-6 rounded-xl border-border-light bg-zinc-950/20 flex flex-col justify-between transition-all duration-300 ${isRecoveryMinimized ? 'min-h-[70px]' : 'min-h-[220px]'}`}>
          <div>
            <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent-yellow" />
                <h3 className="text-sm font-extrabold tracking-tight">Recovery Statistics</h3>
              </div>
              <div className="flex items-center gap-3">
                {/* Small dynamic pie showing critical vs others */}
                <div className="w-28 h-12">
                  <RechartsResponsiveContainer width="100%" height={48}>
                    <PieChart>
                      <Pie data={breakdownData} dataKey="value" nameKey="name" innerRadius={12} outerRadius={20} paddingAngle={4} startAngle={90} endAngle={-270}>
                        <Cell key="cell-crit" fill="#ef4444" />
                        <Cell key="cell-oth" fill="#10b981" />
                      </Pie>
                    </PieChart>
                  </RechartsResponsiveContainer>
                </div>
                <button 
                  onClick={() => setIsRecoveryMinimized(!isRecoveryMinimized)}
                  className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase hover:text-white px-2 py-0.5 border border-border-light/60 rounded bg-zinc-900/60 hover:bg-zinc-800 transition-all font-bold"
                >
                  {isRecoveryMinimized ? 'Expand' : 'Minimize'}
                </button>
              </div>
            </div>
            {!isRecoveryMinimized && <Charts metric="recovery" data={recoveryData} />}
          </div>
        </div>

        {/* Clinical timeline tracker */}
        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-4">
            <Clock className="w-4 h-4 text-accent-yellow" />
            <h3 className="text-sm font-extrabold tracking-tight">CLINICAL EVENTS</h3>
          </div>

          <div className="relative pl-5 space-y-5 text-xs border-l border-zinc-800">
            {clinicalEvents.map(evt => (
              <div key={evt.id} className="relative animate-slideup">
                <span className={`absolute -left-[25px] top-0.5 w-2 h-2 rounded-full ${
                  evt.type === 'critical' ? 'bg-accent-red animate-pulse' : 
                  evt.type === 'warning' ? 'bg-accent-yellow' : 'bg-accent-blue'
                }`} />
                <span className={`text-[9px] font-mono uppercase tracking-wider block font-bold ${
                  evt.type === 'critical' ? 'text-accent-red' : 
                  evt.type === 'warning' ? 'text-accent-yellow' : 'text-accent-blue'
                }`}>{evt.time}</span>
                <p className="text-zinc-200 mt-1 font-semibold leading-normal">
                  {evt.text}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

      {showBookingModal && (
        <div className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-lg rounded-xl border-border-light bg-zinc-950 p-6">
            <div className="flex items-center justify-between border-b border-border-light pb-4 mb-5">
              <h3 className="text-sm font-extrabold tracking-tight">Book Appointment</h3>
              <button
                onClick={() => setShowBookingModal(false)}
                className="text-secondary-muted hover:text-white text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleBookAppointment} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Patient
                </label>
                <select
                  value={bookingPatientId}
                  onChange={(e) => setBookingPatientId(e.target.value)}
                  className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                >
                  <option value="">Select patient</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.name} ({patient.room})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                    Date
                  </label>
                  <input
                    type="date"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                    Time
                  </label>
                  <input
                    type="time"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border-light bg-zinc-900/50 p-3 text-[10px] text-secondary-muted leading-relaxed">
                After confirmation, the appointment will be created in the doctor overview and a confirmation email will be sent to the patient.
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="px-4 py-2 rounded-lg border border-border-light text-xs text-secondary-muted hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-accent-yellow text-black text-xs font-bold hover:bg-yellow-500"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
