import React, { useRef, useState } from 'react';
import { X, Printer, Download, FileText, Globe } from 'lucide-react';
import { toJpeg } from 'html-to-image';
import { documentsApi } from '../../api/client';
import { DocumentPageRenderer } from '../renderer/DocumentPageRenderer';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function getPdfExportErrorMessage(error) {
  if (error?.response?.status === 413) {
    return 'PDF export is too large. Try exporting fewer pages or reducing image content.';
  }

  const responseData = error?.response?.data;
  if (responseData instanceof Blob) {
    const responseText = await responseData.text();
    if (responseText) {
      try {
        const body = JSON.parse(responseText);
        if (typeof body.error === 'string') return body.error;
      } catch {
        if (responseText.includes('too large') || responseText.includes('entity.too.large')) {
          return 'PDF export is too large. Try exporting fewer pages or reducing image content.';
        }
      }
    }
  }

  if (typeof error === 'string' && error.trim()) return error;
  if (typeof error?.message === 'string' && error.message.trim()) return error.message;
  if (error instanceof Event) return 'A document element could not be rendered for PDF export.';
  if (typeof error?.name === 'string' && error.name.trim()) return `${error.name}: PDF export failed.`;
  return 'PDF export failed. Please try again.';
}

export default function PreviewAndExportModal({ open, doc, initialMode = 'preview', onClose }) {
  const [scope, setScope] = useState('all'); // 'all' | 'hi' | 'en'
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  const pageNodeRefs = useRef([]);

  if (!open || !doc) return null;

  const allPages = doc.editableContent?.pages || [];
  const filteredPages =
    scope === 'hi' || scope === 'en'
      ? allPages.filter((p) => p.language === scope)
      : allPages;
  const pagesToShow = filteredPages.length > 0 ? filteredPages : allPages;

  const handleExportPdf = async () => {
    setExporting('pdf');
    setExportError('');
    try {
      const renderedPages = [];
      for (let i = 0; i < pagesToShow.length; i++) {
        const node = pageNodeRefs.current[i];
        if (node) {
          const dataUrl = await toJpeg(node, {
            pixelRatio: 1.25,
            quality: 0.8,
            backgroundColor: pagesToShow[i].backgroundColor || '#FFFFFF',
          });
          renderedPages.push(dataUrl);
        }
      }
      const blob = await documentsApi.exportPdf(doc.id, { scope, renderedPages });
      triggerDownload(blob, `${doc.title || 'document'}.pdf`);
    } catch (error) {
      console.error('PDF export failed:', error);
      setExportError(await getPdfExportErrorMessage(error));
    } finally {
      setExporting('');
    }
  };

  const handleExportDocx = async () => {
    setExporting('docx');
    try {
      const blob = await documentsApi.exportDocx(doc.id, { scope });
      triggerDownload(blob, `${doc.title || 'document'}.docx`);
    } finally {
      setExporting('');
    }
  };

  const handleExportHtml = async () => {
    setExporting('html');
    try {
      const blob = await documentsApi.exportHtml(doc.id, scope, true);
      triggerDownload(blob, `${doc.title || 'document'}.html`);
    } finally {
      setExporting('');
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 no-print"
        role="dialog"
        aria-modal="true"
      >
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 m-0">
                {initialMode === 'export' ? 'Export & Print Document' : 'Real-Time Document Preview'}
              </h3>
              <div className="text-xs text-slate-500 mt-0.5">
                {doc.title} · {pagesToShow.length} {pagesToShow.length === 1 ? 'Page' : 'Pages'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {[
                  { id: 'all', label: 'Complete Document' },
                  { id: 'hi', label: 'Hindi Only' },
                  { id: 'en', label: 'English Only' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border-0 ${
                      scope === opt.id ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs"
              >
                <Printer size={13} />
                <span>Print</span>
              </button>

              <button
                type="button"
                disabled={exporting !== ''}
                onClick={handleExportPdf}
                className="btn btn-sm text-white d-flex align-items-center gap-1.5 text-xs"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
              >
                <Download size={13} />
                <span>{exporting === 'pdf' ? 'Generating PDF...' : 'Export PDF'}</span>
              </button>

              <button
                type="button"
                disabled={exporting !== ''}
                onClick={handleExportDocx}
                className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1.5 text-xs"
              >
                <FileText size={13} />
                <span>{exporting === 'docx' ? 'Generating DOCX...' : 'Export DOCX'}</span>
              </button>

              <button
                type="button"
                disabled={exporting !== ''}
                onClick={handleExportHtml}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs"
              >
                <Globe size={13} />
                <span>HTML</span>
              </button>

              {exportError && (
                <p className="w-full m-0 text-sm text-red-600" role="alert">
                  {exportError}
                </p>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded text-slate-500 hover:bg-slate-100 bg-transparent border-0"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-200 p-6 flex flex-col items-center gap-6">
            {pagesToShow.map((p, idx) => (
              <div key={p.id || idx} className="bg-white shadow-lg">
                <DocumentPageRenderer
                  page={p}
                  pageConfiguration={doc.pageConfiguration}
                  scale={0.85}
                  showPageNumberOverlay
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hidden full-resolution 1:1 DOM pages for crisp PDF capture AND Print output */}
      <div
        className="print-only-container"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: 0,
          pointerEvents: 'none',
        }}
      >
        {pagesToShow.map((p, idx) => (
          <div key={`full-${p.id || idx}`} className="print-page-sheet">
            <DocumentPageRenderer
              page={p}
              pageConfiguration={doc.pageConfiguration}
              scale={1}
              showPageNumberOverlay
              pageRef={(el) => {
                pageNodeRefs.current[idx] = el;
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
