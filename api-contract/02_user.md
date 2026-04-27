# User API — `/api/user`

> 🔒 All endpoints require authentication: `Authorization: Bearer <accessToken>`

---

## 1. Get Profile

**`GET /api/user/profile`**

Returns the full profile of the authenticated user.

### Response `200 OK`
```json
{
  "user": {
    "id": "uuid-v4",
    "name": "Arjun Sharma",
    "email": "arjun@example.com",
    "phone": "9876543210",
    "role": "patient",
    "profile_pic": "https://storagemvpblixan.blob.core.windows.net/...?sas-token",
    "date_of_birth": "1995-06-15",
    "blood_group": "B+",
    "address": {
      "street": "12 MG Road",
      "city": "Bengaluru",
      "state": "Karnataka",
      "pincode": "560001"
    },
    "emergency_contact": {
      "name": "Priya Sharma",
      "phone": "9123456780",
      "relation": "Spouse"
    },
    "created_at": "2026-01-10T08:00:00.000Z",
    "last_login": "2026-04-24T15:00:00.000Z"
  }
}
```

> `profile_pic` is a time-limited Azure SAS URL (valid for a short window). Do not cache it.

### Errors
| Status | Error |
|---|---|
| 404 | `"User not found"` |

---

## 2. Update Profile

**`PUT /api/user/profile`**

Updates one or more profile fields. All fields are optional — send only what needs to be changed.

### Request Body
```json
{
  "name": "Arjun K Sharma",
  "phone": "9876543211",
  "date_of_birth": "1995-06-15",
  "blood_group": "B+",
  "address": {
    "street": "12 MG Road",
    "city": "Bengaluru",
    "state": "Karnataka",
    "pincode": "560001"
  },
  "emergency_contact": {
    "name": "Priya Sharma",
    "phone": "9123456780",
    "relation": "Spouse"
  }
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `name` | string | ❌ | min 2, max 100 chars |
| `phone` | string | ❌ | Indian format (6-9, 10 digits) |
| `date_of_birth` | string (ISO date) | ❌ | e.g. `"1995-06-15"` |
| `blood_group` | string | ❌ | `A+` \| `A-` \| `B+` \| `B-` \| `AB+` \| `AB-` \| `O+` \| `O-` |
| `address` | object | ❌ | `street`, `city`, `state`, `pincode` (all strings) |
| `emergency_contact` | object | ❌ | `name`, `phone`, `relation` (all strings) |

### Response `200 OK`
```json
{
  "message": "Profile updated",
  "user": {
    "id": "uuid-v4",
    "name": "Arjun K Sharma",
    "email": "arjun@example.com",
    "phone": "9876543211"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error |
| 400 | `"No fields to update"` (empty body sent) |

---

## 3. Upload Profile Picture

**`POST /api/user/profile-pic`**

Replaces the existing profile picture with a new one (old image deleted from Azure).

### Content-Type
`multipart/form-data`

### Form Fields
| Field | Type | Required |
|---|---|---|
| `file` | file (image) | ✅ |

### Response `200 OK`
```json
{
  "message": "Profile picture updated",
  "url": "https://storagemvpblixan.blob.core.windows.net/...?sas-token"
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"No file uploaded"` |

---

## 4. Get Health Records

**`GET /api/user/health-records`**

Returns all health records for the authenticated user, sorted newest first.

### Response `200 OK`
```json
{
  "records": [
    {
      "id": "uuid-v4",
      "user_id": "uuid-v4",
      "record_type": "lab_report",
      "title": "CBC Blood Test",
      "notes": "Annual checkup results",
      "file_url": "blob-path",
      "view_url": "https://storagemvpblixan.blob.core.windows.net/...?sas-token",
      "record_date": "2026-03-10",
      "created_at": "2026-03-10T09:00:00.000Z"
    }
  ]
}
```

> `view_url` is a time-limited Azure SAS URL for viewing/downloading the file. Do not cache it.

---

## 5. Add Health Record

**`POST /api/user/health-records`**

Uploads a new health record document.

### Content-Type
`multipart/form-data`

### Form Fields
| Field | Type | Required | Rules |
|---|---|---|---|
| `record_type` | string | ✅ | `prescription` \| `lab_report` \| `scan` \| `vaccination` \| `other` |
| `title` | string | ✅ | max 200 chars |
| `notes` | string | ❌ | max 1000 chars |
| `record_date` | string (ISO date) | ✅ | e.g. `"2026-03-10"` |
| `file` | file | ❌ | the document/image to attach |

### Response `201 Created`
```json
{
  "message": "Health record added",
  "record": {
    "id": "uuid-v4",
    "user_id": "uuid-v4",
    "record_type": "lab_report",
    "title": "CBC Blood Test",
    "notes": "Annual checkup results",
    "file_url": "blob-path",
    "view_url": "https://storagemvpblixan.blob.core.windows.net/...?sas-token",
    "record_date": "2026-03-10",
    "created_at": "2026-04-24T15:00:00.000Z"
  }
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error (missing required fields, invalid type, etc.) |

---

## 6. Delete Health Record

**`DELETE /api/user/health-records/:id`**

Deletes a specific health record and its associated file from Azure.

### Path Parameter
| Parameter | Type | Description |
|---|---|---|
| `id` | UUID | ID of the health record to delete |

### Response `200 OK`
```json
{
  "message": "Health record deleted"
}
```

### Errors
| Status | Error |
|---|---|
| 404 | `"Record not found"` (does not belong to the user, or doesn't exist) |
