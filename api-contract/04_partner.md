# Partner API — `/api/partner`

> 🔒 All endpoints require authentication: `Authorization: Bearer <accessToken>`  
> Each endpoint also requires a specific role as noted.

---

## Hospital Endpoints

---

### 1. Register Hospital

**`POST /api/partner/hospital/register`**  
🔑 **Role: `hospital_admin`**

Registers a new hospital. Hospital starts as **pending approval** (`is_active: false`) and must be approved by the platform admin.

### Request Body
```json
{
  "name": "Manipal Hospital",
  "phone": "08012345678",
  "email": "admin@manipalhospital.com",
  "address": {
    "street": "98 HAL Airport Road",
    "city": "Bengaluru",
    "state": "Karnataka",
    "pincode": "560017"
  },
  "latitude": 12.9700,
  "longitude": 77.5900,
  "specialities": ["cardiology", "neurology", "trauma", "orthopaedics"],
  "total_beds": 500,
  "emergency_beds_available": 12,
  "registration_number": "KA-HOSP-2024-00123"
}
```

| Field | Type | Required |
|---|---|---|
| `name` | string | ✅ |
| `phone` | string | ✅ |
| `email` | string (email) | ✅ |
| `address` | object | ✅ | `street`, `city`, `state`, `pincode` all required |
| `latitude` | number | ✅ |
| `longitude` | number | ✅ |
| `specialities` | array of strings | ✅ |
| `total_beds` | integer (≥1) | ✅ |
| `emergency_beds_available` | integer (≥0) | ✅ |
| `registration_number` | string | ✅ |

### Response `201 Created`
```json
{
  "message": "Hospital registered. Pending approval.",
  "hospitalId": "uuid-v4"
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error |
| 403 | Token role is not `hospital_admin` |

---

### 2. Get Hospital Profile

**`GET /api/partner/hospital/profile`**  
🔑 **Role: `hospital_admin`**

Returns the hospital registered by the authenticated admin.

### Response `200 OK`
```json
{
  "hospital": {
    "id": "uuid-v4",
    "name": "Manipal Hospital",
    "phone": "08012345678",
    "email": "admin@manipalhospital.com",
    "address": {
      "street": "98 HAL Airport Road",
      "city": "Bengaluru",
      "state": "Karnataka",
      "pincode": "560017"
    },
    "specialities": ["cardiology", "neurology"],
    "total_beds": 500,
    "emergency_beds_available": 12,
    "registration_number": "KA-HOSP-2024-00123",
    "is_active": true,
    "latitude": 12.9700,
    "longitude": 77.5900,
    "admin_user_id": "uuid-v4",
    "created_at": "2026-01-01T00:00:00.000Z"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 404 | `"Hospital not found"` |

---

### 3. Update Bed Count

**`PUT /api/partner/hospital/beds`**  
🔑 **Role: `hospital_admin`**

Updates real-time available emergency bed count (and optionally total bed count).

### Request Body
```json
{
  "emergency_beds_available": 8,
  "total_beds": 500
}
```

| Field | Type | Required |
|---|---|---|
| `emergency_beds_available` | integer | ✅ |
| `total_beds` | integer | ❌ |

### Response `200 OK`
```json
{
  "message": "Bed count updated",
  "hospital": {
    "id": "uuid-v4",
    "name": "Manipal Hospital",
    "emergency_beds_available": 8
  }
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"emergency_beds_available is required"` |
| 404 | `"Hospital not found"` |

---

### 4. Get Hospital Analytics

**`GET /api/partner/hospital/analytics`**  
🔑 **Role: `hospital_admin`**

Returns SOS-related statistics for the hospital.

### Response `200 OK`
```json
{
  "analytics": {
    "total_sos": 142,
    "resolved_sos": 138,
    "avg_response_time_minutes": "12.45"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 404 | `"Hospital not found"` |

---

## Ambulance Endpoints

---

### 5. Register Ambulance

**`POST /api/partner/ambulance/register`**  
🔑 **Role: `ambulance`**

Registers the ambulance driver's vehicle. One user can only register one ambulance.

### Request Body
```json
{
  "driver_name": "Ravi Kumar",
  "vehicle_number": "KA01AB1234",
  "phone": "9988776655",
  "vehicle_type": "advanced",
  "hospital_id": "uuid-v4"
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `driver_name` | string | ✅ | |
| `vehicle_number` | string | ✅ | |
| `phone` | string | ✅ | |
| `vehicle_type` | string | ❌ | `basic` \| `advanced` \| `icu` — default: `basic` |
| `hospital_id` | UUID | ❌ | Link to a hospital |

### Response `201 Created`
```json
{
  "message": "Ambulance registered successfully",
  "ambulanceId": "uuid-v4"
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error |
| 409 | `"Ambulance already registered for this user"` |

---

### 6. Update Ambulance Status

**`PUT /api/partner/ambulance/status`**  
🔑 **Role: `ambulance`**

Sets the operational availability status of the ambulance.

### Request Body
```json
{
  "status": "available"
}
```

| Field | Type | Required | Allowed Values |
|---|---|---|---|
| `status` | string | ✅ | `available` \| `busy` \| `offline` |

### Response `200 OK`
```json
{
  "message": "Status updated",
  "ambulance": {
    "id": "uuid-v4",
    "status": "available",
    "vehicle_number": "KA01AB1234"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Status must be one of: available, busy, offline"` |
| 404 | `"Ambulance not found"` |

---

### 7. Get Active SOS Events

**`GET /api/partner/ambulance/active-sos`**  
🔑 **Role: `ambulance`**

Returns up to 10 most recent active SOS events with patient details. Intended for ambulance dashboards to view and respond.

### Response `200 OK`
```json
{
  "events": [
    {
      "id": "uuid-v4",
      "user_id": "uuid-v4",
      "patient_name": "Arjun Sharma",
      "patient_phone": "9876543210",
      "blood_group": "B+",
      "emergency_contact": {
        "name": "Priya Sharma",
        "phone": "9123456780",
        "relation": "Spouse"
      },
      "latitude": 12.9716,
      "longitude": 77.5946,
      "emergency_type": "cardiac",
      "description": "Patient unconscious",
      "status": "active",
      "created_at": "2026-04-24T14:00:00.000Z"
    }
  ]
}
```

---

### 8. Accept SOS

**`POST /api/partner/ambulance/accept-sos`**  
🔑 **Role: `ambulance`**

Assigns the ambulance to an active SOS. Ambulance status auto-updates to `busy`.

### Request Body
```json
{
  "sos_id": "uuid-v4"
}
```

| Field | Type | Required |
|---|---|---|
| `sos_id` | UUID | ✅ |

### Response `200 OK`
```json
{
  "message": "SOS accepted",
  "sos": {
    "id": "uuid-v4",
    "status": "ambulance_assigned",
    "assigned_ambulance_id": "uuid-v4"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"sos_id is required"` |
| 404 | `"Ambulance not found"` |
| 404 | `"SOS not found or already assigned"` |

---

## Doctor Endpoints

---

### 9. Get Doctor's Patients

**`GET /api/partner/doctor/patients`**  
🔑 **Role: `doctor`**

Returns a list of patients who have been assigned to this doctor via preventive assessments.

### Response `200 OK`
```json
{
  "patients": [
    {
      "id": "uuid-v4",
      "name": "Arjun Sharma",
      "email": "arjun@example.com",
      "phone": "9876543210",
      "blood_group": "B+",
      "date_of_birth": "1995-06-15"
    }
  ]
}
```
