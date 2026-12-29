# System Architecture — AddisBridge

## 1. High-Level Architecture

AddisBridge uses a clean, modular **layered Spring Boot monolith** serving both the RESTful JSON API (`/api/**`) and the responsive **HTML5 / CSS3 / Vanilla ES6+ JavaScript** web client (`/`) from a single deployable artifact (`addisbridge-platform-1.0.0.jar`).

```mermaid
flowchart LR
  U["Web Browser\n(Desktop / Tablet / Mobile)"] -->|HTTPS + JWT| F["HTML5 / CSS3 / JS SPA\n(src/main/resources/static)"]
  F -->|REST JSON / Multipart| SEC["Security Filter Chain\n(RateLimit + JWT + Revocation + RBAC + CSP)"]
  SEC --> CTRL["Spring MVC Controllers\n(11 Domain Modules)"]
  CTRL --> SVC["Core Services\n(BidSealCrypto, AuditChain, FileStorage, Notify)"]
  SVC --> DB[("Free Open-Source DB\nH2 File (Dev) / PostgreSQL 16 (Prod)")]
  SVC --> FS[("Protected Upload Vault\nUUID Filenames, Sealed Flag")]
  SVC -. optional webhook .-> WH["External Webhook / SMTP"]
```

## 2. Backend Layers
- **Configuration (`et.addisbridge.config`)**: Strongly typed `AppProperties`, `OpenApiConfig` (Swagger UI), and `DemoDataSeeder` (gated by `app.seed-demo-data=true`).
- **Security (`et.addisbridge.security`)**:
  - `SecurityConfig`: Stateless session management, CORS allowlist, Content Security Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
  - `RateLimitFilter`: Per-IP sliding minute limiter (stricter limit on `/api/auth/login` and `/api/auth/register`).
  - `JwtService` & `JwtAuthFilter`: RFC 7519 HS256 JWT verified against `auth_sessions` so logout/suspension revokes tokens immediately.
  - `BidSealCryptoService`: Per-tender key derivation (`HMAC-SHA256`) + **AES-256-GCM** authenticated encryption (12-byte random IV, 128-bit GCM tag, tender AAD) + **SHA-256** commitment hashes.
- **Controllers (`et.addisbridge.controller`)**:
  - `PublicController`, `AuthController`, `JobsController`, `ApplicationsController`, `EmploymentController`, `AgencyController`, `TendersController`, `BidsController`, `FilesController`, `NotificationsAndSavedController`, `AnalyticsController`, `AdminController`.
- **Services (`et.addisbridge.service`)**:
  - `AuditService`: Thread-safe serialized SHA-256 hash-chained audit ledger (`prev_hash -> entry_hash`).
  - `FileStorageService`: Extension allowlist, 10 MB limit, path-traversal guard, SHA-256 digest, sealed-bid download lock.
  - `NotificationService`: Persistent in-app notifications + optional async webhook dispatch.
- **Utilities (`et.addisbridge.util`)**:
  - `AppUtil`: Ethiopian Employment Income Tax calculator (Proclamation 979/2016) & 7% employee pension calculation, reference code generation, slugification, pagination wrapper.
  - `CsvUtil`: RFC 4180 CSV serializer with spreadsheet formula injection sanitization (`=`, `+`, `-`, `@`).

## 3. Frontend Architecture
- **Zero Build Dependency**: Pure HTML5, CSS3 custom properties, and ES6+ JavaScript served directly from Spring Boot static resources.
- **Hash SPA Router (`js/app.js`)**: Clean deep-linkable routes (`#/jobs`, `#/tenders/2`, `#/procurement/tenders/2`, `#/admin/audit`).
- **Security by Construction**: Every interpolated string passes through `AB.esc()` to prevent DOM XSS.
- **Offline-Safe Visuals**: Inline Lucide-style SVG icons and pure SVG Bar/Donut charts render reliably without third-party CDN dependencies.
- **ETB Display Switcher**: All canonical records are stored as `DECIMAL(18,2)` in **ETB**; users can toggle display to USD or EUR using server-configured FX rates.

## 4. Scalability Path
- Switching from embedded H2 to **PostgreSQL 16** requires only setting `SPRING_PROFILES_ACTIVE=prod` and database credentials.
- Stateless JWT + database-backed session revocation allows horizontal scaling behind Nginx / Caddy / Load Balancer with shared PostgreSQL and object storage/NFS volume for uploads.
