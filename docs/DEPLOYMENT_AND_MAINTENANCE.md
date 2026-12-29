# Deployment, Backup & Maintenance Guide

## 1. Environment Variables (Production Checklist)
Copy `.env.example` to `.env` and replace every secret before production launch:
- `SPRING_PROFILES_ACTIVE=prod`
- `SEED_DEMO_DATA=false`
- `JWT_SECRET`: 64-character CSPRNG hex string (`openssl rand -hex 32`)
- `SEAL_MASTER_KEY`: **Separate** 64-character CSPRNG hex string — store safely in a secret manager! Losing this key prevents decrypting sealed bids that have not yet been opened.
- `POSTGRES_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`
- `CORS_ALLOWED_ORIGINS`: Your production HTTPS origin (e.g., `https://portal.yourdomain.et`)

## 2. Deployment with Docker Compose (Recommended — Free PostgreSQL 16)
```bash
cp .env.example .env
# edit .env with strong secrets and Postgres password
docker compose up -d --build
```
Verify:
```bash
curl http://localhost:8080/api/public/health
```

## 3. Standalone JAR Deployment (Linux / Windows Server)
```bash
mvn clean package -DskipTests
export SPRING_PROFILES_ACTIVE=prod
export POSTGRES_URL=jdbc:postgresql://localhost:5432/addisbridge
export POSTGRES_USER=addisbridge
export POSTGRES_PASSWORD=<strong-password>
export JWT_SECRET=<64-hex>
export SEAL_MASTER_KEY=<64-hex>
java -jar target/addisbridge-platform-1.0.0.jar
```
Place Nginx or Caddy in front of port `8080` to terminate **HTTPS/TLS** (Let's Encrypt is free).

## 4. Backup & Disaster Recovery

### Local H2 Mode
- **Online UI/API Backup:** Admin → **Audit Chain & Backup** → **Create SQL Backup** (or `POST /api/admin/backup`), writing a timestamped SQL dump under `./backups/`.
- **Offline Full Archive (DB + Uploads + SHA-256 Checksum):**
  ```powershell
  .\scripts\backup.ps1
  ```
- **Verified Restore:**
  ```powershell
  .\scripts\restore.ps1 -ArchivePath .\backups\addisbridge-backup-YYYYMMDD-HHMMSS.zip
  ```

### PostgreSQL Production Mode
```bash
pg_dump -U addisbridge -h localhost addisbridge | gzip > backups/addisbridge-$(date +%F).sql.gz
# Restore:
gunzip -c backups/addisbridge-YYYY-MM-DD.sql.gz | psql -U addisbridge -h localhost addisbridge
```

## 5. Ongoing Maintenance
- **Weekly**: Run **Verify Hash Chain** in Admin Audit Ledger; review pending organization verifications.
- **Monthly**: Rotate backups to encrypted off-site storage; check disk utilization in `./uploads` and `./backups`; review suspended accounts and sessions.
- **Quarterly**: Run `mvn versions:display-dependency-updates` and patch Spring Boot / JDK 21 security releases; re-run `mvn test` after every upgrade.
