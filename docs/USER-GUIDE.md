# Mereb — Complete User Guide (v2.0)

Official user manual for the **Integrated Online Job Recruitment, Employment & E-Bidding System (`Mereb`)**, updated for **6 active stakeholder roles** and **Telegram Bot API Cloud Storage**.

> Printable PDF version: [Mereb-User-Guide.pdf](Mereb-User-Guide.pdf)

---

## 1. Quick Start

### Option A — Instant Local Mode (Zero Setup, Built-in H2)
```powershell
Set-Location E:\Project\Mereb
Copy-Item .env.example .env
# Fill in TELEGRAM_BOT_TOKEN and all 7 TELEGRAM_CHANNEL_* IDs in .env
Set-Location backend
mvn spring-boot:run "-Dspring-boot.run.profiles=local"
```
- Open **`http://localhost:8080`**.
- If port `8080` is busy, add `SERVER_PORT=8081` to `.env` (or pass `"-Dspring-boot.run.arguments=--server.port=8081"`) and open **`http://localhost:8081`**.
- Swagger / OpenAPI UI: **`/swagger-ui.html`**.

### Option B — MySQL 8.0 & MySQL Workbench
1. Run [`../database/schema.sql`](../database/schema.sql) and [`../database/sample-data.sql`](../database/sample-data.sql).
2. Add `MYSQL_URL`, `MYSQL_USER`, and `MYSQL_PASSWORD` (plus Telegram vars) to `.env`.
3. Start without the `local` profile:
   ```powershell
   Set-Location backend
   mvn spring-boot:run
   ```

---

## 2. All 6 Active Roles & Initial Accounts

Redundant legacy roles were removed in v2.0. Existing databases automatically migrate users on startup (`SYSTEM_ADMIN → SUPER_ADMIN`, `RECRUITMENT_AGENCY → EMPLOYER`, `GOVERNMENT_INSTITUTION → PROCUREMENT_OFFICER`, `CONTRACTOR → SUPPLIER`).

| Role | Username / Email | Initial Password | Main Actions |
|---|---|---|---|
| **Super Administrator** | `admin` / `superadmin@addisbridge.et` | `Admin@Addis2026!` | Full platform, users, roles, password resets, suspend/activate, audit verification, reports & all storage files |
| **Job Seeker** | `abebe@gmail.com` | `Password123!` | Search jobs, upload CV (Telegram), apply, track interviews, sign contracts, profile photo, Cloud Storage |
| **Employer** | `hr@ethiosoft.et` | `Password123!` | Post/edit/delete jobs, view applicants & CVs, shortlist, schedule interviews, hire & manage contracts, Cloud Storage |
| **Procurement Officer** | `procurement@aacra.gov.et` | `Password123!` | Publish tenders, open sealed bid vault after deadline, verify SHA-256 hashes, score & issue Award Letter PDFs |
| **Evaluation Committee** | `evaluator@aacra.gov.et` | `Password123!` | Score unsealed bids (0–100) and view automatic weighted rankings |
| **Supplier** | `bids@blueniletech.et` | `Password123!` | Submit AES-256-GCM encrypted sealed bids, withdraw before opening, view ranks & download Award PDF |

> Override admin login via `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`. Change default passwords right after signing in under **Dashboard → Profile & Security**.

---

## 3. Registration, Sign In & Account Security

- **Register (4 self-service roles):** `JOB_SEEKER`, `EMPLOYER`, `PROCUREMENT_OFFICER`, and `SUPPLIER`. Organization roles require Organization Name (optional TIN & Trade License). Job Seekers can attach a profile photo (JPG/PNG/WebP, max 5 MB).
- **Sign In:** Enter username or email + password. Suspended accounts are blocked until reactivated by `SUPER_ADMIN`.
- **Change Password (logged in):** Profile & Security → Change Password. Immediately revokes all other active sessions.
- **Forgot / Reset Password (logged out):** Sign In → Forgot Password → request 6-digit one-time code (valid 15 min) → set new password.
- **Active Sessions:** View signed-in devices and click **Sign Out Others** anytime.
- **Profile Photo:** Uploaded to private Telegram channel `MEREB_STORAGE_IMAGES` and served via `/api/users/{userId}/photo`.

