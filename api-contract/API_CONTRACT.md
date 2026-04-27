# Blixan Backend — API Contract

**Base URL:** `http://localhost:5000` (dev) | `https://api.blixan.com` (prod)  
**Content-Type:** `application/json` unless marked `multipart/form-data`  
**Auth Header:** `Authorization: Bearer <accessToken>` on all 🔒 routes  
**Rate Limit:** 100 requests / 15 min per IP

---

## Common Error Shape
```json
{ "error": "Human readable message" }
```
| Code | Meaning |
|------|---------|
| 400 | Validation failed / missing fields |
| 401 | Invalid or missing token |
| 403 | Wrong role / account inactive |
| 404 | Resource not found |
| 409 | Already exists |
| 429 | Rate limit exceeded |

---

## Health Check

**`GET /health`** — No auth required

**Response 200**
```json
{ "status": "ok", "timestamp": "2026-04-24T15:00:00.000Z" }
```

---

# 1. Auth — `/api/auth`

---

### 1.1 Register
**`POST /api/auth/register`**

**Request**
```json
{
  "name": "Arjun Sharma",
  "email": "arjun@example.com",
  "phone": "9876543210",
  "password": "SecurePass123",
  "role": "patient"
}
```
| Field | Type | Required | Rules |
|-------|------|----------|-------|
| name | string | ✅ | 2–100 chars |
| email | string | ✅ | valid email |
| phone | string | ✅ | Indian mobile, 10 digits starting 6–9 |
| password | string | ✅ | min 8 chars |
| role | string | ❌ | `patient`\|`doctor`\|`ambulance`\|`hospital_admin` · default: `patient` |

**Response 200**
```json
{ "message": "OTP sent to your email. Please verify to complete registration." }
```
**Errors:** `400` validation · `409` email or phone already exists

---

### 1.2 Verify OTP
**`POST /api/auth/verify-otp`**

**Request**
```json
{ "email": "arjun@example.com", "otp": "482910" }
```

**Response 201**
```json
{
  "message": "Registration successful",
  "user": { "id": "uuid", "name": "Arjun Sharma", "email": "arjun@example.com", "role": "patient" },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```
**Errors:** `400` missing fields · `400` OTP expired/incorrect

---

### 1.3 Login
**`POST /api/auth/login`**

**Request**
```json
{ "email": "arjun@example.com", "password": "SecurePass123" }
```

**Response 200**
```json
{
  "message": "Login successful",
  "user": { "id": "uuid", "name": "Arjun Sharma", "email": "arjun@example.com", "role": "patient" },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```
**Errors:** `401` invalid credentials · `403` account deactivated / email not verified

---

### 1.4 Refresh Token
**`POST /api/auth/refresh-token`**

**Request**
```json
{ "refreshToken": "eyJ..." }
```

**Response 200**
```json
{ "accessToken": "eyJ...", "refreshToken": "eyJ..." }
```
**Errors:** `400` token missing · `401` invalid/expired token

---

### 1.5 Logout 🔒
**`POST /api/auth/logout`** — No body required

**Response 200**
```json
{ "message": "Logged out successfully" }
```

---

### 1.6 Forgot Password
**`POST /api/auth/forgot-password`**

**Request**
```json
{ "email": "arjun@example.com" }
```

**Response 200** *(same message regardless of whether email exists)*
```json
{ "message": "If this email exists, an OTP has been sent." }
```

---

### 1.7 Reset Password
**`POST /api/auth/reset-password`**

**Request**
```json
{ "email": "arjun@example.com", "otp": "837261", "newPassword": "NewPass456" }
```
| Field | Rules |
|-------|-------|
| newPassword | min 8 chars |

**Response 200**
```json
{ "message": "Password reset successfully" }
```
**Errors:** `400` missing fields · `400` invalid/expired OTP

---

# 2. User — `/api/user`
> 🔒 All endpoints require auth

---

### 2.1 Get Profile
**`GET /api/user/profile`**

**Response 200**
```json
{
  "user": {
    "id": "uuid",
    "name": "Arjun Sharma",
    "email": "arjun@example.com",
    "phone": "9876543210",
    "role": "patient",
    "profile_pic": "https://...sas-url",
    "date_of_birth": "1995-06-15",
    "blood_group": "B+",
    "address": { "street": "12 MG Road", "city": "Bengaluru", "state": "Karnataka", "pincode": "560001" },
    "emergency_contact": { "name": "Priya Sharma", "phone": "9123456780", "relation": "Spouse" },
    "created_at": "2026-01-10T08:00:00.000Z",
    "last_login": "2026-04-24T15:00:00.000Z"
  }
}
```
> `profile_pic` is a time-limited Azure SAS URL — do not cache.

