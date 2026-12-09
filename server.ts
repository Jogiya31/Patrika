import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { z } from 'zod';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  Document as DocxDocument,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  PageOrientation,
} from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  BUILT_IN_TEMPLATES,
  DocumentElement,
  DocumentPage,
  DocumentStatus,
  EditableDocumentContent,
  LanguageMode,
  PageConfiguration,
} from './src/shared/templateDefinitions.ts';
import {
  buildCssGradient,
  buildRoundedPolygonPath,
  parseCornerRadius,
  resolveBackdropCss,
  resolveBorderCssProperties,
  resolveBorderGradientOverlayStyle,
  resolveEffectsCss,
  resolveElementGradientConfig,
  resolveFillCss,
  resolvePageBackgroundCss,
  resolveShapeBorderRadius,
  resolveSvgGradientData,
  resolveTextGradientStyle,
} from './src/shared/styleHelpers.js';
import { buildCustomSvgPathD } from './src/shared/customShapeHelpers.js';
import { cleanLegacyPages } from './src/shared/docHtmlParser.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'portal-db.json');
const STORAGE_DIR = path.resolve(__dirname, process.env.STORAGE_DIR || 'storage/uploads');
const MAX_UPLOAD_BYTES = Number(process.env.UPLOAD_MAX_BYTES || 5 * 1024 * 1024);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX_PER_MINUTE || 300);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(STORAGE_DIR, { recursive: true });

// Write shared template seed JSON for PHP CLI seeder as well
const sqlSeedDir = path.resolve(__dirname, 'database/sqlserver');
if (fs.existsSync(sqlSeedDir)) {
  fs.writeFileSync(
    path.join(sqlSeedDir, 'templates_seed.json'),
    JSON.stringify(BUILT_IN_TEMPLATES, null, 2),
    'utf-8'
  );
}

