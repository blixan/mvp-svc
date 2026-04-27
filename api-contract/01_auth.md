# Auth API — `/api/auth`

> No authentication required for any endpoint in this module (except `logout`).

---

## 1. Register

**`POST /api/auth/register`**

Initiates registration by sending a 6-digit OTP to the user's email. The account is **not** created until OTP is verified.

### Request Body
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
|---|---|---|---|
| `name` | string | ✅ | min 2, max 100 chars |
| `email` | string | ✅ | valid email format |
| `phone` | string | ✅ | Indian mobile (starts with 6-9, 10 digits) |
| `password` | string | ✅ | min 8 chars |
| `role` | string | ❌ | `patient` \| `doctor` \| `ambulance` \| `hospital_admin` — default: `patient` |

### Response `200 OK`
```json
{
  "message": "OTP sent to your email. Please verify to complete registration."
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation failure (e.g., invalid phone format) |
| 409 | `"Email or phone already registered"` |

---

## 2. Verify OTP

**`POST /api/auth/verify-otp`**

Verifies the OTP and creates the user account. Returns tokens on success.

### Request Body
```json
{
  "email": "arjun@example.com",
  "otp": "482910"
}
```

| Field | Type | Required |
|---|---|---|
| `email` | string | ✅ |
| `otp` | string | ✅ |

### Response `201 Created`
```json
{
  "message": "Registration successful",
  "user": {
    "id": "uuid-v4",
    "name": "Arjun Sharma",
    "email": "arjun@example.com",
    "role": "patient"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Email and OTP are required"` |
| 400 | `"OTP expired or invalid. Please register again."` |
| 400 | `"Incorrect OTP"` |

---

## 3. Login

**`POST /api/auth/login`**

### Request Body
```json
{
  "email": "arjun@example.com",
  "password": "SecurePass123"
}
```

| Field | Type | Required |
|---|---|---|
| `email` | string | ✅ |
| `password` | string | ✅ |

### Response `200 OK`
```json
{
  "message": "Login successful",
  "user": {
    "id": "uuid-v4",
    "name": "Arjun Sharma",
    "email": "arjun@example.com",
    "role": "patient"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Errors
| Status | Error |
|---|---|
| 400 | Validation error |
| 401 | `"Invalid email or password"` |
| 403 | `"Account deactivated. Contact support."` |
| 403 | `"Email not verified"` |

---

## 4. Refresh Token

**`POST /api/auth/refresh-token`**

Obtain a new access token using a valid refresh token. Both old tokens are rotated.

### Request Body
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Response `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Refresh token required"` |
| 401 | `"Invalid or expired refresh token"` |
| 401 | `"User not found"` |

---

## 5. Logout

**`POST /api/auth/logout`** 🔒 *Auth Required*

Revokes the current access token and deletes the refresh token.

### Headers
```
Authorization: Bearer <accessToken>
```

### Request Body
None

### Response `200 OK`
```json
{
  "message": "Logged out successfully"
}
```

---

## 6. Forgot Password

**`POST /api/auth/forgot-password`**

Sends an OTP to the email for password reset. Always returns the same success message (prevents email enumeration).

### Request Body
```json
{
  "email": "arjun@example.com"
}
```

### Response `200 OK`
```json
{
  "message": "If this email exists, an OTP has been sent."
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"Email is required"` |

---

## 7. Reset Password

**`POST /api/auth/reset-password`**

Completes the password reset flow after OTP verification.

### Request Body
```json
{
  "email": "arjun@example.com",
  "otp": "837261",
  "newPassword": "NewSecurePass456"
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `email` | string | ✅ | |
| `otp` | string | ✅ | |
| `newPassword` | string | ✅ | min 8 chars |

### Response `200 OK`
```json
{
  "message": "Password reset successfully"
}
```

### Errors
| Status | Error |
|---|---|
| 400 | `"All fields are required"` |
| 400 | `"Password must be at least 8 characters"` |
| 400 | `"Invalid or expired OTP"` |