---

### 2.2 Update Profile
**`PUT /api/user/profile`** — Send only fields to update

**Request**
```json
{
  "name": "Arjun K Sharma",
  "phone": "9876543211",
  "date_of_birth": "1995-06-15",
  "blood_group": "B+",
  "address": { "street": "12 MG Road", "city": "Bengaluru", "state": "Karnataka", "pincode": "560001" },
  "emergency_contact": { "name": "Priya Sharma", "phone": "9123456780", "relation": "Spouse" }
}
```
| Field | Rules |
|-------|-------|
| blood_group | `A+`\|`A-`\|`B+`\|`B-`\|`AB+`\|`AB-`\|`O+`\|`O-` |
| date_of_birth | ISO date string |

**Response 200**
```json
{
  "message": "Profile updated",
  "user": { "id": "uuid", "name": "Arjun K Sharma", "email": "arjun@example.com", "phone": "9876543211" }
}
```

---

### 2.3 Upload Profile Picture
**`POST /api/user/profile-pic`** — `multipart/form-data`

| Form Field | Type | Required |
|------------|------|----------|
| file | image file | ✅ |

**Response 200**
```json
{ "message": "Profile picture updated", "url": "https://...sas-url" }
```

---

### 2.4 Get Health Records
**`GET /api/user/health-records`**

**Response 200**
```json
{
  "records": [{
    "id": "uuid",
    "record_type": "lab_report",
    "title": "CBC Blood Test",
    "notes": "Annual checkup",
    "view_url": "https://...sas-url",
    "record_date": "2026-03-10",
    "created_at": "2026-03-10T09:00:00.000Z"
  }]
}
```

---

### 2.5 Add Health Record
**`POST /api/user/health-records`** — `multipart/form-data`

| Form Field | Type | Required | Rules |
|------------|------|----------|-------|
| record_type | string | ✅ | `prescription`\|`lab_report`\|`scan`\|`vaccination`\|`other` |
| title | string | ✅ | max 200 chars |
| record_date | ISO date | ✅ | |
| notes | string | ❌ | max 1000 chars |
| file | file | ❌ | document or image to attach |

**Response 201**
```json
{
  "message": "Health record added",
  "record": { "id": "uuid", "record_type": "lab_report", "title": "CBC Blood Test", "view_url": "https://...sas-url", "record_date": "2026-03-10", "created_at": "2026-04-24T15:00:00.000Z" }
}
```

---

### 2.6 Delete Health Record
**`DELETE /api/user/health-records/:id`**

**Response 200**
```json
{ "message": "Health record deleted" }
```
**Errors:** `404` record not found or doesn't belong to user

---

# 3. Emergency — `/api/emergency`
> 🔒 All endpoints require auth

---

### 3.1 Trigger SOS
**`POST /api/emergency/sos`**

**Request**
```json
{
  "latitude": 12.9716,
  "longitude": 77.5946,
  "emergency_type": "cardiac",
  "description": "Patient is unconscious"
}
```
| Field | Required | Rules |
|-------|----------|-------|
| latitude | ✅ | number |
| longitude | ✅ | number |
| emergency_type | ❌ | `cardiac`\|`accident`\|`stroke`\|`respiratory`\|`maternity`\|`other` · default: `other` |
| description | ❌ | max 500 chars |

**Response 201**
```json
{
  "message": "SOS triggered successfully",
  "sosId": "uuid",
  "nearbyAmbulances": [
    { "id": "uuid", "vehicle_number": "KA01AB1234", "vehicle_type": "advanced", "distance_km": 1.2 }
  ],
  "nearbyHospitals": [
    { "id": "uuid", "name": "Manipal Hospital", "distance_km": 2.4, "emergency_beds_available": 5 }
  ],
  "ambulancesNotified": 3
}
```
> Returns top 3 nearest ambulances and hospitals. Broadcasts via WebSocket.

---

### 3.2 Get SOS History
**`GET /api/emergency/sos/history`**

