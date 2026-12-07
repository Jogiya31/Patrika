# Patrika Studio — Application Architecture & Folder Structure

## 1. System Architecture

Patrika Studio is a login-free, enterprise-grade bilingual Hindi & English Document Creation and Formal Correspondence Portal designed for internal departmental offices (NIC / Government / Administrative wings).

```
┌─────────────────────────────────────────────────────────────────────────┐
│ React 19 + Redux Toolkit + React Router + Bootstrap 5 + Tailwind CSS    │
│                                                                         │
│  ├── Dashboard & Document Manager (search, sort, filter, pagination)    │
│  ├── Template Gallery & Saved Templates (8 built-in + custom templates) │
│  ├── Drag-and-Drop Visual Document Editor (bilingual pages, undo/redo)  │
│  ├── Unified Document Renderer (Canvas, Real-Time Preview, Print, PDF)  │
│  └── Asset Library & Settings (logos, seals, signatures, typography)    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Axios REST (JSON & Multipart/Blob)
                                │ Configurable via VITE_API_BASE_URL
          ┌─────────────────────┴─────────────────────┐
          │                                           │
          ▼                                           ▼
┌──────────────────────────────┐     ┌────────────────────────────────────┐
│ Production Target (Server B)   │     │ Preview / Standalone API (Node.js) │
│ Core PHP 8.2+ (Independent)  │     │ Express (server.ts / API_ONLY=true)│
│  ├── /api/* + /api/health    │     │  ├── REST API Parity (/api/*)      │
│  ├── PDO_SQLSRV (Param SQL)  │     │  ├── Explicit ALLOWED_ORIGINS CORS │
│  ├── mPDF (Devanagari PDF)   │     │  ├── docx + pdf-lib Export Engine  │
│  └── PHPWord (DOCX Export)   │     │  └── Atomic JSON + Base64 Assets   │
└──────────────┬───────────────┘     └────────────────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────┐
│ Microsoft SQL Server 2019+               │
│  ├── dbo.TemplateCategories              │
│  ├── dbo.Templates (ISJSON constraints)  │
│  ├── dbo.Documents (Optimistic Version)  │
│  ├── dbo.DocumentVersions (History)      │
│  ├── dbo.Assets (Base64Content + MIME)   │
│  ├── dbo.AppSettings                     │
│  └── dbo.AuditLogs (No Auth/User tables) │
└──────────────────────────────────────────┘
```

## 2. Project Folder Structure

- `/database/sqlserver/` — `01_schema.sql`, `02_seed_categories.sql`, `templates_seed.json`
- `/php-backend/` — Self-contained, independently hostable Core PHP 8.2+ REST API (`public/index.php`, `public/web.config`, `database/`, `src/Config/`, `src/Core/`, `src/Services/`, `src/Controllers/`, `bin/seed_templates.php`, `composer.json`, `.env.example`, `README.md`)
- `/src/shared/` — Canonical document JSON schema & 8 built-in templates (`templateDefinitions.ts`)
- `/src/store/` — Redux Toolkit store (`store.js`, `documentsSlice.js`, `templatesSlice.js`, `assetsSlice.js`, `editorSlice.js`, `settingsSlice.js`)
- `/src/api/` — Axios client configured with `VITE_API_BASE_URL` for cross-origin or same-origin communication
- `/src/components/renderer/` — Unified Document Renderer & built-in vector emblems (NIC, Digital India, PRAYAS, ViAS, Statistical Hexagonal Ribbon)
- `/src/components/editor/` — Drag-and-drop canvas, resize handles, contextual rich-text & element properties panel, template-switch modal, version history drawer, export modal
- `/src/pages/` — Dashboard, Create New, My Documents, Template Gallery, Saved Templates, Uploaded Assets, Settings, Editor Workspace
- `/server.ts` — Node.js Express server supporting full-stack AI Studio preview or standalone `API_ONLY=true` execution
- `/docs/` — Architecture, Windows Server/IIS independent deployment, and end-to-end testing guides

## 3. Security Notice (Login-Free Office Deployment)

Per requirements, this application intentionally omits authentication, login, registration, passwords, and user-session tables. Because documents are not scoped to individual user accounts, deploy the portal strictly on a trusted internal office network and enforce network-level access controls (e.g., IIS `<ipSecurity>` allowlisting or reverse-proxy VPN/SSO gateway).
