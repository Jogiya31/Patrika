import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FilePlus2, ArrowRight, Upload } from 'lucide-react';
import { fetchTemplates } from '../store/templatesSlice';
import { documentsApi, templatesApi } from '../api/client';
import ImportTemplateModal from '../components/templates/ImportTemplateModal';

export default function CreateDocumentPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items: templates, loading: templatesLoading } = useSelector((s) => s.templates);

  const [mode, setMode] = useState('blank'); // 'template' | 'blank'
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [languageMode, setLanguageMode] = useState('bilingual');
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [submitting, setSubmitting] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => {
    dispatch(fetchTemplates());
  }, [dispatch]);

  useEffect(() => {
    if (templates.length > 0 && !selectedTemplateId) {
      const def = templates.find((t) => t.isDefault) || templates[0];
      setSelectedTemplateId(def.id);
      setMode('template');
    } else if (!templatesLoading && templates.length === 0) {
      setSelectedTemplateId('');
      setMode('blank');
    }
  }, [templates, templatesLoading, selectedTemplateId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'template' && selectedTemplateId) {
        const doc = await templatesApi.createDocument(selectedTemplateId, {
          title: title.trim(),
          languageMode,
        });
        navigate(`/editor/${doc.id}`);
      } else {
        const pages =
          languageMode === 'bilingual'
            ? [
                {
                  id: 'page-hi-1',
                  pageNumber: 1,
                  language: 'hi',
                  label: 'Page 1 · Hindi (हिन्दी)',
                  backgroundColor: '#FFFFFF',
                  elements: [],
                },
                {
                  id: 'page-en-2',
                  pageNumber: 2,
                  language: 'en',
                  label: 'Page 2 · English',
                  backgroundColor: '#FFFFFF',
                  elements: [],
                },
              ]
            : [
                {
                  id: `page-${languageMode}-1`,
                  pageNumber: 1,
                  language: languageMode,
                  label: languageMode === 'hi' ? 'Page 1 · Hindi (हिन्दी)' : 'Page 1 · English',
                  backgroundColor: '#FFFFFF',
                  elements: [],
                },
              ];

        const doc = await documentsApi.create({
          title: title.trim() || 'Untitled Document',
          templateId: null,
          documentType: 'Custom Document',
          languageMode,
          status: 'draft',
          editableContent: { pages },
          layoutStructure: { gridSnapPx: 8, themePrimary: '#5B3B8C', themeAccent: '#0F172A' },
          pageConfiguration: {
            size: pageSize,
            orientation,
            margins: { top: 15, right: 15, bottom: 15, left: 15 },
            showPageNumbers: false,
          },
        });
        navigate(`/editor/${doc.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">Create New Document</h1>
        <p className="text-sm text-slate-600 mt-1 mb-0">
          Start from an institutional template or build a custom layout from scratch.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="portal-card p-6 space-y-5">
        <div>
          <label className="form-label text-xs font-semibold text-slate-700">Creation Mode</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('template')}
              className={`p-3.5 text-left rounded-lg border transition-colors ${
                mode === 'template'
                  ? 'border-[#5B3B8C] bg-[#F3EFFA]/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-sm font-semibold text-slate-900">From Template</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Load full layout, logos, typography, and bilingual structure.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMode('blank')}
              className={`p-3.5 text-left rounded-lg border transition-colors ${
                mode === 'blank'
                  ? 'border-[#5B3B8C] bg-[#F3EFFA]/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-sm font-semibold text-slate-900">Blank Canvas</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Start from an empty page with custom dimensions and elements.
              </div>
            </button>
          </div>
        </div>

        <div>
          <label className="form-label text-xs font-semibold text-slate-700">Document Title</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g., DAID Quarterly Newsletter Q2 2026"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {mode === 'template' ? (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="form-label text-xs font-semibold text-slate-700 m-0">Select Template</label>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="btn btn-sm btn-outline-secondary py-1 px-2 text-xs d-inline-flex align-items-center gap-1"
              >
                <Upload size={12} />
                <span>Import Template</span>
              </button>
            </div>
            {templates.length === 0 ? (
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-600">
                No templates are currently saved.{' '}
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="text-[#5B3B8C] font-semibold underline bg-transparent border-0 p-0"
                >
                  Import a template
                </button>
                , create one in{' '}
                <button
                  type="button"
                  onClick={() => navigate('/saved-templates')}
                  className="text-[#5B3B8C] font-semibold underline bg-transparent border-0 p-0"
                >
                  Saved Templates
                </button>{' '}
                or switch to <strong>Blank Canvas</strong>.
              </div>
            ) : (
              <select
                className="form-select"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.templateName} ({t.categoryName}){t.isDefault ? ' — Default' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="form-label text-xs font-semibold text-slate-700">Page Size</label>
              <select
                className="form-select"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">Letter (8.5 × 11 in)</option>
                <option value="Legal">Legal (8.5 × 14 in)</option>
              </select>
            </div>
            <div>
              <label className="form-label text-xs font-semibold text-slate-700">Orientation</label>
              <select
                className="form-select"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="form-label text-xs font-semibold text-slate-700">Language Mode</label>
          <select
            className="form-select"
            value={languageMode}
            onChange={(e) => setLanguageMode(e.target.value)}
          >
            <option value="bilingual">Hindi + English (Bilingual)</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="en">English</option>
          </select>
        </div>

        <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="btn btn-outline-secondary"
          >
            Browse Template Gallery
          </button>
          <button
            type="submit"
            disabled={submitting || (mode === 'template' && !selectedTemplateId)}
            className="btn text-white d-flex align-items-center gap-2 px-4"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <FilePlus2 size={16} />
            <span>{submitting ? 'Creating...' : 'Create & Open Editor'}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </form>

      <ImportTemplateModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={(res) => {
          setShowImportModal(false);
          const first = res?.items?.[0];
          if (first?.id) {
            setMode('template');
            setSelectedTemplateId(first.id);
          }
        }}
      />
    </div>
  );
}