interface StoredDocument {
  id: string;
  title: string;
  templateId: string | null;
  templateName: string | null;
  documentType: string;
  languageMode: LanguageMode;
  status: DocumentStatus;
  editableContent: EditableDocumentContent;
  layoutStructure: Record<string, unknown>;
  pageConfiguration: PageConfiguration;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredVersion {
  versionId: number;
  documentId: string;
  versionNumber: number;
  title: string;
  languageMode: LanguageMode;
  editableContent: EditableDocumentContent;
  layoutStructure: Record<string, unknown>;
  pageConfiguration: PageConfiguration;
  changeSummary: string;
  createdAt: string;
}

interface StoredTemplate {
  id: string;
  slug: string;
  templateName: string;
  categorySlug: string;
  categoryName: string;
  documentType: string;
  description: string;
  supportedLanguages: LanguageMode[];
  layoutStructure: Record<string, unknown>;
  defaultContent: EditableDocumentContent;
  pageConfiguration: PageConfiguration;
  templateVersion: number;
  isBuiltIn: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface StoredAsset {
  id: string;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: number;
  assetCategory: 'logo' | 'letterhead' | 'photo' | 'illustration' | 'signature' | 'seal' | 'font';
  fontFamilyName?: string;
  widthPx: number | null;
  heightPx: number | null;
  sha256Hash: string;
  base64Content: string;
  dataUrl: string;
  url: string;
  createdAt: string;
}

interface PortalSettings {
  organizationName: string;
  organizationNameHi: string;
  phone: string;
  email: string;
  defaultLanguageMode: LanguageMode;
  defaultPageSize: 'A4' | 'Letter' | 'Legal';
  autosaveIntervalMs: number;
  pdfDpi: number;
  enableAuditLogging: boolean;
  customGradientPresets?: Array<Record<string, unknown>>;
  updatedAt: string;
}

interface AuditEntry {
  auditLogId: number;
  entityType: string;
  entityId: string | null;
  action: string;
  details: Record<string, unknown>;
  clientIp: string;
  createdAt: string;
}

interface PortalDatabase {
  templates: StoredTemplate[];
  documents: StoredDocument[];
  versions: StoredVersion[];
  assets: StoredAsset[];
  settings: PortalSettings;
  auditLogs: AuditEntry[];
  nextVersionSeq: number;
  nextAuditSeq: number;
}

function createInitialSampleAssets(): StoredAsset[] {
  const now = new Date().toISOString();
  const sampleAssets: Array<{
    id: string;
    name: string;
    fileName: string;
    cat: StoredAsset['assetCategory'];
    svg: string;
    w: number;
    h: number;
  }> = [
    {
      id: 'aaaa1111-1111-4111-8111-111111111101',
      name: 'DAID Official Seal.svg',
      fileName: 'sample_daid_seal.svg',
      cat: 'seal',
      w: 160,
      h: 160,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <circle cx="80" cy="80" r="72" fill="none" stroke="#1E3A8A" stroke-width="4"/>
  <circle cx="80" cy="80" r="62" fill="none" stroke="#1E3A8A" stroke-width="1.5" stroke-dasharray="4 3"/>
  <text x="80" y="54" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1E3A8A">NATIONAL INFORMATICS CENTRE</text>
  <text x="80" y="84" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="800" fill="#6E479E">DAID · NIC</text>
  <text x="80" y="106" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="600" fill="#1E3A8A">DATA ANALYTICS DIVISION</text>
  <text x="80" y="124" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#475569">NEW DELHI - 110003</text>
</svg>`,
    },
    {
      id: 'aaaa1111-1111-4111-8111-111111111102',
      name: 'Authorized Digital Signature Sample.svg',
      fileName: 'sample_signature.svg',
      cat: 'signature',
      w: 220,
      h: 80,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 80" width="220" height="80">
  <path d="M18 54 C 34 14, 52 16, 48 52 C 46 66, 68 22, 84 44 C 94 58, 110 26, 128 42 C 145 56, 168 34, 202 38" fill="none" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M24 62 Q 112 56, 198 60" fill="none" stroke="#1E3A8A" stroke-width="1.4" stroke-linecap="round"/>
</svg>`,
    },
  ];

  return sampleAssets.map((item) => {
    const buf = Buffer.from(item.svg, 'utf-8');
    const base64Content = buf.toString('base64');
    return {
      id: item.id,
      originalName: item.name,
      storedFileName: item.fileName,
      mimeType: 'image/svg+xml',
      fileExtension: 'svg',
      fileSizeBytes: buf.length,
      assetCategory: item.cat,
      widthPx: item.w,
      heightPx: item.h,
      sha256Hash: crypto.createHash('sha256').update(buf).digest('hex'),
      base64Content,
      dataUrl: `data:image/svg+xml;base64,${base64Content}`,
      url: `/api/assets/${item.id}/file`,
      createdAt: now,
    };
  });
}

function loadDatabase(): PortalDatabase {
  const now = new Date().toISOString();
  if (!fs.existsSync(DB_FILE)) {
    const seededTemplates: StoredTemplate[] = BUILT_IN_TEMPLATES.map((t) => ({
      id: t.id,
      slug: t.slug,
      templateName: t.templateName,
      categorySlug: t.categorySlug,
      categoryName: t.categoryName,
      documentType: t.documentType,
      description: t.description,
      supportedLanguages: t.supportedLanguages,
      layoutStructure: t.layoutStructure,
      defaultContent: t.defaultContent,
      pageConfiguration: t.pageConfiguration,
      templateVersion: 1,
      isBuiltIn: true,
      isDefault: t.isDefault,
      createdAt: now,
      updatedAt: now,
    }));

    const daidTpl = seededTemplates[0];
    const govTpl = seededTemplates[1];
    const initialDoc1Id = '22222222-2222-4222-8222-222222222201';
    const initialDoc2Id = '22222222-2222-4222-8222-222222222202';

    const initialDocs: StoredDocument[] =
      daidTpl && govTpl
        ? [
            {
              id: initialDoc1Id,
              title: 'DAID Newsletter — January to March 2026',
              templateId: daidTpl.id,
              templateName: daidTpl.templateName,
              documentType: daidTpl.documentType,
              languageMode: 'bilingual',
              status: 'final',
              editableContent: structuredClone(daidTpl.defaultContent),
              layoutStructure: structuredClone(daidTpl.layoutStructure),
              pageConfiguration: structuredClone(daidTpl.pageConfiguration),
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
            {
              id: initialDoc2Id,
              title: 'Multilingual Dashboard Rollout — State Circular',
              templateId: govTpl.id,
              templateName: govTpl.templateName,
              documentType: govTpl.documentType,
              languageMode: 'bilingual',
              status: 'draft',
              editableContent: structuredClone(govTpl.defaultContent),
              layoutStructure: structuredClone(govTpl.layoutStructure),
              pageConfiguration: structuredClone(govTpl.pageConfiguration),
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : [];

    const initialVersions: StoredVersion[] = initialDocs.map((doc, idx) => ({
      versionId: idx + 1,
      documentId: doc.id,
      versionNumber: 1,
      title: doc.title,
      languageMode: doc.languageMode,
      editableContent: structuredClone(doc.editableContent),
      layoutStructure: structuredClone(doc.layoutStructure),
      pageConfiguration: structuredClone(doc.pageConfiguration),
      changeSummary: 'Initial document created from template',
      createdAt: now,
    }));

    const initialDb: PortalDatabase = {
      templates: seededTemplates,
      documents: initialDocs,
      versions: initialVersions,
      assets: createInitialSampleAssets(),
      settings: {
        organizationName: 'Data Analytics Informatics Division',
        organizationNameHi: 'डेटा एनालिटिक्स इंफॉर्मेटिक्स डिवीजन',
        phone: '011-24305708',
        email: 'nic-davd@nic.in',
        defaultLanguageMode: 'bilingual',
        defaultPageSize: 'A4',
        autosaveIntervalMs: 2000,
        pdfDpi: 300,
        enableAuditLogging: true,
        customGradientPresets: [],
        updatedAt: now,
      },
      auditLogs: [],
      nextVersionSeq: initialVersions.length + 1,
      nextAuditSeq: 1,
    };

    saveDatabase(initialDb);
    return initialDb;
  }

  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  const parsed = JSON.parse(raw) as PortalDatabase;
  let migrated = false;
  for (const asset of parsed.assets || []) {
    if (!asset.base64Content && asset.storedFileName) {
      const legacyPath = path.resolve(STORAGE_DIR, asset.storedFileName);
      if (legacyPath.startsWith(STORAGE_DIR + path.sep) && fs.existsSync(legacyPath)) {
        const buf = fs.readFileSync(legacyPath);
        asset.base64Content = buf.toString('base64');
        asset.dataUrl = `data:${asset.mimeType};base64,${asset.base64Content}`;
        migrated = true;
      }
    } else if (asset.base64Content && !asset.dataUrl) {
      asset.dataUrl = `data:${asset.mimeType};base64,${asset.base64Content}`;
      migrated = true;
    }
  }
  for (const tpl of parsed.templates || []) {
    if (tpl.defaultContent?.pages) {
      const cleaned = cleanLegacyPages(tpl.defaultContent.pages);
      if (cleaned.changed) {
        tpl.defaultContent.pages = cleaned.pages as DocumentPage[];
        if (tpl.pageConfiguration) tpl.pageConfiguration.showPageNumbers = false;
        migrated = true;
      }
    }
  }
  for (const doc of parsed.documents || []) {
    if (doc.editableContent?.pages) {
      const cleaned = cleanLegacyPages(doc.editableContent.pages);
      if (cleaned.changed) {
        doc.editableContent.pages = cleaned.pages as DocumentPage[];
        if (doc.pageConfiguration) doc.pageConfiguration.showPageNumbers = false;
        migrated = true;
      }
    }
  }
  if (migrated) {
    saveDatabase(parsed);
  }
  return parsed;
}

function saveDatabase(db: PortalDatabase): void {
  const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
}

let db = loadDatabase();

function appendAudit(entityType: string, entityId: string | null, action: string, details: Record<string, unknown>, req: Request): void {
  if (!db.settings.enableAuditLogging) return;
  db.auditLogs.unshift({
    auditLogId: db.nextAuditSeq++,
    entityType,
    entityId,
    action,
    details,
    clientIp: req.ip || '127.0.0.1',
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
}

// Validation schemas
const documentCreateSchema = z.object({
  title: z.string().trim().min(1).max(300),
  templateId: z.string().nullable().optional(),
  documentType: z.string().trim().min(1).max(80).default('Official Letter'),
  languageMode: z.enum(['hi', 'en', 'bilingual']),
  status: z.enum(['draft', 'review', 'final', 'archived']).optional().default('draft'),
  editableContent: z.object({ pages: z.array(z.any()) }),
  layoutStructure: z.record(z.string(), z.any()),
  pageConfiguration: z.object({
    size: z.enum(['A4', 'Letter', 'Legal']),
    orientation: z.enum(['portrait', 'landscape']),
    margins: z.object({
      top: z.number(),
      right: z.number(),
      bottom: z.number(),
      left: z.number(),
    }),
    showPageNumbers: z.boolean().optional(),
  }),
});

const documentUpdateSchema = documentCreateSchema.partial().extend({
  version: z.number().int().positive().optional(),
  createVersionSnapshot: z.boolean().optional(),
  changeSummary: z.string().max(300).optional(),
});

const templateCreateSchema = z.object({
  templateName: z.string().trim().min(1).max(200),
  categorySlug: z.string().trim().min(1).max(64).default('administrative'),
  documentType: z.string().trim().min(1).max(80).default('Custom Template'),
  description: z.string().max(1000).default(''),
  supportedLanguages: z.array(z.enum(['hi', 'en', 'bilingual'])).min(1),
  layoutStructure: z.record(z.string(), z.any()),
  defaultContent: z.object({ pages: z.array(z.any()) }),
  pageConfiguration: z.object({
    size: z.enum(['A4', 'Letter', 'Legal']),
    orientation: z.enum(['portrait', 'landscape']),
    margins: z.object({
      top: z.number(),
      right: z.number(),
      bottom: z.number(),
      left: z.number(),
    }),
    showPageNumbers: z.boolean().optional(),
  }),
  isDefault: z.boolean().optional(),
});

const templateImportItemSchema = z.object({
  templateName: z.string().trim().min(1).max(200).optional(),
  name: z.string().trim().min(1).max(200).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  categorySlug: z.string().trim().min(1).max(64).optional().default('administrative'),
  documentType: z.string().trim().min(1).max(80).optional().default('Imported Template'),
  description: z.string().max(1000).optional().default('Imported reusable template.'),
  supportedLanguages: z.array(z.enum(['hi', 'en', 'bilingual'])).min(1).optional(),
  languageMode: z.enum(['hi', 'en', 'bilingual']).optional(),
  layoutStructure: z.record(z.string(), z.any()).optional(),
  defaultContent: z.object({ pages: z.array(z.any()) }).optional(),
  editableContent: z.object({ pages: z.array(z.any()) }).optional(),
  pages: z.array(z.any()).optional(),
  pageConfiguration: z
    .object({
      size: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
      orientation: z.enum(['portrait', 'landscape']).optional().default('portrait'),
      margins: z
        .object({
          top: z.number(),
          right: z.number(),
          bottom: z.number(),
          left: z.number(),
        })
        .optional()
        .default({ top: 15, right: 15, bottom: 15, left: 15 }),
      showPageNumbers: z.boolean().optional().default(true),
    })
    .optional(),
  isDefault: z.boolean().optional(),
});

// Helper: sanitize HTML for safe export
function sanitizeHtmlFragment(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|\')\s*(javascript|vbscript):[^"']*\2/gi, '$1="#"');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function filterPagesByScope(doc: StoredDocument, scope: string): DocumentPage[] {
  const pages = doc.editableContent.pages || [];
  if (scope === 'hi' || scope === 'en') {
    const filtered = pages.filter((p) => p.language === scope);
    return filtered.length > 0 ? filtered : pages;
  }
  return pages;
}

function mergeCompatibleContent(
  sourceContent: EditableDocumentContent,
  targetContent: EditableDocumentContent
): EditableDocumentContent {
  const result = structuredClone(targetContent);
  const sourceTexts: Array<{ role: string; html: string; text: string }> = [];
  const sourceImages: Array<{ role: string; src: string }> = [];

  for (const page of sourceContent.pages || []) {
    for (const el of page.elements || []) {
      if ((el.type === 'text' || el.type === 'header' || el.type === 'footer') && (el.html || el.text)) {
        sourceTexts.push({ role: el.semanticRole || 'body', html: el.html || el.text || '', text: el.text || '' });
      }
      if (el.type === 'image' && el.src && !el.src.startsWith('svg:')) {
        sourceImages.push({ role: el.semanticRole || 'image', src: el.src });
      }
    }
  }

  let bodyCursor = 0;
  let imgCursor = 0;
  const bodyCandidates = sourceTexts.filter((t) => t.role === 'body');

  for (const page of result.pages || []) {
    for (const el of page.elements || []) {
      const role = el.semanticRole || 'body';
      if (el.type === 'text' && ['title', 'subject', 'salutation', 'signoff'].includes(role)) {
        const match = sourceTexts.find((t) => t.role === role);
        if (match) {
          el.html = match.html;
          el.text = match.text;
        }
      } else if (el.type === 'text' && role === 'body' && bodyCandidates[bodyCursor]) {
        el.html = bodyCandidates[bodyCursor].html;
        el.text = bodyCandidates[bodyCursor].text;
        bodyCursor++;
      } else if (el.type === 'image' && sourceImages[imgCursor]) {
        el.src = sourceImages[imgCursor].src;
        imgCursor++;
      }
    }
  }
  return result;
}

function renderDocumentToSelfContainedHtml(doc: StoredDocument, scope: string): string {
  const pages = filterPagesByScope(doc, scope);
  const cfg = doc.pageConfiguration || { size: 'A4', orientation: 'portrait', margins: { top: 0, right: 0, bottom: 0, left: 0 } };
  const isLandscape = cfg.orientation === 'landscape';
  const wPx = isLandscape ? 1123 : 794;
  const hPx = isLandscape ? 794 : 1123;

  const fontFacesCss = (db?.assets || [])
    .filter((a) => a.assetCategory === 'font' && a.dataUrl)
    .map((a) => {
      const fam = (a.fontFamilyName || a.originalName.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' ').trim())
        .replace(/['"\\]/g, '')
        .slice(0, 64) || 'Custom Font';
      const fmt = a.fileExtension === 'woff2' ? 'woff2' : a.fileExtension === 'woff' ? 'woff' : a.fileExtension === 'otf' ? 'opentype' : 'truetype';
      return `@font-face { font-family: '${fam}'; src: url('${a.dataUrl}') format('${fmt}'); font-weight: 100 900; font-style: normal; font-display: swap; }`;
    })
    .join('\n  ');

  const pagesMarkup = pages
    .map((page) => {
      const els = [...(page.elements || [])]
        .sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1))
        .map((el) => renderElementHtml(el))
        .join('\n');
      return `<section class="doc-page" style="width:${wPx}px;height:${hPx}px;background:${escapeHtml(resolvePageBackgroundCss(page))};position:relative;overflow:hidden;margin:0 auto 24px auto;box-shadow:0 4px 18px rgba(15,23,42,0.12);">${els}</section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="hi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(doc.title)}</title>
<style>
  @page { size: ${cfg.size} ${cfg.orientation}; margin: 0; }
  * { box-sizing: border-box; }
  ${fontFacesCss}
  body { margin: 0; padding: 24px; background: #e2e8f0; font-family: 'Noto Sans Devanagari', 'Plus Jakarta Sans', 'DM Sans', sans-serif; color: #1e293b; }
  .doc-editable-rich { word-break: break-word; overflow-wrap: break-word; }
  .doc-editable-rich p, .doc-editable-rich h1, .doc-editable-rich h2, .doc-editable-rich h3, .doc-editable-rich h4 { margin: 0 0 0.25em 0; }
  .doc-editable-rich ul { list-style-type: disc; padding-left: 1.35em; margin: 0.2em 0; }
  .doc-editable-rich ol { list-style-type: decimal; padding-left: 1.35em; margin: 0.2em 0; }
  .doc-editable-rich li { margin-bottom: 0.15em; }
  .doc-editable-rich p:last-child, .doc-editable-rich ul:last-child, .doc-editable-rich ol:last-child { margin-bottom: 0; }
  .doc-editable-rich a { color: #2563eb; text-decoration: underline; }
  @media print { body { padding: 0; background: #ffffff; } .doc-page { margin: 0 !important; box-shadow: none !important; page-break-after: always; } }
</style>
</head>
<body>
${pagesMarkup}
</body>
</html>`;
}

function svgShapePolygonPts(sides: number, offsetDeg = -90): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const a = ((offsetDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push([Number((50 + 46 * Math.cos(a)).toFixed(2)), Number((50 + 46 * Math.sin(a)).toFixed(2))]);
  }
  return pts;
}

function svgStarPts(count: number, outerR: number, innerR: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const total = count * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = ((-90 + (360 / total) * i) * Math.PI) / 180;
    pts.push([Number((50 + r * Math.cos(a)).toFixed(2)), Number((50 + r * Math.sin(a)).toFixed(2))]);
  }
  return pts;
}

function styleObjToCssText(obj: Record<string, unknown> | null | undefined): string {
  if (!obj) return '';
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => {
      const prop = k.startsWith('Webkit')
        ? `-webkit-${k.slice(6).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`
        : k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      return `${prop}:${v};`;
    })
    .join('');
}

function buildSvgGradientDefMarkup(id: string, svgGradData: ReturnType<typeof resolveSvgGradientData> | null): string {
  if (!svgGradData || svgGradData.kind === 'conic') return '';
  const stopsHtml = svgGradData.stops
    .map(
      (st: { position: number; color: string; opacity: number }) =>
        `<stop offset="${st.position}%" stop-color="${escapeHtml(st.color)}" stop-opacity="${st.opacity}"/>`
    )
    .join('');
  if (svgGradData.kind === 'radial') {
    return `<radialGradient id="${id}" cx="${svgGradData.cx}" cy="${svgGradData.cy}" r="${svgGradData.r}">${stopsHtml}</radialGradient>`;
  }
  return `<linearGradient id="${id}" x1="${svgGradData.x1}" y1="${svgGradData.y1}" x2="${svgGradData.x2}" y2="${svgGradData.y2}">${stopsHtml}</linearGradient>`;
}

function resolveExportAssetSrc(src: string): string {
  if (!src) return '';
  if (src.startsWith('/api/assets/')) {
    const assetId = src.split('/')[3];
    const found = db.assets.find((a) => a.id === assetId);
    if (found?.dataUrl) return found.dataUrl;
  }
  return src;
}

function renderImageFillHtmlInner(imageFillData: ReturnType<typeof resolveFillCss>['imageFillData']): string {
  if (!imageFillData?.hasImage) return '';
  const resolvedSrc = resolveExportAssetSrc(imageFillData.src);
  if (
    !resolvedSrc.startsWith('data:image/') &&
    !resolvedSrc.startsWith('http://') &&
    !resolvedSrc.startsWith('https://')
  ) {
    return '';
  }
  const imgStyle = [
    'width:100%',
    'height:100%',
    'display:block',
    `object-fit:${escapeHtml(imageFillData.objectFit)}`,
    `opacity:${imageFillData.opacity}`,
    imageFillData.filterCss ? `filter:${escapeHtml(imageFillData.filterCss)}` : '',
    imageFillData.transformCss ? `transform:${escapeHtml(imageFillData.transformCss)}` : '',
    'transform-origin:center center',
    'pointer-events:none',
  ]
    .filter(Boolean)
    .join(';');
  const overlayHtml = imageFillData.overlayBackground
    ? `<div style="position:absolute;inset:0;background:${escapeHtml(imageFillData.overlayBackground)};pointer-events:none;"></div>`
    : '';
  return `<img src="${escapeHtml(resolvedSrc)}" alt="" style="${imgStyle}" />${overlayHtml}`;
}

function renderPatternFillHtmlInner(patternCss: ReturnType<typeof resolveFillCss>['patternCss']): string {
  if (!patternCss) return '';
  return `<div style="width:100%;height:100%;background-color:${escapeHtml(patternCss.backgroundColor)};background-image:${escapeHtml(patternCss.backgroundImage)};background-size:${escapeHtml(patternCss.backgroundSize)};background-position:${escapeHtml(patternCss.backgroundPosition)};pointer-events:none;"></div>`;
}

function renderShapeHtml(el: DocumentElement, base: string): string {
  const s = el.style || {};
  const kind = el.shapeKind || (el.type === 'divider' ? 'line' : 'rect');
  const op = s.opacity !== undefined ? `opacity:${s.opacity};` : '';
  const flip = s.flipX || s.flipY ? `scale(${s.flipX ? -1 : 1},${s.flipY ? -1 : 1})` : '';
  const rot = s.rotation ? `rotate(${s.rotation}deg)` : '';
  const transformCss = rot || flip ? `transform:${[rot, flip].filter(Boolean).join(' ')};` : '';
  const blend = s.mixBlendMode && s.mixBlendMode !== 'normal' ? `mix-blend-mode:${escapeHtml(s.mixBlendMode)};` : '';
  const baseWithTransform = `${base.replace(/transform:[^;]+;/, '')}${transformCss}${op}${blend}`;
  const effects = resolveEffectsCss(s);
  const rawRadius = resolveShapeBorderRadius(kind, s);
  const resolvedRadius = escapeHtml(rawRadius);
  const parsedCorner = parseCornerRadius(rawRadius);
  const cornerPx = Math.max(parsedCorner.tl, parsedCorner.tr, parsedCorner.br, parsedCorner.bl);

  const fillResolved = resolveFillCss(s, '#6E479E');
  const isNone = fillResolved.isNone;
  const isGrad = fillResolved.isGradient;
  const isImage = fillResolved.isImage && Boolean(fillResolved.imageFillData?.hasImage);
  const isPattern = fillResolved.isPattern && Boolean(fillResolved.patternCss);
  const fillCol = isNone ? 'transparent' : escapeHtml(s.backgroundColor || '#6E479E');
  const svgFillGradData = isGrad ? resolveSvgGradientData(fillResolved.gradientConfig) : null;

  const borderInfo = resolveBorderCssProperties(
    s,
    '#3B1E66',
    s.borderWidth ?? (kind === 'circle-ring' ? 6 : 0)
  );
  const strokeW = borderInfo.width;
  const strokeCol = escapeHtml(borderInfo.color);
  const strokeStyle = escapeHtml(borderInfo.borderStyle);
  const outlineCss = borderInfo.outlineCss
    ? `outline:${escapeHtml(borderInfo.outlineCss)};outline-offset:${borderInfo.outlineOffset}px;`
    : '';
  const hasGradientBorder =
    s.borderFillType === 'gradient' && strokeW > 0 && Boolean(s.borderGradient?.stops?.length);
  const borderGradData = hasGradientBorder
    ? resolveSvgGradientData(resolveElementGradientConfig(s, 'border'))
    : null;
  const cssBorderOverlayObj = resolveBorderGradientOverlayStyle(s, rawRadius, strokeW);
  const cssBorderOverlayHtml = cssBorderOverlayObj ? `<div style="${escapeHtml(styleObjToCssText(cssBorderOverlayObj))}"></div>` : '';

  const backdropCss = resolveBackdropCss(s);
  const backdropStyle = backdropCss ? `background:${escapeHtml(backdropCss)};` : '';
  const padPx = Number(s.padding ?? 0);
  const padStyle = padPx ? `padding:${padPx}px;` : '';
  const boxShadowCss = effects.boxShadow ? `box-shadow:${effects.boxShadow};` : '';
  const blurFilterCss = effects.layerBlurFilter ? `filter:${effects.layerBlurFilter};` : '';
  const borderCss = strokeW && !cssBorderOverlayObj ? `border:${strokeW}px ${strokeStyle} ${strokeCol};box-sizing:border-box;` : 'box-sizing:border-box;';

  if (kind === 'diagonal-stripes-teal' || kind === 'diagonal-stripes-gray') {
    const fallback = kind === 'diagonal-stripes-teal' ? '#B9E5E3' : '#CBD5E1';
    const col = s.backgroundColor && s.backgroundColor !== 'transparent' ? escapeHtml(s.backgroundColor) : fallback;
    const w = kind === 'diagonal-stripes-teal' ? 6 : 5;
    const gap = kind === 'diagonal-stripes-teal' ? 15 : 14;
    const patternBg = isNone
      ? ''
      : `background-image:repeating-linear-gradient(-38deg,${col} 0px,${col} ${w}px,transparent ${w}px,transparent ${gap}px);`;
    return `<div style="${baseWithTransform}${backdropStyle}${padStyle}border-radius:${resolvedRadius};overflow:hidden;${borderCss}${outlineCss}${boxShadowCss}${blurFilterCss}"><div style="width:100%;height:100%;${patternBg}"></div>${cssBorderOverlayHtml}</div>`;
  }

  if (kind === 'dot-grid') {
    const pid = `dg_${escapeHtml(el.id)}`;
    const dotCol = s.backgroundColor && s.backgroundColor !== 'transparent' ? escapeHtml(s.backgroundColor) : '#6E479E';
    const inner = isNone
      ? ''
      : `<svg width="100%" height="100%" style="display:block;"><defs><pattern id="${pid}" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.2" fill="${dotCol}"/></pattern></defs><rect width="100%" height="100%" fill="url(#${pid})"/></svg>`;
    return `<div style="${baseWithTransform}${backdropStyle}${padStyle}border-radius:${resolvedRadius};overflow:hidden;${borderCss}${outlineCss}${boxShadowCss}${blurFilterCss}">${inner}${cssBorderOverlayHtml}</div>`;
  }

  if (kind === 'line' || el.type === 'divider') {
    const lineCol = s.backgroundColor && s.backgroundColor !== 'transparent' ? escapeHtml(s.backgroundColor) : strokeCol;
    if (strokeStyle !== 'solid') {
      return `<div style="${baseWithTransform}${blurFilterCss}display:flex;align-items:center;"><div style="width:100%;height:0;border-top:${Math.max(2, el.h || 2)}px ${strokeStyle} ${lineCol};${boxShadowCss}"></div></div>`;
    }
    const bg = isGrad ? escapeHtml(fillResolved.backgroundCss) : lineCol;
    return `<div style="${baseWithTransform}background:${bg};border-radius:${resolvedRadius};${boxShadowCss}${blurFilterCss}"></div>`;
  }

  if (
    kind === 'rect' ||
    kind === 'rectangle' ||
    kind === 'rounded-rect' ||
    kind === 'pill' ||
    kind === 'circle' ||
    kind === 'ellipse' ||
    kind === 'circle-ring'
  ) {
    const bg =
      isNone || isImage || isPattern
        ? 'transparent'
        : isGrad
        ? escapeHtml(fillResolved.backgroundCss)
        : fillCol;
    const effStroke = kind === 'circle-ring' ? Math.max(2, strokeW) : strokeW;
    const ringOverlayObj = resolveBorderGradientOverlayStyle(s, rawRadius, effStroke);
    const ringOverlayHtml = ringOverlayObj ? `<div style="${escapeHtml(styleObjToCssText(ringOverlayObj))}"></div>` : '';
    const border = effStroke && !ringOverlayObj ? `border:${effStroke}px ${strokeStyle} ${strokeCol};box-sizing:border-box;` : 'box-sizing:border-box;';
    const clippedInner =
      isImage || isPattern
        ? `<div style="position:absolute;inset:0;border-radius:${resolvedRadius};overflow:hidden;pointer-events:none;">${
            isPattern ? renderPatternFillHtmlInner(fillResolved.patternCss) : renderImageFillHtmlInner(fillResolved.imageFillData)
          }</div>`
        : '';
    return `<div style="${baseWithTransform}background:${bg};${border}${outlineCss}border-radius:${resolvedRadius};${boxShadowCss}${blurFilterCss}">${clippedInner}${ringOverlayHtml}</div>`;
  }

  const gid = `sg_${escapeHtml(el.id)}`;
  const bgid = `sbg_${escapeHtml(el.id)}`;
  const cid = `sc_${escapeHtml(el.id)}`;
  const dmid = `sdm_${escapeHtml(el.id)}`;
  const omid = `som_${escapeHtml(el.id)}`;
  const svgFill =
    isNone || isImage || isPattern
      ? 'none'
      : isGrad
      ? svgFillGradData?.kind === 'conic'
        ? 'none'
        : `url(#${gid})`
      : fillCol;
  const dash = strokeStyle === 'dashed' ? '6 4' : strokeStyle === 'dotted' ? '2 3' : '';
  const svgStrokePaint = strokeW
    ? hasGradientBorder && borderGradData && borderGradData.kind !== 'conic'
      ? `url(#${bgid})`
      : hasGradientBorder
      ? escapeHtml(borderGradData?.stops?.[0]?.color || strokeCol)
      : strokeCol
    : 'none';
  const strokeAttrs = `stroke="${svgStrokePaint}" stroke-width="${strokeW}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
  const svgFilterCss = effects.svgFilter ? `filter:${effects.svgFilter};` : '';
  const hasRadiusClip = Boolean(s.borderRadius && s.borderRadius !== '0px');
  const shouldClipBox = Boolean(backdropCss) || (hasRadiusClip && kind === 'ribbon-wave');
  const boxW = el.w || 120;
  const boxH = el.h || 120;
  const rVb = Math.min(24, (cornerPx / Math.max(24, Math.min(boxW, boxH))) * 100);
  const svgClipStyle = shouldClipBox ? `display:block;position:relative;z-index:1;overflow:hidden;border-radius:${resolvedRadius};` : 'display:block;position:relative;z-index:1;overflow:visible;';
  const outerRadius = shouldClipBox ? `border-radius:${resolvedRadius};` : '';
  const outerOverflow = shouldClipBox ? 'overflow:hidden;' : 'overflow:visible;';

  let shapePathD = '';
  const polyD = (pts: Array<[number, number]>) => buildRoundedPolygonPath(pts, cornerPx, boxW, boxH);
  if (kind === 'triangle') shapePathD = polyD([[50, 4], [96, 94], [4, 94]]);
  else if (kind === 'diamond') shapePathD = polyD([[50, 4], [96, 50], [50, 96], [4, 50]]);
  else if (kind === 'pentagon') shapePathD = polyD(svgShapePolygonPts(5));
  else if (kind === 'hexagon') shapePathD = polyD(svgShapePolygonPts(6, 0));
  else if (kind === 'octagon') shapePathD = polyD(svgShapePolygonPts(8, -67.5));
  else if (kind === 'star') shapePathD = polyD(svgStarPts(5, 47, 20));
  else if (kind === 'seal-burst') shapePathD = polyD(svgStarPts(12, 47, 36));
  else if (kind === 'badge-shield') {
    shapePathD = 'M 10,10 C 26,10 38,4 50,4 C 62,4 74,10 90,10 C 90,34 90,54 88,54 C 84,74 68,88 50,96 C 32,88 16,74 12,54 C 10,34 10,34 10,10 Z';
  } else if (kind === 'banner-ribbon') {
    shapePathD = polyD([[2, 16], [98, 16], [88, 50], [98, 84], [2, 84], [12, 50]]);
  } else if (kind === 'arrow') shapePathD = polyD([[4, 34], [62, 34], [62, 12], [96, 50], [62, 88], [62, 66], [4, 66]]);
  else if (kind === 'double-arrow') shapePathD = polyD([[4, 50], [28, 16], [28, 36], [72, 36], [72, 16], [96, 50], [72, 84], [72, 64], [28, 64], [28, 84]]);
  else if (kind === 'chevron') shapePathD = polyD([[4, 10], [74, 10], [96, 50], [74, 90], [4, 90], [26, 50]]);
  else if (kind === 'curved-line') shapePathD = 'M 4,78 C 28,16 36,50 50,50 C 64,50 72,84 96,22';
  else if (kind === 'elbow-connector') shapePathD = 'M 4,20 L 50,20 L 50,80 L 96,80';
  else if (kind === 'ribbon-wave') shapePathD = 'M 0,18 Q 25,0 50,18 T 100,18 L 100,82 Q 75,100 50,82 T 0,82 Z';
  else if (kind === 'arch') {
    const c = Math.min(18, rVb);
    shapePathD = c > 0.5
      ? `M 4,${(96 - c).toFixed(2)} L 4,50 A 46,46 0 0 1 96,50 L 96,${(96 - c).toFixed(2)} Q 96,96 ${(96 - c).toFixed(2)},96 L ${(4 + c).toFixed(2)},96 Q 4,96 4,${(96 - c).toFixed(2)} Z`
      : 'M 4,96 L 4,50 A 46,46 0 0 1 96,50 L 96,96 Z';
  } else if (kind === 'callout-bubble') {
    shapePathD = polyD([[4, 8], [96, 8], [96, 78], [42, 78], [22, 96], [26, 78], [4, 78]]);
  } else if (kind === 'blob-organic') {
    shapePathD = 'M 52,6 C 76,7 95,20 94,42 C 93,64 84,84 64,92 C 42,98 28,94 14,78 C 4,62 5,44 16,28 C 30,10 30,5 52,6 Z';
  } else if (kind === 'blob-pebble') {
    shapePathD = 'M 48,8 C 72,8 94,22 94,46 C 94,72 78,94 54,92 C 26,90 8,78 6,52 C 8,22 24,8 48,8 Z';
  } else if (kind === 'blob-splash') {
    shapePathD = 'M 50,6 C 66,6 76,10 84,22 C 96,32 98,48 90,62 C 82,78 74,92 58,94 C 42,96 28,94 16,80 C 6,66 4,50 12,36 C 22,16 34,6 50,6 Z';
  } else if (kind === 'custom' && el.customPath) {
    shapePathD = buildCustomSvgPathD(el.customPath);
  }

  const isCustomOpen =
    kind === 'curved-line' ||
    kind === 'elbow-connector' ||
    (kind === 'custom' && el.customPath && !el.customPath.closed);
  const useConicClipDiv = !isNone && isGrad && svgFillGradData?.kind === 'conic' && !isCustomOpen && Boolean(shapePathD);
  const useHtmlUnderlayClip = !isCustomOpen && Boolean(shapePathD) && (useConicClipDiv || isImage || isPattern);
  const isDoubleBorder = strokeStyle === 'double' && strokeW > 0 && Boolean(shapePathD);
  const hasOutline = borderInfo.outlineWidth > 0 && Boolean(shapePathD) && !isCustomOpen;

  let bodySvg = '';
  if (hasOutline) {
    bodySvg += `<path d="${shapePathD}" fill="none" stroke="${escapeHtml(borderInfo.outlineColor)}" stroke-width="${strokeW + (Math.max(0, borderInfo.outlineOffset) + borderInfo.outlineWidth) * 2}" stroke-linejoin="round" vector-effect="non-scaling-stroke" mask="url(#${omid})"/>`;
  }
  if (kind === 'corner-bracket') {
    const bracketStroke = strokeW
      ? svgStrokePaint
      : isGrad && svgFillGradData?.kind !== 'conic'
      ? `url(#${gid})`
      : fillCol === 'none'
      ? '#6E479E'
      : fillCol;
    const c = Math.min(18, rVb);
    bodySvg += `<g fill="none" stroke="${bracketStroke}" stroke-width="${Math.max(4, strokeW || 5)}" stroke-linecap="${c > 0.5 ? 'round' : 'square'}" stroke-linejoin="${c > 0.5 ? 'round' : 'miter'}" ${dash ? `stroke-dasharray="${dash}"` : ''}><path d="${c > 0.5 ? `M 4,28 L 4,${4 + c} Q 4,4 ${4 + c},4 L 28,4` : 'M 4,28 L 4,4 L 28,4'}" vector-effect="non-scaling-stroke"/><path d="${c > 0.5 ? `M 72,4 L ${96 - c},4 Q 96,4 96,${4 + c} L 96,28` : 'M 72,4 L 96,4 L 96,28'}" vector-effect="non-scaling-stroke"/><path d="${c > 0.5 ? `M 4,72 L 4,${96 - c} Q 4,96 ${4 + c},96 L 28,96` : 'M 4,72 L 4,96 L 28,96'}" vector-effect="non-scaling-stroke"/><path d="${c > 0.5 ? `M 72,96 L ${96 - c},96 Q 96,96 96,${96 - c} L 96,72` : 'M 72,96 L 96,96 L 96,72'}" vector-effect="non-scaling-stroke"/></g>`;
  } else if (isCustomOpen && shapePathD) {
    const openCol = hasGradientBorder && borderGradData && borderGradData.kind !== 'conic'
      ? `url(#${bgid})`
      : isGrad && svgFillGradData?.kind !== 'conic'
      ? `url(#${gid})`
      : strokeW
      ? strokeCol
      : fillCol !== 'transparent'
      ? fillCol
      : '#6E479E';
    bodySvg += `<path d="${shapePathD}" fill="none" stroke="${openCol}" stroke-width="${Math.max(2, strokeW || 2.5)}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" ${isDoubleBorder ? `mask="url(#${dmid})"` : ''}/>`;
  } else if (shapePathD) {
    if (isDoubleBorder) {
      bodySvg += `<path d="${shapePathD}" fill="${svgFill}" stroke="none" stroke-width="0"/>`;
      bodySvg += `<path d="${shapePathD}" fill="none" stroke="${svgStrokePaint}" stroke-width="${Math.max(3, strokeW)}" stroke-linejoin="round" vector-effect="non-scaling-stroke" mask="url(#${dmid})"/>`;
    } else {
      bodySvg += `<path d="${shapePathD}" fill="${svgFill}" ${strokeAttrs}/>`;
    }
  } else if (kind !== 'custom') {
    bodySvg += `<rect x="0" y="0" width="100" height="100" fill="${svgFill}" ${strokeAttrs}/>`;
  }

  const gradDefsHtml = [
    buildSvgGradientDefMarkup(gid, svgFillGradData),
    buildSvgGradientDefMarkup(bgid, borderGradData),
    useHtmlUnderlayClip ? `<clipPath id="${cid}" clipPathUnits="objectBoundingBox"><path d="${shapePathD}" transform="scale(0.01, 0.01)"/></clipPath>` : '',
    isDoubleBorder
      ? `<mask id="${dmid}" maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160"><rect x="-30" y="-30" width="160" height="160" fill="black"/><path d="${shapePathD}" fill="none" stroke="white" stroke-width="${Math.max(3, strokeW)}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="${shapePathD}" fill="none" stroke="black" stroke-width="${Math.max(1.2, Math.max(3, strokeW) * 0.36)}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></mask>`
      : '',
    hasOutline
      ? `<mask id="${omid}" maskUnits="userSpaceOnUse" x="-40" y="-40" width="180" height="180"><rect x="-40" y="-40" width="180" height="180" fill="black"/><path d="${shapePathD}" fill="none" stroke="white" stroke-width="${strokeW + (Math.max(0, borderInfo.outlineOffset) + borderInfo.outlineWidth) * 2}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="${shapePathD}" fill="black" stroke="black" stroke-width="${strokeW + Math.max(0, borderInfo.outlineOffset) * 2}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></mask>`
      : '',
  ].join('');
  const clippedUnderlayHtml = useHtmlUnderlayClip
    ? `<div style="position:absolute;inset:${padPx ? `${padPx}px` : '0'};${
        useConicClipDiv ? `background:${escapeHtml(buildCssGradient(fillResolved.gradientConfig))};` : ''
      }clip-path:url(#${cid});-webkit-clip-path:url(#${cid});overflow:hidden;pointer-events:none;">${
        isPattern ? renderPatternFillHtmlInner(fillResolved.patternCss) : isImage ? renderImageFillHtmlInner(fillResolved.imageFillData) : ''
      }</div>`
    : '';

  return `<div style="${baseWithTransform}${backdropStyle}${padStyle}${outerRadius}${outerOverflow}box-sizing:border-box;${svgFilterCss}">${clippedUnderlayHtml}<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style="${svgClipStyle}"><defs>${gradDefsHtml}</defs>${bodySvg}</svg></div>`;
}

function renderElementHtml(el: DocumentElement): string {
  if (el.hidden) return '';
  const s = el.style || {};
  const rot = s.rotation ? `transform:rotate(${s.rotation}deg);` : '';
  const op = s.opacity !== undefined ? `opacity:${s.opacity};` : '';
  const blend = s.mixBlendMode && s.mixBlendMode !== 'normal' ? `mix-blend-mode:${escapeHtml(s.mixBlendMode)};` : '';
  const effects = resolveEffectsCss(s);
  const boxShadowCss = effects.boxShadow ? `box-shadow:${effects.boxShadow};` : '';
  const blurFilterCss = effects.layerBlurFilter ? `filter:${effects.layerBlurFilter};` : '';
  const base = `position:absolute;left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;z-index:${el.zIndex || 1};${rot}`;
  if (el.type === 'shape' || el.type === 'divider') {
    return renderShapeHtml(el, base);
  }
  if (el.type === 'text' || el.type === 'header' || el.type === 'footer') {
    const rawHtml =
      el.html !== undefined && el.html !== null && String(el.html) !== ''
        ? el.html
        : escapeHtml(el.text || '').replace(/\n/g, '<br/>');
    const content = sanitizeHtmlFragment(rawHtml);
    const fill = resolveFillCss(s, 'transparent');
    const bg = fill.isNone ? 'background:transparent;' : `background:${escapeHtml(fill.backgroundCss)};`;
    const rawRad = s.borderRadius || '0px';
    const rad = s.borderRadius ? `border-radius:${escapeHtml(s.borderRadius)};` : '';
    const padPx = Number(s.padding ?? 4);
    const pad = `padding:${padPx}px;`;
    const bProps = resolveBorderCssProperties(s, '#CBD5E1', s.borderWidth);
    const borderOverlayObj = resolveBorderGradientOverlayStyle(s, rawRad, bProps.width);
    const borderOverlayHtml = borderOverlayObj ? `<div style="${escapeHtml(styleObjToCssText(borderOverlayObj))}"></div>` : '';
    const bdr = bProps.width && !borderOverlayObj ? `border:${bProps.width}px ${escapeHtml(bProps.borderStyle)} ${escapeHtml(bProps.color)};` : '';
    const outCss = bProps.outlineCss ? `outline:${escapeHtml(bProps.outlineCss)};outline-offset:${bProps.outlineOffset}px;` : '';
    const fontStyle = s.fontStyle && s.fontStyle !== 'normal' ? `font-style:${escapeHtml(s.fontStyle)};` : '';
    const textDeco = s.textDecoration && s.textDecoration !== 'none' ? `text-decoration:${escapeHtml(s.textDecoration)};` : '';
    const textTrans = s.textTransform && s.textTransform !== 'none' ? `text-transform:${escapeHtml(s.textTransform)};` : '';
    const letterSp = s.letterSpacing ? `letter-spacing:${Number(s.letterSpacing)}px;` : '';
    const textGradStyle = resolveTextGradientStyle(s);
    const textGradCss = textGradStyle ? escapeHtml(styleObjToCssText(textGradStyle)) : '';
    const justify =
      s.verticalAlign === 'middle'
        ? 'center'
        : s.verticalAlign === 'bottom'
        ? 'flex-end'
        : 'flex-start';
    return `<div style="${base}${bg}${rad}${pad}${bdr}${outCss}${boxShadowCss}${blurFilterCss}${op}${blend}box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;justify-content:${justify};font-family:${s.fontFamily || "'DM Sans', 'Noto Sans Devanagari', sans-serif"};font-size:${s.fontSize || 13}px;font-weight:${s.fontWeight || '400'};${fontStyle}${textDeco}${textTrans}${letterSp}color:${s.color || '#1e293b'};text-align:${s.textAlign || 'left'};line-height:${s.lineHeight ?? 1.5};"><div class="doc-editable-rich" style="width:100%;${textGradCss}">${content}</div>${borderOverlayHtml}</div>`;
  }
  if (el.type === 'stat-cards' && el.cards) {
    const hasCustomFill = Boolean(s.fillType || s.backgroundColor || s.backgroundGradient || s.gradientConfig?.stops?.length);
    const ribbonFill = resolveFillCss(s, '#8B5BB0');
    const ribbonBg = !hasCustomFill
      ? 'linear-gradient(90deg,#8B5BB0 0%,#D96497 55%,#8D5DB2 100%)'
      : ribbonFill.isNone
      ? 'transparent'
      : escapeHtml(ribbonFill.backgroundCss);
    const ribbonRadius =
      s.borderRadius !== undefined && s.borderRadius !== '' ? String(s.borderRadius) : '34px';
    const bProps = resolveBorderCssProperties(s, '#9E82C4', s.borderWidth);
    const ribbonOverlayObj = resolveBorderGradientOverlayStyle(s, ribbonRadius, bProps.width);
    const ribbonOverlayHtml = ribbonOverlayObj ? `<div style="${escapeHtml(styleObjToCssText(ribbonOverlayObj))}"></div>` : '';
    const ribbonBorder = bProps.width && !ribbonOverlayObj
      ? `border:${bProps.width}px ${escapeHtml(bProps.borderStyle)} ${escapeHtml(bProps.color)};box-sizing:border-box;`
      : '';
    const cards = el.cards
      .map(
        (c) =>
          `<div style="flex:1;background:#fff;border:1.5px solid #9e82c4;border-radius:16px;padding:12px 8px;text-align:center;"><div style="font-size:12px;color:#334155;">${escapeHtml(c.label)}</div><div style="font-size:22px;font-weight:700;color:#1e293b;margin-top:4px;">${escapeHtml(c.value)}</div></div>`
      )
      .join('');
    return `<div style="${base}${op}${blend}${blurFilterCss}display:flex;align-items:center;"><div style="position:absolute;inset:14px 4px;border-radius:${escapeHtml(ribbonRadius)};background:${ribbonBg};${ribbonBorder}opacity:0.92;${boxShadowCss}">${ribbonOverlayHtml}</div><div style="position:relative;z-index:2;width:100%;display:flex;gap:12px;padding:0 14px;">${cards}</div></div>`;
  }
  if (el.type === 'table' && el.rows) {
    const rad = s.borderRadius ? `border-radius:${escapeHtml(s.borderRadius)};overflow:hidden;` : '';
    const rows = el.rows
      .map(
        (r, i) =>
          `<tr>${r
            .map(
              (c) =>
                `<${i === 0 ? 'th' : 'td'} style="border:1px solid ${s.borderColor || '#cbd5e1'};padding:6px 8px;text-align:left;${i === 0 ? 'background:#f8fafc;font-weight:700;' : ''}">${escapeHtml(c)}</${i === 0 ? 'th' : 'td'}>`
            )
            .join('')}</tr>`
      )
      .join('');
    return `<div style="${base}${rad}${boxShadowCss}${blurFilterCss}${op}${blend}"><table style="width:100%;border-collapse:collapse;font-size:${s.fontSize || 12}px;">${rows}</table></div>`;
  }
  if (el.type === 'image' || el.type === 'logo-card') {
    const imgSrc = resolveExportAssetSrc(el.src || '');
    if (imgSrc.startsWith('data:image/') || imgSrc.startsWith('http://') || imgSrc.startsWith('https://')) {
      const isLogoCard = el.type === 'logo-card';
      const fill = resolveFillCss(s, isLogoCard ? '#FFFFFF' : 'transparent');
      const bgCss = fill.isNone ? 'transparent' : escapeHtml(fill.backgroundCss);
      const bProps = resolveBorderCssProperties(s, isLogoCard ? '#9E82C4' : '#CBD5E1', s.borderWidth ?? (isLogoCard ? 1.5 : 0));
      const bw = bProps.width;
      const pad = Number(s.padding ?? (isLogoCard ? 8 : 0));
      const rawRad = s.borderRadius || (isLogoCard ? '10px' : '0px');
      const rad = escapeHtml(rawRad);
      const fit = escapeHtml(s.objectFit || 'contain');
      const cardOverlayObj = resolveBorderGradientOverlayStyle(s, rawRad, bw);
      const cardOverlayHtml = cardOverlayObj ? `<div style="${escapeHtml(styleObjToCssText(cardOverlayObj))}"></div>` : '';
      const borderCss = bw > 0 && !cardOverlayObj ? `border:${bw}px ${escapeHtml(bProps.borderStyle)} ${escapeHtml(bProps.color)};` : '';
      const outCss = bProps.outlineCss ? `outline:${escapeHtml(bProps.outlineCss)};outline-offset:${bProps.outlineOffset}px;` : '';
      const padCss = pad > 0 ? `padding:${pad}px;` : '';
      const shadowCss = boxShadowCss || (isLogoCard ? 'box-shadow:0 2px 8px rgba(102,69,149,0.08);' : '');
      return `<div style="${base}${op}${blend}${shadowCss}${blurFilterCss}display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;background:${bgCss};${borderCss}${outCss}border-radius:${rad};${padCss}"><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(el.alt || 'Asset')}" style="width:100%;height:100%;object-fit:${fit};display:block;" />${cardOverlayHtml}</div>`;
    }
    return '';
  }
  return '';
}

async function generateDocxBuffer(doc: StoredDocument, scope: string): Promise<Buffer> {
  const pages = filterPagesByScope(doc, scope);
  const cfg = doc.pageConfiguration || {
    size: 'A4',
    orientation: 'portrait',
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
  };
  const mmToTwip = (mm: number) => Math.round(mm * 56.7);

  const sections = pages.map((page) => {
    const children: Array<Paragraph | Table> = [];
    const sorted = [...(page.elements || [])].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const el of sorted) {
      if (el.type === 'text' || el.type === 'header' || el.type === 'footer') {
        const plain = stripTags(el.html || el.text || '');
        if (!plain) continue;
        const alignMap = {
          left: AlignmentType.LEFT,
          center: AlignmentType.CENTER,
          right: AlignmentType.RIGHT,
          justify: AlignmentType.JUSTIFIED,
        };
        const align = alignMap[el.style?.textAlign || 'left'] || AlignmentType.LEFT;
        const isWhiteOnDark = (el.style?.color || '').toUpperCase() === '#FFFFFF';
        const colorHex = isWhiteOnDark ? '6E479E' : (el.style?.color || '#1E293B').replace('#', '');
        const sizeHalfPt = Math.max(16, Math.round((el.style?.fontSize || 12) * 1.5));
        const fontName = page.language === 'hi' ? 'Noto Sans Devanagari' : 'Calibri';

        for (const line of plain.split(/\r?\n/)) {
          if (!line.trim()) continue;
          children.push(
            new Paragraph({
              alignment: align,
              spacing: { after: 100, line: 276 },
              children: [
                new TextRun({
                  text: line,
                  font: fontName,
                  size: sizeHalfPt,
                  bold: el.style?.fontWeight === '700' || el.style?.fontWeight === 'bold',
                  italics: el.style?.fontStyle === 'italic',
                  color: colorHex,
                }),
              ],
            })
          );
        }
      } else if (el.type === 'stat-cards' && el.cards?.length) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: el.cards.map(
                  (card) =>
                    new TableCell({
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 6, color: '9E82C4' },
                        bottom: { style: BorderStyle.SINGLE, size: 6, color: '9E82C4' },
                        left: { style: BorderStyle.SINGLE, size: 6, color: '9E82C4' },
                        right: { style: BorderStyle.SINGLE, size: 6, color: '9E82C4' },
                      },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [new TextRun({ text: card.label, size: 20, bold: true, color: '334155' })],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [new TextRun({ text: card.value, size: 28, bold: true, color: '6E479E' })],
                        }),
                      ],
                    })
                ),
              }),
            ],
          })
        );
      } else if (el.type === 'table' && el.rows?.length) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: el.rows.map(
              (row, rIdx) =>
                new TableRow({
                  children: row.map(
                    (cell) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: cell,
                                size: 20,
                                bold: rIdx === 0,
                              }),
                            ],
                          }),
                        ],
                      })
                  ),
                })
            ),
          })
        );
      }
    }

    if (children.length === 0) {
      children.push(new Paragraph({ children: [new TextRun(doc.title)] }));
    }

    return {
      properties: {
        page: {
          size: {
            orientation: cfg.orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
          margin: {
            top: mmToTwip(Math.max(10, cfg.margins?.top ?? 15)),
            right: mmToTwip(Math.max(10, cfg.margins?.right ?? 15)),
            bottom: mmToTwip(Math.max(10, cfg.margins?.bottom ?? 15)),
            left: mmToTwip(Math.max(10, cfg.margins?.left ?? 15)),
          },
        },
      },
      children,
    };
  });

  const docxDoc = new DocxDocument({
    title: doc.title,
    creator: 'Patrika Studio',
    sections,
  });

  return Buffer.from(await Packer.toBuffer(docxDoc));
}

