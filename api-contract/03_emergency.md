# Emergency API — `/api/emergency`

> 🔒 All endpoints require authentication: `Authorization: Bearer <accessToken>`  
> Role-specific endpoints are noted individually.

---

## 1. Trigger SOS

**`POST /api/emergency/sos`**

Triggers an emergency SOS. Automatically broadcasts to nearby ambulances and hospitals via WebSocket. Returns the nearest responders.

### Request Body
```json
{
  "latitude": 12.9716,
  "longitude": 77.5946,
  "emergency_type": "cardiac",
  "description": "Patient is unconscious, suspected cardiac arrest"
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `latitude` | number | ✅ | |
| `longitude` | number | ✅ | |
| `emergency_type` | string | ❌ | `cardiac` \| `accident` \| `stroke` \| `respiratory` \| `maternity` \| `other` — default: `other` |
| `description` | string | ❌ | max 500 chars |

### Response `201 Created`
```json
{
  "message": "SOS triggered successfully",
  "sosId": "uuid-v4",
  "nearbyAmbulances": [
    {
      "id": "uuid-v4",
      "vehicle_number": "KA01AB1234",
      "vehicle_type": "advanced",
      "distance_km": 1.2
    }
  ],
  "nearbyHospitals": [
    {
      "id": "uuid-v4",
      "name": "Manipal Hospital",
      "distance_km": 2.4,
      "emergency_beds_available": 5
    }
  ],
  "ambulancesNotified": 3
}
```

> At most 3 nearest ambulances and 3 hospitals are returned. `ambulancesNotified` is the total count alerted via WebSocket.

### Errors
| Status | Error |
|---|---|
| 400 | Validation error |

---

## 2. Get SOS History

**`GET /api/emergency/sos/history`**

Returns the last 20 SOS events triggered by the authenticated user.

### Response `200 OK`
```json
{
  "history": [
    {
      "id": "uuid-v4",
      "user_id": "uuid-v4",
      "latitude": 12.9716,
      "longitude": 77.5946,
      "emergency_type": "cardiac",
      "description": "Patient unconscious",
      "status": "resolved",
      "assigned_ambulance_id": "uuid-v4",
      "assigned_hospital_id": "uuid-v4",
      "resolution_notes": "Patient admitted to ICU",
      "created_at": "2026-04-24T14:00:00.000Z",
      "resolved_at": "2026-04-24T14:45:00.000Z"
    }
  ]
}
```

**SOS Status values:**
| Status | Meaning |
|---|---|
| `active` | SOS triggered, awaiting response |
| `ambulance_assigned` | An ambulance has accepted |
| `resolved` | Marked as resolved |

---

## 3. Get SOS Status

**`GET /api/emergency/sos/:id`**

Fetches details of a specific SOS including patient info.

> Accessible by the patient who triggered it, or by roles: `hospital_admin`, `ambulance`, `doctor`.

### Path Parameter
| Parameter | Type | Description |
|---|---|---|
| `id` | UUID | The SOS event ID |

### Response `200 OK`
```json
{
  "sos": {
    "id": "uuid-v4",
    "user_id": "uuid-v4",
    "patient_name": "Arjun Sharma",
    "patient_phone": "9876543210",
    "blood_group": "B+",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "emergency_type": "cardiac",
    "description": "Patient unconscious",
    "status": "ambulance_assigned",
    "assigned_ambulance_id": "uuid-v4",
    "assigned_hospital_id": null,
    "created_at": "2026-04-24T14:00:00.000Z",
    "resolved_at": null
  }
}
```

### Errors
| Status | Error |
|---|---|
| 403 | `"Access denied"` (not the patient and not a partner role) |
| 404 | `"SOS not found"` |

---

## 4. Resolve SOS

**`PUT /api/emergency/sos/:id/resolve`**

Marks an SOS as resolved. Only the patient who triggered it can resolve it.

### Path Parameter
| Parameter | Type | Description |
|---|---|---|
| `id` | UUID | The SOS event ID |

### Request Body
```json
{
  "resolution_notes": "Patient has been admitted to hospital and is stable."
}
```

| Field | Type | Required |
|---|---|---|
| `resolution_notes` | string | ❌ |

### Response `200 OK`
```json
{
  "message": "SOS resolved",
  "sos": {
    "id": "uuid-v4",
    "status": "resolved",
    "resolution_notes": "Patient has been admitted to hospital and is stable.",
    "resolved_at": "2026-04-24T14:45:00.000Z"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 404 | `"SOS not found or unauthorized"` |

---

## 5. Get Nearby Hospitals

**`GET /api/emergency/hospitals/nearby`**

Returns hospitals near a given location, optionally filtered by emergency type.

### Query Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `lat` | number | ✅ | Latitude |
| `lon` | number | ✅ | Longitude |
| `type` | string | ❌ | Emergency type filter (e.g. `cardiac`) |

**Example:** `GET /api/emergency/hospitals/nearby?lat=12.9716&lon=77.5946&type=cardiac`

### Response `200 OK`
```json
{
  "hospitals": [
    {
      "id": "uuid-v4",
      "name": "Manipal Hospital",
      "phone": "08012345678",
      "address": {
        "street": "98 HAL Airport Road",
        "city": "Bengaluru",
        "state": "Karnataka",
        "pincode": "560017"
      },
      "specialities": ["cardiology", "neurology", "trauma"],
      "emergency_beds_available": 5,
      "latitude": 12.9700,
      "longitude": 77.5900,
      "distance_km": 2.4
    }
  ]
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"lat and lon are required"` |

---

## 6. Update Ambulance Location

**`PUT /api/emergency/ambulance/location`**

🔒 **Role Required: `ambulance`**

Updates the real-time GPS location of the ambulance. Also broadcasts via Redis pub/sub to connected WebSocket clients.

### Request Body
```json
{
  "latitude": 12.9750,
  "longitude": 77.6010
}
```

| Field | Type | Required |
|---|---|---|
| `latitude` | number | ✅ |
| `longitude` | number | ✅ |

### Response `200 OK`
```json
{
  "message": "Location updated"
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Location required"` |
| 404 | `"Ambulance not found"` |
