# Patrika Studio — Independent Core PHP Backend

This folder (`/php-backend/`) is completely self-contained and designed to be deployed on an **independent backend server** (Windows Server + IIS + PHP 8.2+ + Microsoft SQL Server) separate from the React frontend server.

## Folder Contents

- `public/index.php` — Single REST API front-controller (`/api/*`, `/api/health`)
- `public/web.config` — Standalone IIS API rewrite, HTTPS, security headers, and payload limits
- `database/` — Self-contained SQL Server scripts (`01_schema.sql`, `02_seed_categories.sql`, `templates_seed.json`)
- `src/` — Config, Core router/security/CORS/rate-limiter/validator, Controllers, and Services (`PDO_SQLSRV`, `mPDF`, `PHPWord`)
- `bin/seed_templates.php` — CLI script to seed the 8 built-in templates into SQL Server
- `composer.json` & `.env.example`

## Independent Backend Deployment Steps

1. Copy only the `php-backend/` folder to your backend server (e.g. `C:\inetpub\patrika-api\`).
2. Run SQL Server scripts against your SQL Server instance:
   ```powershell
   sqlcmd -S <DB_HOST>,1433 -d PatrikaPortalDB -i database\01_schema.sql
   sqlcmd -S <DB_HOST>,1433 -d PatrikaPortalDB -i database\02_seed_categories.sql
   ```
3. Configure `.env` on the backend server:
   ```powershell
   Copy-Item .env.example .env
   ```
   Set `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `APP_URL=https://api.yourdomain.internal`, and `ALLOWED_ORIGINS=https://portal.yourdomain.internal` (the URL of your separate frontend server).
4. Install PHP dependencies and seed built-in templates:
   ```powershell
   composer install --no-dev --optimize-autoloader
   php bin\seed_templates.php
   ```
5. Point IIS site Physical Path to `C:\inetpub\patrika-api\public` with PHP 8.2+ FastCGI.
6. Verify backend health from the browser or curl:
   `GET https://api.yourdomain.internal/api/health`

## Connecting the Separate Frontend Server

On the frontend build machine:
1. Create `.env.production` in the project root with:
   ```env
   VITE_API_BASE_URL=https://api.yourdomain.internal
   ```
2. Build the React frontend:
   ```bash
   npm ci
   npm run build
   ```
3. Deploy the generated `dist/` static files to your separate frontend web server (Nginx, IIS, Apache, or CDN) with SPA fallback to `index.html`.