async function generatePdfBuffer(
  doc: StoredDocument,
  scope: string,
  renderedPageDataUrls?: string[]
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(doc.title);
  pdfDoc.setCreator('Patrika Studio');

  const cfg = doc.pageConfiguration || { size: 'A4', orientation: 'portrait' };
  const isLandscape = cfg.orientation === 'landscape';
  const baseWidth = cfg.size === 'Letter' ? 612 : 595.28;
  const baseHeight = cfg.size === 'Legal' ? 1008 : cfg.size === 'Letter' ? 792 : 841.89;
  const pageW = isLandscape ? baseHeight : baseWidth;
  const pageH = isLandscape ? baseWidth : baseHeight;

  if (Array.isArray(renderedPageDataUrls) && renderedPageDataUrls.length > 0) {
    for (const dataUrl of renderedPageDataUrls) {
      const page = pdfDoc.addPage([pageW, pageH]);
      const base64 = dataUrl.split(',')[1];
      if (!base64) continue;
      const bytes = Buffer.from(base64, 'base64');
      const img = dataUrl.startsWith('data:image/jpeg')
        ? await pdfDoc.embedJpg(bytes)
        : await pdfDoc.embedPng(bytes);
      page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
    }
  } else {
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const pages = filterPagesByScope(doc, scope);
    for (const p of pages) {
      const pdfPage = pdfDoc.addPage([pageW, pageH]);
      let cursorY = pageH - 48;
      pdfPage.drawText(doc.title.replace(/[^\x20-\x7E]/g, '?'), {
        x: 40,
        y: cursorY,
        size: 16,
        font: boldFont,
        color: rgb(0.43, 0.28, 0.62),
      });
      cursorY -= 26;
      pdfPage.drawText(`Page ${p.pageNumber} (${p.language.toUpperCase()})`, {
        x: 40,
        y: cursorY,
        size: 10,
        font,
        color: rgb(0.4, 0.45, 0.55),
      });
      cursorY -= 24;
      for (const el of p.elements || []) {
        if (el.type === 'text' || el.type === 'header' || el.type === 'footer') {
          const text = stripTags(el.html || el.text || '').replace(/[^\x20-\x7E\n]/g, ' ');
          for (const line of text.split('\n')) {
            if (!line.trim()) continue;
            if (cursorY < 48) break;
            pdfPage.drawText(line.trim().slice(0, 95), {
              x: 40,
              y: cursorY,
              size: 10,
              font,
              color: rgb(0.12, 0.16, 0.23),
            });
            cursorY -= 15;
          }
        }
      }
    }
  }

  return Buffer.from(await pdfDoc.save());
}

