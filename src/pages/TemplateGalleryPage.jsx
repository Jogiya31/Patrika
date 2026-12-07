import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Eye, Copy, Search, Star, Upload, Download } from 'lucide-react';
import { fetchTemplates, duplicateTemplate, updateTemplate } from '../store/templatesSlice';
import { templatesApi } from '../api/client';
import { DocumentPageRenderer } from '../components/renderer/DocumentPageRenderer';
import TemplatePreviewModal from '../components/templates/TemplatePreviewModal';
import ImportTemplateModal from '../components/templates/ImportTemplateModal';
import { exportTemplateAsJson } from '../shared/templateImportHelpers';

const CATEGORIES = [
  { slug: '', label: 'All Categories' },
  { slug: 'newsletter', label: 'Newsletter' },
  { slug: 'government', label: 'Government & Official' },
  { slug: 'business', label: 'Business Correspondence' },
  { slug: 'notices', label: 'Notices & Invitations' },
  { slug: 'administrative', label: 'Administrative' },
];

export default function TemplateGalleryPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, loading } = useSelector((s) => s.templates);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [previewTpl, setPreviewTpl] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    dispatch(fetchTemplates({ search, category }));
  }, [dispatch, search, category]);

  const handleUseTemplate = async (template, opts = {}) => {
    const doc = await templatesApi.createDocument(template.id, opts);
    setPreviewTpl(null);
    navigate(`/editor/${doc.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">Template Gallery</h1>
          <p className="text-sm text-slate-600 mt-1 mb-0">
            Browse reusable official correspondence and bilingual newsletter templates. Preview live layouts or import templates before creating a document.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowImportModal(true)}
          className="btn btn-sm text-white d-flex align-items-center gap-1.5 px-3 py-2 shrink-0"
          style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
        >
          <Upload size={15} />
          <span>Import Template</span>
        </button>
      </div>

      {notice && (
        <div className="alert alert-success py-2 px-3 text-sm d-flex justify-content-between align-items-center mb-0">
          <span>{notice}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setNotice('')} />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {CATEGORIES.map((c) => (
            <button
              key={c.slug || 'all'}
              type="button"
              onClick={() => setCategory(c.slug)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border-0 transition-colors whitespace-nowrap ${
                category === c.slug
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="position-relative" style={{ minWidth: '230px' }}>
          <Search
            size={14}
            className="text-slate-400 position-absolute"
            style={{ left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="search"
            className="form-control form-control-sm ps-4"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="portal-card h-80 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="portal-card p-10 text-center space-y-3">
          <div className="text-sm font-medium text-slate-800">
            {search || category ? 'No templates matched your search criteria.' : 'No templates available yet.'}
          </div>
          <p className="text-xs text-slate-500 m-0">
            Create a reusable custom template or start designing a document on a blank canvas.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="btn btn-sm text-white d-flex align-items-center gap-1.5 text-xs"
              style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
            >
              <Upload size={13} />
              <span>Import Template</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/saved-templates')}
              className="btn btn-sm btn-outline-secondary text-xs"
            >
              Create Custom Template
            </button>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="btn btn-sm btn-outline-secondary text-xs"
            >
              Create Blank Document
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((tpl) => {
            const firstPage = tpl.defaultContent?.pages?.[0];
            return (
              <div key={tpl.id} className="portal-card overflow-hidden flex flex-col">
                <div className="bg-slate-100 border-b border-slate-200 p-4 flex justify-center h-56 overflow-hidden">
                  {firstPage && (
                    <div className="bg-white shadow-sm">
                      <DocumentPageRenderer
                        page={firstPage}
                        pageConfiguration={tpl.pageConfiguration}
                        scale={0.22}
                      />
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-slate-900 m-0">
                        {tpl.templateName}
                      </h2>
                      <button
                        type="button"
                        title={tpl.isDefault ? 'Default template' : 'Set as default template'}
                        onClick={async () => {
                          await dispatch(updateTemplate({ id: tpl.id, payload: { isDefault: true } }));
                          setNotice(`"${tpl.templateName}" set as default template.`);
                        }}
                        className="bg-transparent border-0 p-1 text-slate-400 hover:text-amber-500"
                      >
                        <Star
                          size={15}
                          fill={tpl.isDefault ? '#D97706' : 'none'}
                          className={tpl.isDefault ? 'text-amber-600' : ''}
                        />
                      </button>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {tpl.categoryName} · {tpl.supportedLanguages.join(' / ')} ·{' '}
                      {tpl.pageConfiguration?.size || 'A4'} ·{' '}
                      {tpl.isBuiltIn ? 'Built-in' : 'Custom'}
                    </div>
                    <p className="text-xs text-slate-600 mt-2.5 mb-0 leading-relaxed line-clamp-3">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPreviewTpl(tpl)}
                      className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center gap-1 flex-1 text-xs"
                    >
                      <Eye size={13} />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      title="Export template JSON"
                      onClick={() => exportTemplateAsJson(tpl)}
                      className="btn btn-sm btn-outline-secondary px-2 text-xs"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      title="Save a customizable copy"
                      onClick={async () => {
                        await dispatch(duplicateTemplate(tpl.id));
                        setNotice(`Created customizable copy of "${tpl.templateName}" in Saved Templates.`);
                      }}
                      className="btn btn-sm btn-outline-secondary px-2 text-xs"
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      className="btn btn-sm text-white flex-1 text-xs"
                      style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TemplatePreviewModal
        template={previewTpl}
        onClose={() => setPreviewTpl(null)}
        onUseTemplate={handleUseTemplate}
      />

      <ImportTemplateModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={(res) => {
          setShowImportModal(false);
          const count = res?.importedCount || res?.items?.length || 1;
          setNotice(`Imported ${count} template${count === 1 ? '' : 's'} into Template Gallery.`);
        }}
      />
    </div>
  );
}
