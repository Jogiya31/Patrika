import React, { useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  X,
  Upload,
  FileJson,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { importTemplates } from '../../store/templatesSlice';
import { assetsApi } from '../../api/client';
import { DocumentPageRenderer } from '../renderer/DocumentPageRenderer';
import {
  TEMPLATE_CATEGORIES,
  parseJsonTemplatePayload,
  convertHtmlOrTextToTemplate,
  convertImageToTemplate,
  deriveNameFromFileName,
} from '../../shared/templateImportHelpers';

const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    templateName: 'Bilingual Office Memorandum',
    categorySlug: 'government',
    documentType: 'Office Memorandum',
    description: 'Clean bilingual Hindi-English office memorandum with header band and signatory block.',
    supportedLanguages: ['bilingual', 'hi', 'en'],
    pageConfiguration: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      showPageNumbers: false,
    },
    defaultContent: {
      pages: [
        {
          id: 'om-page-1',
          pageNumber: 1,
          language: 'bilingual',
          label: 'Page 1 · Bilingual',
          backgroundColor: '#FFFFFF',
          elements: [
            {
              id: 'om-header-band',
              type: 'shape',
              shapeKind: 'rectangle',
              semanticRole: 'decorative',
              x: 0,
              y: 0,
              w: 794,
              h: 88,
              zIndex: 1,
              style: { backgroundColor: '#5B3B8C' },
            },
            {
              id: 'om-header-title',
              type: 'text',
              semanticRole: 'header',
              x: 48,
              y: 22,
              w: 698,
              h: 48,
              zIndex: 2,
              text: 'कार्यालय ज्ञापन / OFFICE MEMORANDUM',
              html: '<div style="font-weight:700;letter-spacing:0.4px;">कार्यालय ज्ञापन / OFFICE MEMORANDUM</div>',
              style: {
                fontFamily: "'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
                fontSize: 20,
                fontWeight: '700',
                color: '#FFFFFF',
                textAlign: 'center',
              },
            },
            {
              id: 'om-body',
              type: 'text',
              semanticRole: 'body',
              x: 56,
              y: 128,
              w: 682,
              h: 760,
              zIndex: 3,
              text: 'Reference and office memorandum content.',
              html: '<p style="margin:0 0 12px 0;"><strong>F. No. / सं.:</strong> HQ/2026/014 &nbsp;&nbsp;&nbsp; <strong>Date / दिनांक:</strong> ____________</p><p style="margin:0 0 12px 0;"><strong>Subject / विषय:</strong> Implementation of Bilingual Correspondence Guidelines</p><p style="margin:0;">Enter the bilingual office memorandum text here. All sections, shapes, and typography are fully editable inside Patrika Studio.</p>',
              style: {
                fontFamily: "'DM Sans', 'Noto Sans Devanagari', sans-serif",
                fontSize: 13.5,
                color: '#1E293B',
                lineHeight: 1.65,
              },
            },
          ],
        },
      ],
    },
  },
  null,
  2
);