// Rate limiter map
const rateBuckets = new Map<string, number[]>();

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || '127.0.0.1';
  const now = Date.now();
  const windowStart = now - 60_000;
  const arr = (rateBuckets.get(ip) || []).filter((ts) => ts >= windowStart);
  if (arr.length >= RATE_LIMIT_MAX) {
    res.status(429).json({ error: 'Rate limit exceeded. Please try again shortly.' });
    return;
  }
  arr.push(now);
  rateBuckets.set(ip, arr);
  next();
}

// Multer setup with strict upload filters
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

const ALLOWED_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'font/ttf': 'ttf',
  'font/otf': 'otf',
  'font/woff': 'woff',
  'font/woff2': 'woff2',
};

function detectMagicMime(buf: Buffer, declaredMime: string, originalName = ''): string | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  if (declaredMime === 'image/svg+xml') {
    const text = buf.toString('utf-8').trim();
    if (text.includes('<svg')) {
      return 'image/svg+xml';
    }
  }
  if (buf.length >= 4) {
    const sig = buf.subarray(0, 4).toString('ascii');
    if (sig === 'wOF2') return 'font/woff2';
    if (sig === 'wOFF') return 'font/woff';
    if (sig === 'OTTO') return 'font/otf';
    if (
      (buf[0] === 0x00 && buf[1] === 0x01 && buf[2] === 0x00 && buf[3] === 0x00) ||
      sig === 'true' ||
      sig === 'typ1'
    ) {
      return 'font/ttf';
    }
  }
  const extLower = path.extname(originalName).toLowerCase();
  if (extLower === '.woff2' && (declaredMime === 'font/woff2' || declaredMime === 'application/font-woff2')) {
    return 'font/woff2';
  }
  if (extLower === '.woff' && (declaredMime === 'font/woff' || declaredMime === 'application/font-woff')) {
    return 'font/woff';
  }
  if (extLower === '.otf' && (declaredMime === 'font/otf' || declaredMime === 'application/vnd.ms-opentype' || declaredMime === 'application/x-font-opentype')) {
    return 'font/otf';
  }
  if (extLower === '.ttf' && (declaredMime === 'font/ttf' || declaredMime === 'application/x-font-ttf' || declaredMime === 'application/x-font-truetype')) {
    return 'font/ttf';
  }
  return null;
}

