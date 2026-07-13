/* ----------------------------------------------------
   MediFlow AI - JavaScript Application Controller
   EHR Database, ML Scoring Engine, & PDF Printer
------------------------------------------------------- */

// Doctor Professional State Database
const doctorProfile = {
  name: 'Dr. Julian Schmidt',
  specialty: 'Senior Cardiologist',
  dept: 'Cardio-Metabolic Division',
  room: 'Room 408',
  status: 'available' // 'available' (green), 'surgery' (red), 'oncall' (yellow)
};

// In-Memory Patient EHR Database
const patientDB = [
  { id: 'pat-1', name: 'Emily Thorne', age: 44, sex: 'Female', history: 'Type 2 Diabetes, Stage 1 Hypertension', glucose: 214, hba1c: 8.5, sysbp: 148, diabp: 95, egfr: 58, dob: '1982-11-14', ferritin: 12, bnp: 420, weight: 81, height: 168, bloodtype: 'A+', allergies: 'Penicillin, Gluten', doctor: 'Dr. Julian Schmidt' },
  { id: 'pat-2', name: 'Marcus Eliza', age: 61, sex: 'Female', history: 'Coronary Artery Disease, Post-op Recovery', glucose: 135, hba1c: 6.2, sysbp: 155, diabp: 90, egfr: 72, dob: '1965-04-22', ferritin: 85, bnp: 680, weight: 79, height: 172, bloodtype: 'O+', allergies: 'Sulfa Drugs', doctor: 'Dr. Sarah Smith' },
  { id: 'pat-3', name: 'Chen Wei', age: 35, sex: 'Male', history: 'Allergic Asthma, Acute ER Intake', glucose: 110, hba1c: 5.4, sysbp: 122, diabp: 80, egfr: 95, dob: '1991-08-09', ferritin: 120, bnp: 45, weight: 70, height: 178, bloodtype: 'B+', allergies: 'None', doctor: 'Dr. Julian Schmidt' },
  { id: 'pat-4', name: 'O\'Neill Sarah', age: 52, sex: 'Female', history: 'Joint Osteoarthritis, Rehab Therapy', glucose: 95, hba1c: 5.2, sysbp: 118, diabp: 75, egfr: 88, dob: '1974-12-30', ferritin: 48, bnp: 32, weight: 65, height: 162, bloodtype: 'AB+', allergies: 'Aspirin', doctor: 'Dr. Sarah Smith' }
];

let activePatientId = 'pat-1';

// Global App State
const appState = {
  currentPage: 'page-landing',
  activePatientMetric: 'bp',
  
  // Patient Trends Data
  patientTrends: {
    bp: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      systolic: [130, 138, 148, 136, 142, 145],
      diastolic: [84, 90, 95, 88, 92, 94]
    },
    glucose: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      values: [175, 192, 214, 180, 201, 230]
    },
    weight: {
      labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6'],
      values: [81.5, 81.0, 80.6, 79.9, 79.7, 81.0]
    }
  }
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initPageRouter();
  initPatientsRegistry();
  initMLPredictor();
  initReportCreator();
  initDocAssistantChat();
  initPatientDashboard();
  initDoctorSettings();
  
  // Initial draw
  updatePatientDropdowns();
  renderPatientsTable();
  renderAdmissionsList();
  updateDoctorSidebarProfile();
});

// SPA Router
function showPage(pageId) {
  // Hide active page
  const activeEl = document.querySelector('.page.active-page');
  if (activeEl) {
    activeEl.classList.remove('active-page');
    activeEl.style.display = 'none';
  }

  // Show new page
  const targetEl = document.getElementById(pageId);
  if (targetEl) {
    appState.currentPage = pageId;
    targetEl.style.display = 'block';
    
    setTimeout(() => {
      targetEl.classList.add('active-page');
      
      // If entering patient hub, draw patient charts
      if (pageId === 'page-pat-overview') {
        renderPatientHubCharts(appState.activePatientMetric);
        recalculatePatientHealthScore();
      }
    }, 20);
  }
}

function initPageRouter() {
  // Landing & logins triggers
  document.getElementById('landing-btn-login').onclick = () => showPage('page-doc-login');
  document.getElementById('btn-enter-clinical').onclick = () => showPage('page-doc-login');
  document.getElementById('btn-enter-patient').onclick = () => showPage('page-pat-login');

  document.getElementById('btn-submit-doc-login').onclick = () => showPage('page-doc-overview');
  document.getElementById('btn-submit-pat-login').onclick = () => showPage('page-pat-overview');

  // Sidebar link routing listeners
  document.querySelectorAll('.sidebar-link').forEach(link => {
    const target = link.getAttribute('data-target');
    if (target) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        showPage(target);
      });
    }
  });
}

// Doctor settings profile editor
function initDoctorSettings() {
  const btnSaveDoc = document.getElementById('btn-save-doc-profile');
  if (btnSaveDoc) {
    btnSaveDoc.addEventListener('click', () => {
      saveDoctorProfile();
    });
  }
}

function saveDoctorProfile() {
  const name = document.getElementById('edit-doc-name').value.trim();
  const specialty = document.getElementById('edit-doc-specialty').value.trim();
  const dept = document.getElementById('edit-doc-dept').value.trim();
  const room = document.getElementById('edit-doc-room').value.trim();
  const status = document.getElementById('edit-doc-status').value;

  if (!name || !specialty || !dept || !room) {
    alert("Please enter valid doctor credentials.");
    return;
  }

  // Update state
  doctorProfile.name = name;
  doctorProfile.specialty = specialty;
  doctorProfile.dept = dept;
  doctorProfile.room = room;
  doctorProfile.status = status;

  // Update sidebar displays
  updateDoctorSidebarProfile();

  alert("Doctor profile settings saved successfully. Telemetry lights synced.");
}