**Response 200**
```json
{
  "history": [{
    "id": "uuid",
    "latitude": 12.9716, "longitude": 77.5946,
    "emergency_type": "cardiac",
    "status": "resolved",
    "resolution_notes": "Patient admitted",
    "created_at": "2026-04-24T14:00:00.000Z",
    "resolved_at": "2026-04-24T14:45:00.000Z"
  }]
}
```
**SOS Status:** `active` → `ambulance_assigned` → `resolved`

---

### 3.3 Get SOS Status
**`GET /api/emergency/sos/:id`**

> Accessible by the patient who triggered it, or roles: `hospital_admin`, `ambulance`, `doctor`

**Response 200**
```json
{
  "sos": {
    "id": "uuid",
    "patient_name": "Arjun Sharma",
    "patient_phone": "9876543210",
    "blood_group": "B+",
    "latitude": 12.9716, "longitude": 77.5946,
    "emergency_type": "cardiac",
    "status": "ambulance_assigned",
    "assigned_ambulance_id": "uuid",
    "created_at": "2026-04-24T14:00:00.000Z"
  }
}
```
**Errors:** `403` access denied · `404` SOS not found

---

### 3.4 Resolve SOS
**`PUT /api/emergency/sos/:id/resolve`**

**Request**
```json
{ "resolution_notes": "Patient admitted to ICU, now stable." }
```

**Response 200**
```json
{ "message": "SOS resolved", "sos": { "id": "uuid", "status": "resolved", "resolved_at": "2026-04-24T14:45:00.000Z" } }
```
**Errors:** `404` SOS not found or not owned by user

---

### 3.5 Get Nearby Hospitals
**`GET /api/emergency/hospitals/nearby?lat=12.9716&lon=77.5946&type=cardiac`**

| Query Param | Required |
|-------------|----------|
| lat | ✅ |
| lon | ✅ |
| type | ❌ |

**Response 200**
```json
{
  "hospitals": [{
    "id": "uuid",
    "name": "Manipal Hospital",
    "phone": "08012345678",
    "address": { "street": "98 HAL Airport Road", "city": "Bengaluru", "state": "Karnataka", "pincode": "560017" },
    "specialities": ["cardiology", "neurology"],
    "emergency_beds_available": 5,
    "distance_km": 2.4
  }]
}
```

---

### 3.6 Update Ambulance Location 🔑 `ambulance`
**`PUT /api/emergency/ambulance/location`**

**Request**
```json
{ "latitude": 12.9750, "longitude": 77.6010 }
```

**Response 200**
```json
{ "message": "Location updated" }
```
**Errors:** `400` location required · `404` ambulance not found

---

# 4. Partner — `/api/partner`
> 🔒 Auth + role required per endpoint

---

### 4.1 Register Hospital 🔑 `hospital_admin`
**`POST /api/partner/hospital/register`**

**Request**
```json
{
  "name": "Manipal Hospital",
  "phone": "08012345678",
  "email": "admin@manipal.com",
  "address": { "street": "98 HAL Airport Road", "city": "Bengaluru", "state": "Karnataka", "pincode": "560017" },
  "latitude": 12.9700,
  "longitude": 77.5900,
  "specialities": ["cardiology", "neurology", "trauma"],
  "total_beds": 500,
  "emergency_beds_available": 12,
  "registration_number": "KA-HOSP-2024-00123"
}
```
All fields are required. Hospital starts as pending (`is_active: false`).

**Response 201**
```json
{ "message": "Hospital registered. Pending approval.", "hospitalId": "uuid" }
```

---

### 4.2 Get Hospital Profile 🔑 `hospital_admin`
**`GET /api/partner/hospital/profile`**

**Response 200**
```json
{
  "hospital": {
    "id": "uuid", "name": "Manipal Hospital", "phone": "08012345678",
    "specialities": ["cardiology", "neurology"],
    "total_beds": 500, "emergency_beds_available": 12,
    "is_active": true, "latitude": 12.9700, "longitude": 77.5900
  }
}
```

---

### 4.3 Update Bed Count 🔑 `hospital_admin`
**`PUT /api/partner/hospital/beds`**

**Request**
```json
{ "emergency_beds_available": 8, "total_beds": 500 }
```
`emergency_beds_available` is required. `total_beds` is optional.

**Response 200**
```json
{ "message": "Bed count updated", "hospital": { "id": "uuid", "name": "Manipal Hospital", "emergency_beds_available": 8 } }
```

---

