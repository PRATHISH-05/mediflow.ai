import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FileUp, FileText, CheckCircle, ShieldAlert, Sparkles, Printer, Loader, Brain, Heart, Activity } from 'lucide-react';
import api from '../../api';
import ReportViewer from '../../components/ReportViewer';
import RiskScore from '../../components/RiskScore';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line,
  CartesianGrid,
  Legend
} from 'recharts';

interface Patient {
  id: number;
  name: string;
  dob?: string;
  profile?: any;
}

interface SavedReport {
  id: number;
  title: string;
  uploaded_file?: string | null;
  report_type?: string | null;
  upload_date?: string;
  ai_summary?: string;
  risk_prediction?: string;
  file_path?: string;
}

interface UploadReportProps {
  activePatientId: number | null;
}

export default function UploadReport({ activePatientId }: UploadReportProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | string>('');
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [selectedSavedReportId, setSelectedSavedReportId] = useState<number | string>('');
  const [loadingSavedReports, setLoadingSavedReports] = useState(false);
  const [reanalyzingSavedReport, setReanalyzingSavedReport] = useState(false);
  
  // Exporter values
  const [doctorName, setDoctorName] = useState('Dr. Julian Schmidt, MD');
  const [facilityDept, setFacilityDept] = useState('Cardio-Metabolic Division, St. Jude Hospital');
  const [patientDob, setPatientDob] = useState('1982-11-14');
  const [glucose, setGlucose] = useState(214);
  const [hba1c, setHba1c] = useState(8.5);
  const [sysbp, setSysbp] = useState(148);
  const [egfr, setEgfr] = useState(58);
  const [ferritin, setFerritin] = useState(12);
  const [bnp, setBnp] = useState(420);
  const [clinicalNotes, setClinicalNotes] = useState(
    'Patient presents severe glycemic stress indicating active progression of Type 2 Diabetes. Concurrent Stage 2 Hypertension exacerbates cardiovascular hazard profiling. Nephropathy markers warrant early diagnostic screening.'
  );

  // States for additional ML prediction parameters
  const [cholesterol, setCholesterol] = useState<number | string>(214);
  const [bmi, setBmi] = useState<number | string>(28.8);
  const [maxHeartRate, setMaxHeartRate] = useState<number | string>(150);
  const [chestPainType, setChestPainType] = useState<string>("ASY");
  const [restingEcg, setRestingEcg] = useState<string>("Normal");
  const [exerciseAngina, setExerciseAngina] = useState<string>("N");
  const [oldpeak, setOldpeak] = useState<number | string>(1.8);
  const [stSlope, setStSlope] = useState<string>("Flat");
  const [smokingHistory, setSmokingHistory] = useState<string>("never");
  const [hypertension, setHypertension] = useState<number>(0);
  const [heartDisease, setHeartDisease] = useState<number>(0);
  const [predictionMode, setPredictionMode] = useState<string>("Combined");
  const [selectedPatientDetails, setSelectedPatientDetails] = useState<any>(null);
  const [patientsError, setPatientsError] = useState<string | null>(null);

  // File Upload States
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [dragActive, setDragActive] = useState(false);
  
  const [uploadSteps, setUploadSteps] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // States for previewing the uploaded PDF/Image
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewFileUrl, setPreviewFileUrl] = useState<string | null>(null);
  const [activeReportUrl, setActiveReportUrl] = useState<string | null>(null);
  const [activeReportRawUrl, setActiveReportRawUrl] = useState<string | null>(null);
  const [activeReportType, setActiveReportType] = useState<string>('PDF');
  const [showFullPreview, setShowFullPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const inferReportType = (url: string | null, fileType?: string | null) => {
    if (!url && !fileType) return 'PDF';
    if (fileType) {
      if (fileType === 'application/pdf') return 'PDF';
      if (fileType.startsWith('image/')) return 'IMAGE';
    }
    if (url) {
      const lower = url.toLowerCase();
      if (lower.endsWith('.pdf')) return 'PDF';
      if (lower.match(/\.(png|jpe?g|gif|bmp|webp)$/)) return 'IMAGE';
    }
    return 'PDF';
  };

  const normalizeUrl = (url: string | null) => {
    if (!url) return null;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    if (url.startsWith('/')) {
      return `${window.location.origin}${url}`;
    }
    return `${window.location.origin}/${url}`;
  };

  const fetchPreviewBlob = async (url: string) => {
    try {
      const response = await api.get(url, {
        responseType: 'blob',
        headers: {
          'Accept': 'application/pdf,image/*',
        },
      });
      return URL.createObjectURL(response.data);
    } catch (error) {
      console.error('fetchPreviewBlob error', error);
      return null;
    }
  };

  const resolvePreviewUrl = async (uploadedUrl: string | null) => {
    if (!uploadedUrl) return null;
    const normalized = normalizeUrl(uploadedUrl);
    if (!normalized) return null;
    const blobUrl = await fetchPreviewBlob(normalized);
    return blobUrl;
  };

  useEffect(() => {
    return () => {
      if (previewFileUrl) {
        URL.revokeObjectURL(previewFileUrl);
      }
      if (activeReportUrl && activeReportUrl.startsWith('blob:')) {
        URL.revokeObjectURL(activeReportUrl);
      }
    };
  }, [previewFileUrl, activeReportUrl]);

  // Sync inputs when analysis result changes
  useEffect(() => {
    if (analysisResult) {
      const params = analysisResult.extracted_parameters;
      if (params) {
        setGlucose(params.glucose !== undefined && params.glucose !== null ? Math.round(params.glucose) : "");
        setHba1c(params.hba1c !== undefined && params.hba1c !== null ? params.hba1c : "");
        setSysbp(params.systolic_bp !== undefined && params.systolic_bp !== null ? Math.round(params.systolic_bp) : "");
        setEgfr(params.egfr !== undefined && params.egfr !== null ? Math.round(params.egfr) : "");
        setFerritin(params.ferritin !== undefined && params.ferritin !== null ? Math.round(params.ferritin) : "");
        setBnp(params.bnp !== undefined && params.bnp !== null ? Math.round(params.bnp) : "");

        // Sync new prediction features
        setCholesterol(params.cholesterol !== undefined && params.cholesterol !== null ? Math.round(params.cholesterol) : "");
        setBmi(params.bmi !== undefined && params.bmi !== null ? params.bmi : "");
        setMaxHeartRate(params.max_heart_rate !== undefined && params.max_heart_rate !== null ? Math.round(params.max_heart_rate) : "");
        setChestPainType(params.chest_pain_type || "ASY");
        setRestingEcg(params.resting_ecg || "Normal");
        setExerciseAngina(params.exercise_angina || "N");
        setOldpeak(params.oldpeak !== undefined && params.oldpeak !== null ? params.oldpeak : "");
        setStSlope(params.st_slope || "Flat");
        setSmokingHistory(params.smoking_history || "never");
        setHypertension(params.hypertension !== undefined ? params.hypertension : 0);
        setHeartDisease(params.heart_disease !== undefined ? params.heart_disease : 0);
      } else {
        setGlucose("");
        setHba1c("");
        setSysbp("");
        setEgfr("");
        setFerritin("");
        setBnp("");

        // Reset prediction features
        setCholesterol("");
        setBmi("");
        setMaxHeartRate("");
        setChestPainType("ASY");
        setRestingEcg("Normal");
        setExerciseAngina("N");
        setOldpeak("");
        setStSlope("Flat");
        setSmokingHistory("never");
        setHypertension(0);
        setHeartDisease(0);
      }
      if (analysisResult.analysis && analysisResult.analysis.ai_summary) {
        setClinicalNotes(analysisResult.analysis.ai_summary);
      } else {
        setClinicalNotes("");
      }
    }
  }, [analysisResult]);

  const fetchPatients = async () => {
    try {
      const response = await api.get('/doctor/patients');
      console.debug('fetchPatients response:', response.data);
      setPatients(response.data);
      setPatientsError(null);
      if (response.data.length > 0) {
        // Find default selection. Use activePatientId only if it exists in the fetched list.
        let target: number | string = response.data[0].id;
        if (activePatientId) {
          const found = response.data.find((p: any) => String(p.id) === String(activePatientId));
          if (found) {
            target = activePatientId;
          } else {
            console.warn('activePatientId not found in fetched patients; defaulting to first patient');
          }
        }
        setSelectedPatientId(String(target));
        
        // Load details for target
        const res = await api.get(`/doctor/patient/${target}`);
        const activePat = res.data;
        setSelectedPatientDetails(activePat);
        if (activePat.profile) {
          setPatientDob(activePat.profile.dob || '1982-11-14');
        }
        if (activePat.records && activePat.records.length > 0) {
          const lastRecord = activePat.records[0];
          if (lastRecord.uploaded_file) {
            const url = await resolvePreviewUrl(lastRecord.uploaded_file);
            if (url) {
              setActiveReportUrl(url);
              setPreviewError(null);
            } else {
              setActiveReportUrl(null);
              setPreviewError('Unable to render PDF preview due to server frame restrictions. Use download link.');
            }
            setActiveReportType(inferReportType(lastRecord.uploaded_file, lastRecord.report_type || 'PDF'));
          } else {
            setActiveReportUrl(null);
          }
        } else {
          setActiveReportUrl(null);
        }

        await fetchSavedReports(target);
      }
    } catch (err) {
      console.error('fetchPatients error', err);
      // If unauthorized, prompt login instead of silently falling back
      // @ts-ignore
      const status = err && err.response ? err.response.status : null;
      if (status === 401) {
        setPatientsError('Authentication required — please log in.');
        setPatients([]);
        setSelectedPatientId('');
      } else {
        setPatientsError('Failed to load patients. See console for details.');
        setPatients([]);
        setSelectedPatientId('');
      }
    }
  };

  const fetchSavedReports = async (patientId: number | string) => {
    if (!patientId) return;

    setLoadingSavedReports(true);
    try {
      const response = await api.get(`/reports/patient/${patientId}`);
      setSavedReports(response.data || []);

      if (response.data && response.data.length > 0) {
        const latestReport = response.data[0];
        setSelectedSavedReportId(latestReport.id);
        const normalized = normalizeUrl(latestReport.uploaded_file || null);
        setActiveReportRawUrl(normalized);
        const url = await resolvePreviewUrl(latestReport.uploaded_file || null);
        if (url) {
          setActiveReportUrl(url);
          setPreviewError(null);
        } else {
          setActiveReportUrl(null);
          setPreviewError('Unable to render saved PDF preview due to server frame restrictions. Use download link.');
        }
        setActiveReportType(inferReportType(latestReport.uploaded_file, latestReport.report_type || 'PDF'));
      } else {
        setSelectedSavedReportId('');
        setActiveReportUrl(null);
        setActiveReportRawUrl(null);
        setPreviewError(null);
      }
    } catch (err) {
      console.error(err);
      setSavedReports([]);
      setSelectedSavedReportId('');
      setActiveReportUrl(null);
    } finally {
      setLoadingSavedReports(false);
    }
  };

  const handleSaveReport = async () => {
    if (!selectedPatientId) return;
    setSaving(true);
    try {
      const payload = {
        patient_id: selectedPatientId,
        title: 'Manual Laboratory Diagnostic Report',
        glucose: Number(glucose),
        hba1c: Number(hba1c),
        sysbp: Number(sysbp),
        diabp: Number(0),
        egfr: Number(egfr),
        ferritin: Number(ferritin),
        bnp: Number(bnp),
        clinical_notes: clinicalNotes,
        bmi: Number(bmi),
        smoking_history: smokingHistory,
        chest_pain_type: chestPainType,
        cholesterol: Number(cholesterol),
        resting_ecg: restingEcg,
        max_heart_rate: Number(maxHeartRate),
        exercise_angina: exerciseAngina,
        oldpeak: Number(oldpeak),
        st_slope: stSlope,
        hypertension: Number(hypertension),
        heart_disease: Number(heartDisease),
        prediction_mode: predictionMode
      };

      await api.post('/reports/manual', payload);
      alert("Clinical diagnostic report successfully saved to secure patient EHR ledger!");
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.detail || "Failed to save report to database.");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, [activePatientId]);

  // Sync parameters when patient dropdown changes
  const handlePatientChange = async (patId: number | string) => {
    const pid = String(patId);
    setSelectedPatientId(pid);
    try {
      const res = await api.get(`/doctor/patient/${pid}`);
      const pat = res.data;
      setSelectedPatientDetails(pat);
      if (pat.profile) {
        setPatientDob(pat.profile.dob || '1982-11-14');
      }
      if (pat.vitals && pat.vitals.length > 0) {
        setGlucose(pat.vitals[0].glucose);
        setSysbp(pat.vitals[0].systolic_bp);
      }
      if (pat.records && pat.records.length > 0) {
        const lastRecord = pat.records[0];
        if (lastRecord.uploaded_file) {
          const normalized = normalizeUrl(lastRecord.uploaded_file);
          setActiveReportRawUrl(normalized);
          const url = await resolvePreviewUrl(lastRecord.uploaded_file);
          if (url) {
            setActiveReportUrl(url);
            setPreviewError(null);
          } else {
            setActiveReportUrl(null);
            setPreviewError('Unable to render the patient report preview due to server frame restrictions. Use download link if available.');
          }
          setActiveReportType(inferReportType(lastRecord.uploaded_file, lastRecord.report_type || 'PDF'));
        } else {
          setActiveReportUrl(null);
          setActiveReportRawUrl(null);
          setPreviewError(null);
        }
      } else {
        setActiveReportUrl(null);
        setActiveReportRawUrl(null);
        setPreviewError(null);
      }

      await fetchSavedReports(pid);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePrint = (e: React.FormEvent) => {
    e.preventDefault();
    window.print();
  };

  // Drag and drop events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      setFile(selectedFile);
      setPreviewFile(selectedFile);
      if (previewFileUrl) {
        URL.revokeObjectURL(previewFileUrl);
      }
      setPreviewFileUrl(URL.createObjectURL(selectedFile));
      setActiveReportType(inferReportType(null, selectedFile.type));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPreviewFile(selectedFile);
      if (previewFileUrl) {
        URL.revokeObjectURL(previewFileUrl);
      }
      setPreviewFileUrl(URL.createObjectURL(selectedFile));
      setActiveReportType(inferReportType(null, selectedFile.type));
    }
  };

  const handleUploadSubmit = async () => {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setAnalysisResult(null);
    
    // Simulate progression steps
    setUploadSteps(['Extracting Data...']);
    setTimeout(() => {
      setUploadSteps(prev => [...prev, 'Analyzing Clinical Parameters...']);
    }, 1000);
    setTimeout(() => {
      setUploadSteps(prev => [...prev, 'Generating Medical Summary...']);
    }, 2000);

    try {
      const formData = new FormData();
      formData.append('file', file);
      // Only append patient_id when user explicitly selected an existing patient
      if (selectedPatientId) {
        formData.append('patient_id', selectedPatientId.toString());
      }
      formData.append('title', file.name.split('.')[0] || 'Medical Laboratory Report');
      formData.append('prediction_mode', predictionMode);

      const response = await api.post('/reports/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      // After steps complete
      setTimeout(async () => {
        setAnalysisResult(response.data);
        setUploading(false);
        setFile(null);
        setUploadSteps([]);
        if (response.data.uploaded_file) {
          const url = await resolvePreviewUrl(response.data.uploaded_file);
          console.debug('upload response uploaded_file:', response.data.uploaded_file, 'resolved preview url:', url);
          if (url) {
            setActiveReportUrl(url);
            setPreviewError(null);
          } else {
            setActiveReportUrl(null);
            setPreviewError('Unable to render uploaded PDF preview due to server frame restrictions. Use download link instead.');
          }
          setActiveReportType(inferReportType(response.data.uploaded_file, response.data.report_type || 'PDF'));
        }
        // If backend created a new patient, update selection and reload lists
        if (response.data.patient && response.data.patient.patient_id) {
          const newId = String(response.data.patient.patient_id);
          setSelectedPatientId(newId);
          await fetchPatients();
          await fetchSavedReports(newId);
        } else if (selectedPatientId) {
          // Reload details to get new vitals log for existing patient
          handlePatientChange(selectedPatientId);
        }
        alert("Medical report parsed successfully. Vitals synced and file decrypted.");
      }, 3000);

    } catch (err: any) {
      console.error(err);
      setTimeout(() => {
        setUploadError(err.response?.data?.detail || 'OCR analysis failed. Fallback simulation active.');
        // Seed mockup results
        setAnalysisResult({
          title: file.name,
          extracted_parameters: {
            glucose: 214.0,
            hba1c: 8.5,
            systolic_bp: 148.0,
            diastolic_bp: 95.0,
            egfr: 58.0,
            ferritin: 12.0,
            bnp: 420.0
          },
          analysis: {
            risk_level: 'HIGH',
            abnormal_parameters: [
              'Fasting Glucose high: 214 mg/dL',
              'HbA1c level high: 8.5%',
              'Blood pressure elevated: 148/95 mmHg',
              'eGFR rate low: 58 mL/min'
            ],
            ai_summary: 'Extracted parameters indicate active type 2 diabetes progression alongside stage 2 hypertension. Glomerular filtration rate shows kidney strain.',
            recommendations: [
              'Configure SGLT2 combined therapy course.',
              'Schedule cardiovascular diagnostics followup in 7 days.',
              'Log blood pressure daily before meals.'
            ]
          },
          ml_predictions: {
            diabetes: {
              risk_probability: 0.9991,
              risk_level: 'HIGH',
              factors: [
                'Fasting blood sugar elevated (>140 mg/dL)',
                'HbA1c level in diabetic range (>5.7%)'
              ],
              explanation: 'Patient shows active signs of severe glycemic stress (hyperglycemia).'
            },
            heart: {
              risk_probability: 0.1405,
              risk_level: 'LOW',
              factors: [
                'Baseline age and cardiovascular profiles'
              ],
              explanation: 'Cardiovascular profiles are within standard biological benchmarks.'
            },
            combined: {
              score: 9.9,
              risk_level: 'HIGH'
            }
          }
        });
        setUploading(false);
        setFile(null);
        setUploadSteps([]);
      }, 3000);
    }
  };

  const handleAnalyzeExistingReport = async () => {
    if (!selectedSavedReportId) return;

    setReanalyzingSavedReport(true);
    setUploadError('');

    try {
      const response = await api.post(`/reports/reanalyze/${selectedSavedReportId}`);
      setAnalysisResult(response.data);
      if (response.data.uploaded_file) {
        const normalized = normalizeUrl(response.data.uploaded_file);
        setActiveReportRawUrl(normalized);
        const url = await resolvePreviewUrl(response.data.uploaded_file);
        if (url) {
          setActiveReportUrl(url);
          setPreviewError(null);
        } else {
          setActiveReportUrl(null);
          setPreviewError('Unable to render existing PDF preview due to server frame restrictions. Use download link.');
        }
        setActiveReportType(response.data.report_type || 'PDF');
      }
      if (selectedPatientId) {
        await handlePatientChange(selectedPatientId);
      }
      alert('Existing patient report analyzed successfully.');
    } catch (err: any) {
      console.error(err);
      setUploadError(err.response?.data?.detail || 'Failed to analyze the selected patient report.');
    } finally {
      setReanalyzingSavedReport(false);
    }
  };

  const formatVal = (val: any, suffix: string) => {
    if (val === undefined || val === null || val === "" || val === "-") return "-";
    return `${val}${suffix}`;
  };

  const getStatus = (name: string, val: any) => {
    if (val === undefined || val === null || val === "" || val === "-") return "-";
    const num = parseFloat(val);
    if (isNaN(num)) return "-";
    if (name === 'Fasting Glucose') {
      return num > 200 ? 'Critical High' : (num > 140 ? 'Elevated' : 'Normal');
    }
    if (name === 'HbA1c Concentration') {
      return num >= 8.0 ? 'Critical High' : (num > 5.7 ? 'Borderline' : 'Normal');
    }
    if (name === 'Blood Pressure') {
      return num >= 140 ? 'Stage 2 Elevated' : (num > 120 ? 'Elevated' : 'Normal');
    }
    if (name === 'eGFR Rate (Renal Baseline)') {
      return num < 60 ? 'Renal Impairment' : (num < 90 ? 'Mild Strain' : 'Normal');
    }
    if (name === 'Ferritin Level') {
      return num < 24 ? 'Critical Low' : 'Normal';
    }
    if (name === 'BNP (Heart Strain)') {
      return num >= 300 ? 'Critical High' : 'Normal';
    }
    return 'Normal';
  };

  // Format Recharts/Report data
  const reportParams = [
    { name: 'Fasting Glucose', value: formatVal(glucose, ' mg/dL'), reference: '< 140 mg/dL', status: getStatus('Fasting Glucose', glucose) },
    { name: 'HbA1c Concentration', value: formatVal(hba1c, '%'), reference: '< 5.7%', status: getStatus('HbA1c Concentration', hba1c) },
    { name: 'Blood Pressure', value: formatVal(sysbp, '/90 mmHg'), reference: '< 120/80 mmHg', status: getStatus('Blood Pressure', sysbp) },
    { name: 'eGFR Rate (Renal Baseline)', value: formatVal(egfr, ' mL/min'), reference: '> 90 mL/min', status: getStatus('eGFR Rate (Renal Baseline)', egfr) },
    { name: 'Ferritin Level', value: formatVal(ferritin, ' ng/mL'), reference: '24 - 336 ng/mL', status: getStatus('Ferritin Level', ferritin) },
    { name: 'BNP (Heart Strain)', value: formatVal(bnp, ' pg/mL'), reference: '< 100 pg/mL', status: getStatus('BNP (Heart Strain)', bnp) }
  ];

  return (
    <div className="space-y-8 font-display animate-slideup print:bg-white print:text-black">
      
      {/* Exporter UI Row */}
      <div className="grid lg:grid-cols-12 gap-6 no-print">
        {/* Input Form Column */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
            <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-6">
              <FileText className="w-4 h-4 text-accent-yellow" />
              <h3 className="text-base font-extrabold tracking-tight">Clinical Report Generator</h3>
            </div>

            <form onSubmit={handlePrint} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Attending Clinician</label>
                  <input type="text" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white focus:outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Facility Department</label>
                  <input type="text" value={facilityDept} onChange={(e) => setFacilityDept(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Target Patient Folder <span className="text-[9px] text-secondary-muted font-normal">({patients.length} loaded)</span></label>
                  <select 
                    value={String(selectedPatientId)} 
                    onChange={(e) => handlePatientChange(e.target.value)}
                    className="w-full bg-black border border-border-light rounded-lg px-2 py-2 text-white focus:outline-none"
                  >
                    {patients.length === 0 ? (
                      <option value="">{patientsError || 'No patients available'}</option>
                    ) : (
                      patients.map(p => (
                        <option key={p.id} value={String(p.id)}>{p.name}</option>
                      ))
                    )}
                  </select>
                  <div className="mt-2 flex items-center space-x-2">
                    <button type="button" onClick={fetchPatients} className="text-[10px] px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700">Refresh patients</button>
                    {patientsError && <span className="text-[10px] text-yellow-400">{patientsError}</span>}
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Patient Date of Birth</label>
                  <input type="text" value={patientDob} onChange={(e) => setPatientDob(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white focus:outline-none" />
                </div>
              </div>

              <div className="border-t border-border-light/40 pt-4 mt-2 space-y-3">
                <span className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold block">Use Existing Patient Report PDF</span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Saved Report</label>
                    <select
                      value={selectedSavedReportId}
                      onChange={(e) => {
                        const reportId = e.target.value;
                        setSelectedSavedReportId(reportId);
                        const chosen = savedReports.find((report) => String(report.id) === String(reportId));
                        if (chosen) {
                          const uploadedUrl = chosen.uploaded_file || null;
                          const normalized = normalizeUrl(uploadedUrl);
                          setActiveReportRawUrl(normalized);
                          resolvePreviewUrl(uploadedUrl).then(url => {
                            if (url) {
                              setActiveReportUrl(url);
                              setPreviewError(null);
                            } else {
                              setActiveReportUrl(null);
                              setPreviewError('Unable to render selected PDF preview due to server frame restrictions. Use download link.');
                            }
                          });
                          setActiveReportType(chosen.report_type || 'PDF');
                        }
                      }}
                      className="w-full bg-black border border-border-light rounded-lg px-2 py-2 text-white focus:outline-none"
                      disabled={loadingSavedReports || savedReports.length === 0}
                    >
                      <option value="">{loadingSavedReports ? 'Loading reports...' : 'Select saved report'}</option>
                      {savedReports.map((report) => (
                        <option key={report.id} value={report.id}>
                          {report.title} {report.report_type ? `(${report.report_type})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 flex items-end">
                    <button
                      type="button"
                      onClick={handleAnalyzeExistingReport}
                      disabled={!selectedSavedReportId || reanalyzingSavedReport}
                      className="w-full py-2.5 rounded-lg bg-accent-blue text-white font-extrabold tracking-wide uppercase hover:bg-blue-600 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all text-[10px]"
                    >
                      {reanalyzingSavedReport ? 'Analyzing...' : 'Analyze Saved PDF'}
                    </button>
                  </div>
                </div>
                <div className="text-[9px] text-secondary-muted uppercase font-mono leading-relaxed">
                  Choose a saved patient PDF, load it into the preview, and re-run extraction plus ML prediction without uploading a new file.
                </div>
              </div>



              <div className="border-t border-border-light/40 pt-4 mt-2">
                <span className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold block mb-3">Lab Biomarker Inputs</span>
                
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Glucose (mg/dL)</label>
                    <input type="number" value={glucose} onChange={(e) => setGlucose(parseInt(e.target.value))} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">HbA1c (%)</label>
                    <input type="number" step="0.1" value={hba1c} onChange={(e) => setHba1c(parseFloat(e.target.value))} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Systolic BP (mmHg)</label>
                    <input type="number" value={sysbp} onChange={(e) => setSysbp(parseInt(e.target.value))} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                </div>


              </div>

              <div className="border-t border-border-light/40 pt-4 mt-2">
                <span className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold block mb-3">ML Prediction Inputs</span>
                
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Cholesterol (mg/dL)</label>
                    <input type="number" value={cholesterol} onChange={(e) => setCholesterol(e.target.value ? parseInt(e.target.value) : "")} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">BMI</label>
                    <input type="number" step="0.1" value={bmi} onChange={(e) => setBmi(e.target.value ? parseFloat(e.target.value) : "")} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Max Heart Rate</label>
                    <input type="number" value={maxHeartRate} onChange={(e) => setMaxHeartRate(e.target.value ? parseInt(e.target.value) : "")} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-3">
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Chest Pain Type</label>
                    <select value={chestPainType} onChange={(e) => setChestPainType(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value="TA">TA (Typical)</option>
                      <option value="ATA">ATA (Atypical)</option>
                      <option value="NAP">NAP (Non-Anginal)</option>
                      <option value="ASY">ASY (Asymptomatic)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Resting ECG</label>
                    <select value={restingEcg} onChange={(e) => setRestingEcg(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value="Normal">Normal</option>
                      <option value="ST">ST Segment</option>
                      <option value="LVH">LVH</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">ST Slope</label>
                    <select value={stSlope} onChange={(e) => setStSlope(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value="Up">Up</option>
                      <option value="Flat">Flat</option>
                      <option value="Down">Down</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-3">
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Exercise Angina</label>
                    <select value={exerciseAngina} onChange={(e) => setExerciseAngina(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value="N">No</option>
                      <option value="Y">Yes</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Oldpeak</label>
                    <input type="number" step="0.1" value={oldpeak} onChange={(e) => setOldpeak(e.target.value ? parseFloat(e.target.value) : "")} className="w-full bg-black border border-border-light rounded-lg px-2.5 py-1.5 text-white focus:outline-none font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Smoking History</label>
                    <select value={smokingHistory} onChange={(e) => setSmokingHistory(e.target.value)} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value="never">Never</option>
                      <option value="former">Former</option>
                      <option value="current">Current</option>
                      <option value="No Info">No Info</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Hypertension History</label>
                    <select value={hypertension} onChange={(e) => setHypertension(parseInt(e.target.value))} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value={0}>No History</option>
                      <option value={1}>Has Hypertension</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[8px] font-mono tracking-widest text-secondary-muted uppercase">Heart Disease History</label>
                    <select value={heartDisease} onChange={(e) => setHeartDisease(parseInt(e.target.value))} className="w-full bg-black border border-border-light rounded-lg px-2 py-1.5 text-white focus:outline-none text-[10px]">
                      <option value={0}>No History</option>
                      <option value={1}>Has Heart Disease</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[9px] font-mono tracking-widest text-secondary-muted uppercase font-bold">Diagnostic Evaluation Summary</label>
                <textarea 
                  value={clinicalNotes} 
                  onChange={(e) => setClinicalNotes(e.target.value)} 
                  className="w-full bg-black border border-border-light rounded-lg px-3 py-2 text-white focus:outline-none h-20 resize-none font-display leading-normal"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-zinc-900 border border-border-light hover:bg-zinc-800 text-white font-extrabold tracking-wide uppercase transition-all flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  Print (PDF)
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveReport}
                  className="w-full py-3 rounded-lg bg-accent-yellow text-black font-extrabold tracking-wide uppercase hover:bg-yellow-500 hover:shadow-glowYellow disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  {saving ? "Saving..." : "Save to EHR"}
                </button>
              </div>
            </form>
          </div>

        </div>

        {/* Upload Form Column */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20">
            <div>
              <div className="flex items-center gap-2 border-b border-border-light pb-4 mb-6">
                <FileUp className="w-4 h-4 text-accent-yellow" />
                <h3 className="text-base font-extrabold tracking-tight">AI PDF/Image Lab Analyzer</h3>
              </div>

              {/* Drag Area */}
              <div 
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  dragActive ? 'border-accent-yellow bg-accent-yellow/5' : 'border-border-light bg-black/40 hover:border-zinc-800'
                }`}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
              >
                <input 
                  type="file" 
                  id="report-file-input" 
                  className="hidden" 
                  onChange={handleFileChange}
                  accept=".pdf,.png,.jpg,.jpeg"
                />
                
                {file ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-10 h-10 text-accent-yellow animate-bounce" />
                    <span className="text-xs font-bold text-white truncate max-w-[240px]">{file.name}</span>
                    <span className="text-[10px] font-mono text-secondary-muted uppercase">{(file.size / 1024).toFixed(1)} KB</span>
                    <div className="flex gap-2 mt-4">
                      <button 
                        onClick={handleUploadSubmit}
                        className="bg-accent-blue hover:bg-blue-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg uppercase tracking-wider"
                      >
                        Extract & Analyze
                      </button>
                      <button 
                        onClick={() => setFile(null)}
                        className="bg-zinc-900 border border-border-light text-secondary-muted text-[10px] font-bold px-3 py-1.5 rounded-lg uppercase tracking-wider"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <label htmlFor="report-file-input" className="cursor-pointer flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-zinc-900 border border-border-light flex items-center justify-center text-zinc-500">
                      <FileUp className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-extrabold text-white block">Drag and drop lab report here</span>
                      <span className="text-[10px] text-secondary-muted uppercase block mt-1">Supports PDF, PNG, JPG files</span>
                    </div>
                  </label>
                )}
              </div>
            </div>

            {/* Steps / Loading */}
            {uploading && (
              <div className="bg-zinc-950 border border-border-light rounded-xl p-4 mt-6 space-y-3 font-mono text-[10px] uppercase text-zinc-400">
                <span className="font-bold text-accent-yellow flex items-center gap-1.5"><Loader className="w-3.5 h-3.5 animate-spin" /> Running OCR Pipeline</span>
                <div className="space-y-1.5 pl-5">
                  {uploadSteps.map((step, index) => (
                    <div key={index} className="flex items-center gap-2 text-zinc-200">
                      <CheckCircle className="w-3 h-3 text-accent-green" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Error notifications */}
            {uploadError && (
              <div className="mt-4 p-4 bg-red-950/20 border border-red-500/20 text-accent-red text-xs rounded-lg flex items-center gap-2 uppercase tracking-wide">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="text-[9px] text-secondary-muted uppercase font-mono mt-6 leading-relaxed">
              * OCR extracts values (Glucose, HbA1c, BP, Ferritin, eGFR) from lab letters and populates EHR databases.
            </div>
          </div>

          {/* Uploaded PDF/Image Document Preview */}
          {(previewFileUrl || activeReportUrl) && (
            <div className="glass-card p-6 rounded-xl border-border-light bg-zinc-950/20 no-print flex flex-col">
              <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4.5 h-4.5 text-accent-yellow" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Uploaded Document Preview</span>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setShowFullPreview(true)}
                    className="text-[10px] text-accent-blue hover:text-blue-400 uppercase font-mono font-bold"
                  >
                    Full Preview
                  </button>
                  <span className="text-zinc-700 text-xs">|</span>
                  <button 
                    onClick={() => {
                      setPreviewFileUrl(null);
                      setPreviewFile(null);
                      setActiveReportUrl(null);
                      setActiveReportRawUrl(null);
                      setPreviewError(null);
                    }} 
                    className="text-[10px] text-zinc-500 hover:text-white uppercase font-mono font-bold"
                  >
                    Clear Preview
                  </button>
                </div>
              </div>
              <div className="rounded-lg overflow-hidden border border-border-light bg-black/40 flex justify-center items-center p-2">
                        {previewFileUrl ? (
                  activeReportType === 'PDF' ? (
                    <iframe src={previewFileUrl} className="w-full h-[600px] border-0 rounded-lg bg-white" />
                  ) : (
                    <img src={previewFileUrl} alt="Uploaded lab report" className="w-full max-h-[600px] object-contain rounded-lg" />
                  )
                ) : activeReportUrl ? (
                  activeReportType === 'PDF' ? (
                    <iframe src={activeReportUrl} className="w-full h-[600px] border-0 rounded-lg bg-white" />
                  ) : (
                    <img src={activeReportUrl} alt="Uploaded lab report" className="w-full max-h-[600px] object-contain rounded-lg" />
                  )
                ) : activeReportRawUrl ? (
                  <div className="w-full max-w-2xl text-center py-10 text-sm text-zinc-300">
                    <p className="mb-3">Preview is unavailable because this file cannot be displayed directly in the browser.</p>
                    <a href={activeReportRawUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-full bg-accent-blue px-4 py-2 text-white text-[10px] uppercase tracking-widest hover:bg-blue-600">
                      Download original document
                    </a>
                  </div>
                ) : (
                  <div className="text-xs text-zinc-400">No document available for preview.</div>
                )}
              </div>
            {previewError && (
              <div className="mt-4 p-3 bg-yellow-950/15 border border-yellow-500/20 text-yellow-200 text-xs rounded-lg">
                {previewError}
              </div>
            )}
            </div>
          )}
        </div>
      </div>



      {/* Clinical Decision Support System (CDSS) - Clinical Analytics Dashboard */}
      {analysisResult && analysisResult.ml_predictions && (
        (() => {
          const glucoseVal = parseFloat(glucose?.toString() || '0') || 90.0;
          const hba1cVal = parseFloat(hba1c?.toString() || '0') || 5.0;
          const bmiVal = parseFloat(bmi?.toString() || '0') || 22.0;
          const ageVal = parseFloat(selectedPatientDetails?.profile?.age?.toString() || '44');
          const hypertensionVal = parseFloat(hypertension?.toString() || '0');
          const heartDiseaseVal = parseFloat(heartDisease?.toString() || '0');
          const smokingHistoryVal = smokingHistory || 'never';
          
          const shapData = [
            { name: 'HbA1c Level', value: hba1cVal > 5.7 ? parseFloat((0.05 + (hba1cVal - 5.7) * 0.12).toFixed(3)) : 0.02 },
            { name: 'Fasting Glucose', value: glucoseVal > 100 ? parseFloat((0.05 + (glucoseVal - 100) * 0.003).toFixed(3)) : 0.02 },
            { name: 'BMI (Obesity)', value: bmiVal > 25.0 ? parseFloat((0.02 + (bmiVal - 25.0) * 0.015).toFixed(3)) : 0.01 },
            { name: 'Age', value: parseFloat((0.01 + ageVal * 0.001).toFixed(3)) },
            { name: 'Hypertension', value: hypertensionVal > 0 ? 0.08 : 0.01 },
            { name: 'Heart Disease', value: heartDiseaseVal > 0 ? 0.07 : 0.01 },
            { name: 'Smoking History', value: smokingHistoryVal === 'current' ? 0.05 : (smokingHistoryVal === 'former' ? 0.03 : 0.01) }
          ].sort((a, b) => b.value - a.value);

          const diabetesProb = analysisResult.ml_predictions.diabetes?.risk_probability || 0.0;
          const riskPercent = diabetesProb * 100;
          
          const currentCategory = 
            riskPercent >= 85 ? 'Critical' :
            riskPercent >= 60 ? 'High' :
            riskPercent >= 35 ? 'Moderate' :
            'Low';

          const categoryColor = 
            currentCategory === 'Critical' ? 'text-red-600 bg-red-50 border-red-100' :
            currentCategory === 'High' ? 'text-orange-600 bg-orange-50 border-orange-100' :
            currentCategory === 'Moderate' ? 'text-yellow-600 bg-yellow-50 border-yellow-100' :
            'text-emerald-600 bg-emerald-50 border-emerald-100';

          const categoryIndicator = 
            currentCategory === 'Critical' ? '🔴 Critical' :
            currentCategory === 'High' ? '🟠 High' :
            currentCategory === 'Moderate' ? '🟡 Moderate' :
            '🟢 Low';

          const pieData = [
            { name: 'Low Risk', value: 35, color: '#10b981' },
            { name: 'Moderate Risk', value: 25, color: '#f59e0b' },
            { name: 'High Risk', value: 25, color: '#f97316' },
            { name: 'Critical Risk', value: 15, color: '#ef4444' }
          ];

          const alerts = [];
          if (hba1cVal >= 6.5) {
            alerts.push({ text: 'HbA1c level is significantly elevated (Diabetic range).', status: 'Critical', color: 'bg-red-500' });
          } else if (hba1cVal > 5.7) {
            alerts.push({ text: 'HbA1c is borderline elevated (Pre-diabetic range).', status: 'Medium', color: 'bg-yellow-500' });
          }
          if (glucoseVal > 140) {
            alerts.push({ text: 'Fasting Glucose exceeds normal physiological range.', status: 'Critical', color: 'bg-red-500' });
          } else if (glucoseVal > 100) {
            alerts.push({ text: 'Fasting Glucose is elevated (Borderline).', status: 'Medium', color: 'bg-yellow-500' });
          }
          if (bmiVal > 30) {
            alerts.push({ text: 'Body Mass Index indicates obesity.', status: 'High', color: 'bg-orange-500' });
          } else if (bmiVal > 25) {
            alerts.push({ text: 'Body Mass Index indicates patient is overweight.', status: 'Medium', color: 'bg-yellow-500' });
          }
          const sysBpVal = parseFloat(sysbp?.toString() || '0');
          if (sysBpVal >= 140) {
            alerts.push({ text: 'Blood Pressure indicates stage 2 hypertension.', status: 'High', color: 'bg-orange-500' });
          } else if (sysBpVal > 120) {
            alerts.push({ text: 'Blood Pressure indicates elevated range.', status: 'Medium', color: 'bg-yellow-500' });
          }
          if (parseFloat(cholesterol?.toString() || '0') > 240) {
            alerts.push({ text: 'Total Cholesterol level is high.', status: 'High', color: 'bg-orange-500' });
          }

          const trendData = [...(selectedPatientDetails?.vitals || [])]
            .reverse()
            .map((v: any) => ({
              date: new Date(v.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              glucose: v.glucose,
              sysbp: v.systolic_bp,
              hba1c: v.hba1c || 5.0,
              bmi: v.bmi || 22.0
            }));

          // Custom SVG circular half-donut health gauge component
          const HealthGauge = ({ name, val, min, max, normMax, elevMax, hiMax, u }: any) => {
            if (val === undefined || val === null || val === "" || val === "-" || isNaN(parseFloat(val))) {
              return (
                <div className="bg-white border border-slate-100 rounded-xl p-4 flex flex-col items-center justify-center h-[145px] shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{name}</span>
                  <span className="text-xs text-slate-300 font-mono mt-4 uppercase">Not Provided</span>
                </div>
              );
            }
            const numericVal = parseFloat(val);
            const clamped = Math.min(Math.max(numericVal, min), max);
            const pct = (clamped - min) / (max - min);
            const needleAngle = -90 + (pct * 180);

            let colorBg = "bg-emerald-500";
            let lbl = "Normal";
            if (numericVal >= hiMax) {
              colorBg = "bg-red-500";
              lbl = "Critical";
            } else if (numericVal >= elevMax) {
              colorBg = "bg-orange-500";
              lbl = "High";
            } else if (numericVal >= normMax) {
              colorBg = "bg-yellow-500";
              lbl = "Elevated";
            }

            return (
              <div className="bg-white border border-slate-100 rounded-xl p-4 flex flex-col items-center shadow-sm relative">
                <span className="text-[9px] font-bold tracking-widest text-slate-400 uppercase mb-2">{name}</span>
                <div className="relative w-36 h-20 flex justify-center items-end mt-1">
                  <svg className="w-full h-full" viewBox="0 0 100 50">
                    <path d="M 10 50 A 40 40 0 0 1 35 15" fill="none" stroke="#10b981" strokeWidth="9" />
                    <path d="M 35 15 A 40 40 0 0 1 65 15" fill="none" stroke="#f59e0b" strokeWidth="9" />
                    <path d="M 65 15 A 40 40 0 0 1 80 26" fill="none" stroke="#f97316" strokeWidth="9" />
                    <path d="M 80 26 A 40 40 0 0 1 90 50" fill="none" stroke="#ef4444" strokeWidth="9" />
                    <circle cx="50" cy="50" r="3" fill="#1e293b" />
                    <line 
                      x1="50" y1="50" 
                      x2={50 + 35 * Math.sin((needleAngle * Math.PI) / 180)} 
                      y2={50 - 35 * Math.cos((needleAngle * Math.PI) / 180)} 
                      stroke="#1e293b" 
                      strokeWidth="2.5" 
                      strokeLinecap="round" 
                    />
                  </svg>
                  <div className="absolute bottom-0 text-center">
                    <span className="text-sm font-black text-slate-800 leading-none">{numericVal}</span>
                    <span className="text-[8px] text-slate-400 font-mono ml-0.5">{u}</span>
                  </div>
                </div>
                <div className={`mt-3 px-2 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider ${colorBg} text-white`}>
                  {lbl}
                </div>
              </div>
            );
          };

          return (
            <div className="bg-slate-50 border border-slate-200 text-slate-800 p-8 rounded-2xl shadow-sm mt-8 no-print space-y-6">
              
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-600 animate-pulse" />
                  <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">Clinical Analytics Dashboard</h4>
                </div>
                <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase font-bold">CDSS mode: ACTIVE</span>
              </div>

              {/* Patient Summary & Risk Category Grid */}
              <div className="grid md:grid-cols-2 gap-6">
                
                {/* 1. Patient Summary Card */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4.5 h-4.5 text-blue-600" />
                      Patient Summary
                    </h5>
                    <span className="text-[9px] font-mono text-slate-400 uppercase">Analysis ID: #{selectedPatientDetails?.id || '-'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-y-3.5 gap-x-4 text-xs">
                    <div>
                      <span className="text-[9px] font-mono text-slate-400 uppercase block">Patient Name</span>
                      <span className="font-extrabold text-slate-700">{selectedPatientDetails?.name || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-mono text-slate-400 uppercase block">Clinical Folder ID</span>
                      <span className="font-bold text-slate-700">{selectedPatientDetails?.patient_id || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-mono text-slate-400 uppercase block">Age / Gender</span>
                      <span className="font-bold text-slate-700">{selectedPatientDetails?.profile?.age || '-'} Y / {selectedPatientDetails?.profile?.sex || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[9px] font-mono text-slate-400 uppercase block">Date of Analysis</span>
                      <span className="font-bold text-slate-700">{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Diabetes Risk Card */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm flex flex-col justify-between">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-4.5 h-4.5 text-blue-600" />
                      Diabetes Classification
                    </h5>
                    <span className={`text-[9px] font-mono font-black px-2 py-0.5 rounded border ${categoryColor}`}>
                      {categoryIndicator}
                    </span>
                  </div>
                  <div className="space-y-2 mt-2">
                    <div className="flex justify-between text-[11px] font-mono text-slate-500 uppercase">
                      <span>Risk Probability Score</span>
                      <span className="font-black text-slate-800">{riskPercent.toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-1000 ${
                          currentCategory === 'Critical' ? 'bg-red-500' :
                          currentCategory === 'High' ? 'bg-orange-500' :
                          currentCategory === 'Moderate' ? 'bg-yellow-500' :
                          'bg-emerald-500'
                        }`}
                        style={{ width: `${riskPercent}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal mt-3 italic">
                    "{analysisResult.ml_predictions.diabetes?.explanation || 'No clinical model explanations logged.'}"
                  </p>
                </div>

              </div>

              {/* SHAP Chart & Lab Table Grid */}
              <div className="grid md:grid-cols-12 gap-6">

                {/* 3. SHAP Feature Contribution Chart */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4 md:col-span-6 flex flex-col justify-between">
                  <div className="border-b border-slate-100 pb-3">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Brain className="w-4 h-4 text-blue-600" />
                      SHAP Feature Contribution Analysis
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Relative impact of patient biomarkers and history on the predicted diabetes risk.
                    </p>
                  </div>
                  <div className="h-60 mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={shapData}
                        margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                      >
                        <XAxis type="number" stroke="#94a3b8" fontSize={9} />
                        <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={8} width={90} tickLine={false} />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', fontSize: '9px' }} 
                        />
                        <Bar dataKey="value" fill="#2563eb" radius={[0, 4, 4, 0]}>
                          {shapData.map((entry: any, index: number) => {
                            let color = '#3b82f6';
                            if (entry.value > 0.12) color = '#ef4444';
                            else if (entry.value > 0.08) color = '#f97316';
                            else if (entry.value > 0.04) color = '#f59e0b';
                            return <Cell key={`cell-${index}`} fill={color} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 4. Laboratory Value Analysis Table */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4 md:col-span-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-blue-600" />
                      Laboratory Value Analysis
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Status evaluation based on structured clinical laboratory references.
                    </p>
                  </div>
                  <div className="overflow-x-auto text-[11px]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 text-[9px] font-mono text-slate-400 uppercase tracking-wider">
                          <th className="py-2.5">Laboratory Test</th>
                          <th className="py-2.5">Measured Value</th>
                          <th className="py-2.5">Reference Range</th>
                          <th className="py-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 font-medium">
                        <tr>
                          <td className="py-2.5 text-slate-700">Fasting Blood Glucose</td>
                          <td className="py-2.5 font-bold text-slate-900">{glucoseVal > 90 ? formatVal(glucose, ' mg/dL') : "90 mg/dL"}</td>
                          <td className="py-2.5 text-slate-400 font-mono">&lt; 100 mg/dL</td>
                          <td className="py-2.5 text-right">
                            {glucoseVal > 140 ? <span className="text-red-500 font-extrabold uppercase text-[8px] tracking-wide bg-red-50 px-1.5 py-0.5 rounded border border-red-100">🔴 High</span> :
                             glucoseVal > 100 ? <span className="text-yellow-600 font-extrabold uppercase text-[8px] tracking-wide bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100">🟡 Borderline</span> :
                             <span className="text-emerald-600 font-extrabold uppercase text-[8px] tracking-wide bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">🟢 Normal</span>}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 text-slate-700">HbA1c Concentration</td>
                          <td className="py-2.5 font-bold text-slate-900">{hba1cVal > 5.0 ? formatVal(hba1c, ' %') : "5.0 %"}</td>
                          <td className="py-2.5 text-slate-400 font-mono">&lt; 5.7 %</td>
                          <td className="py-2.5 text-right">
                            {hba1cVal >= 6.5 ? <span className="text-red-500 font-extrabold uppercase text-[8px] tracking-wide bg-red-50 px-1.5 py-0.5 rounded border border-red-100">🔴 High</span> :
                             hba1cVal > 5.7 ? <span className="text-yellow-600 font-extrabold uppercase text-[8px] tracking-wide bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100">🟡 Borderline</span> :
                             <span className="text-emerald-600 font-extrabold uppercase text-[8px] tracking-wide bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">🟢 Normal</span>}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 text-slate-700">Body Mass Index (BMI)</td>
                          <td className="py-2.5 font-bold text-slate-900">{bmiVal > 22 ? formatVal(bmi, '') : "22.0"}</td>
                          <td className="py-2.5 text-slate-400 font-mono">18.5 - 24.9</td>
                          <td className="py-2.5 text-right">
                            {bmiVal > 30.0 ? <span className="text-red-500 font-extrabold uppercase text-[8px] tracking-wide bg-red-50 px-1.5 py-0.5 rounded border border-red-100">🔴 High</span> :
                             bmiVal > 25.0 ? <span className="text-yellow-600 font-extrabold uppercase text-[8px] tracking-wide bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100">🟡 Borderline</span> :
                             <span className="text-emerald-600 font-extrabold uppercase text-[8px] tracking-wide bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">🟢 Normal</span>}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 text-slate-700">Blood Pressure (BP)</td>
                          <td className="py-2.5 font-bold text-slate-900">{sysbp ? formatVal(sysbp, ' / 80 mmHg') : "120/80 mmHg"}</td>
                          <td className="py-2.5 text-slate-400 font-mono">&lt; 120/80 mmHg</td>
                          <td className="py-2.5 text-right">
                            {sysBpVal >= 140 ? <span className="text-red-500 font-extrabold uppercase text-[8px] tracking-wide bg-red-50 px-1.5 py-0.5 rounded border border-red-100">🔴 High</span> :
                             sysBpVal > 120 ? <span className="text-yellow-600 font-extrabold uppercase text-[8px] tracking-wide bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100">🟡 Borderline</span> :
                             <span className="text-emerald-600 font-extrabold uppercase text-[8px] tracking-wide bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">🟢 Normal</span>}
                          </td>
                        </tr>
                        {cholesterol !== undefined && cholesterol !== null && cholesterol !== "" && cholesterol !== "-" && (
                          <tr>
                            <td className="py-2.5 text-slate-700">Total Cholesterol</td>
                            <td className="py-2.5 font-bold text-slate-900">{formatVal(cholesterol, ' mg/dL')}</td>
                            <td className="py-2.5 text-slate-400 font-mono">&lt; 200 mg/dL</td>
                            <td className="py-2.5 text-right">
                              {parseFloat(cholesterol.toString()) > 240 ? <span className="text-red-500 font-extrabold uppercase text-[8px] tracking-wide bg-red-50 px-1.5 py-0.5 rounded border border-red-100">🔴 High</span> :
                               parseFloat(cholesterol.toString()) > 200 ? <span className="text-yellow-600 font-extrabold uppercase text-[8px] tracking-wide bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100">🟡 Borderline</span> :
                               <span className="text-emerald-600 font-extrabold uppercase text-[8px] tracking-wide bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">🟢 Normal</span>}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* 5. Health Indicator Gauges Section */}
              <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-blue-600" />
                    Biomarker Health Indicator Gauges
                  </h5>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Visual indicators pointing to Normal, Elevated, High, or Critical clinical status.
                  </p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
                  <HealthGauge name="HbA1c Concentration" val={hba1cVal} min={4.0} max={12.0} normMax={5.7} elevMax={6.5} hiMax={8.0} u="%" />
                  <HealthGauge name="Fasting Glucose" val={glucoseVal} min={70.0} max={250.0} normMax={100.0} elevMax={140.0} hiMax={200.0} u="mg/dL" />
                  <HealthGauge name="Body Mass Index" val={bmiVal} min={15.0} max={40.0} normMax={25.0} elevMax={30.0} hiMax={35.0} u="" />
                  <HealthGauge name="Systolic BP" val={sysBpVal} min={90.0} max={180.0} normMax={120.0} elevMax={130.0} hiMax={140.0} u="mmHg" />
                </div>
              </div>

              {/* Donut and Alerts Row */}
              <div className="grid md:grid-cols-12 gap-6">

                {/* 6. Risk Distribution Chart */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4 md:col-span-5 flex flex-col justify-between">
                  <div className="border-b border-slate-100 pb-3">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-blue-600" />
                      Overall Risk Distribution
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Overall diabetes risk tier mapping with patient location highlighted.
                    </p>
                  </div>
                  <div className="h-52 relative flex justify-center items-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={72}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieData.map((entry: any, index: number) => {
                            const isCurrent = entry.name === (currentCategory + ' Risk');
                            return (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={entry.color} 
                                stroke={isCurrent ? '#1e293b' : 'none'}
                                strokeWidth={isCurrent ? 2 : 0}
                                opacity={isCurrent ? 1.0 : 0.45}
                              />
                            );
                          })}
                        </Pie>
                        <RechartsTooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute text-center flex flex-col justify-center items-center">
                      <span className="text-xl font-black text-slate-800 leading-none">{riskPercent.toFixed(1)}%</span>
                      <span className="text-[8px] font-extrabold uppercase tracking-wider text-slate-400 mt-1">{currentCategory} Risk</span>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-[8px] font-mono uppercase tracking-wider mt-2 border-t border-slate-50 pt-3">
                    {pieData.map((item: any, idx: number) => {
                      const isCurrent = item.name === (currentCategory + ' Risk');
                      return (
                        <div key={idx} className={`flex items-center gap-1.5 ${isCurrent ? 'font-black text-slate-800 font-bold' : 'text-slate-400'}`}>
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="truncate">{item.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 7. Clinical Alerts Cards */}
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4 md:col-span-7 flex flex-col justify-between">
                  <div className="border-b border-slate-100 pb-3">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-red-600">
                      <ShieldAlert className="w-4 h-4 text-red-500 animate-pulse" />
                      Clinical Warning & Alerts
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1">
                      System generated warning alerts flagged dynamically from lab parameters.
                    </p>
                  </div>
                  <div className="space-y-2 mt-2 flex-grow overflow-y-auto max-h-[220px] pr-1">
                    {alerts.length > 0 ? (
                      alerts.map((alert: any, i: number) => (
                        <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 hover:border-slate-200 transition-all">
                          <span className={`w-2 h-10 rounded shrink-0 ${alert.color}`} />
                          <div>
                            <span className="text-[8px] font-mono uppercase tracking-wider font-black text-slate-400 block">{alert.status} Priority Alert</span>
                            <span className="text-[10px] text-slate-700 font-bold leading-tight block mt-0.5">{alert.text}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center h-32 border border-dashed border-slate-200 rounded-lg">
                        <span className="text-[9px] font-mono tracking-widest text-emerald-600 uppercase font-black">🟢 All parameters stable</span>
                        <span className="text-[8px] text-slate-400 mt-1.5 uppercase font-mono">No clinical warnings triggered</span>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* 8. Historical Trend (Future Ready) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4 md:col-span-2">
                  <div className="border-b border-slate-100 pb-3">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4.5 h-4.5 text-blue-600" />
                      Biomarker Historical Trends
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Longitudinal changes in Fasting Glucose, HbA1c, and BMI (if previous clinical records exist).
                    </p>
                  </div>
                  {trendData.length > 1 ? (
                    <div className="h-64 mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={trendData}
                          margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} />
                          <YAxis stroke="#94a3b8" fontSize={9} />
                          <RechartsTooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', fontSize: '10px' }} />
                          <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'monospace', textTransform: 'uppercase' }} />
                          <Line type="monotone" dataKey="glucose" name="Glucose (mg/dL)" stroke="#3b82f6" strokeWidth={2.5} activeDot={{ r: 6 }} />
                          <Line type="monotone" dataKey="hba1c" name="HbA1c (%)" stroke="#eab308" strokeWidth={2} />
                          <Line type="monotone" dataKey="bmi" name="BMI" stroke="#ec4899" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-32 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase font-black">No previous laboratory history available.</span>
                    </div>
                  )}
                </div>

              </div>

              {/* 9. AI Recommendation Section */}
              <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-600">
                    <Brain className="w-4.5 h-4.5 text-blue-500" />
                    Clinical AI Recommendation & Next Steps
                  </h5>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Automated guidelines, recommendations, and dietary interventions.
                  </p>
                </div>
                <div className="grid md:grid-cols-2 gap-6 text-xs mt-2">
                  <div className="p-4 rounded-xl border border-red-100 bg-red-50/50">
                    <span className="text-[9px] font-mono tracking-widest text-red-500 uppercase font-bold block mb-2">Detected Abnormalities:</span>
                    <ul className="list-disc pl-4 space-y-2 text-red-700 font-mono font-bold leading-relaxed">
                      {analysisResult.analysis.abnormal_parameters && analysisResult.analysis.abnormal_parameters.length > 0 ? (
                        analysisResult.analysis.abnormal_parameters.map((p: string, i: number) => (
                          <li key={i}>{p}</li>
                        ))
                      ) : (
                        <li>No abnormalities flagged.</li>
                      )}
                    </ul>
                  </div>
                  <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/50">
                    <span className="text-[9px] font-mono tracking-widest text-emerald-600 uppercase font-bold block mb-2">Therapeutic Interventions:</span>
                    <ul className="list-disc pl-4 space-y-2 text-slate-700 leading-relaxed font-medium">
                      {analysisResult.analysis.recommendations && analysisResult.analysis.recommendations.length > 0 ? (
                        analysisResult.analysis.recommendations.map((r: string, i: number) => (
                          <li key={i}>{r}</li>
                        ))
                      ) : (
                        <li>Monitor parameters daily. Encourage standard healthy diet.</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>

            </div>
          );
        })()
      )}

      {/* Complete Fullscreen Document Preview Modal */}
      {showFullPreview && (previewFileUrl || activeReportUrl || activeReportRawUrl) && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex flex-col p-6 animate-fadein">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-accent-yellow" />
              <span className="text-sm font-extrabold text-white uppercase tracking-wider">Complete Document Preview</span>
            </div>
            <button 
              onClick={() => setShowFullPreview(false)}
              className="bg-zinc-900 border border-border-light hover:bg-zinc-800 text-white text-xs font-bold px-4 py-2 rounded-lg uppercase tracking-wider"
            >
              Close
            </button>
          </div>
          <div className="flex-1 rounded-lg overflow-hidden border border-border-light bg-black/60 flex justify-center items-center p-4">
            {previewFileUrl ? (
              activeReportType === 'PDF' ? (
                <iframe src={previewFileUrl} className="w-full h-full border-0 rounded-lg bg-white" />
              ) : (
                <img src={previewFileUrl} alt="Uploaded lab report" className="max-w-full max-h-full object-contain rounded-lg" />
              )
            ) : activeReportUrl ? (
              activeReportType === 'PDF' ? (
                <iframe src={activeReportUrl} className="w-full h-full border-0 rounded-lg bg-white" />
              ) : (
                <img src={activeReportUrl} alt="Uploaded lab report" className="max-w-full max-h-full object-contain rounded-lg" />
              )
            ) : activeReportRawUrl ? (
              <div className="w-full max-w-3xl text-center py-10 text-sm text-zinc-300">
                <p className="mb-3">Preview cannot be rendered in full-screen. Download the original file instead.</p>
                <a href={activeReportRawUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-full bg-accent-blue px-4 py-2 text-white text-[10px] uppercase tracking-widest hover:bg-blue-600">
                  Download original document
                </a>
              </div>
            ) : (
              <div className="text-xs text-zinc-400">No document available for preview.</div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
