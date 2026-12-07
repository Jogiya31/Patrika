import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Copy,
  Trash2,
  Edit3,
  BookmarkPlus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  fetchDocuments,
  duplicateDocument,
  deleteDocument,
} from '../store/documentsSlice';
import { documentsApi, templatesApi } from '../api/client';
import ConfirmDialog from '../components/common/ConfirmDialog';

const LANG_LABELS = {
  bilingual: 'Hindi + English',
  hi: 'Hindi',
  en: 'English',
};

export default function MyDocumentsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, total, page, totalPages, loading } = useSelector((s) => s.documents);

  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortDir, setSortDir] = useState('DESC');
  const [currentPage, setCurrentPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [saveTplTarget, setSaveTplTarget] = useState(null);
  const [tplNameValue, setTplNameValue] = useState('');
  const [feedback, setFeedback] = useState('');

  const reload = () => {
    dispatch(
      fetchDocuments({
        search,
        language,
        status,
        sortBy,
        sortDir,
        page: currentPage,
        pageSize: 10,
      })
    );
  };

  useEffect(() => {
    reload();
  }, [search, language, status, sortBy, sortDir, currentPage]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortBy(col);
      setSortDir('ASC');
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    await documentsApi.update(renameTarget.id, { title: renameValue.trim() });
    setRenameTarget(null);
    setFeedback('Document renamed.');
    reload();
  };

  const handleSaveAsTemplate = async (e) => {
    e.preventDefault();
    if (!saveTplTarget || !tplNameValue.trim()) return;
    const fullDoc = await documentsApi.get(saveTplTarget.id);
    await templatesApi.create({
      templateName: tplNameValue.trim(),
      categorySlug: 'administrative',
      documentType: fullDoc.documentType,
      description: `Saved from document "${fullDoc.title}"`,
      supportedLanguages: [fullDoc.languageMode],
      layoutStructure: fullDoc.layoutStructure,
      defaultContent: fullDoc.editableContent,
      pageConfiguration: fullDoc.pageConfiguration,
    });
    setSaveTplTarget(null);
    setFeedback(`Saved "${tplNameValue.trim()}" as a reusable custom template.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">My Documents</h1>
          <p className="text-sm text-slate-600 mt-1 mb-0">
            Search, filter, rename, duplicate, or convert saved documents into reusable templates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/create')}
          className="btn btn-sm text-white d-flex align-items-center gap-1.5 px-3 py-2 shrink-0"
          style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
        >
          <Plus size={15} />
          <span>New Document</span>
        </button>
      </div>

      {feedback && (
        <div className="alert alert-success py-2 px-3 text-sm d-flex justify-content-between align-items-center mb-0">
          <span>{feedback}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setFeedback('')} />
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="portal-card p-3.5 flex flex-wrap items-center gap-3">
        <div className="position-relative flex-1" style={{ minWidth: '220px' }}>
          <Search
            size={14}
            className="text-slate-400 position-absolute"
            style={{ left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="search"
            className="form-control form-control-sm ps-4"
            placeholder="Search documents by title or type..."
            value={search}
            onChange={(e) => {
              setCurrentPage(1);
              setSearch(e.target.value);
            }}
          />
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: '165px' }}
          value={language}
          onChange={(e) => {
            setCurrentPage(1);
            setLanguage(e.target.value);
          }}
        >
          <option value="">All Languages</option>
          <option value="bilingual">Hindi + English</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
        <select
          className="form-select form-select-sm"
          style={{ width: '145px' }}
          value={status}
          onChange={(e) => {
            setCurrentPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="review">In Review</option>
          <option value="final">Final</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Documents Table */}
      <div className="portal-card overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('title')}
                    className="bg-transparent border-0 p-0 fw-semibold text-slate-600 d-inline-flex align-items-center gap-1"
                  >
                    <span>Title</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="py-2.5 px-3 fw-semibold">Type</th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('languageMode')}
                    className="bg-transparent border-0 p-0 fw-semibold text-slate-600 d-inline-flex align-items-center gap-1"
                  >
                    <span>Language</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="bg-transparent border-0 p-0 fw-semibold text-slate-600 d-inline-flex align-items-center gap-1"
                  >
                    <span>Status</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="py-2.5 px-3 fw-semibold">Version</th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('updatedAt')}
                    className="bg-transparent border-0 p-0 fw-semibold text-slate-600 d-inline-flex align-items-center gap-1"
                  >
                    <span>Last Modified</span>
                    <ArrowUpDown size={12} />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-end fw-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-slate-500">
                    Loading documents...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-slate-500">
                    No saved documents found.
                  </td>
                </tr>
              ) : (
                items.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/editor/${doc.id}`)}
                        className="bg-transparent border-0 p-0 text-left font-semibold text-slate-900 hover:text-[#5B3B8C]"
                      >
                        {doc.title}
                      </button>
                      {doc.templateName && (
                        <div className="text-xs text-slate-500">Template: {doc.templateName}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{doc.documentType}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {LANG_LABELS[doc.languageMode] || doc.languageMode}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-slate-700 font-medium">{doc.status}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-500">
                      v{doc.version}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-xs text-slate-500">
                      {new Date(doc.updatedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <div className="d-inline-flex align-items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/editor/${doc.id}`)}
                          className="btn btn-sm btn-outline-primary text-xs px-2.5"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          title="Rename"
                          onClick={() => {
                            setRenameTarget(doc);
                            setRenameValue(doc.title);
                          }}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={async () => {
                            await dispatch(duplicateDocument(doc.id));
                            setFeedback(`Duplicated "${doc.title}".`);
                          }}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          title="Save as Reusable Template"
                          onClick={() => {
                            setSaveTplTarget(doc);
                            setTplNameValue(`${doc.title} Template`);
                          }}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                        >
                          <BookmarkPlus size={13} />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => setDeleteTarget(doc)}
                          className="btn btn-sm btn-outline-danger p-1.5"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <div className="tabular-nums">
            Showing {items.length} of {total} documents · Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="btn btn-sm btn-outline-secondary px-2 py-1 d-flex align-items-center gap-1"
            >
              <ChevronLeft size={13} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="btn btn-sm btn-outline-secondary px-2 py-1 d-flex align-items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={handleRenameSubmit} className="bg-white rounded-xl border border-slate-200 p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-semibold m-0">Rename Document</h3>
            <input
              type="text"
              className="form-control"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="btn btn-sm btn-outline-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-sm text-white" style={{ backgroundColor: '#5B3B8C' }}>
                Save Title
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save As Template Modal */}
      {saveTplTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={handleSaveAsTemplate} className="bg-white rounded-xl border border-slate-200 p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-semibold m-0">Save as Reusable Template</h3>
            <div>
              <label className="form-label text-xs font-semibold">Template Name</label>
              <input
                type="text"
                className="form-control"
                value={tplNameValue}
                onChange={(e) => setTplNameValue(e.target.value)}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSaveTplTarget(null)} className="btn btn-sm btn-outline-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-sm text-white" style={{ backgroundColor: '#5B3B8C' }}>
                Save Template
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await dispatch(deleteDocument(deleteTarget.id));
            setDeleteTarget(null);
            setFeedback('Document deleted.');
          }
        }}
      />
    </div>
  );
}
