# AddisBridge — Integrated Online Job Recruitment, Employment & E-Bidding Management System

**AddisBridge** is a comprehensive, secure, responsive web-based platform built with **Java 21, Spring Boot 3.4, HTML5, CSS3, Vanilla ES6+ JavaScript**, and a **100% free open-source database** (**H2 persistent file database** out of the box with zero setup, plus **PostgreSQL 16** production profile). All monetary amounts are natively denominated in **ETB (Ethiopian Birr)** with live display conversion toggles for USD and EUR.

---

## Key Capabilities & Stakeholder Roles

| Role | Capabilities |
| :--- | :--- |
| **Job Seeker** | Search/filter/bookmark vacancies, upload CV, apply, track pipeline stepper, accept/decline ETB offers, e-sign digital contracts, complete onboarding checklist, request leave, view attendance & Ethiopian Proc. 979/2016 payslips |
| **Employer** *(Private / Gov / NGO)* | Full Jobs CRUD, applicants pipeline review & interview scheduling, issue formal ETB job offers, employee contracts, leave approval/rejection, attendance logging, ETB payroll runner |
| **Recruitment Agency** | Client organizations CRUD, vetted talent pool CRUD, direct candidate referrals to jobs, confirmed placements & ETB commission analytics |
| **Procurement Entity** *(Gov / SOE / Private)* | Electronic Tender CRUD, weighted technical/financial criteria (`sum = 100%`), public Q&A clarifications, **Formal Committee Unseal Ceremony** (AES-256-GCM decryption + SHA-256 integrity check), evaluation aggregation & ranking, **Bid Acceptance & Letter of Award**, procurement contracts & milestones |
| **Evaluation Committee** | Assigned tenders dashboard, mandatory **Conflict-of-Interest (COI)** declaration, independent scoring with optional blind evaluation |
| **Supplier / Contractor** | Browse tenders, ask clarifications, submit/revise/withdraw **AES-256-GCM encrypted sealed bids** with SHA-256 receipts, receive award/regret notices, accept awarded contracts & update milestones |
| **Administrator** | Users CRUD & suspension, Organization Verification Queue, global jobs/tenders oversight, categories & FX settings CRUD, **Immutable SHA-256 Chained Audit Ledger Integrity Verifier**, CSV exports, and hot online SQL DB backup |

---

## Quick Start (Windows / macOS / Linux)

### Prerequisites
- **Java 21 JDK** (`java -version`)
- **Apache Maven 3.9+** (`mvn -v`)
- *No external database server required!* Local mode automatically initializes the free embedded **H2** persistent database at `./data/addisbridge.mv.db`.

### Run Locally
```bash
# 1. Copy environment template (optional for dev; defaults work out of the box)
cp .env.example .env

# 2. Run tests
mvn test

# 3. Start the application (serves Web UI + REST API + Swagger UI on port 8080)
mvn spring-boot:run
```

Then open:
- **Web Portal:** `http://localhost:8080`
- **Interactive Swagger / OpenAPI 3 Docs:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON Spec:** `http://localhost:8080/v3/api-docs`
- **API Health Check:** `http://localhost:8080/api/public/health`

---

## Demo Accounts (Seeded Automatically in `dev` Profile)

Password for all demo accounts: **`Password123!`**

| Role | Email | Notes |
| :--- | :--- | :--- |
| Administrator | `admin@addisbridge.et` | Manage users, pending org verification, audit chain |
| Job Seeker | `abebe.kebede@gmail.com` | Has 1 pending ETB job offer, 1 active contract, payslip & leave |
| Employer (Private) | `hr@ethiosoft.et` | EthioSoft Technologies PLC |
| Recruitment Agency | `talent@abyssiniatalent.et` | Abyssinia Executive Search PLC |
| Procurement Entity | `procurement@aacra.gov.et` | Has `TND-2026-10022` **ready to unseal** & `TND-2026-10044` **ready to award** |
| Evaluator | `evaluator1@aacra.gov.et` | Assigned to `TND-2026-10033` |
| Supplier (IT) | `bids@blue-nile-tech.et` | Won `TND-2026-10055` contract with milestones |
| Contractor (Civil) | `tenders@sheba-build.et` | Sealed bid deposited in `TND-2026-10022` |

> **Production Notice:** Set `SPRING_PROFILES_ACTIVE=prod` and `SEED_DEMO_DATA=false` to disable demo seeding and connect to PostgreSQL 16.

---

## Project Structure

```
.
├── pom.xml                                # Maven build (Java 21, Spring Boot 3.4.3)
├── Dockerfile                             # Multi-stage production container
├── docker-compose.yml                     # PostgreSQL 16 + AddisBridge app stack
├── .env.example                           # Environment variable template
├── scripts/
│   ├── backup.ps1                         # Zipped data/uploads backup + SHA-256 checksum
│   └── restore.ps1                        # Checksum-verified restore script
├── docs/                                  # Complete engineering & user documentation
│   ├── ARCHITECTURE.md
│   ├── SRS.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── SECURITY.md
│   ├── USER_MANUAL.md
│   ├── TESTING_AND_TROUBLESHOOTING.md
│   └── DEPLOYMENT_AND_MAINTENANCE.md
└── src/
    ├── main/
    │   ├── java/et/addisbridge/
    │   │   ├── config/                    # Properties, OpenAPI, DemoDataSeeder
    │   │   ├── controller/                # REST API controllers (11 modules)
    │   │   ├── exception/                 # Standardized JSON error handling
    │   │   ├── security/                  # JWT, RBAC, AES-256-GCM vault, rate limit, CSP
    │   │   ├── service/                   # Audit chain, notifications, safe file storage
    │   │   └── util/                      # ETB tax/pension, CSV formula sanitizer
    │   └── resources/
    │       ├── application.yml            # Local free H2 profile
    │       ├── application-prod.yml       # Free PostgreSQL 16 profile
    │       ├── schema.sql                 # Normalized 30-table relational DDL
    │       └── static/                    # Responsive HTML5, CSS3, ES6+ JS frontend
    └── test/java/et/addisbridge/
        └── AddisBridgeIntegrationTests.java
```

---

## Documentation Index
- [System Architecture](docs/ARCHITECTURE.md)
- [Software Requirements Specification (SRS)](docs/SRS.md)
- [Database Design & ERD](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Security & Cryptography](docs/SECURITY.md)
- [User Manual (All Roles)](docs/USER_MANUAL.md)
- [Testing & Troubleshooting Guide](docs/TESTING_AND_TROUBLESHOOTING.md)
- [Deployment, Backup & Maintenance Guide](docs/DEPLOYMENT_AND_MAINTENANCE.md)
