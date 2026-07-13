-- ==========================================
-- PostgreSQL DDL Migration Queries
-- Healthcare AI Backend Schema
-- ==========================================

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(150) UNIQUE NOT NULL,
    email VARCHAR(254) UNIQUE NOT NULL,
    password VARCHAR(128) NOT NULL,
    role VARCHAR(50) NOT NULL, -- 'doctor', 'patient', 'admin'
    name VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    is_staff BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index for username and email searches
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);


-- 2. Doctors Table
CREATE TABLE IF NOT EXISTS doctors (
    doctor_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    specialization VARCHAR(255),
    qualification VARCHAR(255),
    experience VARCHAR(100),
    hospital_name VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    profile_image VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);


-- 3. Patients Table
CREATE TABLE IF NOT EXISTS patients (
    patient_id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    age INTEGER,
    gender VARCHAR(50),
    blood_group VARCHAR(20),
    phone VARCHAR(50),
    address TEXT,
    medical_history TEXT,
    status VARCHAR(50) DEFAULT 'stable' NOT NULL, -- 'stable', 'observation', 'critical'
    room VARCHAR(100) DEFAULT 'N/A' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);


-- 4. Vitals Logs Table
CREATE TABLE IF NOT EXISTS vitals_logs (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    glucose DOUBLE PRECISION NOT NULL,
    systolic_bp DOUBLE PRECISION NOT NULL,
    diastolic_bp DOUBLE PRECISION NOT NULL,
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index for ordering telemetry logs
CREATE INDEX IF NOT EXISTS idx_vitals_logged_at ON vitals_logs(logged_at DESC);


-- 5. Patient Reports (Medical Records) Table
CREATE TABLE IF NOT EXISTS patient_reports (
    report_id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    uploaded_file VARCHAR(100),
    report_type VARCHAR(100),
    extracted_text TEXT,
    ai_summary TEXT,
    risk_prediction VARCHAR(50),
    normal_comparison TEXT,
    uploaded_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index for reports search
CREATE INDEX IF NOT EXISTS idx_reports_patient ON patient_reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_reports_uploaded_date ON patient_reports(uploaded_date DESC);


-- 6. Predictions Table
CREATE TABLE IF NOT EXISTS predictions (
    prediction_id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    model_name VARCHAR(100) NOT NULL,
    prediction_result TEXT NOT NULL,
    confidence_score DOUBLE PRECISION NOT NULL,
    risk_level VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Index for prediction history lookup
CREATE INDEX IF NOT EXISTS idx_predictions_patient ON predictions(patient_id);


-- 7. RAG Metadata Storage Table
CREATE TABLE IF NOT EXISTS rag_metadata (
    id SERIAL PRIMARY KEY,
    report_id INTEGER NOT NULL REFERENCES patient_reports(report_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    key_points TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