### 4.4 Get Hospital Analytics 🔑 `hospital_admin`
**`GET /api/partner/hospital/analytics`**

**Response 200**
```json
{ "analytics": { "total_sos": 142, "resolved_sos": 138, "avg_response_time_minutes": "12.45" } }
```

---

### 4.5 Register Ambulance 🔑 `ambulance`
**`POST /api/partner/ambulance/register`**

**Request**
```json
{
  "driver_name": "Ravi Kumar",
  "vehicle_number": "KA01AB1234",
  "phone": "9988776655",
  "vehicle_type": "advanced",
  "hospital_id": "uuid"
}
```
| Field | Required | Rules |
|-------|----------|-------|
| driver_name | ✅ | |
| vehicle_number | ✅ | |
| phone | ✅ | |
| vehicle_type | ❌ | `basic`\|`advanced`\|`icu` · default: `basic` |
| hospital_id | ❌ | UUID |

**Response 201**
```json
{ "message": "Ambulance registered successfully", "ambulanceId": "uuid" }
```
**Errors:** `409` ambulance already registered for this user

---

### 4.6 Update Ambulance Status 🔑 `ambulance`
**`PUT /api/partner/ambulance/status`**

**Request**
```json
{ "status": "available" }
```
Allowed values: `available` | `busy` | `offline`

**Response 200**
```json
{ "message": "Status updated", "ambulance": { "id": "uuid", "status": "available", "vehicle_number": "KA01AB1234" } }
```

---

### 4.7 Get Active SOS Events 🔑 `ambulance`
**`GET /api/partner/ambulance/active-sos`**

Returns up to 10 active SOS events with patient info.

**Response 200**
```json
{
  "events": [{
    "id": "uuid",
    "patient_name": "Arjun Sharma", "patient_phone": "9876543210", "blood_group": "B+",
    "emergency_contact": { "name": "Priya Sharma", "phone": "9123456780", "relation": "Spouse" },
    "latitude": 12.9716, "longitude": 77.5946,
    "emergency_type": "cardiac",
    "status": "active",
    "created_at": "2026-04-24T14:00:00.000Z"
  }]
}
```

---

### 4.8 Accept SOS 🔑 `ambulance`
**`POST /api/partner/ambulance/accept-sos`**

**Request**
```json
{ "sos_id": "uuid" }
```

**Response 200**
```json
{ "message": "SOS accepted", "sos": { "id": "uuid", "status": "ambulance_assigned", "assigned_ambulance_id": "uuid" } }
```
**Errors:** `400` sos_id required · `404` SOS not found or already assigned

---

### 4.9 Get Doctor's Patients 🔑 `doctor`
**`GET /api/partner/doctor/patients`**

**Response 200**
```json
{
  "patients": [{
    "id": "uuid", "name": "Arjun Sharma", "email": "arjun@example.com",
    "phone": "9876543210", "blood_group": "B+", "date_of_birth": "1995-06-15"
  }]
}
```

---

# 5. Preventive — `/api/preventive`
> 🔒 All endpoints require auth · Powered by Gemini AI

---

### 5.1 AI Health Chat
**`POST /api/preventive/chat`**

**Request**
```json
{ "message": "I have chest pain after exercise. What could it be?", "session_id": "session_abc123" }
```
| Field | Required | Notes |
|-------|----------|-------|
| message | ✅ | |
| session_id | ❌ | Maintains context across calls · default: `"default"` · expires after 1hr |

**Response 200**
```json
{
  "reply": "Chest pain after exercise could be caused by multiple factors...",
  "session_id": "session_abc123",
  "message_count": 4
}
```

---

### 5.2 Summarize Chat
**`POST /api/preventive/chat/summarize`**

Requires at least 4 messages in the session. Saves result as a `preventive_assessment`.

**Request**
```json
{ "session_id": "session_abc123" }
```

**Response 200**
```json
{
  "summary": {
    "risk_level": "moderate",
    "concerns": ["chest pain post-exercise", "mild fatigue"],
    "lifestyle_recommendations": ["Schedule a cardiac evaluation", "Monitor blood pressure"],
    "summary_text": "The patient reports recurring chest pain..."
  },
  "assessment_id": "uuid"
}
```
**Risk Level:** `low` | `moderate` | `high`  
**Errors:** `400` not enough conversation history

---

### 5.3 Risk Assessment Form
**`POST /api/preventive/risk-assessment`**

