# Preventive API — `/api/preventive`

> 🔒 All endpoints require authentication: `Authorization: Bearer <accessToken>`  
> These APIs are powered by Gemini AI for health intelligence.

---

## 1. AI Health Chat

**`POST /api/preventive/chat`**

Sends a message to the AI health assistant. Conversation history is maintained per session (up to 30 messages, stored for 1 hour).

### Request Body
```json
{
  "message": "I have been experiencing chest pain after exercise. What could it be?",
  "session_id": "session_abc123"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `message` | string | ✅ | The user's message |
| `session_id` | string | ❌ | Session identifier to maintain context. Default: `"default"` |

### Response `200 OK`
```json
{
  "reply": "Chest pain after exercise could be caused by multiple factors ranging from musculoskeletal strain to cardiovascular issues. Key symptoms to watch include: shortness of breath, pain radiating to the arm or jaw, etc. I strongly recommend consulting a doctor if the pain is persistent or severe.",
  "session_id": "session_abc123",
  "message_count": 4
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Message is required"` |

---

## 2. Summarize Chat & Generate Health Screening

**`POST /api/preventive/chat/summarize`**

Summarizes the conversation into a structured health screening report and saves it as a `preventive_assessment`. Requires at least 4 messages in the session.

### Request Body
```json
{
  "session_id": "session_abc123"
}
```

| Field | Type | Required |
|---|---|---|
| `session_id` | string | ❌ | Default: `"default"` |

### Response `200 OK`
```json
{
  "summary": {
    "risk_level": "moderate",
    "concerns": ["chest pain post-exercise", "mild fatigue"],
    "lifestyle_recommendations": [
      "Schedule a cardiac evaluation",
      "Reduce high-intensity workouts temporarily",
      "Monitor blood pressure daily"
    ],
    "summary_text": "The patient reports recurring chest pain after physical activity..."
  },
  "assessment_id": "uuid-v4"
}
```

**Risk Level values:** `low` | `moderate` | `high`

### Errors
| Status | Error |
|---|---|
| 400 | `"Not enough conversation history to summarize"` (fewer than 4 messages) |

---

## 3. Risk Assessment Form

**`POST /api/preventive/risk-assessment`**

Calculates health risk scores (diabetes, cardiac, hypertension) based on clinical and lifestyle data. Saves the result as a `preventive_assessment`.

### Request Body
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

| Field | Type | Required | Default | Allowed Values |
|---|---|---|---|---|
| `age` | integer (1-120) | ✅ | | |
| `gender` | string | ✅ | | `male` \| `female` \| `other` |
| `weight_kg` | number | ✅ | | |
| `height_cm` | number | ✅ | | |
| `systolic_bp` | number | ❌ | `120` | |
| `diastolic_bp` | number | ❌ | `80` | |
| `fasting_glucose` | number | ❌ | `90` | |
| `cholesterol` | number | ❌ | `180` | |
| `smoker` | boolean | ❌ | `false` | |
| `alcohol` | string | ❌ | `none` | `none` \| `light` \| `moderate` \| `heavy` |
| `physical_activity` | string | ❌ | `light` | `sedentary` \| `light` \| `moderate` \| `active` |
| `diet_type` | string | ❌ | `balanced` | `balanced` \| `high_carb_sugar` \| `vegetarian` \| `vegan` |
| `family_history_diabetes` | boolean | ❌ | `false` | |
| `family_history_cardiac` | boolean | ❌ | `false` | |
| `stress_level` | string | ❌ | `medium` | `low` \| `medium` \| `high` |
| `salt_intake` | string | ❌ | `normal` | `low` \| `normal` \| `high` |

### Response `200 OK`
```json
{
  "assessment_id": "uuid-v4",
  "bmi": 25.5,
  "bmi_category": "Overweight",
  "overall_risk": "moderate",
  "diabetes_risk": "moderate",
  "cardiac_risk": "low",
  "hypertension_risk": "high",
  "recommendations": [
    "Reduce sodium intake",
    "Increase physical activity to at least 30 minutes/day",
    "Monitor blood glucose levels regularly",
    "Follow up with a physician for BP management"
  ]
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error (missing required fields, out-of-range values) |

---

## 4. Upload Medical Report

**`POST /api/preventive/upload-report`**

Uploads a medical report (PDF or image), analyzes it with Gemini AI, and extracts structured data and insights.

### Content-Type
`multipart/form-data`

### Form Fields
| Field | Type | Required | Description |
|---|---|---|---|
| `file` | file | ✅ | PDF or image of the report |
| `report_type` | string | ❌ | e.g. `"lab_report"`, `"prescription"`, `"scan"` |
| `report_date` | string (ISO date) | ❌ | e.g. `"2026-03-10"` |

### Response `201 Created`
```json
{
  "report_id": "uuid-v4",
  "view_url": "https://storagemvpblixan.blob.core.windows.net/...?sas-token",
  "analysis": {
    "report_title": "Complete Blood Count (CBC)",
    "parameters": [
      { "name": "Haemoglobin", "value": "13.5", "unit": "g/dL", "status": "normal" },
      { "name": "WBC", "value": "11200", "unit": "cells/μL", "status": "high" }
    ]
  },
  "insights": {
    "summary": "Elevated WBC count may indicate an infection or inflammation.",
    "flags": ["high WBC"],
    "recommendations": ["Consult a physician regarding elevated WBC", "Retest in 2 weeks"]
  }
}
```

> `view_url` is a time-limited Azure SAS URL. Do not cache it.

### Errors
| Status | Error |
|---|---|
| 400 | `"No file uploaded"` |

---

## 5. Get Medical Reports

**`GET /api/preventive/reports`**

Returns all uploaded medical reports for the authenticated user, newest first.

### Response `200 OK`
```json
{
  "reports": [
    {
      "id": "uuid-v4",
      "report_type": "lab_report",
      "report_date": "2026-03-10",
      "file_url": "blob-internal-path",
      "view_url": "https://storagemvpblixan.blob.core.windows.net/...?sas-token",
      "insights": {
        "summary": "Elevated WBC count...",
        "flags": ["high WBC"],
        "recommendations": ["Consult a physician"]
      },
      "created_at": "2026-03-10T09:00:00.000Z"
    }
  ]
}
```

---

## 6. Get Past Assessments

**`GET /api/preventive/assessments`**

Returns all preventive health assessments (both risk form and chat screenings) for the user, newest first.

### Response `200 OK`
```json
{
  "assessments": [
    {
      "id": "uuid-v4",
      "user_id": "uuid-v4",
      "assessment_type": "risk_form",
      "risk_level": "moderate",
      "findings": {
        "bmi": 25.5,
        "bmiCategory": "Overweight",
        "overall_risk": "moderate",
        "diabetes_risk": "moderate",
        "cardiac_risk": "low",
        "hypertension_risk": "high"
      },
      "recommendations": [
        "Reduce sodium intake",
        "Increase physical activity"
      ],
      "assigned_doctor_id": null,
      "created_at": "2026-04-24T12:00:00.000Z"
    },
    {
      "id": "uuid-v4",
      "assessment_type": "chat_screening",
      "risk_level": "low",
      "findings": {
        "concerns": ["mild fatigue"],
        "summary_text": "..."
      },
      "recommendations": ["Stay hydrated", "Improve sleep schedule"],
      "created_at": "2026-04-20T10:00:00.000Z"
    }
  ]
}
```

**Assessment Type values:**
| Value | Triggered By |
|---|---|
| `risk_form` | Risk Assessment form submission |
| `chat_screening` | AI chat summary |