### Dashboard Top Bar & Shortcuts
- **Sidebar Collapse** (desktop) / menu icon `≡` (mobile)
- **Filter Table** (`/`), **Command Palette** (`Ctrl+K`), **Shortcuts Help** (`?`)
- **Dark / Light Mode** toggle, **Table Density**, **Print View**, **Accent Themes** (Emerald, Deep Pine, Ocean, Amber), **Font Size** (`A-` / `A` / `A+`)
- **Notifications Bell** with live unread count

---

## 4. Jobs, Applications & Digital Contracts

### Job Seekers
1. Open **Jobs**, filter by keyword, region, or employment type, and click **Apply Now**.
2. Add cover letter, expected monthly salary (ETB), and optional CV (`.pdf`, `.doc`, `.docx`, up to **50 MB** upload; ≤ **20 MB** downloadable via website).
3. Track status in **Dashboard → My Applications** (`SUBMITTED → SHORTLISTED → INTERVIEW → HIRED`, or **Withdraw** early).
4. In **Contracts**, click **Sign** to accept electronically and **PDF** to download your contract.

### Employers
1. Open **Dashboard → Manage Jobs → + Post Job** to publish vacancies in ETB.
2. Open **Applicants** to download candidate CVs (access restricted to applicant, job poster, or `SUPER_ADMIN`), shortlist, or schedule interviews.
3. Open **Employees & Contracts → + Hire & Issue Contract**, then manage renewals, terminations, and PDF exports.

**Sample Data:** `JOB-2026-101` to `104`, shortlisted application by `abebe@gmail.com`, and active contract `CNT-2026-001`.

---

## 5. Electronic Tenders & Sealed E-Bidding

6-step workflow: **Publish Tender → Sealed Bid (AES-256-GCM + SHA-256) → Deadline Gate → Open Vault & Verify → Evaluate & Rank → Official Award PDF**.

```text
Combined Score = (Technical Score × Tech Weight%) + ((Lowest Bid ETB ÷ Bid ETB × 100) × Fin Weight%)
```

- **Suppliers:** Open **E-Tenders → Submit Bid**, save your `BID-2026-xxxx` receipt code and SHA-256 hash. Manage/withdraw before opening in **My Sealed Bids**; winning bids unlock **Award PDF**.
- **Procurement Officers:** **Manage Tenders → + Publish Tender** (`Tech + Fin = 100%`). After the deadline, open **Console → Open Sealed Bids**, verify SHA-256 integrity, score bids (0–100), and click **Award**.
- **Evaluation Committee:** Inspect unsealed bids in **Evaluation Queue** and submit technical scores (0–100).

**Sample Tenders:**
- `TND-2026-101` (GOODS, ETB 18.5M) — `PUBLISHED`
- `TND-2026-102` (WORKS, ETB 64.2M) — `CLOSED` (ready to unseal as `procurement@aacra.gov.et`)
- `TND-2026-103` (WORKS, ETB 14.0M) — `AWARDED` (Award Letter PDF ready)
- `TND-2026-104` (CONSULTING, ETB 7.5M) — `PUBLISHED`

---

## 6. Telegram Cloud Storage

Actual file bytes are stored exclusively in **7 private Telegram channels** using the **Standard Telegram Bot API**. Metadata, SHA-256 checksums, permissions, and activity history are indexed in your database (`stored_files` and `storage_activity_logs`).

### Setup Summary
1. Message **`@BotFather`** → `/newbot` → copy token into `TELEGRAM_BOT_TOKEN` in `.env`.
2. Create **7 Private Channels**: `MEREB_STORAGE_DOCUMENTS`, `MEREB_STORAGE_IMAGES`, `MEREB_STORAGE_VIDEOS`, `MEREB_STORAGE_BACKUPS`, `MEREB_STORAGE_CV`, `MEREB_STORAGE_TENDERS`, `MEREB_STORAGE_MISC`.
3. Add your bot as **Administrator** in every channel with **Post messages** and **Delete messages** enabled.
4. Post `test` in each channel, then run in PowerShell to list IDs without printing your token:
   ```powershell
   $tok = ((Get-Content E:\Project\Mereb\.env | Where-Object { $_ -match '^TELEGRAM_BOT_TOKEN=' }) -replace '^TELEGRAM_BOT_TOKEN=','').Trim()
   (Invoke-RestMethod "https://api.telegram.org/bot$tok/getUpdates").result |
     Where-Object { $_.channel_post } |
     ForEach-Object { "$($_.channel_post.chat.title) = $($_.channel_post.chat.id)" } |
     Sort-Object -Unique
   ```