function getAllowedOrigins(): string[] {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (appUrl && !appUrl.includes('MY_APP_URL') && !configured.includes(appUrl)) {
    configured.push(appUrl);
  }
  if (process.env.NODE_ENV !== 'production' || configured.length === 0) {
    for (const localOrigin of [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]) {
      if (!configured.includes(localOrigin)) {
        configured.push(localOrigin);
      }
    }
  }
  return configured;
}

async function startServer() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use((req, res, next) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = (req.headers.origin || '').replace(/\/$/, '');
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With, Accept');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS' && req.path.startsWith('/api')) {
      if (origin && !allowedOrigins.includes(origin)) {
        res.status(403).json({ error: 'Origin not permitted.' });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  });

  app.use('/api', rateLimitMiddleware);
  app.use('/api', express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'patrika-portal-node-api',
      apiOnly: process.env.API_ONLY === 'true',
      timestamp: new Date().toISOString(),
    });
  });

  // =========================================================================
  // DOCUMENTS API
  // =========================================================================
  app.get('/api/documents', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const language = String(req.query.language || '').trim();
    const status = String(req.query.status || '').trim();
    const type = String(req.query.type || '').trim();
    const sortBy = String(req.query.sortBy || 'updatedAt');
    const sortDir = String(req.query.sortDir || 'DESC').toUpperCase() === 'ASC' ? 1 : -1;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 12)));

    let filtered = [...db.documents];
    if (search) {
      filtered = filtered.filter(
        (d) =>
          d.title.toLowerCase().includes(search) ||
          d.documentType.toLowerCase().includes(search) ||
          (d.templateName || '').toLowerCase().includes(search)
      );
    }
    if (language && ['hi', 'en', 'bilingual'].includes(language)) {
      filtered = filtered.filter((d) => d.languageMode === language);
    }
    if (status && ['draft', 'review', 'final', 'archived'].includes(status)) {
      filtered = filtered.filter((d) => d.status === status);
    }
    if (type) {
      filtered = filtered.filter((d) => d.documentType === type);
    }

    filtered.sort((a, b) => {
      const av = String((a as unknown as Record<string, unknown>)[sortBy] || a.updatedAt);
      const bv = String((b as unknown as Record<string, unknown>)[sortBy] || b.updatedAt);
      return av.localeCompare(bv) * sortDir;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map((d) => ({
      id: d.id,
      title: d.title,
      templateId: d.templateId,
      templateName: d.templateName,
      documentType: d.documentType,
      languageMode: d.languageMode,
      status: d.status,
      version: d.version,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    }));

    res.json({ items, total, page, pageSize, totalPages });
  });

  app.get('/api/documents/:id', (req, res) => {
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json(doc);
  });

  app.post('/api/documents', (req, res) => {
    const parsed = documentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'Validation failed.', details: parsed.error.flatten() });
      return;
    }
    const now = new Date().toISOString();
    const data = parsed.data;
    const tpl = data.templateId ? db.templates.find((t) => t.id === data.templateId) : undefined;
    const doc: StoredDocument = {
      id: crypto.randomUUID(),
      title: data.title,
      templateId: data.templateId ?? null,
      templateName: tpl?.templateName ?? null,
      documentType: data.documentType,
      languageMode: data.languageMode,
      status: data.status,
      editableContent: data.editableContent as EditableDocumentContent,
      layoutStructure: data.layoutStructure,
      pageConfiguration: data.pageConfiguration,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.documents.unshift(doc);
    db.versions.unshift({
      versionId: db.nextVersionSeq++,
      documentId: doc.id,
      versionNumber: 1,
      title: doc.title,
      languageMode: doc.languageMode,
      editableContent: structuredClone(doc.editableContent),
      layoutStructure: structuredClone(doc.layoutStructure),
      pageConfiguration: structuredClone(doc.pageConfiguration),
      changeSummary: 'Initial document created',
      createdAt: now,
    });
    appendAudit('document', doc.id, 'create', { title: doc.title }, req);
    saveDatabase(db);
    res.status(201).json(doc);
  });

  app.put('/api/documents/:id', (req, res) => {
    const idx = db.documents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const parsed = documentUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'Validation failed.', details: parsed.error.flatten() });
      return;
    }
    const current = db.documents[idx];
    const data = parsed.data;

    if (data.version !== undefined && data.version !== current.version) {
      res.status(409).json({
        error: 'Document has a newer saved version. Reload before saving to prevent overwriting newer edits.',
        serverVersion: current.version,
      });
      return;
    }

    const now = new Date().toISOString();
    const nextVersion = current.version + 1;
    const tpl =
      data.templateId !== undefined
        ? db.templates.find((t) => t.id === data.templateId)
        : current.templateId
        ? db.templates.find((t) => t.id === current.templateId)
        : undefined;

    const updated: StoredDocument = {
      ...current,
      title: data.title ?? current.title,
      templateId: data.templateId !== undefined ? data.templateId : current.templateId,
      templateName: tpl?.templateName ?? current.templateName,
      documentType: data.documentType ?? current.documentType,
      languageMode: data.languageMode ?? current.languageMode,
      status: data.status ?? current.status,
      editableContent: (data.editableContent as EditableDocumentContent) ?? current.editableContent,
      layoutStructure: data.layoutStructure ?? current.layoutStructure,
      pageConfiguration: data.pageConfiguration ?? current.pageConfiguration,
      version: nextVersion,
      updatedAt: now,
    };

    db.documents[idx] = updated;
    if (data.createVersionSnapshot || nextVersion % 5 === 0) {
      db.versions.unshift({
        versionId: db.nextVersionSeq++,
        documentId: updated.id,
        versionNumber: nextVersion,
        title: updated.title,
        languageMode: updated.languageMode,
        editableContent: structuredClone(updated.editableContent),
        layoutStructure: structuredClone(updated.layoutStructure),
        pageConfiguration: structuredClone(updated.pageConfiguration),
        changeSummary: data.changeSummary || `Saved revision v${nextVersion}`,
        createdAt: now,
      });
    }
    appendAudit('document', updated.id, 'update', { version: nextVersion }, req);
    saveDatabase(db);
    res.json(updated);
  });

  app.delete('/api/documents/:id', (req, res) => {
    const idx = db.documents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    db.documents.splice(idx, 1);
    db.versions = db.versions.filter((v) => v.documentId !== req.params.id);
    appendAudit('document', req.params.id, 'delete', {}, req);
    saveDatabase(db);
    res.json({ deleted: true, id: req.params.id });
  });

  app.post('/api/documents/:id/duplicate', (req, res) => {
    const source = db.documents.find((d) => d.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const now = new Date().toISOString();
    const copy: StoredDocument = {
      ...structuredClone(source),
      id: crypto.randomUUID(),
      title: `${source.title} (Copy)`,
      status: 'draft',
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    db.documents.unshift(copy);
    db.versions.unshift({
      versionId: db.nextVersionSeq++,
      documentId: copy.id,
      versionNumber: 1,
      title: copy.title,
      languageMode: copy.languageMode,
      editableContent: structuredClone(copy.editableContent),
      layoutStructure: structuredClone(copy.layoutStructure),
      pageConfiguration: structuredClone(copy.pageConfiguration),
      changeSummary: `Duplicated from ${source.title}`,
      createdAt: now,
    });
    appendAudit('document', copy.id, 'duplicate', { sourceId: source.id }, req);
    saveDatabase(db);
    res.status(201).json(copy);
  });

  app.get('/api/documents/:id/versions', (req, res) => {
    const versions = db.versions
      .filter((v) => v.documentId === req.params.id)
      .sort((a, b) => b.versionNumber - a.versionNumber)
      .map((v) => ({
        versionId: v.versionId,
        documentId: v.documentId,
        versionNumber: v.versionNumber,
        title: v.title,
        languageMode: v.languageMode,
        changeSummary: v.changeSummary,
        createdAt: v.createdAt,
        editableContent: v.editableContent,
        layoutStructure: v.layoutStructure,
        pageConfiguration: v.pageConfiguration,
      }));
    res.json({ versions });
  });

  app.post('/api/documents/:id/switch-template', (req, res) => {
    const sourceIdx = db.documents.findIndex((d) => d.id === req.params.id);
    if (sourceIdx === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const { targetTemplateId, saveMode = 'new_document', contentStrategy = 'retain_compatible' } = req.body || {};
    const targetTemplate = db.templates.find((t) => t.id === targetTemplateId);
    if (!targetTemplate) {
      res.status(404).json({ error: 'Target template not found.' });
      return;
    }

    const sourceDoc = db.documents[sourceIdx];
    const nextContent =
      contentStrategy === 'retain_compatible'
        ? mergeCompatibleContent(sourceDoc.editableContent, targetTemplate.defaultContent)
        : structuredClone(targetTemplate.defaultContent);

    const now = new Date().toISOString();

    if (saveMode === 'replace_current') {
      const nextVersion = sourceDoc.version + 1;
      const updated: StoredDocument = {
        ...sourceDoc,
        templateId: targetTemplate.id,
        templateName: targetTemplate.templateName,
        documentType: targetTemplate.documentType,
        editableContent: nextContent,
        layoutStructure: structuredClone(targetTemplate.layoutStructure),
        pageConfiguration: structuredClone(targetTemplate.pageConfiguration),
        version: nextVersion,
        updatedAt: now,
      };
      db.documents[sourceIdx] = updated;
      db.versions.unshift({
        versionId: db.nextVersionSeq++,
        documentId: updated.id,
        versionNumber: nextVersion,
        title: updated.title,
        languageMode: updated.languageMode,
        editableContent: structuredClone(updated.editableContent),
        layoutStructure: structuredClone(updated.layoutStructure),
        pageConfiguration: structuredClone(updated.pageConfiguration),
        changeSummary: `Switched template to ${targetTemplate.templateName}`,
        createdAt: now,
      });
      appendAudit('document', updated.id, 'switch_template', { saveMode, targetTemplateId }, req);
      saveDatabase(db);
      res.json(updated);
      return;
    }

    const created: StoredDocument = {
      id: crypto.randomUUID(),
      title: `${sourceDoc.title} — ${targetTemplate.templateName}`,
      templateId: targetTemplate.id,
      templateName: targetTemplate.templateName,
      documentType: targetTemplate.documentType,
      languageMode: sourceDoc.languageMode,
      status: 'draft',
      editableContent: nextContent,
      layoutStructure: structuredClone(targetTemplate.layoutStructure),
      pageConfiguration: structuredClone(targetTemplate.pageConfiguration),
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    db.documents.unshift(created);
    db.versions.unshift({
      versionId: db.nextVersionSeq++,
      documentId: created.id,
      versionNumber: 1,
      title: created.title,
      languageMode: created.languageMode,
      editableContent: structuredClone(created.editableContent),
      layoutStructure: structuredClone(created.layoutStructure),
      pageConfiguration: structuredClone(created.pageConfiguration),
      changeSummary: `Created from template switch (${targetTemplate.templateName})`,
      createdAt: now,
    });
    appendAudit('document', created.id, 'switch_template', { sourceId: sourceDoc.id, saveMode, targetTemplateId }, req);
    saveDatabase(db);
    res.status(201).json(created);
  });

  app.post('/api/documents/:id/export/pdf', async (req, res) => {
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const scope = String(req.body?.scope || req.query.scope || 'all');
    const renderedPageDataUrls = Array.isArray(req.body?.renderedPages) ? req.body.renderedPages : undefined;
    let pdfBuffer: Buffer;
    try {
      pdfBuffer = await generatePdfBuffer(doc, scope, renderedPageDataUrls);
    } catch (error) {
      console.error('PDF generation failed:', error);
      res.status(500).json({ error: 'PDF generation failed. Please try again.' });
      return;
    }
    appendAudit('document', doc.id, 'export_pdf', { scope }, req);
    saveDatabase(db);

    const safeFile = doc.title.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}.pdf"`);
    res.send(pdfBuffer);
  });

  app.post('/api/documents/:id/export/docx', async (req, res) => {
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const scope = String(req.body?.scope || req.query.scope || 'all');
    const docxBuffer = await generateDocxBuffer(doc, scope);
    appendAudit('document', doc.id, 'export_docx', { scope }, req);
    saveDatabase(db);

    const safeFile = doc.title.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}.docx"`);
    res.send(docxBuffer);
  });

  app.get('/api/documents/:id/export/html', (req, res) => {
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const scope = String(req.query.scope || 'all');
    const html = renderDocumentToSelfContainedHtml(doc, scope);
    appendAudit('document', doc.id, 'export_html', { scope }, req);
    saveDatabase(db);

    if (req.query.download === '1') {
      const safeFile = doc.title.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
      res.setHeader('Content-Disposition', `attachment; filename="${safeFile}.html"`);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // =========================================================================
  // TEMPLATES API
  // =========================================================================
  app.get('/api/templates', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const builtIn = String(req.query.builtIn || '').trim();

    let items = [...db.templates];
    if (search) {
      items = items.filter(
        (t) =>
          t.templateName.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.documentType.toLowerCase().includes(search)
      );
    }
    if (category) {
      items = items.filter((t) => t.categorySlug === category);
    }
    if (builtIn === 'true' || builtIn === '1') {
      items = items.filter((t) => t.isBuiltIn);
    } else if (builtIn === 'false' || builtIn === '0') {
      items = items.filter((t) => !t.isBuiltIn);
    }

    items.sort((a, b) => Number(b.isBuiltIn) - Number(a.isBuiltIn) || Number(b.isDefault) - Number(a.isDefault));
    res.json({ items });
  });

  app.get('/api/templates/:id', (req, res) => {
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    res.json(tpl);
  });

  app.post('/api/templates', (req, res) => {
    const parsed = templateCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'Template validation failed.', details: parsed.error.flatten() });
      return;
    }
    const data = parsed.data;
    const now = new Date().toISOString();
    const categoryNames: Record<string, string> = {
      newsletter: 'Newsletter',
      government: 'Government & Official',
      business: 'Business Correspondence',
      notices: 'Notices & Invitations',
      administrative: 'Administrative',
    };

    if (data.isDefault) {
      db.templates.forEach((t) => {
        t.isDefault = false;
      });
    }

    const tpl: StoredTemplate = {
      id: crypto.randomUUID(),
      slug: `${data.templateName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomBytes(3).toString('hex')}`,
      templateName: data.templateName,
      categorySlug: data.categorySlug,
      categoryName: categoryNames[data.categorySlug] || 'Administrative',
      documentType: data.documentType,
      description: data.description,
      supportedLanguages: data.supportedLanguages,
      layoutStructure: data.layoutStructure,
      defaultContent: data.defaultContent as EditableDocumentContent,
      pageConfiguration: data.pageConfiguration,
      templateVersion: 1,
      isBuiltIn: false,
      isDefault: Boolean(data.isDefault),
      createdAt: now,
      updatedAt: now,
    };

    db.templates.push(tpl);
    appendAudit('template', tpl.id, 'create', { templateName: tpl.templateName }, req);
    saveDatabase(db);
    res.status(201).json(tpl);
  });

  app.post('/api/templates/import', (req, res) => {
    const rawList = Array.isArray(req.body)
      ? req.body
      : Array.isArray(req.body?.templates)
      ? req.body.templates
      : Array.isArray(req.body?.items)
      ? req.body.items
      : [req.body];

    if (!rawList.length) {
      res.status(422).json({ error: 'No templates provided for import.' });
      return;
    }

    const categoryNames: Record<string, string> = {
      newsletter: 'Newsletter',
      government: 'Government & Official',
      business: 'Business Correspondence',
      notices: 'Notices & Invitations',
      administrative: 'Administrative',
    };

    const imported: StoredTemplate[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < rawList.length; i++) {
      const parsed = templateImportItemSchema.safeParse(rawList[i]);
      if (!parsed.success) {
        res.status(422).json({
          error: `Imported template #${i + 1} failed validation.`,
          details: parsed.error.flatten(),
        });
        return;
      }
      const data = parsed.data;
      const resolvedName = (data.templateName || data.name || data.title || '').trim();
      if (!resolvedName) {
        res.status(422).json({ error: `Imported template #${i + 1} is missing a template name.` });
        return;
      }

      const rawPages = data.defaultContent?.pages || data.editableContent?.pages || data.pages;
      if (!Array.isArray(rawPages) || rawPages.length === 0) {
        res.status(422).json({ error: `Imported template "${resolvedName}" must contain at least one page.` });
        return;
      }

      const safeCatSlug = categoryNames[data.categorySlug] ? data.categorySlug : 'administrative';
      const supportedLanguages: LanguageMode[] =
        data.supportedLanguages ||
        (data.languageMode ? [data.languageMode] : ['bilingual', 'hi', 'en']);

      if (data.isDefault) {
        db.templates.forEach((t) => {
          t.isDefault = false;
        });
      }

      const tpl: StoredTemplate = {
        id: crypto.randomUUID(),
        slug: `${resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'template'}-${crypto.randomBytes(3).toString('hex')}`,
        templateName: resolvedName,
        categorySlug: safeCatSlug,
        categoryName: categoryNames[safeCatSlug] || 'Administrative',
        documentType: data.documentType || 'Imported Template',
        description: data.description || 'Imported reusable template.',
        supportedLanguages,
        layoutStructure: data.layoutStructure || {
          gridSnapPx: 8,
          themePrimary: '#5B3B8C',
          themeAccent: '#0F172A',
          headerEnabled: true,
          footerEnabled: true,
        },
        defaultContent: { pages: rawPages } as EditableDocumentContent,
        pageConfiguration: {
          size: data.pageConfiguration?.size || 'A4',
          orientation: data.pageConfiguration?.orientation || 'portrait',
          margins: data.pageConfiguration?.margins || { top: 15, right: 15, bottom: 15, left: 15 },
          showPageNumbers: Boolean(data.pageConfiguration?.showPageNumbers),
        },
        templateVersion: 1,
        isBuiltIn: false,
        isDefault: Boolean(data.isDefault),
        createdAt: now,
        updatedAt: now,
      };

      db.templates.push(tpl);
      imported.push(tpl);
      appendAudit('template', tpl.id, 'import', { templateName: tpl.templateName }, req);
    }

    saveDatabase(db);
    res.status(201).json({ importedCount: imported.length, items: imported });
  });

  app.put('/api/templates/:id', (req, res) => {
    const idx = db.templates.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const current = db.templates[idx];

    // Allow setting a built-in template as default, but block editing structure of built-in templates
    const isOnlySettingDefault =
      current.isBuiltIn &&
      Object.keys(req.body || {}).every((k) => k === 'isDefault') &&
      typeof req.body?.isDefault === 'boolean';

    if (current.isBuiltIn && !isOnlySettingDefault) {
      res.status(403).json({
        error: 'Built-in templates cannot be modified directly. Duplicate or save as a custom template instead.',
      });
      return;
    }

    if (req.body?.isDefault) {
      db.templates.forEach((t) => {
        t.isDefault = false;
      });
    }

    const now = new Date().toISOString();
    const updated: StoredTemplate = isOnlySettingDefault
      ? { ...current, isDefault: Boolean(req.body.isDefault), updatedAt: now }
      : {
          ...current,
          templateName: req.body?.templateName ?? current.templateName,
          categorySlug: req.body?.categorySlug ?? current.categorySlug,
          documentType: req.body?.documentType ?? current.documentType,
          description: req.body?.description ?? current.description,
          supportedLanguages: req.body?.supportedLanguages ?? current.supportedLanguages,
          layoutStructure: req.body?.layoutStructure ?? current.layoutStructure,
          defaultContent: req.body?.defaultContent ?? current.defaultContent,
          pageConfiguration: req.body?.pageConfiguration ?? current.pageConfiguration,
          isDefault: req.body?.isDefault !== undefined ? Boolean(req.body.isDefault) : current.isDefault,
          templateVersion: current.templateVersion + 1,
          updatedAt: now,
        };

    db.templates[idx] = updated;
    appendAudit('template', updated.id, 'update', { templateName: updated.templateName }, req);
    saveDatabase(db);
    res.json(updated);
  });

  app.delete('/api/templates/:id', (req, res) => {
    const idx = db.templates.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    if (db.templates[idx].isBuiltIn) {
      res.status(403).json({ error: 'Built-in templates are protected and cannot be deleted.' });
      return;
    }
    db.templates.splice(idx, 1);
    appendAudit('template', req.params.id, 'delete', {}, req);
    saveDatabase(db);
    res.json({ deleted: true, id: req.params.id });
  });

  app.post('/api/templates/:id/duplicate', (req, res) => {
    const source = db.templates.find((t) => t.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const now = new Date().toISOString();
    const copy: StoredTemplate = {
      ...structuredClone(source),
      id: crypto.randomUUID(),
      slug: `${source.slug}-copy-${crypto.randomBytes(3).toString('hex')}`,
      templateName: `${source.templateName} (Custom Copy)`,
      isBuiltIn: false,
      isDefault: false,
      templateVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    db.templates.push(copy);
    appendAudit('template', copy.id, 'duplicate', { sourceId: source.id }, req);
    saveDatabase(db);
    res.status(201).json(copy);
  });

  app.post('/api/templates/:id/create-document', (req, res) => {
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const now = new Date().toISOString();
    const requestedLang = req.body?.languageMode as LanguageMode | undefined;
    const languageMode: LanguageMode =
      requestedLang && ['hi', 'en', 'bilingual'].includes(requestedLang)
        ? requestedLang
        : tpl.supportedLanguages[0] || 'en';

    let content = structuredClone(tpl.defaultContent);
    if (languageMode === 'hi' && content.pages.length > 1) {
      const hiPages = content.pages.filter((p) => p.language === 'hi');
      if (hiPages.length > 0) content.pages = hiPages;
    } else if (languageMode === 'en' && content.pages.length > 1) {
      const enPages = content.pages.filter((p) => p.language === 'en');
      if (enPages.length > 0) content.pages = enPages;
    }

    const title = String(req.body?.title || '').trim() || `${tpl.templateName} — ${new Date().toLocaleDateString('en-GB')}`;
    const doc: StoredDocument = {
      id: crypto.randomUUID(),
      title,
      templateId: tpl.id,
      templateName: tpl.templateName,
      documentType: tpl.documentType,
      languageMode,
      status: 'draft',
      editableContent: content,
      layoutStructure: structuredClone(tpl.layoutStructure),
      pageConfiguration: structuredClone(tpl.pageConfiguration),
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    db.documents.unshift(doc);
    db.versions.unshift({
      versionId: db.nextVersionSeq++,
      documentId: doc.id,
      versionNumber: 1,
      title: doc.title,
      languageMode: doc.languageMode,
      editableContent: structuredClone(doc.editableContent),
      layoutStructure: structuredClone(doc.layoutStructure),
      pageConfiguration: structuredClone(doc.pageConfiguration),
      changeSummary: `Created from template ${tpl.templateName}`,
      createdAt: now,
    });
    appendAudit('document', doc.id, 'create_from_template', { templateId: tpl.id }, req);
    saveDatabase(db);
    res.status(201).json(doc);
  });

  // =========================================================================
  // ASSETS API (Stored as Base64 strings in DB)
  // =========================================================================
  app.get('/api/assets', (req, res) => {
    const category = String(req.query.category || '').trim();
    const items = category ? db.assets.filter((a) => a.assetCategory === category) : db.assets;
    res.json({ items });
  });

  app.post('/api/assets/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file provided under field "file".' });
      return;
    }

    const detectedMime = detectMagicMime(req.file.buffer, req.file.mimetype, req.file.originalname);
    if (!detectedMime || !ALLOWED_MIME[detectedMime]) {
      res.status(415).json({ error: 'Unsupported file format. Upload PNG, JPEG, WebP, safe SVG, or TTF/OTF/WOFF/WOFF2 fonts.' });
      return;
    }

    const ext = ALLOWED_MIME[detectedMime];
    if (ext === 'svg') {
      const svgText = req.file.buffer.toString('utf-8');
      if (/<(script|foreignObject|iframe)\b/i.test(svgText) || /\son\w+\s*=/i.test(svgText)) {
        res.status(422).json({ error: 'SVG contains active script/event content and was rejected.' });
        return;
      }
    }

    const validCats = ['logo', 'letterhead', 'photo', 'illustration', 'signature', 'seal', 'font'] as const;
    const isFontFile = detectedMime.startsWith('font/');
    const rawCat = String(req.body?.category || (isFontFile ? 'font' : 'logo'));
    const assetCategory = isFontFile
      ? 'font'
      : (validCats as readonly string[]).includes(rawCat)
      ? (rawCat as StoredAsset['assetCategory'])
      : 'logo';

    const assetId = crypto.randomUUID();
    const origBase = path.basename(req.file.originalname).slice(0, 255);
    const storedFileName = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
    const base64Content = req.file.buffer.toString('base64');
    const dataUrl = `data:${detectedMime};base64,${base64Content}`;
    const rawFamilyInput = typeof req.body?.fontFamily === 'string' ? req.body.fontFamily : '';
    const fontFamilyName = isFontFile
      ? (rawFamilyInput || origBase.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' '))
          .replace(/['"`\\<>]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 64) || 'Custom Font'
      : undefined;

    const asset: StoredAsset = {
      id: assetId,
      originalName: origBase,
      storedFileName,
      mimeType: detectedMime,
      fileExtension: ext,
      fileSizeBytes: req.file.size,
      assetCategory,
      ...(fontFamilyName ? { fontFamilyName } : {}),
      widthPx: null,
      heightPx: null,
      sha256Hash: crypto.createHash('sha256').update(req.file.buffer).digest('hex'),
      base64Content,
      dataUrl,
      url: `/api/assets/${assetId}/file`,
      createdAt: new Date().toISOString(),
    };

    db.assets.unshift(asset);
    appendAudit('asset', asset.id, 'upload', { originalName: asset.originalName, assetCategory, storage: 'db_base64' }, req);
    saveDatabase(db);
    res.status(201).json(asset);
  });

  app.get('/api/assets/:id/file', (req, res) => {
    const asset = db.assets.find((a) => a.id === req.params.id);
    if (!asset || !asset.base64Content) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    const buf = Buffer.from(asset.base64Content, 'base64');
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  });

  app.delete('/api/assets/:id', (req, res) => {
    const idx = db.assets.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    db.assets.splice(idx, 1);
    appendAudit('asset', req.params.id, 'delete', {}, req);
    saveDatabase(db);
    res.json({ deleted: true, id: req.params.id });
  });

  // =========================================================================
  // SETTINGS & AUDIT LOGS API
  // =========================================================================
  app.get('/api/settings', (_req, res) => {
    res.json({ ...db.settings, auditLogs: db.auditLogs.slice(0, 25) });
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body || {};
    db.settings = {
      ...db.settings,
      organizationName: typeof body.organizationName === 'string' ? body.organizationName.slice(0, 200) : db.settings.organizationName,
      organizationNameHi: typeof body.organizationNameHi === 'string' ? body.organizationNameHi.slice(0, 200) : db.settings.organizationNameHi,
      phone: typeof body.phone === 'string' ? body.phone.slice(0, 40) : db.settings.phone,
      email: typeof body.email === 'string' ? body.email.slice(0, 120) : db.settings.email,
      defaultLanguageMode: ['hi', 'en', 'bilingual'].includes(body.defaultLanguageMode)
        ? body.defaultLanguageMode
        : db.settings.defaultLanguageMode,
      defaultPageSize: ['A4', 'Letter', 'Legal'].includes(body.defaultPageSize)
        ? body.defaultPageSize
        : db.settings.defaultPageSize,
      autosaveIntervalMs: typeof body.autosaveIntervalMs === 'number' ? Math.max(800, Math.min(30000, body.autosaveIntervalMs)) : db.settings.autosaveIntervalMs,
      pdfDpi: typeof body.pdfDpi === 'number' ? Math.max(96, Math.min(600, body.pdfDpi)) : db.settings.pdfDpi,
      enableAuditLogging: typeof body.enableAuditLogging === 'boolean' ? body.enableAuditLogging : db.settings.enableAuditLogging,
      customGradientPresets: Array.isArray(body.customGradientPresets)
        ? body.customGradientPresets.slice(0, 40)
        : db.settings.customGradientPresets || [],
      updatedAt: new Date().toISOString(),
    };
    appendAudit('settings', 'portal_settings', 'update', {}, req);
    saveDatabase(db);
    res.json({ ...db.settings, auditLogs: db.auditLogs.slice(0, 25) });
  });

  const apiOnly = process.env.API_ONLY === 'true';

  if (apiOnly) {
    app.get('/', (_req, res) => {
      res.json({
        service: 'patrika-portal-node-api',
        status: 'ok',
        apiPrefix: '/api',
        health: '/api/health',
      });
    });
    app.use((_req, res) => {
      res.status(404).json({ error: 'Endpoint not found.' });
    });
  } else if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Patrika Studio ${apiOnly ? 'API ' : ''}running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
