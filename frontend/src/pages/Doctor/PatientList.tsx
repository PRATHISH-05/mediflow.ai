import React, { useState, useEffect } from 'react';
import { UserPlus, Search, UserCheck, ShieldAlert, Loader, FileUp } from 'lucide-react';
import api from '../../api';

interface Patient {
  id: number;
  name: string;
  email: string;
  age: number;
  sex: string;
  history: string;
  status: string;
  room: string;
  latest_report_id?: number | null;
  latest_report_title?: string | null;
  latest_report_file?: string | null;
  latest_report_type?: string | null;
}

interface PatientListProps {
  onSelectPatient: (patientId: number) => void;
  activePatientId: number | null;
}

export default function PatientList({ onSelectPatient, activePatientId }: PatientListProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newSex, setNewSex] = useState('Female');
  const [newHistory, setNewHistory] = useState('');
  const [newRoom, setNewRoom] = useState('Room 101');
  const [newStatus, setNewStatus] = useState('stable');
  const [reportPatientId, setReportPatientId] = useState<number | string>('');
  const [reportTitle, setReportTitle] = useState('Patient Report PDF');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [reportUploading, setReportUploading] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [registryError, setRegistryError] = useState('');

  const fetchPatients = async (query = '') => {
    setLoading(true);
    setRegistryError('');
    try {
      const response = await api.get('/doctor/patients', {
        params: query ? { search: query } : {}
      });
      setPatients(response.data);
    } catch (err) {
      console.error(err);
      setPatients([]);
      setRegistryError((err as any)?.response?.data?.detail || 'Unable to load patients from the backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    if (activePatientId) {
      setReportPatientId(activePatientId);
    }
  }, [activePatientId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPatients(search);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newAge || !newHistory) {
      alert("Please fill in name, age, and chronic history summary.");
      return;
    }

    try {
      const slugBase = newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') || 'patient';
      const uniqueSuffix = Date.now().toString();
      const username = `${slugBase}.${uniqueSuffix}`;
      const email = `${slugBase}.${uniqueSuffix}@mediflow.io`;
      const password = `Temp@${uniqueSuffix.slice(-6)}!`;

      await api.post('/auth/register', {
        username,
        email,
        password,
        role: 'patient',
        full_name: newName,
        age: parseInt(newAge, 10),
        gender: newSex,
        medical_history: newHistory,
        blood_group: '',
        phone: '',
        address: ''
      });

      setReportMessage(`Patient registered: ${newName}. You can now upload reports to the backend profile.`);
      setNewName('');
      setNewAge('');
      setNewHistory('');
      await fetchPatients(search);
    } catch (err) {
      console.error(err);
      alert((err as any)?.response?.data?.detail || 'Failed to register patient.');
    }
  };

  const handleReportUpload = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reportPatientId || !reportFile) {
      alert('Please choose a patient and select a PDF report file.');
      return;
    }

    setReportUploading(true);
    setReportMessage('');

    try {
      const formData = new FormData();
      formData.append('patient_id', reportPatientId.toString());
      formData.append('title', reportTitle || reportFile.name.replace(/\.[^.]+$/, ''));
      formData.append('file', reportFile);

      await api.post('/reports/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setReportMessage('PDF report uploaded, stored, and indexed successfully.');
      setReportFile(null);
      setReportTitle('Patient Report PDF');
      await fetchPatients();
    } catch (err) {
      console.error(err);
      setReportMessage((err as any)?.response?.data?.detail || 'Failed to upload the PDF report. Please try again.');
    } finally {
      setReportUploading(false);
    }
  };

  const handleDeletePatient = async (patientId: number, patientName: string) => {
    const confirmed = window.confirm(`Delete ${patientName}? This will remove the patient and linked records.`);
    if (!confirmed) return;

    try {
      await api.delete(`/doctor/patient/${patientId}`);
      setPatients(prev => prev.filter((pat) => pat.id !== patientId));
      if (String(reportPatientId) === String(patientId)) {
        setReportPatientId('');
      }
      alert(`${patientName} deleted successfully.`);
      await fetchPatients(search);
    } catch (err) {
      console.error(err);
      const message = (err as any)?.response?.data?.detail || 'Failed to delete patient.';
      alert(message);
    }
  };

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

  return (
    <div className="grid lg:grid-cols-12 gap-6 font-display animate-slideup">
      {/* Left Pane: Patients Registry List */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-6">
            <h3 className="text-base font-extrabold tracking-tight">Attending Patient Registry</h3>
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or ID..."
                  className="bg-black border border-border-light rounded-lg pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display w-48"
                />
              </div>
              <button 
                type="submit"
                className="bg-zinc-900 hover:bg-zinc-800 text-white border border-border-light px-3 py-2 rounded-lg text-xs font-bold transition-all"
              >
                Search
              </button>
            </form>
          </div>

          {registryError ? (
            <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-[11px] text-red-300">
              {registryError}
            </div>
          ) : null}

          {loading ? (
            <div className="flex items-center justify-center py-16 text-xs text-secondary-muted gap-2">
              <Loader className="w-4 h-4 animate-spin text-accent-yellow" />
              <span>Fetching secure clinical folders...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-light text-secondary-muted pb-3">
                    <th className="py-3 font-semibold uppercase tracking-wider">Patient Name</th>
                    <th className="py-3 font-semibold uppercase tracking-wider">Age</th>
                    <th className="py-3 font-semibold uppercase tracking-wider">Biological Sex</th>
                    <th className="py-3 font-semibold uppercase tracking-wider">Telemetry Location</th>
                    <th className="py-3 font-semibold uppercase tracking-wider">Report</th>
                    <th className="py-3 font-semibold uppercase tracking-wider">Status</th>
                    <th className="py-3 font-semibold uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((pat) => (
                    <tr 
                      key={pat.id} 
                      className={`border-b border-border-light/40 hover:bg-zinc-900/20 transition-all cursor-pointer ${
                        activePatientId === pat.id ? 'bg-accent-yellow/5 border-l-2 border-l-accent-yellow' : ''
                      }`}
                      onClick={() => onSelectPatient(pat.id)}
                    >
                      <td className="py-4 font-bold text-white">{pat.name}</td>
                      <td className="py-4 font-mono">{pat.age}</td>
                      <td className="py-4">{pat.sex}</td>
                      <td className="py-4 font-mono text-secondary-muted">{pat.room}</td>
                      <td className="py-4">
                        {pat.latest_report_file ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(pat.latest_report_file || undefined, '_blank', 'noopener,noreferrer');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-accent-blue/20 bg-accent-blue/10 text-accent-blue hover:bg-accent-blue hover:text-black text-[10px] font-bold uppercase transition-all"
                          >
                            {pat.latest_report_title || 'View PDF'}
                          </button>
                        ) : (
                          <span className="text-secondary-muted text-[10px] font-mono">No report</span>
                        )}
                      </td>
                      <td className="py-4">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold font-mono border ${getStatusBadge(pat.status)}`}>
                          {pat.status}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePatient(pat.id, pat.name);
                          }}
                          className="px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-all bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500 hover:text-black"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Right Pane: Register Patient Form */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-6">
            <UserPlus className="w-4 h-4 text-accent-yellow" />
            <h3 className="text-base font-extrabold tracking-tight">Register New Patient</h3>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                Patient Full Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                placeholder="e.g. Marcus Eliza"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Patient Age
                </label>
                <input
                  type="number"
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-mono"
                  placeholder="61"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Biological Sex
                </label>
                <select
                  value={newSex}
                  onChange={(e) => setNewSex(e.target.value)}
                  className="w-full bg-black border border-border-light rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                Chronic History Summary
              </label>
              <input
                type="text"
                value={newHistory}
                onChange={(e) => setNewHistory(e.target.value)}
                className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                placeholder="e.g. Coronary Artery Disease, Hypertension"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Room Placement
                </label>
                <input
                  type="text"
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-mono"
                  placeholder="Room 102"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                  Admissions Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full bg-black border border-border-light rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-accent-yellow/60 transition-all font-display"
                >
                  <option value="stable">Stable</option>
                  <option value="observation">Observation</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-accent-yellow text-black font-extrabold tracking-wide uppercase hover:bg-yellow-500 hover:shadow-glowYellow transition-all text-xs"
            >
              Register Patient Card
            </button>
          </form>
        </div>

        <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
          <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-6">
            <FileUp className="w-4 h-4 text-accent-blue" />
            <h3 className="text-base font-extrabold tracking-tight">Attach Patient Report PDF</h3>
          </div>

          <form onSubmit={handleReportUpload} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                Patient
              </label>
              <select
                value={reportPatientId}
                onChange={(e) => setReportPatientId(e.target.value)}
                className="w-full bg-black border border-border-light rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-display"
                disabled={patients.length === 0}
              >
                <option value="">Select patient</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                Report Title
              </label>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-display"
                placeholder="e.g. Cardiology Follow-up Report"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono tracking-widest text-secondary-muted uppercase font-bold">
                PDF File
              </label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                className="w-full bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-display"
              />
            </div>

            <button
              type="submit"
              disabled={reportUploading || patients.length === 0}
              className="w-full py-3 rounded-lg bg-accent-blue text-white font-extrabold tracking-wide uppercase hover:bg-blue-600 disabled:bg-zinc-800 disabled:text-zinc-500 transition-all text-xs"
            >
              {reportUploading ? 'Uploading Report...' : 'Upload PDF Report'}
            </button>

            {reportMessage && (
              <div className="rounded-lg border border-border-light bg-zinc-950/50 px-3 py-2 text-[10px] text-secondary-muted leading-relaxed">
                {reportMessage}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
