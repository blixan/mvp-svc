# Blixan Backend — API Contract

**Base URL:** `http://localhost:5000` (dev) | `https://api.blixan.com` (prod)  
**Version:** v1.0  
**Content-Type:** `application/json` (unless specified as `multipart/form-data`)

---

## Authentication

All protected routes require a Bearer token in the `Authorization` header:

```
Authorization: Bearer <accessToken>
```

Tokens are obtained via login or OTP verification. Access tokens expire in `7d`, refresh tokens in `30d`.

---

## Modules

| File | Description |
|---|---|
| [01_auth.md](./01_auth.md) | Registration, login, OTP, password reset |
| [02_user.md](./02_user.md) | Profile management, health records |
| [03_emergency.md](./03_emergency.md) | SOS trigger, hospitals, ambulance tracking |
| [04_partner.md](./04_partner.md) | Hospital, ambulance & doctor partner APIs |
| [05_preventive.md](./05_preventive.md) | AI chat, risk assessment, report upload |

---

## Common Error Responses

All errors follow this structure:

```json
{ "error": "Human-readable error message" }
```

| Status Code | Meaning |
|---|---|
| 400 | Bad Request — validation failed or missing fields |
| 401 | Unauthorized — invalid or missing token |
| 403 | Forbidden — insufficient role/permission |
| 404 | Not Found |
| 409 | Conflict — resource already exists |
| 429 | Too Many Requests — rate limit hit (100 req/15min) |
| 500 | Internal Server Error |

---

## Health Check

**`GET /health`**

No auth required.

**Response `200`:**
```json
{
  "status": "ok",
  "timestamp": "2026-04-24T15:00:00.000Z"
}
```
