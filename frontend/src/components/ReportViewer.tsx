import React from 'react';
import { ShieldCheck, Printer } from 'lucide-react';

interface ParameterRow {
  name: string;
  value: string;
  reference: string;
  status: string;
}

interface ReportViewerProps {
  reportRef?: string;
  date?: string;
  patientName: string;
  patientDob: string;
  doctorName: string;
  facilityName: string;
  parameters: ParameterRow[];
  summary: string;
  onPrint?: () => void;
}

export default function ReportViewer({
  reportRef = '#MFLOW-904-2026',
  date = '2026-06-24',
  patientName,
  patientDob,
  doctorName,
  facilityName,
  parameters,
  summary,
  onPrint
}: ReportViewerProps) {
  return (
    <div className="bg-white text-black p-8 rounded-xl shadow-premium border border-zinc-200 font-display relative max-w-3xl mx-auto">
      {/* Letterhead */}
      <div className="flex justify-between items-start border-b-2 border-black pb-6 mb-6">
        <div>
          <h2 className="text-xl font-black tracking-tight uppercase">MediFlow Clinical Laboratory</h2>
          <p className="text-xs text-zinc-600 font-medium mt-1">{facilityName}</p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono"><strong>REF:</strong> {reportRef}</p>
          <p className="mt-0.5"><strong>DATE:</strong> {date}</p>
        </div>
      </div>

      {/* Patient/Doctor metadata grid */}
      <div className="grid grid-cols-2 gap-6 text-xs mb-8 bg-zinc-50 p-4 rounded-lg border border-zinc-200">
        <div>
          <p className="mb-1"><span className="text-zinc-500 font-semibold">PATIENT NAME:</span> <strong className="text-black font-extrabold">{patientName}</strong></p>
          <p><span className="text-zinc-500 font-semibold">DATE OF BIRTH:</span> <strong className="text-black font-mono">{patientDob}</strong></p>
        </div>
        <div className="text-right">
          <p className="mb-1"><span className="text-zinc-500 font-semibold">ATTENDING CLINICIAN:</span> <strong className="text-black font-extrabold">{doctorName}</strong></p>
          <p><span className="text-zinc-500 font-semibold">AUTHENTICATION KEY:</span> <strong className="text-black font-mono">AES-256 SECURED</strong></p>
        </div>
      </div>

      {/* Table */}
      <div className="mb-8">
        <h3 className="text-xs font-black tracking-widest text-zinc-400 uppercase mb-4">1. Extracted Diagnostic Telemetry</h3>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-300 text-zinc-600">
              <th className="py-2.5 font-bold">Biomarker</th>
              <th className="py-2.5 font-bold">Observed Value</th>
              <th className="py-2.5 font-bold">Reference Range</th>
              <th className="py-2.5 font-bold text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {parameters.map((param, index) => {
              const isCritical = param.status.toLowerCase().includes('critical') || param.status.toLowerCase().includes('stage 2');
              const isNormal = param.status.toLowerCase() === 'normal';
              return (
                <tr key={index} className="border-b border-zinc-100">
                  <td className="py-3 font-semibold text-zinc-800">{param.name}</td>
                  <td className="py-3 font-mono font-bold text-zinc-900">{param.value}</td>
                  <td className="py-3 font-mono text-zinc-500">{param.reference}</td>
                  <td className={`py-3 font-mono font-black text-right ${
                    isCritical ? 'text-accent-red' : (isNormal ? 'text-accent-green' : 'text-accent-yellow')
                  }`}>
                    {param.status.toUpperCase()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Evaluation narrative */}
      <div className="mb-8">
        <h3 className="text-xs font-black tracking-widest text-zinc-400 uppercase mb-3">2. Clinical Evaluation Narrative</h3>
        <div className="text-xs leading-relaxed text-zinc-700 bg-zinc-50 p-4 rounded-lg border border-zinc-100 italic">
          "{summary}"
        </div>
      </div>

      {/* Certifications and signatures */}
      <div className="border-t border-zinc-200 pt-6 flex justify-between items-center text-[10px] text-zinc-500 font-mono">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>HIPAA Certified Electronic Health Record</span>
        </div>
        <div className="flex gap-8">
          <div className="border-b border-zinc-400 w-32 pb-1 text-center font-semibold">MediFlow Key Sign</div>
          <div className="border-b border-zinc-400 w-32 pb-1 text-center font-semibold">Clinician Verify</div>
        </div>
      </div>

      {/* Print Button floating overlay */}
      {onPrint && (
        <button
          onClick={onPrint}
          className="absolute top-4 right-4 p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-600 hover:text-black transition-all no-print"
          title="Print official letterhead copy"
        >
          <Printer className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