function updateDoctorSidebarProfile() {
  const sName = document.getElementById('doc-sidebar-name');
  const sNamePatients = document.getElementById('doc-sidebar-name-patients');
  const sNamePredictor = document.getElementById('doc-sidebar-name-predictor');
  const sNameReports = document.getElementById('doc-sidebar-name-reports');
  const sNameChat = document.getElementById('doc-sidebar-name-chat');
  const sNameSettings = document.getElementById('doc-sidebar-name-settings');

  const sStatus = document.getElementById('doc-sidebar-status');

  // Helper function to update elements safely
  const setVal = (el, val) => { if (el) el.innerText = val; };

  setVal(sName, doctorProfile.name);
  setVal(sNamePatients, doctorProfile.name);
  setVal(sNamePredictor, doctorProfile.name);
  setVal(sNameReports, doctorProfile.name);
  setVal(sNameChat, doctorProfile.name);
  setVal(sNameSettings, doctorProfile.name);

  // Compute initials avatar
  const initials = doctorProfile.name
    .split(' ')
    .filter(n => n.length > 0)
    .map(n => n[0].toUpperCase())
    .join('')
    .slice(0, 2);

  // Update all doctor sidebars avatars
  document.querySelectorAll('#page-doc-overview .profile-avatar, #page-doc-patients .profile-avatar, #page-doc-predictor .profile-avatar, #page-doc-report-creator .profile-avatar, #page-doc-assistant-chat .profile-avatar, #page-doc-settings .profile-avatar')
    .forEach(el => el.innerText = initials || 'DR');

  // Sync status dot and room text across all doctor pages
  const statusIDs = [
    'doc-sidebar-status',
    'doc-sidebar-status-patients',
    'doc-sidebar-status-predictor',
    'doc-sidebar-status-reports',
    'doc-sidebar-status-chat',
    'doc-sidebar-status-settings'
  ];

  let dotClass = 'available';
  let statusText = 'Available';

  if (doctorProfile.status === 'surgery') {
    dotClass = 'surgery'; statusText = 'In Surgery';
  } else if (doctorProfile.status === 'oncall') {
    dotClass = 'oncall'; statusText = 'On Call';
  }

  statusIDs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = `<span class="status-dot ${dotClass}"></span><span>${statusText}</span> &bull; ${doctorProfile.room}`;
    }
  });
}

// Patients registry & creator
function initPatientsRegistry() {
  const btnAdd = document.getElementById('btn-register-new-patient');
  
  btnAdd.addEventListener('click', () => {
    const name = document.getElementById('new-pat-name').value.trim();
    const age = parseInt(document.getElementById('new-pat-age').value.trim());
    const sex = document.getElementById('new-pat-sex').value;
    const history = document.getElementById('new-pat-history').value.trim();

    if (!name || isNaN(age) || !history) {
      alert("Please fill in all patient attributes before registering.");
      return;
    }

    const newId = `pat-${Date.now()}`;
    const newPatObj = {
      id: newId,
      name: name,
      age: age,
      sex: sex,
      history: history,
      glucose: 120,
      hba1c: 5.8,
      sysbp: 128,
      diabp: 82,
      egfr: 85,
      dob: '1980-01-01',
      ferritin: 50,
      bnp: 60,
      weight: 75,
      height: 170,
      bloodtype: 'A+',
      allergies: 'None',
      doctor: 'Dr. Julian Schmidt'
    };

    // Add to DB
    patientDB.push(newPatObj);
    activePatientId = newId;

    // Reset fields
    document.getElementById('new-pat-name').value = '';
    document.getElementById('new-pat-age').value = '';
    document.getElementById('new-pat-history').value = '';

    // Redraw components
    updatePatientDropdowns();
    renderPatientsTable();
    renderAdmissionsList();

    alert(`Successfully registered new patient: ${name}`);
  });
}

