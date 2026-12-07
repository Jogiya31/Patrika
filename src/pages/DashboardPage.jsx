import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  ArrowUpRight,
  Search,
  Eye,
  Plus,
  LayoutGrid,
  Files,
  Image as ImageIcon,
} from 'lucide-react';
import { fetchDocuments } from '../store/documentsSlice';
import { fetchTemplates } from '../store/templatesSlice';
import { fetchAssets } from '../store/assetsSlice';
import { templatesApi } from '../api/client';
import { DocumentPageRenderer } from '../components/renderer/DocumentPageRenderer';
import TemplatePreviewModal from '../components/templates/TemplatePreviewModal';

const LANG_LABELS = {
  bilingual: 'Hindi + English',
  hi: 'Hindi',
  en: 'English',
};

const STATUS_STYLES = {
  final: 'text-emerald-700',
  review: 'text-amber-700',
  draft: 'text-slate-700',
  archived: 'text-slate-500',
};

export default function DashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items: documents, total, loading: docsLoading } = useSelector((s) => s.documents);
  const { items: templates, loading: tplLoading } = useSelector((s) => s.templates);
  const { items: assets } = useSelector((s) => s.assets);
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [previewTpl, setPreviewTpl] = useState(null);

  useEffect(() => {
    dispatch(fetchDocuments({ page: 1, pageSize: 8, search, language: langFilter }));
    dispatch(fetchTemplates());
    dispatch(fetchAssets());
  }, [dispatch, search, langFilter]);

  const handleUseTemplate = async (template, opts = {}) => {
    const created = await templatesApi.createDocument(template.id, opts);
    setPreviewTpl(null);
    navigate(`/editor/${created.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">
            Document &amp; Correspondence Workspace
          </h1>
          <p className="text-sm text-slate-600 mt-1 mb-0">
            Create, edit, and export Hindi, English, and bilingual official publications and formal correspondence.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="btn btn-sm btn-outline-secondary px-3 py-2 whitespace-nowrap"
          >
            Browse Templates
          </button>
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="btn btn-sm text-white px-3 py-2 d-flex align-items-center gap-1.5 whitespace-nowrap"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <Plus size={15} />
            <span>Create New Document</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="portal-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Saved Documents</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{total}</div>
          </div>
          <Files size={20} className="text-slate-400" />
        </div>
        <div className="portal-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Available Templates</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{templates.length}</div>
          </div>
          <LayoutGrid size={20} className="text-slate-400" />
        </div>
        <div className="portal-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Uploaded Assets</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{assets.length}</div>
          </div>
          <ImageIcon size={20} className="text-slate-400" />
        </div>
      </div>

      {/* Featured Templates Row */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900 m-0">Featured Templates</h2>
          <button
            type="button"
            onClick={() => navigate('/templates')}
            className="text-xs font-medium text-[#5B3B8C] hover:underline bg-transparent border-0 p-0"
          >
            View all templates
          </button>
        </div>

        {tplLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="portal-card p-4 h-56 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : templates.length === 0 ? (
          <div className="portal-card p-8 text-center">
            <div className="text-sm font-medium text-slate-800">No templates available</div>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Create a custom reusable template or start directly with a blank canvas document.
            </p>
            <div className="flex items-center justify-center gap-2">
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
                className="btn btn-sm text-white text-xs"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
              >
                Blank Canvas Document
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {templates.slice(0, 4).map((tpl) => {
              const firstPage = tpl.defaultContent?.pages?.[0];
              return (
                <div key={tpl.id} className="portal-card overflow-hidden flex flex-col">
                  <div className="bg-slate-100 border-b border-slate-200 p-3 flex justify-center h-44 overflow-hidden">
                    {firstPage ? (
                      <div className="bg-white shadow-sm">
                        <DocumentPageRenderer
                          page={firstPage}
                          pageConfiguration={tpl.pageConfiguration}
                          scale={0.18}
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 m-0 truncate">
                        {tpl.templateName}
                      </h3>
                      <div className="text-xs text-slate-500 mt-1">
                        {tpl.categoryName} · {tpl.supportedLanguages.join(' / ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setPreviewTpl(tpl)}
                        className="btn btn-sm btn-outline-secondary flex-1 d-flex align-items-center justify-content-center gap-1 text-xs"
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseTemplate(tpl)}
                        className="btn btn-sm text-white flex-1 text-xs"
                        style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                      >
                        Use
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Edited Documents Table */}
      <section className="portal-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 m-0">Recently Edited Documents</h2>
          <div className="flex items-center gap-2">
            <div className="position-relative">
              <Search
                size={14}
                className="text-slate-400 position-absolute"
                style={{ left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="search"
                className="form-control form-control-sm ps-4"
                placeholder="Search title or type..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '210px' }}
              />
            </div>
            <select
              className="form-select form-select-sm"
              style={{ width: '150px' }}
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
            >
              <option value="">All Languages</option>
              <option value="bilingual">Hindi + English</option>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 px-4 fw-semibold">Document Title</th>
                <th className="py-2.5 px-3 fw-semibold">Type</th>
                <th className="py-2.5 px-3 fw-semibold">Language</th>
                <th className="py-2.5 px-3 fw-semibold">Status</th>
                <th className="py-2.5 px-3 fw-semibold">Last Modified</th>
                <th className="py-2.5 px-4 text-end fw-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {docsLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-slate-500">
                    Loading documents...
                  </td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-slate-500">
                    No documents match your filter. Create a new document from a template to begin.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-[#5B3B8C] shrink-0" />
                        <span className="font-medium text-slate-900">{doc.title}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{doc.documentType}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {LANG_LABELS[doc.languageMode] || doc.languageMode}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-medium capitalize ${STATUS_STYLES[doc.status] || 'text-slate-700'}`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums text-xs">
                      {new Date(doc.updatedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => navigate(`/editor/${doc.id}`)}
                        className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 text-xs"
                      >
                        <span>Open</span>
                        <ArrowUpRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <TemplatePreviewModal
        template={previewTpl}
        onClose={() => setPreviewTpl(null)}
        onUseTemplate={handleUseTemplate}
      />
    </div>
  );
}
