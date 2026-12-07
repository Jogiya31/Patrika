import React, { useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { DocumentPageRenderer } from '../renderer/DocumentPageRenderer';

export default function TemplatePreviewModal({ template, onClose, onUseTemplate }) {
  const [pageIdx, setPageIdx] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState(
    template?.supportedLanguages?.[0] || 'bilingual'
  );
  const [customTitle, setCustomTitle] = useState('');

  if (!template) return null;

  const pages = template.defaultContent?.pages || [];
  const activePage = pages[pageIdx] || pages[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 m-0 truncate">
              {template.templateName}
            </h3>
            <div className="text-xs text-slate-500 mt-0.5">
              {template.categoryName} · {template.documentType} · {pages.length}{' '}
              {pages.length === 1 ? 'Page' : 'Pages'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 bg-transparent border-0"
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Real-time rendered page preview */}
          <div className="lg:col-span-8 bg-slate-100 overflow-auto p-5 flex flex-col items-center">
            {pages.length > 1 && (
              <div className="flex items-center gap-2 mb-4 bg-white p-1 rounded-lg border border-slate-200">
                {pages.map((p, i) => (
                  <button
                    key={p.id || i}
                    type="button"
                    onClick={() => setPageIdx(i)}
                    className={`px-3 py-1 text-xs font-medium rounded border-0 transition-colors ${
                      i === pageIdx
                        ? 'bg-[#5B3B8C] text-white'
                        : 'bg-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label || `Page ${p.pageNumber}`}
                  </button>
                ))}
              </div>
            )}

            {activePage && (
              <div className="bg-white shadow-md">
                <DocumentPageRenderer
                  page={activePage}
                  pageConfiguration={template.pageConfiguration}
                  scale={0.62}
                />
              </div>
            )}
          </div>

          {/* Right: Configuration & Instantiate */}
          <div className="lg:col-span-4 p-5 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-between bg-white overflow-y-auto">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Description</div>
                <p className="text-sm text-slate-700 leading-relaxed m-0">{template.description}</p>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Page Configuration</div>
                <div className="text-xs text-slate-700 font-mono-tabular">
                  {template.pageConfiguration?.size || 'A4'} ·{' '}
                  {template.pageConfiguration?.orientation || 'portrait'} ·{' '}
                  {template.isBuiltIn ? 'Built-in Template' : 'Custom Saved Template'}
                </div>
              </div>

              <div>
                <label className="form-label text-xs font-semibold text-slate-700">
                  Document Title (optional)
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder={`${template.templateName} — Draft`}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label text-xs font-semibold text-slate-700">
                  Initial Language Mode
                </label>
                <select
                  className="form-select form-select-sm"
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                >
                  <option value="bilingual">Hindi + English (Bilingual)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button type="button" onClick={onClose} className="btn btn-sm btn-outline-secondary">
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  onUseTemplate(template, {
                    title: customTitle.trim(),
                    languageMode: selectedLanguage,
                  })
                }
                className="btn btn-sm text-white d-flex align-items-center gap-1.5 px-3"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
              >
                <span>Use Template</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