function renderPatientsTable() {
  const tbody = document.getElementById('patients-list-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';

  patientDB.forEach(pat => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><strong>${pat.name}</strong></td>
      <td>${pat.age}</td>
      <td>${pat.sex}</td>
      <td>${pat.history}</td>
      <td>
        <button class="premium-btn" style="padding:4px 8px; font-size:0.7rem; box-shadow:none;" onclick="selectActivePatient('${pat.id}')">Select</button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function renderAdmissionsList() {
  const tbody = document.getElementById('admissions-list-body');
  const totalStats = document.getElementById('total-patients-stat');
  if (totalStats) totalStats.innerText = patientDB.length;
  if (!tbody) return;
  tbody.innerHTML = '';

  patientDB.slice(0, 4).forEach(pat => {
    // Generate mock status configurations
    let statusClass = 'stable';
    let riskString = 'LOW';
    let riskColor = 'var(--accent-green)';
    let score = '2.1';

    if (pat.id === 'pat-1') {
      statusClass = 'critical'; riskString = 'HIGH'; riskColor = 'var(--accent-red)'; score = '8.2';
    } else if (pat.id === 'pat-2') {
      statusClass = 'observation'; riskString = 'MEDIUM'; riskColor = 'var(--accent-yellow)'; score = '5.4';
    }

    const row = document.createElement('tr');
    row.style.cursor = 'pointer';
    row.onclick = () => {
      selectActivePatient(pat.id);
      showPage('page-doc-predictor');
    };
    row.innerHTML = `
      <td><strong>${pat.name}</strong></td>
      <td>Room 10${pat.id.slice(-1)} &bull; Medical Wing</td>
      <td><span class="status-badge ${statusClass}">${statusClass}</span></td>
      <td><strong style="color: ${riskColor};">${score} / 10 (${riskString})</strong></td>
    `;
    tbody.appendChild(row);
  });
}

window.selectActivePatient = function(patId) {
  activePatientId = patId;
  updatePatientDropdowns();
  
  // Sync form inputs in Predictor & Report Creator automatically
  syncFormsWithActivePatient();
  alert(`Active clinical record folder loaded: ${patientDB.find(p => p.id === patId).name}`);
};

function updatePatientDropdowns() {
  const predictorSelect = document.getElementById('ml-input-patient-select');
  const reportSelect = document.getElementById('rep-patient-select');

  if (predictorSelect) {
    predictorSelect.innerHTML = '';
    patientDB.forEach(pat => {
      const opt = document.createElement('option');
      opt.value = pat.id;
      opt.innerText = pat.name;
      if (pat.id === activePatientId) opt.selected = true;
      predictorSelect.appendChild(opt);
    });
  }

  if (reportSelect) {
    reportSelect.innerHTML = '';
    patientDB.forEach(pat => {
      const opt = document.createElement('option');
      opt.value = pat.id;
      opt.innerText = pat.name;
      if (pat.id === activePatientId) opt.selected = true;
      reportSelect.appendChild(opt);
    });
  }
}

function syncFormsWithActivePatient() {
  const pat = patientDB.find(p => p.id === activePatientId);
  if (!pat) return;

  // ML inputs
  const inGl = document.getElementById('ml-input-glucose');
  const inA1c = document.getElementById('ml-input-hba1c');
  const inSys = document.getElementById('ml-input-sysbp');
  const inDia = document.getElementById('ml-input-diabp');
  const inEgfr = document.getElementById('ml-input-egfr');
  const inAge = document.getElementById('ml-input-age');

  if (inGl) inGl.value = pat.glucose;
  if (inA1c) inA1c.value = pat.hba1c;
  if (inSys) inSys.value = pat.sysbp;
  if (inDia) inDia.value = pat.diabp;
  if (inEgfr) inEgfr.value = pat.egfr;
  if (inAge) inAge.value = pat.age;

  // Report Creator inputs
  const rDob = document.getElementById('rep-pat-dob');
  const rGl = document.getElementById('rep-val-glucose');
  const rA1c = document.getElementById('rep-val-hba1c');
  const rSys = document.getElementById('rep-val-sysbp');
  const rEgfr = document.getElementById('rep-val-egfr');
  const rFer = document.getElementById('rep-val-ferritin');
  const rBnp = document.getElementById('rep-val-bnp');

  if (rDob) rDob.value = pat.dob;
  if (rGl) rGl.value = pat.glucose;
  if (rA1c) rA1c.value = pat.hba1c;
  if (rSys) rSys.value = pat.sysbp;
  if (rEgfr) rEgfr.value = pat.egfr;
  if (rFer) rFer.value = pat.ferritin;
  if (rBnp) rBnp.value = pat.bnp;
}

// ML Predictor Engine & Scoring
function initMLPredictor() {
  const btnRun = document.getElementById('btn-run-ml-prediction');
  const patSelect = document.getElementById('ml-input-patient-select');

  // Auto-sync when changing selected patient in dropdown
  if (patSelect) {
    patSelect.addEventListener('change', (e) => {
      activePatientId = e.target.value;
      syncFormsWithActivePatient();
    });
  }

  btnRun.addEventListener('click', () => {
    // Read input parameters
    const gl = parseFloat(document.getElementById('ml-input-glucose').value);
    const a1c = parseFloat(document.getElementById('ml-input-hba1c').value);
    const sys = parseFloat(document.getElementById('ml-input-sysbp').value);
    const dia = parseFloat(document.getElementById('ml-input-diabp').value);
    const egfr = parseFloat(document.getElementById('ml-input-egfr').value);
    const age = parseFloat(document.getElementById('ml-input-age').value);

    // Compute dynamic model classification risk score (0-10)
    let score = (gl / 180) * 2.5 + (a1c / 7.5) * 3.5 + (sys / 130) * 2.0 + (1 - egfr / 100) * 1.5 + (age / 80) * 0.5;
    score = parseFloat(Math.min(Math.max(score, 0.5), 10.0).toFixed(1));

    // Update risk assessment UI
    const textScore = document.getElementById('ml-text-risk-score');
    const textLevel = document.getElementById('ml-text-risk-level');
    const textConf = document.getElementById('ml-text-confidence');
    const resultsCard = document.getElementById('ml-results-card');
    const svgRing = document.getElementById('ml-svg-risk-ring');
    const recsList = document.getElementById('ml-recommendations-list');

    let level = 'LOW';
    let riskColor = 'var(--accent-green)';
    let recsHtml = '';

    if (score >= 7.0) {
      level = 'HIGH';
      riskColor = 'var(--accent-red)';
      resultsCard.style.borderColor = 'var(--accent-red)';
      recsHtml = `
        <li><strong>Immediate therapeutic referral:</strong> configure critical SGLT2 medical course.</li>
        <li>Check BP levels twice daily. Target below 130/80.</li>
        <li>Flag renal biomarkers for nephrology review due to eGFR boundaries.</li>
      `;
    } else if (score >= 4.0) {
      level = 'MEDIUM';
      riskColor = 'var(--accent-yellow)';
      resultsCard.style.borderColor = 'var(--accent-yellow)';
      recsHtml = `
        <li>Monitor glycemic levels before breakfast and dinner.</li>
        <li>Schedule standard outpatient cardiovascular checkup in 2 weeks.</li>
        <li>Initiate lifestyle adjustments (low carbohydrate intake).</li>
      `;
    } else {
      level = 'LOW';
      riskColor = 'var(--accent-green)';
      resultsCard.style.borderColor = 'var(--border-color)';
      recsHtml = `
        <li>Maintain baseline treatment path. No dosage titration required.</li>
        <li>Standard checkup scheduled in 6 months.</li>
      `;
    }

    // Update values
    textScore.innerText = score;
    textLevel.innerText = `METABOLIC RISK: ${level}`;
    textLevel.style.color = riskColor;
    textConf.innerText = `Model classification confidence: ${Math.floor(Math.random() * (98 - 90) + 90)}%`;

    // Animate SVG Ring
    // Circumference of radius 60 is 2 * PI * 60 = 377
    const offset = 377 - (377 * score) / 10;
    svgRing.style.strokeDashoffset = offset;
    svgRing.style.stroke = riskColor;

    // Feature SHAP scores update
    document.getElementById('shap-hba1c').innerText = `+${Math.floor(a1c * 5.2)}% ↑`;
    document.getElementById('shap-hba1c').style.color = a1c > 6.5 ? 'var(--accent-red)' : 'var(--accent-green)';
    document.getElementById('shap-bp').innerText = `+${Math.floor(sys * 0.16)}% ↑`;
    document.getElementById('shap-bp').style.color = sys > 135 ? 'var(--accent-red)' : 'var(--accent-green)';
    document.getElementById('shap-egfr').innerText = `+${Math.floor((100 - egfr) * 0.2)}% ↑`;
    document.getElementById('shap-egfr').style.color = egfr < 65 ? 'var(--accent-yellow)' : 'var(--text-secondary)';

    recsList.innerHTML = recsHtml;
    
    alert("ML Risk Evaluation Complete. Graphs and attributions updated.");
  });
}

// Report Creator & Hospital PDF Exporter
function initReportCreator() {
  const btnPrint = document.getElementById('btn-trigger-pdf-print');
  const patSelect = document.getElementById('rep-patient-select');

  if (patSelect) {
    patSelect.addEventListener('change', (e) => {
      activePatientId = e.target.value;
      syncFormsWithActivePatient();
    });
  }

  btnPrint.addEventListener('click', () => {
    // Read details
    const docName = document.getElementById('rep-doc-name').value.trim();
    const dept = document.getElementById('rep-department').value.trim();
    const patName = patSelect.options[patSelect.selectedIndex].text;
    const patDob = document.getElementById('rep-pat-dob').value.trim();
    
    const glucose = document.getElementById('rep-val-glucose').value;
    const hba1c = document.getElementById('rep-val-hba1c').value;
    const sysbp = document.getElementById('rep-val-sysbp').value;
    const egfr = document.getElementById('rep-val-egfr').value;
    const ferritin = document.getElementById('rep-val-ferritin').value;
    const bnp = document.getElementById('rep-val-bnp').value;
    const summary = document.getElementById('rep-val-summary').value.trim();

    if (!docName || !patDob || !summary) {
      alert("Please enter doctor signature credentials and summary logs.");
      return;
    }

    // Populate Print PDF Hidden DOM Frame
    document.getElementById('print-facility-name').innerText = dept;
    document.getElementById('print-report-ref').innerText = `#MFLOW-${Math.floor(Math.random() * (999 - 100) + 100)}-2026`;
    document.getElementById('print-patient-name').innerText = patName;
    document.getElementById('print-patient-dob').innerText = patDob;
    document.getElementById('print-doctor-name').innerText = docName;

    document.getElementById('print-val-glucose').innerText = `${glucose} mg/dL`;
    document.getElementById('print-val-hba1c').innerText = `${hba1c}%`;
    document.getElementById('print-val-bp').innerText = `${sysbp}/90 mmHg`; // simulated diastolic BP
    document.getElementById('print-val-egfr').innerText = `${egfr} mL/min`;
    document.getElementById('print-val-ferritin').innerText = `${ferritin} ng/mL`;
    document.getElementById('print-val-bnp').innerText = `${bnp} pg/mL`;

    document.getElementById('print-narrative-content').innerText = summary;

    // Trigger Print Dialog
    window.print();
  });
}

// Doctor Assistant Chat
function initDocAssistantChat() {
  const chatInput = document.getElementById('doc-assistant-chat-input');
  const btnSend = document.getElementById('btn-doc-assistant-send');
  const chatLog = document.getElementById('doc-assistant-chat-log');

  if (btnSend) {
    btnSend.onclick = () => {
      const text = chatInput.value.trim();
      if (!text) return;

      const docMsg = document.createElement('div');
      docMsg.style.alignSelf = 'flex-end';
      docMsg.style.background = 'var(--accent-blue)';
      docMsg.style.padding = '10px';
      docMsg.style.borderRadius = 'var(--radius-md)';
      docMsg.style.maxWidth = '85%';
      docMsg.innerHTML = `<strong>Doctor:</strong> ${text}`;
      chatLog.appendChild(docMsg);
      chatInput.value = '';
      chatLog.scrollTop = chatLog.scrollHeight;

      setTimeout(() => {
        const replyText = getAssistantResponse(text);
        const aiMsg = document.createElement('div');
        aiMsg.style.background = 'rgba(255,255,255,0.03)';
        aiMsg.style.border = '1px solid var(--border-color)';
        aiMsg.style.padding = '10px';
        aiMsg.style.borderRadius = 'var(--radius-md)';
        aiMsg.style.maxWidth = '85%';
        aiMsg.innerHTML = `<strong>Assistant:</strong> ${replyText}`;
        chatLog.appendChild(aiMsg);
        chatLog.scrollTop = chatLog.scrollHeight;
      }, 600);
    };
    chatInput.onkeypress = (e) => { if (e.key === 'Enter') btnSend.click(); };
  }
}

window.triggerDocChatSuggestion = function(promptText) {
  const input = document.getElementById('doc-assistant-chat-input');
  if (input) {
    input.value = promptText;
    document.getElementById('btn-doc-assistant-send').click();
  }
};

function getAssistantResponse(query) {
  const q = query.toLowerCase();
  if (q.includes('summarize') || q.includes('emily')) {
    return "Emily Thorne (44yo) presents with metabolic logs indicating Type 2 diabetes and stage 1 hypertension. Glycemic profiles are elevated (HbA1c 8.5%, glucose 214). Active checkmarks indicate compliance on Metformin 500mg daily.";
  }
  if (q.includes('renal') || q.includes('egfr') || q.includes('kidney')) {
    return "KDIGO Renal guidelines recommend dosage surveillance when eGFR falls below 60 mL/min/1.73m². Current level is 58 (mild Stage 3 CKD). Keep Metformin baseline stable but avoid increasing concentration.";
  }
  if (q.includes('ada') || q.includes('guidelines') || q.includes('metformin')) {
    return "Based on ADA Therapeutic pathways, patients showing HbA1c &ge; 8.5% who are non-responsive to monotherapy should immediately review SGLT2 (e.g. Canagliflozin 100mg) or GLP-1 receptor agonists combination therapy.";
  }
  return "I have vectorized your query against St. Jude Clinical reference standards. I suggest reviewing patient metrics trends or running an ML risk evaluation to analyze attributions.";
}

// Patient Portal Actions, Profile Editor & Chatbot Link
function initPatientDashboard() {
  const tabBp = document.getElementById('pat-chart-tab-bp');
  const tabGl = document.getElementById('pat-chart-tab-glucose');
  const tabWg = document.getElementById('pat-chart-tab-weight');

  if (tabBp && tabGl && tabWg) {
    tabBp.onclick = () => { selectPatientTab('bp', tabBp); };
    tabGl.onclick = () => { selectPatientTab('glucose', tabGl); };
    tabWg.onclick = () => { selectPatientTab('weight', tabWg); };
  }

  // Patient Companion Chat
  const patInput = document.getElementById('pat-companion-input');
  const btnPatSend = document.getElementById('btn-pat-companion-send');
  const patLog = document.getElementById('pat-companion-log');

  if (btnPatSend) {
    btnPatSend.onclick = () => {
      const text = patInput.value.trim();
      if (!text) return;

      const pMsg = document.createElement('div');
      pMsg.style.padding = '8px';
      pMsg.style.background = 'var(--accent-blue)';
      pMsg.style.borderRadius = 'var(--radius-md)';
      pMsg.style.alignSelf = 'flex-end';
      pMsg.style.maxWidth = '85%';
      pMsg.innerHTML = `<strong>Me:</strong> ${text}`;
      patLog.appendChild(pMsg);
      patInput.value = '';
      patLog.scrollTop = patLog.scrollHeight;

      setTimeout(() => {
        const response = getPatientCompanionReply(text);
        const cMsg = document.createElement('div');
        cMsg.style.background = 'rgba(255,255,255,0.02)';
        cMsg.style.border = '1px solid var(--border-color)';
        cMsg.style.padding = '8px';
        cMsg.style.borderRadius = 'var(--radius-md)';
        cMsg.style.maxWidth = '85%';
        cMsg.innerHTML = `<strong>Companion:</strong> ${response}`;
        patLog.appendChild(cMsg);
        patLog.scrollTop = patLog.scrollHeight;
      }, 600);
    };
    patInput.onkeypress = (e) => { if (e.key === 'Enter') btnPatSend.click(); };
  }

  // Profile Editor Form (Extended parameters)
  const btnSaveProfile = document.getElementById('btn-save-pat-profile');
  if (btnSaveProfile) {
    btnSaveProfile.addEventListener('click', () => {
      const name = document.getElementById('edit-pat-profile-name').value.trim();
      const age = parseInt(document.getElementById('edit-pat-profile-age').value.trim());
      const weight = parseFloat(document.getElementById('edit-pat-profile-weight').value.trim());
      const height = parseFloat(document.getElementById('edit-pat-profile-height').value.trim());
      const bloodtype = document.getElementById('edit-pat-profile-bloodtype').value;
      const allergies = document.getElementById('edit-pat-profile-allergies').value.trim();
      const doctor = document.getElementById('edit-pat-profile-doctor').value.trim();
      const activity = parseInt(document.getElementById('edit-pat-profile-activity').value.trim());

      if (!name || isNaN(age) || isNaN(weight) || isNaN(height) || isNaN(activity)) {
        alert("Please enter valid profile details.");
        return;
      }

      // Update Patient 1 (Emily Thorne) state
      const pat = patientDB.find(p => p.id === 'pat-1');
      if (pat) {
        pat.name = name;
        pat.age = age;
        pat.weight = weight;
        pat.height = height;
        pat.bloodtype = bloodtype;
        pat.allergies = allergies;
        pat.doctor = doctor;
      }

      // Update sidebar layout names
      document.getElementById('pat-sidebar-name').innerText = name;
      
      // Update weight trend last index value
      appState.patientTrends.weight.values[appState.patientTrends.weight.values.length - 1] = weight;
      
      // Recalculate health score radial index
      recalculatePatientHealthScore();
      
      // Redraw charts
      renderPatientHubCharts(appState.activePatientMetric);

      alert("Personal profile saved. Health scores and charts refreshed.");
    });
  }

  // Vitals Telemetry Logger
  const btnLogVitals = document.getElementById('btn-pat-log-vitals');
  if (btnLogVitals) {
    btnLogVitals.addEventListener('click', () => {
      logPatientVitals();
    });
  }

  // Symptom Triage Checker
  const btnTriage = document.getElementById('btn-pat-run-triage');
  if (btnTriage) {
    btnTriage.addEventListener('click', () => {
      runSymptomTriage();
    });
  }
}

function logPatientVitals() {
  const glucose = parseFloat(document.getElementById('pat-log-glucose').value);
  const sysbp = parseFloat(document.getElementById('pat-log-sysbp').value);
  const diabp = parseFloat(document.getElementById('pat-log-diabp').value);

  if (isNaN(glucose) || isNaN(sysbp) || isNaN(diabp)) {
    alert("Please fill in glucose and BP fields before logging telemetry.");
    return;
  }

  // Append new day metrics to trend logs
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const nextDayIdx = appState.patientTrends.glucose.labels.length;
  const nextDayLabel = days[nextDayIdx % 7] || `Day ${nextDayIdx + 1}`;

  // Glucose
  appState.patientTrends.glucose.labels.push(nextDayLabel);
  appState.patientTrends.glucose.values.push(glucose);

  // BP
  appState.patientTrends.bp.labels.push(nextDayLabel);
  appState.patientTrends.bp.systolic.push(sysbp);
  appState.patientTrends.bp.diastolic.push(diabp);

  // Update patient profile object
  const pat = patientDB.find(p => p.id === 'pat-1');
  if (pat) {
    pat.glucose = glucose;
    pat.sysbp = sysbp;
    pat.diabp = diabp;
  }

  // Redraw Charts
  renderPatientHubCharts(appState.activePatientMetric);
  recalculatePatientHealthScore();

  // Trigger AI Critical Warning Banner
  const warningBanner = document.getElementById('pat-crit-sugar-warning');
  const warningVal = document.getElementById('pat-crit-sugar-val');
  if (glucose >= 250) {
    if (warningVal) warningVal.innerText = `${glucose} mg/dL`;
    if (warningBanner) warningBanner.style.display = 'block';
  } else {
    if (warningBanner) warningBanner.style.display = 'none';
  }

  // Clear input fields
  document.getElementById('pat-log-glucose').value = '';
  document.getElementById('pat-log-sysbp').value = '';
  document.getElementById('pat-log-diabp').value = '';

  alert("Patient vitals logged successfully! Health trends and score recalculated.");
}

function runSymptomTriage() {
  const dizzy = document.getElementById('symp-dizzy').checked;
  const thirst = document.getElementById('symp-thirst').checked;
  const vision = document.getElementById('symp-vision').checked;
  const fatigue = document.getElementById('symp-fatigue').checked;

  const outputBox = document.getElementById('pat-triage-output');
  if (!outputBox) return;

  let checkedSymptoms = [];
  if (dizzy) checkedSymptoms.push("Dizziness");
  if (thirst) checkedSymptoms.push("Extreme Thirst");
  if (vision) checkedSymptoms.push("Blurred Vision");
  if (fatigue) checkedSymptoms.push("Chronic Fatigue");

  outputBox.style.display = 'block';

  if (checkedSymptoms.length === 0) {
    outputBox.style.borderColor = 'var(--accent-green)';
    outputBox.style.background = 'rgba(16,185,129,0.05)';
    outputBox.innerHTML = `<strong style="color:var(--accent-green);">AI TRIAGE NORMAL:</strong> No acute clinical symptoms checked. Continue standard blood sugar monitoring.`;
    return;
  }

  // High-risk symptom combination check
  if (thirst || vision) {
    outputBox.style.borderColor = 'var(--accent-red)';
    outputBox.style.background = 'rgba(239,68,68,0.05)';
    outputBox.innerHTML = `
      <strong style="color:var(--accent-red);">AI TRIAGE WARNING: HYPERGLYCEMIC VECTOR</strong><br>
      Checked symptoms (${checkedSymptoms.join(', ')}) suggest glucose fluctuations. High thirst and blurred vision are classic signs of elevated sugar levels. Please log your blood glucose immediately using the Vitals Logger. If glucose is &ge; 250 mg/dL, contact your attending doctor.
    `;
  } else {
    outputBox.style.borderColor = 'var(--accent-yellow)';
    outputBox.style.background = 'rgba(251,191,36,0.05)';
    outputBox.innerHTML = `
      <strong style="color:var(--accent-yellow);">AI TRIAGE ADVISORY: SYMPTOMATIC</strong><br>
      Checked symptoms (${checkedSymptoms.join(', ')}) require monitoring. Rest, stay hydrated, and log your BP and blood sugar. Consult your clinical assistant if symptoms persist for &gt; 24 hours.
    `;
  }
}

function getPatientCompanionReply(query) {
  const q = query.toLowerCase();
  if (q.includes('sugar') || q.includes('glucose')) {
    return "Hi Emily, your glucose level of 214 mg/dL is high. Please restrict processed sugar and carbs, drink water, and make sure you checked your Metformin dinner dose.";
  }
  if (q.includes('metformin') || q.includes('medicine')) {
    return "Metformin 500mg should be taken once daily with dinner. Check off the box in your Daily Dosage checklist above to stay on track!";
  }
  return "I'm tracking your telemetry streams, Emily. Keep logging your morning blood pressure readings and remember to complete your daily walk.";
}

function selectPatientTab(metric, clickedBtn) {
  appState.activePatientMetric = metric;

  document.querySelectorAll('[id^="pat-chart-tab-"]').forEach(btn => {
    btn.style.background = 'transparent';
    btn.style.color = 'white';
    btn.style.border = '1px solid var(--border-color)';
  });

  clickedBtn.style.background = 'var(--accent-yellow)';
  clickedBtn.style.color = '#000';
  clickedBtn.style.border = 'none';

  renderPatientHubCharts(metric);
}

function renderPatientHubCharts(metric) {
  const viewport = document.getElementById('pat-svg-viewport');
  if (!viewport) return;
  viewport.innerHTML = '';

  const data = appState.patientTrends[metric];
  const width = viewport.clientWidth || 400;
  const height = 180;
  const paddingX = 40;
  const paddingY = 25;

  let svg = `<svg class="patient-line-chart" viewBox="0 0 ${width} ${height}">`;

  // Draw baselines
  for (let i = 1; i <= 3; i++) {
    const yVal = paddingY + ((height - 2 * paddingY) / 3) * i;
    svg += `<line x1="${paddingX}" y1="${yVal}" x2="${width - paddingX}" y2="${yVal}" stroke="rgba(255,255,255,0.06)" stroke-width="1" />`;
  }
  svg += `<line x1="${paddingX}" y1="${height - paddingY}" x2="${width - paddingX}" y2="${height - paddingY}" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" />`;

  const stepX = (width - 2 * paddingX) / (data.labels.length - 1);

  // Time labels
  data.labels.forEach((lbl, idx) => {
    const x = paddingX + stepX * idx;
    svg += `<text x="${x}" y="${height - 6}" font-family="var(--font-mono)" font-size="9" fill="var(--text-secondary)" text-anchor="middle">${lbl}</text>`;
  });

  if (metric === 'bp') {
    const yMax = 180;
    const yMin = 70;
    const getBPY = (val) => paddingY + (1 - (val - yMin) / (yMax - yMin)) * (height - 2 * paddingY);

    let sysPoints = '';
    let diaPoints = '';

    data.systolic.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getBPY(val);
      sysPoints += `${idx === 0 ? 'M' : 'L'} ${x} ${y} `;
    });

    data.diastolic.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getBPY(val);
      diaPoints += `${idx === 0 ? 'M' : 'L'} ${x} ${y} `;
    });

    svg += `<path d="${sysPoints}" fill="none" stroke="var(--accent-blue)" stroke-width="2.5" />`;
    svg += `<path d="${diaPoints}" fill="none" stroke="var(--accent-red)" stroke-width="2.5" />`;

    data.systolic.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getBPY(val);
      svg += `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="var(--accent-blue)" stroke-width="2" style="cursor: pointer;" onclick="alert('Systolic BP: ${val} mmHg')" />`;
    });

    data.diastolic.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getBPY(val);
      svg += `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="var(--accent-red)" stroke-width="2" style="cursor: pointer;" onclick="alert('Diastolic BP: ${val} mmHg')" />`;
    });
  } else {
    const vals = data.values;
    const yMax = Math.max(...vals) * 1.1;
    const yMin = Math.min(...vals) * 0.9;
    const getValY = (val) => paddingY + (1 - (val - yMin) / (yMax - yMin)) * (height - 2 * paddingY);

    let path = '';
    vals.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getValY(val);
      path += `${idx === 0 ? 'M' : 'L'} ${x} ${y} `;
    });

    const lineColor = metric === 'glucose' ? 'var(--accent-yellow)' : 'var(--accent-green)';
    svg += `<path d="${path}" fill="none" stroke="${lineColor}" stroke-width="2.5" />`;

    vals.forEach((val, idx) => {
      const x = paddingX + stepX * idx;
      const y = getValY(val);
      svg += `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="${lineColor}" stroke-width="2" style="cursor: pointer;" onclick="alert('${metric.toUpperCase()}: ${val}')" />`;
    });
  }

  svg += `</svg>`;
  viewport.innerHTML = svg;
}