export default function ImportTemplateModal({ open, onClose, onImported }) {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);

  const [sourceTab, setSourceTab] = useState('json'); // 'json' | 'text' | 'image'
  const [jsonText, setJsonText] = useState('');
  const [textContent, setTextContent] = useState('');
  const [imageSrc, setImageSrc] = useState('');
  const [imagePlacement, setImagePlacement] = useState('letterhead');
  const [sourceFileName, setSourceFileName] = useState('');

  const [templateName, setTemplateName] = useState('');
  const [categorySlug, setCategorySlug] = useState('administrative');
  const [description, setDescription] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const parsedResult = useMemo(() => {
    try {
      if (sourceTab === 'json') {
        if (!jsonText.trim()) return { items: [], isBatch: false, error: '' };
        const res = parseJsonTemplatePayload(jsonText, {
          templateName: templateName.trim() || undefined,
          categorySlug,
          description: description.trim() || undefined,
          isDefault: setAsDefault,
        });
        return { ...res, error: '' };
      }

      if (sourceTab === 'text') {
        if (!textContent.trim()) return { items: [], isBatch: false, error: '' };
        const items = convertHtmlOrTextToTemplate({
          content: textContent,
          fileName: sourceFileName,
          templateName,
          categorySlug,
          description,
          isDefault: setAsDefault,
        });
        return { items, isBatch: false, error: '' };
      }

      if (sourceTab === 'image') {
        if (!imageSrc) return { items: [], isBatch: false, error: '' };
        const items = convertImageToTemplate({
          src: imageSrc,
          fileName: sourceFileName,
          templateName,
          categorySlug,
          description,
          placement: imagePlacement,
          isDefault: setAsDefault,
        });
        return { items, isBatch: false, error: '' };
      }

      return { items: [], isBatch: false, error: '' };
    } catch (err) {
      return { items: [], isBatch: false, error: err?.message || 'Unable to parse input.' };
    }
  }, [
    sourceTab,
    jsonText,
    textContent,
    imageSrc,
    imagePlacement,
    sourceFileName,
    templateName,
    categorySlug,
    description,
    setAsDefault,
  ]);

  if (!open) return null;

  const resetForm = () => {
    setJsonText('');
    setTextContent('');
    setImageSrc('');
    setSourceFileName('');
    setTemplateName('');
    setCategorySlug('administrative');
    setDescription('');
    setSetAsDefault(false);
    setError('');
  };

  const handleClose = () => {
    setError('');
    onClose?.();
  };

  const handleFilePicked = async (file) => {
    if (!file) return;
    setError('');
    setSourceFileName(file.name);
    const ext = (file.name.split('.').pop() || '').toLowerCase();

    if (sourceTab === 'json' || ext === 'json') {
      setSourceTab('json');
      const text = await file.text();
      setJsonText(text);
      try {
        const check = parseJsonTemplatePayload(text);
        if (!check.isBatch && check.items[0]) {
          setTemplateName(check.items[0].templateName);
          setCategorySlug(check.items[0].categorySlug);
          setDescription(check.items[0].description);
        }
      } catch {
        // validation surfaced in parsedResult
      }
      return;
    }

    if (sourceTab === 'text' || ['html', 'htm', 'txt', 'md'].includes(ext)) {
      setSourceTab('text');
      const text = await file.text();
      setTextContent(text);
      if (!templateName.trim()) {
        setTemplateName(deriveNameFromFileName(file.name));
      }
      return;
    }

    if (sourceTab === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext)) {
      setSourceTab('image');
      setUploadingImage(true);
      try {
        const asset = await assetsApi.upload(file, 'letterhead');
        setImageSrc(asset.dataUrl || asset.url);
        if (!templateName.trim()) {
          setTemplateName(deriveNameFromFileName(file.name));
        }
      } catch (err) {
        setError(err?.response?.data?.error || 'Could not process the selected image file.');
      } finally {
        setUploadingImage(false);
      }
      return;
    }

    setError(`Unsupported file extension ".${ext}". Choose JSON, HTML/TXT/MD, or PNG/JPG/WebP/SVG.`);
  };

  const handleImportSubmit = async () => {
    setError('');
    if (parsedResult.error) {
      setError(parsedResult.error);
      return;
    }
    if (!parsedResult.items.length) {
      setError('Provide valid template data before importing.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await dispatch(
        importTemplates(
          parsedResult.items.length === 1
            ? parsedResult.items[0]
            : { templates: parsedResult.items }
        )
      ).unwrap();
      resetForm();
      onImported?.(result);
    } catch (err) {
      setError(typeof err === 'string' ? err : err?.message || 'Template import failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewTemplate = parsedResult.items[0] || null;
  const previewPage = previewTemplate?.defaultContent?.pages?.[0] || null;
  const acceptAttr =
    sourceTab === 'json'
      ? '.json,application/json'
      : sourceTab === 'text'
      ? '.html,.htm,.txt,.md,text/html,text/plain'
      : '.png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 m-0">Import Template</h3>
            <div className="text-xs text-slate-500 mt-0.5">
              Import a Patrika JSON template (single or batch), convert an HTML/Text letter, or build from a scanned letterhead image.
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 bg-transparent border-0"
            aria-label="Close import modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Source Input & Metadata */}
          <div className="lg:col-span-7 p-5 overflow-y-auto space-y-4 border-b lg:border-b-0 lg:border-r border-slate-200">
            {/* Source Mode Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setSourceTab('json');
                  setError('');
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-md border-0 d-flex align-items-center justify-content-center gap-1.5 transition-colors ${
                  sourceTab === 'json'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileJson size={14} />
                <span>Template JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceTab('text');
                  setError('');
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-md border-0 d-flex align-items-center justify-content-center gap-1.5 transition-colors ${
                  sourceTab === 'text'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText size={14} />
                <span>HTML / Text</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceTab('image');
                  setError('');
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-md border-0 d-flex align-items-center justify-content-center gap-1.5 transition-colors ${
                  sourceTab === 'image'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <ImageIcon size={14} />
                <span>Image / Letterhead</span>
              </button>
            </div>

            {/* File Dropzone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFilePicked(file);
              }}
              className="border border-dashed border-slate-300 rounded-lg p-3.5 bg-slate-50/70 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">
                  {sourceFileName
                    ? `Selected: ${sourceFileName}`
                    : sourceTab === 'json'
                    ? 'Drop a .json template file here or browse'
                    : sourceTab === 'text'
                    ? 'Drop an .html, .txt, or .md file here or browse'
                    : 'Drop a letterhead PNG, JPG, WebP, or SVG here'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {sourceTab === 'json'
                    ? 'Supports single Patrika template JSON, exported documents, or batch arrays.'
                    : sourceTab === 'text'
                    ? 'Sanitizes HTML and detects Hindi/English typography automatically.'
                    : 'Stores asset in Base64 database storage and builds an editable page.'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={acceptAttr}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFilePicked(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs bg-white"
                >
                  <Upload size={13} />
                  <span>{uploadingImage ? 'Uploading...' : 'Choose File'}</span>
                </button>
              </div>
            </div>

            {/* Tab-specific Input */}
            {sourceTab === 'json' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="form-label text-xs font-semibold text-slate-700 m-0">
                    Template JSON Payload
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonText(SAMPLE_JSON_TEMPLATE);
                      setTemplateName('Bilingual Office Memorandum');
                      setCategorySlug('government');
                      setDescription(
                        'Clean bilingual Hindi-English office memorandum with header band and signatory block.'
                      );
                      setError('');
                    }}
                    className="text-xs font-medium text-[#5B3B8C] hover:underline bg-transparent border-0 p-0"
                  >
                    Load Sample JSON
                  </button>
                </div>
                <textarea
                  className="form-control font-monospace text-xs"
                  rows={7}
                  placeholder='{"templateName": "...", "defaultContent": {"pages": [...]}}'
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                />
              </div>
            )}

            {sourceTab === 'text' && (
              <div>
                <label className="form-label text-xs font-semibold text-slate-700 mb-1">
                  Paste HTML or Plain Text / Hindi-English Letter
                </label>
                <textarea
                  className="form-control text-xs"
                  rows={7}
                  placeholder="Paste HTML markup or plain text content..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                />
              </div>
            )}

            {sourceTab === 'image' && (
              <div className="space-y-3">
                <div>
                  <label className="form-label text-xs font-semibold text-slate-700 mb-1.5">
                    Image Layout Mode
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setImagePlacement('letterhead')}
                      className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                        imagePlacement === 'letterhead'
                          ? 'border-[#5B3B8C] bg-[#F3EFFA]/60 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">Top Banner + Editable Text</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Places image as header banner with a clean editable text area below.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImagePlacement('background')}
                      className={`p-2.5 text-left rounded-lg border text-xs transition-colors ${
                        imagePlacement === 'background'
                          ? 'border-[#5B3B8C] bg-[#F3EFFA]/60 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">Full-Page Background + Overlay</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Fits image across A4 canvas with editable text blocks overlaid on top.
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Metadata Overrides (hidden if batch JSON has >1 items) */}
            {!parsedResult.isBatch && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="form-label text-xs font-semibold text-slate-700 mb-1">
                    Template Name {sourceTab === 'json' ? '(optional override)' : ''}
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g., Ministry Circular Template"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                  >
                    {TEMPLATE_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="form-label text-xs font-semibold text-slate-700 mb-1">
                    Description {sourceTab === 'json' ? '(optional override)' : ''}
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Brief summary of when to use this template..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setAsDefault}
                      onChange={(e) => setSetAsDefault(e.target.checked)}
                    />
                    <span>Set imported template as the portal default</span>
                  </label>
                </div>
              </div>
            )}

            {/* Error or Parsed Status */}
            {(error || parsedResult.error) && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error || parsedResult.error}</span>
              </div>
            )}

            {!error && !parsedResult.error && parsedResult.items.length > 0 && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-700" />
                <span>
                  {parsedResult.isBatch
                    ? `Ready to import ${parsedResult.items.length} templates.`
                    : `Ready to import "${parsedResult.items[0].templateName}" (${parsedResult.items[0].defaultContent.pages.length} page${
                        parsedResult.items[0].defaultContent.pages.length === 1 ? '' : 's'
                      }).`}
                </span>
              </div>
            )}
          </div>

          {/* Right: Live Page Preview */}
          <div className="lg:col-span-5 bg-slate-100 p-4 overflow-auto flex flex-col items-center justify-center">
            {previewPage ? (
              <div className="space-y-2 flex flex-col items-center">
                <div className="bg-white shadow-md">
                  <DocumentPageRenderer
                    page={previewPage}
                    pageConfiguration={previewTemplate.pageConfiguration}
                    scale={0.35}
                  />
                </div>
              </div>
            ) : (
              <div className="text-center max-w-xs space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">Live Template Preview</div>
                <p className="text-xs text-slate-500 m-0">
                  Upload or paste a JSON template, HTML/Text correspondence, or scanned letterhead image to preview Page 1 before importing.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-end gap-2 bg-white">
          <button
            type="button"
            onClick={handleClose}
            className="btn btn-sm btn-outline-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || uploadingImage || parsedResult.items.length === 0 || Boolean(parsedResult.error)}
            onClick={handleImportSubmit}
            className="btn btn-sm text-white d-flex align-items-center gap-1.5 px-3"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <Upload size={13} />
            <span>
              {submitting
                ? 'Importing...'
                : parsedResult.items.length > 1
                ? `Import ${parsedResult.items.length} Templates`
                : 'Import Template'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