**Request**
```json
{
  "age": 35,
  "gender": "male",
  "weight_kg": 78,
  "height_cm": 175,
  "systolic_bp": 130,
  "diastolic_bp": 85,
  "fasting_glucose": 105,
  "cholesterol": 200,
  "smoker": false,
  "alcohol": "light",
  "physical_activity": "sedentary",
  "diet_type": "high_carb_sugar",
  "family_history_diabetes": true,
  "family_history_cardiac": false,
  "stress_level": "high",
  "salt_intake": "high"
}
```
| Field | Required | Default | Allowed Values |
|-------|----------|---------|----------------|
| age | ✅ | | 1–120 |
| gender | ✅ | | `male`\|`female`\|`other` |
| weight_kg | ✅ | | |
| height_cm | ✅ | | |
| systolic_bp | ❌ | 120 | |
| diastolic_bp | ❌ | 80 | |
| fasting_glucose | ❌ | 90 | |
| cholesterol | ❌ | 180 | |
| smoker | ❌ | false | |
| alcohol | ❌ | `none` | `none`\|`light`\|`moderate`\|`heavy` |
| physical_activity | ❌ | `light` | `sedentary`\|`light`\|`moderate`\|`active` |
| diet_type | ❌ | `balanced` | `balanced`\|`high_carb_sugar`\|`vegetarian`\|`vegan` |
| family_history_diabetes | ❌ | false | |
| family_history_cardiac | ❌ | false | |
| stress_level | ❌ | `medium` | `low`\|`medium`\|`high` |
| salt_intake | ❌ | `normal` | `low`\|`normal`\|`high` |

**Response 200**
```json
{
  "assessment_id": "uuid",
  "bmi": 25.5,
  "bmi_category": "Overweight",
  "overall_risk": "moderate",
  "diabetes_risk": "moderate",
  "cardiac_risk": "low",
  "hypertension_risk": "high",
  "recommendations": [
    "Reduce sodium intake",
    "Increase physical activity to at least 30 min/day",
    "Monitor blood glucose regularly"
  ]
}
```

---

### 5.4 Upload Medical Report
**`POST /api/preventive/upload-report`** — `multipart/form-data`

| Form Field | Type | Required |
|------------|------|----------|
| file | PDF or image | ✅ |
| report_type | string | ❌ |
| report_date | ISO date | ❌ |

**Response 201**
```json
{
  "report_id": "uuid",
  "view_url": "https://...sas-url",
  "analysis": {
    "report_title": "Complete Blood Count (CBC)",
    "parameters": [
      { "name": "Haemoglobin", "value": "13.5", "unit": "g/dL", "status": "normal" },
      { "name": "WBC", "value": "11200", "unit": "cells/μL", "status": "high" }
    ]
  },
  "insights": {
    "summary": "Elevated WBC may indicate infection or inflammation.",
    "flags": ["high WBC"],
    "recommendations": ["Consult a physician", "Retest in 2 weeks"]
  }
}
```

---

### 5.5 Get Medical Reports
**`GET /api/preventive/reports`**

**Response 200**
```json
{
  "reports": [{
    "id": "uuid",
    "report_type": "lab_report",
    "report_date": "2026-03-10",
    "view_url": "https://...sas-url",
    "insights": { "summary": "...", "flags": ["high WBC"], "recommendations": ["..."] },
    "created_at": "2026-03-10T09:00:00.000Z"
  }]
}
```

---

### 5.6 Get Past Assessments
**`GET /api/preventive/assessments`**

**Response 200**
```json
{
  "assessments": [
    {
      "id": "uuid",
      "assessment_type": "risk_form",
      "risk_level": "moderate",
      "findings": { "bmi": 25.5, "bmi_category": "Overweight", "diabetes_risk": "moderate", "cardiac_risk": "low", "hypertension_risk": "high" },
      "recommendations": ["Reduce sodium intake", "Increase physical activity"],
      "created_at": "2026-04-24T12:00:00.000Z"
    },
    {
      "id": "uuid",
      "assessment_type": "chat_screening",
      "risk_level": "low",
      "findings": { "concerns": ["mild fatigue"], "summary_text": "..." },
      "recommendations": ["Stay hydrated", "Improve sleep schedule"],
      "created_at": "2026-04-20T10:00:00.000Z"
    }
  ]
}
```
**Assessment Types:** `risk_form` (from form) | `chat_screening` (from AI chat summary)
