import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import DoctorLogin from './pages/Login/DoctorLogin';
import PatientLogin from './pages/Login/PatientLogin';
import DoctorDashboard from './pages/Dashboard/DoctorDashboard';
import PatientDashboard from './pages/Dashboard/PatientDashboard';
import PatientList from './pages/Doctor/PatientList';
import RiskPrediction from './pages/AI/RiskPrediction';
import UploadReport from './pages/Reports/UploadReport';
import AIChat from './pages/AI/AIChat';
import Profile from './pages/Settings/Profile';
import api from './api';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('mediflow_token'));
  const [userRole, setUserRole] = useState<string | null>(localStorage.getItem('mediflow_role'));
  const [userName, setUserName] = useState<string>(localStorage.getItem('mediflow_name') || '');
  const [userEmail, setUserEmail] = useState<string>(localStorage.getItem('mediflow_email') || '');
  
  // Portals switch
  const [portal, setPortal] = useState<'doctor' | 'patient'>('doctor');

  // Sidebar navigation context
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Doctor custom duty states
  const [dutyStatus, setDutyStatus] = useState('available');
  const [doctorRoom, setDoctorRoom] = useState('Room 408');

  // Patient context
  const [activePatientId, setActivePatientId] = useState<number | null>(1); // Defaults to Emily Thorne

  useEffect(() => {
    if (token && userRole) {
      setPortal(userRole as 'doctor' | 'patient');
      setActiveTab(userRole === 'doctor' ? 'overview' : 'health-center');
    }
  }, [token, userRole]);

  const handleLoginSubmit = async (usernameOrId: string, pass: string) => {
    const response = await api.post('/auth/login', {
      username_or_id: usernameOrId,
      password: pass
    });
    return response.data;
  };

  const handleLoginSuccess = (jwtToken: string, name: string, email: string, role: string) => {
    localStorage.setItem('mediflow_token', jwtToken);
    localStorage.setItem('mediflow_role', role);
    localStorage.setItem('mediflow_name', name);
    localStorage.setItem('mediflow_email', email);
    
    setToken(jwtToken);
    setUserRole(role);
    setUserName(name);
    setUserEmail(email);
    setPortal(role as 'doctor' | 'patient');
    setActiveTab(role === 'doctor' ? 'overview' : 'health-center');
  };

  const handleLogout = () => {
    localStorage.removeItem('mediflow_token');
    localStorage.removeItem('mediflow_role');
    localStorage.removeItem('mediflow_name');
    localStorage.removeItem('mediflow_email');
    
    setToken(null);
    setUserRole(null);
    setUserName('');
    setUserEmail('');
    setActiveTab('overview');
  };

  const handleProfileUpdate = (name: string, extra: any) => {
    setUserName(name);
    localStorage.setItem('mediflow_name', name);
    if (extra) {
      if (extra.room) setDoctorRoom(extra.room);
      if (extra.status) setDutyStatus(extra.status);
    }
  };

  // If not authenticated, render login routes
  if (!token) {
    if (portal === 'doctor') {
      return (
        <DoctorLogin 
          onLoginSuccess={handleLoginSuccess}
          onSwitchPortal={() => setPortal('patient')}
          onLoginSubmit={handleLoginSubmit}
        />
      );
    } else {
      return (
        <PatientLogin 
          onLoginSuccess={handleLoginSuccess}
          onSwitchPortal={() => setPortal('doctor')}
          onLoginSubmit={handleLoginSubmit}
        />
      );
    }
  }

  // Render Dashboard
  return (
    <div className="min-h-screen bg-black flex p-4 gap-6 select-none">
      <Sidebar 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        userName={userName}
        role={userRole || 'patient'}
        dutyStatus={dutyStatus}
        room={doctorRoom}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar 
          userName={userName}
          role={userRole || 'patient'}
          onLogout={handleLogout}
        />

        <main className="flex-1 overflow-y-auto">
          {/* Doctor Portal Routes */}
          {userRole === 'doctor' && (
            <>
              {activeTab === 'overview' && (
                <DoctorDashboard 
                  onSelectPatient={setActivePatientId}
                  activePatientId={activePatientId}
                  onNavigateToTab={setActiveTab}
                />
              )}
              {activeTab === 'patients' && (
                <PatientList 
                  onSelectPatient={setActivePatientId}
                  activePatientId={activePatientId}
                />
              )}
              {activeTab === 'predictor' && (
                <RiskPrediction 
                  activePatientId={activePatientId}
                />
              )}
              {activeTab === 'report-creator' && (
                <UploadReport 
                  activePatientId={activePatientId}
                />
              )}
              {activeTab === 'assistant-chat' && (
                <AIChat 
                  activePatientId={activePatientId}
                />
              )}
              {activeTab === 'settings' && (
                <Profile 
                  role="doctor"
                  userName={userName}
                  onProfileUpdate={handleProfileUpdate}
                />
              )}
            </>
          )}

          {/* Patient Portal Routes */}
          {userRole === 'patient' && (
            <>
              {(activeTab === 'health-center' || activeTab === 'my-records' || activeTab === 'ai-companion') && (
                <PatientDashboard activeTab={activeTab} />
              )}
              {activeTab === 'settings' && (
                <Profile 
                  role="patient"
                  userName={userName}
                  onProfileUpdate={handleProfileUpdate}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
