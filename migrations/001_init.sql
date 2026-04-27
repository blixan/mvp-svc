-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================
-- USERS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(15) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'patient'
        CHECK (role IN ('patient', 'doctor', 'ambulance', 'hospital_admin')),
    profile_pic TEXT,
    date_of_birth DATE,
    blood_group VARCHAR(5)
        CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
    address JSONB DEFAULT '{}',
    emergency_contact JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- =====================
-- HOSPITALS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS hospitals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    email VARCHAR(255),
    address JSONB NOT NULL DEFAULT '{}',
    specialities JSONB DEFAULT '[]',
    total_beds INTEGER DEFAULT 0,
    emergency_beds_available INTEGER DEFAULT 0,
    registration_number VARCHAR(100) UNIQUE NOT NULL,
    admin_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospitals_active ON hospitals(is_active);
CREATE INDEX IF NOT EXISTS idx_hospitals_admin ON hospitals(admin_user_id);

-- =====================
-- HOSPITAL LOCATIONS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS hospital_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    hospital_id UUID UNIQUE REFERENCES hospitals(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hospital_locations_coords
    ON hospital_locations(latitude, longitude);

-- =====================
-- AMBULANCES TABLE
-- =====================
CREATE TABLE IF NOT EXISTS ambulances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    driver_name VARCHAR(100) NOT NULL,
    vehicle_number VARCHAR(20) UNIQUE NOT NULL,
    phone VARCHAR(15) NOT NULL,
    vehicle_type VARCHAR(20) DEFAULT 'basic'
        CHECK (vehicle_type IN ('basic', 'advanced', 'icu')),
    hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'offline'
        CHECK (status IN ('available', 'busy', 'offline')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ambulances_status ON ambulances(status);
CREATE INDEX IF NOT EXISTS idx_ambulances_hospital ON ambulances(hospital_id);

-- =====================
-- AMBULANCE LOCATIONS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS ambulance_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ambulance_id UUID UNIQUE REFERENCES ambulances(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL DEFAULT 0,
    longitude DECIMAL(11, 8) NOT NULL DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ambulance_locations_coords
    ON ambulance_locations(latitude, longitude);

-- =====================
-- SOS EVENTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS sos_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    emergency_type VARCHAR(50) DEFAULT 'other'
        CHECK (emergency_type IN ('cardiac','accident','stroke','respiratory','maternity','other')),
    description TEXT,
    status VARCHAR(30) DEFAULT 'active'
        CHECK (status IN ('active','ambulance_assigned','hospital_assigned','resolved','cancelled')),
    assigned_ambulance_id UUID REFERENCES ambulances(id) ON DELETE SET NULL,
    assigned_hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
    resolution_notes TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sos_user ON sos_events(user_id);
CREATE INDEX IF NOT EXISTS idx_sos_status ON sos_events(status);
CREATE INDEX IF NOT EXISTS idx_sos_created ON sos_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sos_location ON sos_events(latitude, longitude);

-- =====================
-- HEALTH RECORDS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS health_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    record_type VARCHAR(50) NOT NULL
        CHECK (record_type IN ('prescription','lab_report','scan','vaccination','other')),
    title VARCHAR(200) NOT NULL,
    notes TEXT,
    file_url TEXT,
    record_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_records_user ON health_records(user_id);
CREATE INDEX IF NOT EXISTS idx_health_records_type ON health_records(record_type);

-- =====================
-- PREVENTIVE ASSESSMENTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS preventive_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    assessment_type VARCHAR(50) NOT NULL
        CHECK (assessment_type IN ('chat_screening','risk_form','doctor_review')),
    risk_level VARCHAR(10) NOT NULL
        CHECK (risk_level IN ('Low','Medium','High')),
    findings JSONB DEFAULT '{}',
    recommendations JSONB DEFAULT '[]',
    assigned_doctor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    doctor_notes TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessments_user ON preventive_assessments(user_id);
CREATE INDEX IF NOT EXISTS idx_assessments_risk ON preventive_assessments(risk_level);
CREATE INDEX IF NOT EXISTS idx_assessments_doctor ON preventive_assessments(assigned_doctor_id);

-- =====================
-- MEDICAL REPORTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS medical_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    file_url TEXT NOT NULL,
    report_type VARCHAR(50),
    report_date DATE,
    extracted_data JSONB DEFAULT '{}',
    insights JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_reports_user ON medical_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_medical_reports_date ON medical_reports(report_date DESC);

-- =====================
-- UPDATED_AT TRIGGER FUNCTION
-- =====================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all relevant tables
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['users','hospitals','hospital_locations','ambulances','sos_events']
    LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS set_updated_at ON %I;
             CREATE TRIGGER set_updated_at
             BEFORE UPDATE ON %I
             FOR EACH ROW EXECUTE FUNCTION update_updated_at();', t, t
        );
    END LOOP;
END;
$$;