// Recalculates health score gauge based on profile weight and activity parameters
function recalculatePatientHealthScore() {
  const weight = parseFloat(document.getElementById('edit-pat-profile-weight').value) || 81;
  const activity = parseInt(document.getElementById('edit-pat-profile-activity').value) || 30;

  // Score formulation
  let score = 78;
  if (weight < 80) score += 4;
  else if (weight > 83) score -= 5;

  if (activity > 40) score += 6;
  else if (activity < 20) score -= 8;

  score = Math.min(Math.max(score, 15), 98);

  const txtScore = document.getElementById('pat-text-health-score');
  const ring = document.getElementById('pat-radial-health-ring');

  if (txtScore) txtScore.innerText = score;
  if (ring) {
    // Ring circumference is 188.4 (2 * PI * 30)
    const offset = 188.4 - (188.4 * score) / 100;
    ring.style.strokeDashoffset = offset;
  }
}

// Patient Clickable Medical Record Trigger Pipeline
window.viewPatientRecord = function(recordId) {
  // Clear previous glows
  document.querySelectorAll('[id^="record-card-"]').forEach(el => el.classList.remove('card-selected-glow'));

  const cardEl = document.getElementById(recordId === 'rec-1' ? 'record-card-1' : 'record-card-2');
  if (cardEl) cardEl.classList.add('card-selected-glow');

  const title = document.getElementById('record-detail-modal-title');
  const body = document.getElementById('record-detail-modal-body');
  const chatLog = document.getElementById('pat-companion-log');

  let reportTitle = '';
  let reportBodyHtml = '';
  let botAnalysisText = '';

  if (recordId === 'rec-1') {
    reportTitle = "Metabolic Blood Panel Detail";
    reportBodyHtml = `
      <p><strong>Test Date:</strong> June 21, 2026</p>
      <p><strong>Lab Facility:</strong> St. Jude Metabolic Diagnostics Center</p>
      <hr style="border-color: var(--border-color); margin: 6px 0;">
      <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.8rem;">
        <tr style="border-bottom:1px solid var(--border-color);">
          <th style="padding: 6px 0;">Telemetry Parameter</th>
          <th>Observed</th>
          <th>Reference Range</th>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: var(--accent-red);">Fasting Glucose</td>
          <td style="color: var(--accent-red);">214 mg/dL</td>
          <td>&lt; 140 mg/dL</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: var(--accent-red);">HbA1c</td>
          <td style="color: var(--accent-red);">8.5%</td>
          <td>&lt; 5.7%</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: var(--accent-yellow);">eGFR</td>
          <td style="color: var(--accent-yellow);">58 mL/min</td>
          <td>&gt; 90 mL/min</td>
        </tr>
      </table>
      <p style="font-style: italic; color: var(--accent-yellow); margin-top: 8px;">Doctor Comment: "Let's review these values at today's appointment. Keep log of daily fasting readings."</p>
    `;
    
    botAnalysisText = "Emily, I am parsing your <strong>Metabolic Blood Panel</strong>. Your HbA1c resides at 8.5% and Glucose is 214 mg/dL. I highly recommend limiting carbohydrates, checking your Metformin checklist, and logging your morning stats before meals.";

  } else {
    reportTitle = "Active Prescription Log";
    reportBodyHtml = `
      <p><strong>Effective Date:</strong> May 12, 2026</p>
      <p><strong>Attending Clinician:</strong> Dr. Julian Schmidt, MD</p>
      <hr style="border-color: var(--border-color); margin: 6px 0;">
      <p><strong>1. Metformin Hydrochloride 500mg</strong></p>
      <p style="color: var(--text-secondary); margin-left: 10px;">Dosage: Orally once daily. Administrate with dinner to minimize metabolic strain.</p>
      <p style="margin-top: 6px;"><strong>2. Lisinopril 10mg</strong></p>
      <p style="color: var(--text-secondary); margin-left: 10px;">Dosage: Orally once daily. Administrate in the morning for systolic management.</p>
    `;
    
    botAnalysisText = "Emily, I have opened your <strong>Prescription Log</strong>. Ensure you took your Lisinopril 10mg this morning and have your Metformin 500mg ready with dinner. Mark them completed on your checkmark tracker above!";
  }

  // Set modal details and trigger popup
  if (title) title.innerText = reportTitle;
  if (body) body.innerHTML = reportBodyHtml;
  openModal('modal-patient-record-details');

  // Trigger Chatbot recommendation response with visual loading delay
  if (chatLog) {
    const loaderDiv = document.createElement('div');
    loaderDiv.style.alignSelf = 'flex-start';
    loaderDiv.style.background = 'rgba(255,255,255,0.03)';
    loaderDiv.style.padding = '8px';
    loaderDiv.style.borderRadius = 'var(--radius-md)';
    loaderDiv.innerHTML = `<em>AI indexing report data...</em>`;
    chatLog.appendChild(loaderDiv);
    chatLog.scrollTop = chatLog.scrollHeight;

    setTimeout(() => {
      chatLog.removeChild(loaderDiv);
      const aiMsg = document.createElement('div');
      aiMsg.style.background = 'rgba(59, 130, 246, 0.1)';
      aiMsg.style.border = '1px solid rgba(59, 130, 246, 0.2)';
      aiMsg.style.padding = '8px';
      aiMsg.style.borderRadius = 'var(--radius-md)';
      aiMsg.style.maxWidth = '85%';
      aiMsg.innerHTML = `<strong>Companion:</strong> ${botAnalysisText}`;
      chatLog.appendChild(aiMsg);
      chatLog.scrollTop = chatLog.scrollHeight;
      
      // Glow highlight chatbot card briefly to grab attention
      const botCard = document.getElementById('patient-chatbot-card');
      if (botCard) {
        botCard.style.boxShadow = '0 0 20px rgba(59, 130, 246, 0.5)';
        setTimeout(() => { botCard.style.boxShadow = ''; }, 1500);
      }
    }, 800);
  }
};

// Global Modal handlers
function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) {
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
  }
}

window.closeModal = function(modalId) {
  const el = document.getElementById(modalId);
  if (el) {
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
  }
};

// Window resize updates chart layout
window.addEventListener('resize', () => {
  if (appState.currentPage === 'page-pat-overview') {
    renderPatientHubCharts(appState.activePatientMetric);
  }
});