5. Paste each `-100...` ID into `.env` (no quotes, no spaces around `=`) and restart Mereb.

### Storage Features (Dashboard → Cloud Storage)
- **Single & Multi-File Upload:** Drag-and-drop or browse up to 10 files per batch with a live upload progress bar.
- **Categories & Allowed Types:** `DOCUMENTS`, `IMAGES`, `VIDEOS`, `BACKUPS`, `CV`, `TENDERS`, `MISC` (dangerous executables blocked).
- **Search & Filters:** Filter by category, keyword (name/tags/description/owner), visibility, or **My files only**.
- **Permissions:** `PRIVATE` (owner & `SUPER_ADMIN`), `SHARED` (specific roles or all signed-in users), `PUBLIC`.
- **Activity Log:** Tracks `UPLOAD`, `DOWNLOAD`, `DOWNLOAD_BLOCKED`, `PERMISSION_UPDATE`, and `DELETE` (history persists after deletion).
- **Delete:** Deletes message from Telegram via `deleteMessage` and removes DB index entry.

### File Size Limits (Standard Telegram Bot API)
- **Upload limit:** **50 MB** per file (`413` if exceeded).
- **Bot download limit:** **20 MB** per file. Files 20–50 MB upload normally with a **`>20 MB Bot Limit`** badge and return HTTP `422` on web download — retrieve them directly from their private Telegram channel.

---

## 7. Productivity Modules, Reports & Admin Controls

- **Workspace Modules:** `Analytics Hub`, `Productivity Hub`, `HR & Career Kit`, `Procurement Kit`, `Saved Items`, `Tasks & Checklist`, `Deadlines Calendar`, `Quick Notes`, and `ETB Calculators`.
- **Super Admin:** Manage users/roles, reset passwords (revokes active sessions), suspend/activate accounts, inspect SHA-256 hash-chained **Activity Logs**, and click **Verify Integrity**.
- **Reports (PDF & Excel `.xls`):** Jobs, Tenders, Applications, Contracts, Activity/Audit Logs, plus individual **Award Letter PDF** and **Employment Contract PDF**.

---

## 8. Troubleshooting

| Issue | Fix |
|---|---|
| `Telegram Channels: 0 / 7` | Fill in `TELEGRAM_BOT_TOKEN` and all 7 `TELEGRAM_CHANNEL_*` vars in `.env` (no quotes/spaces) and restart. |
| `404 Not Found` on `getUpdates` | Keep `bot` immediately before token (`.../bot<token>/getUpdates`), remove `<>` brackets, verify with `getMe`. |
| Empty `getUpdates` result `[]` | Add bot as Admin **before** posting `test` in each channel; call `/deleteWebhook` if a webhook was previously set. |
| `chat not found` / `Forbidden` | Check `-100...` ID and enable **Post messages** + **Delete messages** admin rights for the bot. |
| `>20 MB Bot Limit` (`422`) | Standard Bot API limit; download files >20 MB directly from the private Telegram channel. |
| `Port 8080 was already in use` | Set `SERVER_PORT=8081` in `.env` (or pass `--server.port=8081`) and open `http://localhost:8081`. |
| H2 `[90020]` database locked | Stop the previously running Mereb Java process before launching a new one. |
| `admin` rejected with `Password123!` | Use `Admin@Addis2026!` (or your `ADMIN_PASSWORD` env var). |

---

## 9. Security Reminders
- Confirm `.env` is ignored by Git (`git check-ignore -v .env`). Never commit `.env` or share `getUpdates` URLs.
- If a Telegram token is ever exposed, revoke it in **`@BotFather` → `/revoke`** and update `.env`.
- Run automated tests anytime:
  ```powershell
  Set-Location E:\Project\Mereb\backend
  mvn test
  ```
