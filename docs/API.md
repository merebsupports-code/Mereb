# REST API Documentation — AddisBridge

Interactive OpenAPI 3 / Swagger documentation is served live while the app runs:
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON:** `http://localhost:8080/v3/api-docs`

All authenticated requests pass: `Authorization: Bearer <jwt_token>`

## Endpoints Summary

### Public (`/api/public`)
- `GET /api/public/health` — Database & API health status
- `GET /api/public/stats` — Landing KPIs (open jobs, tenders, ETB volume, verified orgs)
- `GET /api/public/categories` — Active job & tender categories
- `GET /api/public/settings` — Platform display name, default currency (`ETB`), and FX rates

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register stakeholder account
- `POST /api/auth/login` — Authenticate and receive JWT + user profile
- `POST /api/auth/logout` — Revoke current session server-side
- `GET /api/auth/me` — Current user profile, unread count, documents
- `PUT /api/auth/profile` — Update profile & organization details
- `POST /api/auth/change-password` — Rotate password & revoke other sessions
- `GET /api/auth/sessions` · `POST /api/auth/sessions/revoke-others`
- `POST /api/auth/documents` — Link uploaded verification/resume document

### Jobs & Applications (`/api/jobs`, `/api/applications`)
- `GET /api/jobs` — Search, filter (`q`, `categoryId`, `region`, `employmentType`, `workMode`, `organizationType`, `experienceLevel`, `minSalary`), sort, paginate
- `GET /api/jobs/mine` · `GET /api/jobs/{id}` · `POST /api/jobs` · `PUT /api/jobs/{id}` · `PATCH /api/jobs/{id}/status` · `DELETE /api/jobs/{id}` · `POST /api/jobs/{id}/save`
- `POST /api/applications` · `GET /api/applications/mine` · `GET /api/applications/incoming`
- `PATCH /api/applications/{id}/status` · `POST /api/applications/{id}/withdraw` · `POST /api/applications/{id}/offer`

### Employment & HR (`/api/employment`)
- `GET /api/employment/offers` · `POST /api/employment/offers/{id}/respond`
- `GET /api/employment/contracts` · `POST /api/employment/contracts/{id}/sign`
- `PATCH /api/employment/onboarding/{taskId}/toggle`
- `GET /api/employment/leave` · `POST /api/employment/leave` · `PATCH /api/employment/leave/{id}/decide`
- `GET /api/employment/attendance` · `POST /api/employment/attendance`
- `GET /api/employment/payroll` · `POST /api/employment/payroll` (calculates Proc. 979/2016 tax & 7% pension)

### Recruitment Agency (`/api/agency`)
- `GET/POST /api/agency/clients` · `PUT/DELETE /api/agency/clients/{id}`
- `GET/POST /api/agency/candidates` · `PUT/DELETE /api/agency/candidates/{id}`
- `POST /api/agency/refer` · `GET /api/agency/placements` · `PATCH /api/agency/placements/{id}/status`

### Electronic Tenders & Sealed E-Bidding (`/api/tenders`, `/api/bids`)
- `GET /api/tenders` · `GET /api/tenders/mine` · `GET /api/tenders/assigned` · `GET /api/tenders/{id}`
- `POST /api/tenders` · `PUT /api/tenders/{id}` · `PATCH /api/tenders/{id}/status` · `DELETE /api/tenders/{id}` · `POST /api/tenders/{id}/save`
- `GET/POST /api/tenders/{id}/clarifications` · `POST /api/tenders/{id}/clarifications/{cid}/answer`
- `GET/POST /api/tenders/{id}/evaluators`
- `GET /api/tenders/{id}/bids` *(strictly conceals financial prices & proposals while `is_sealed = true`)*
- `POST /api/tenders/{id}/unseal` *(deadline-gated AES-256-GCM decryption & SHA-256 verification)*
- `POST /api/tenders/{id}/finalize-evaluation` *(weighted scoring & inverse-price ranking)*
- `POST /api/tenders/{id}/award` *(issues Letter of Award + procurement contract + 3 milestones)*
- `GET /api/tenders/contracts` · `POST /api/tenders/contracts/{id}/accept` · `PATCH /api/tenders/milestones/{id}`
- `POST /api/bids` *(AES-256-GCM encrypted submit/revise)* · `GET /api/bids/mine` · `POST /api/bids/{id}/withdraw`
- `POST /api/bids/tenders/{tenderId}/coi` · `POST /api/bids/evaluations`

### Files, Notifications, Analytics & Administration
- `POST /api/files/upload` · `GET /api/files/{id}/download`
- `GET /api/notifications` · `PATCH /api/notifications/{id}/read` · `POST /api/notifications/read-all` · `GET /api/saved`
- `GET /api/analytics/dashboard` · `GET /api/analytics/reports/export?type=jobs|tenders|applications|payroll|audit`
- `GET/POST /api/admin/users` · `PATCH/DELETE /api/admin/users/{id}`
- `GET/POST /api/admin/categories` · `DELETE /api/admin/categories/{id}`
- `GET/PUT /api/admin/settings`
- `GET /api/admin/audit-logs` · `GET /api/admin/audit-logs/verify` · `POST /api/admin/backup`
