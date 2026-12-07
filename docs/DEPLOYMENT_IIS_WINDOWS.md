# Windows Server & IIS Deployment Guide (Core PHP 8.2+ & SQL Server)

## 1. Prerequisites

- **OS**: Windows Server 2019 or 2022 with **IIS (Internet Information Services)** and **URL Rewrite Module 2.1** installed.
- **PHP**: PHP 8.2 or 8.3 **Non-Thread Safe (NTS) x64** via FastCGI on IIS.
- **Database**: Microsoft SQL Server 2019+ (or SQL Server Express/Standard) with TCP/IP enabled on port `1433`.
- **Microsoft Drivers for PHP for SQL Server**: `php_pdo_sqlsrv_82_nts_x64.dll` and `php_sqlsrv_82_nts_x64.dll` + Microsoft ODBC Driver 18 for SQL Server.
- **Composer**: Installed globally for `mpdf/mpdf` and `phpoffice/phpword`.

## 2. Configure PHP (`php.ini`)

Enable the required extensions in `C:\PHP82\php.ini`:

```ini
extension=pdo_sqlsrv
extension=sqlsrv
extension=mbstring
extension=fileinfo
extension=gd
extension=zip
extension=intl
upload_max_filesize = 10M
post_max_size = 15M
memory_limit = 256M
expose_php = Off
```

Verify loaded extensions:

```powershell
php -m | Select-String "sqlsrv|mbstring|fileinfo|gd|zip"
```

## 3. Provision Microsoft SQL Server Database

1. Create the database `PatrikaPortalDB` and a dedicated least-privilege SQL login (e.g., `patrika_app_user`) with `db_datareader`, `db_datawriter` permissions (no `sysadmin`).
2. Run the self-contained schema and seed scripts located inside `php-backend\database\` in SSMS or `sqlcmd`:

```powershell
sqlcmd -S localhost,1433 -d PatrikaPortalDB -i php-backend\database\01_schema.sql
sqlcmd -S localhost,1433 -d PatrikaPortalDB -i php-backend\database\02_seed_categories.sql
```

*(Note: Uploaded images are stored directly in `dbo.Assets.Base64Content` as Base64 strings alongside MIME metadata and SHA-256 checksums, so uploaded media persists across backend servers without shared disk mounts.)*

## 4. Deploy Independent Core PHP Backend (`php-backend\`)

You can copy **only the `php-backend\` directory** to your dedicated API server—it is 100% self-contained.

```powershell
cd C:\inetpub\patrika-api
Copy-Item .env.example .env
# Edit .env:
#   APP_URL=https://api.portal.internal
#   ALLOWED_ORIGINS=https://portal.internal
#   DB_HOST, DB_NAME, DB_USER, DB_PASSWORD
composer install --no-dev --optimize-autoloader
php bin\seed_templates.php
```

Create runtime folders for rate limiting and logs (outside `public\`):

```powershell
New-Item -ItemType Directory -Force -Path C:\inetpub\patrika-api\storage\ratelimit
New-Item -ItemType Directory -Force -Path C:\inetpub\patrika-api\storage\logs

icacls C:\inetpub\patrika-api\storage /grant "IIS_IUSRS:(OI)(CI)M"
icacls C:\inetpub\patrika-api\.env /inheritance:r /grant "IIS_IUSRS:R" "Administrators:F"
```

In IIS Manager on the API server:
- Point the Site **Physical Path** to `C:\inetpub\patrika-api\public`.
- Bind HTTPS (port 443) with your TLS certificate.
- Confirm Handler Mapping for `*.php` uses `C:\PHP82\php-cgi.exe` via FastCGI.
- `public\web.config` routes all requests to `index.php`, blocks `.env`/`.sql`/`.json`, and hides internal directories.
- Test `GET https://api.portal.internal/api/health` to confirm SQL Server connectivity.
- **Network Access Control**: Because this portal is login-free by design, enable `<ipSecurity>` in `web.config` (or IIS IP restrictions) to limit access to your internal office subnet.

## 5. Build & Host React Frontend Independently

On your frontend build machine/server:

1. Create `.env.production` pointing to your independent PHP API host (without a trailing `/api`):

```env
VITE_API_BASE_URL=https://api.portal.internal
```

2. Build the static React bundle:

```powershell
npm ci
npm run build
```

3. Host `dist\` on any separate static web server (IIS, Nginx, Apache, or CDN) configured with SPA fallback to `index.html`, ensuring its exact origin (e.g. `https://portal.internal`) is listed in the backend's `ALLOWED_ORIGINS`.

*(Alternative: To run the Node.js API independently without Vite, set `API_ONLY=true` and `ALLOWED_ORIGINS=https://portal.internal` and start `npx tsx server.ts`.)*

## 6. Troubleshooting

- **CORS error on cross-origin requests or exports**: Verify the exact frontend scheme + host + port (`https://portal.internal`) is present in `ALLOWED_ORIGINS` on the backend `.env` and that `VITE_API_BASE_URL` has no trailing slash or `/api` suffix.
- **HTTP 500 on `/api/*`**: Check `php_errors.log` and confirm `php_pdo_sqlsrv` matches PHP 8.2 NTS x64 and ODBC Driver 18 is installed.
- **Hindi characters showing boxes in PDF export**: Ensure `mpdf` temporary directory (`vendor/mpdf/mpdf/tmp`) is writable by `IIS_IUSRS` and `NotoSansDevanagari` / `FreeSans` fonts are present in mPDF's `ttfonts` directory.
- **Upload rejected (413 / 415)**: Confirm both IIS `maxAllowedContentLength` in `web.config` and `upload_max_filesize` in `php.ini` are `>= 10M`, and `ext-fileinfo` is enabled.
