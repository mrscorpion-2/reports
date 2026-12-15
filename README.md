# MR LWAZI REPORT SYSTEM

A deployable Node.js + Express website and REST API for preparing and tracking good-faith safety reports. It does **not** connect to WhatsApp's internal enforcement systems and cannot report, mass-report, or ban a group.

## Requirements
- Node.js 20+
- npm

## Run locally
```bash
npm install
cp .env.example .env
npm start
```
Open `http://localhost:3000`.

## Render deployment
1. Create a GitHub repository and upload this project.
2. In Render, choose **New + → Blueprint** and connect the repository. Render reads `render.yaml`.
3. The Blueprint creates a Node web service and a 1 GB persistent disk mounted at `/var/data`.
4. Wait for deployment, then open the generated `onrender.com` URL.
5. Confirm `https://YOUR-SERVICE.onrender.com/api/health` returns `{"status":"ok",...}`.

If creating the service manually, use:
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/api/health`
- Add a persistent disk mounted at `/var/data`
- Environment variables: `NODE_ENV=production`, `DATA_DIR=/var/data`, `MAX_FILE_MB=8`

**Persistence matters:** Render's ordinary service filesystem is ephemeral. Keep the persistent disk mounted at `/var/data`, or uploaded evidence and case records may disappear on redeploy/restart. A single disk also means use one service instance unless you migrate storage to a shared database/object store.

## API
### `GET /api/health`
Health check.

### `POST /api/reports`
Multipart form-data fields:
- `category`: one of `Spam or scams`, `Harassment or threats`, `Impersonation`, `Hate or abusive content`, `Other safety concern`
- `summary`: 20–1500 characters
- `groupLink`: optional HTTP(S) invite URL
- `contact`: optional private follow-up detail
- `consent`: `on` or `true`
- `evidence`: up to 3 files, JPG/PNG/WEBP/PDF, max 8 MB each by default

Returns a case reference such as `MLR-2026-A1B2C3`.

### `GET /api/reports/:reference`
Returns limited case status and metadata. It intentionally does not reveal contact details, report narrative, group URL, or evidence files.

## WhatsApp reporting workflow
This app only prepares and tracks a report submitted to this portal. To report something to WhatsApp, the person who experienced or witnessed the issue must use WhatsApp's own in-app report feature and follow the official prompts. This application cannot submit a report to WhatsApp or tell whether WhatsApp has taken action.

Official help: https://faq.whatsapp.com/

## Important production hardening
This starter uses a local JSON file and a persistent disk for a small, single-instance deployment. Before public/high-volume use:
- Add administrator authentication and role-based access before building an admin console.
- Add private case-owner authentication; a random reference alone is not strong identity verification.
- Move case data to PostgreSQL and evidence to private object storage with signed, expiring downloads.
- Add malware scanning, stricter file-content verification, retention/deletion controls, audit logs, backups, CAPTCHA, and a privacy notice appropriate to your jurisdiction.
- Do not publish evidence URLs or expose uploaded files as static assets.
- Limit access to personal information and establish a lawful retention period.

## Safety
Do not use this service to make false reports, coordinate mass reporting, harass people, or share material without permission. It is an independent tool and is not affiliated with WhatsApp or Meta.
