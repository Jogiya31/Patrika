import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Plus, Copy, Trash2, Edit3, Star, Eye, Upload, Download } from 'lucide-react';
import {
  fetchTemplates,
  createTemplate,
  updateTemplate,
  duplicateTemplate,
  deleteTemplate,
} from '../store/templatesSlice';
import { templatesApi } from '../api/client';
import ConfirmDialog from '../components/common/ConfirmDialog';
import TemplatePreviewModal from '../components/templates/TemplatePreviewModal';
import ImportTemplateModal from '../components/templates/ImportTemplateModal';
import { exportTemplateAsJson } from '../shared/templateImportHelpers';

export default function SavedTemplatesPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items } = useSelector((s) => s.templates);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('administrative');
  const [newDesc, setNewDesc] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewTpl, setPreviewTpl] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    dispatch(fetchTemplates());
  }, [dispatch]);

  const customTemplates = items.filter((t) => !t.isBuiltIn);
  const builtInTemplates = items.filter((t) => t.isBuiltIn);

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await dispatch(
      createTemplate({
        templateName: newName.trim(),
        categorySlug: newCategory,
        documentType: 'Custom Template',
        description: newDesc.trim() || 'Custom reusable template created from scratch.',
        supportedLanguages: ['bilingual', 'hi', 'en'],
        pageConfiguration: {
          size: 'A4',
          orientation: 'portrait',
          margins: { top: 15, right: 15, bottom: 15, left: 15 },
          showPageNumbers: false,
        },
        layoutStructure: { gridSnapPx: 8, themePrimary: '#5B3B8C', themeAccent: '#0F172A' },
        defaultContent: {
          pages: [
            {
              id: 'custom-page-1',
              pageNumber: 1,
              language: 'en',
              label: 'Page 1 · English',
              backgroundColor: '#FFFFFF',
              elements: [],
            },
          ],
        },
      })
    );
    setShowCreateModal(false);
    setNewName('');
    setNewDesc('');
    setNotice('Custom template created.');
  };

  const handleUseTemplate = async (template, opts = {}) => {
    const doc = await templatesApi.createDocument(template.id, opts);
    setPreviewTpl(null);
    navigate(`/editor/${doc.id}`);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">Saved Templates</h1>
          <p className="text-sm text-slate-600 mt-1 mb-0">
            Manage reusable custom templates. Built-in templates are protected and can be duplicated for customization.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 px-3 py-2"
          >
            <Upload size={15} />
            <span>Import Template</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn btn-sm text-white d-flex align-items-center gap-1.5 px-3 py-2"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <Plus size={15} />
            <span>Create Template From Scratch</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="alert alert-success py-2 px-3 text-sm d-flex justify-content-between align-items-center mb-0">
          <span>{notice}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setNotice('')} />
        </div>
      )}

      {/* Custom Templates */}
      <section className="portal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 m-0">
            Custom Saved Templates ({customTemplates.length})
          </h2>
        </div>
        {customTemplates.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 space-y-3">
            <div>
              No custom templates saved yet. Import a JSON/HTML/letterhead template, create one from scratch, or save an existing document as a template.
            </div>
            <div>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 text-xs"
              >
                <Upload size={13} />
                <span>Import Template</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 fw-semibold">Template Name</th>
                  <th className="py-2.5 px-3 fw-semibold">Category</th>
                  <th className="py-2.5 px-3 fw-semibold">Version</th>
                  <th className="py-2.5 px-3 fw-semibold">Default</th>
                  <th className="py-2.5 px-4 text-end fw-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customTemplates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{tpl.templateName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{tpl.categoryName}</td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-500">
                      v{tpl.templateVersion}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => dispatch(updateTemplate({ id: tpl.id, payload: { isDefault: true } }))}
                        className="bg-transparent border-0 p-1 text-slate-400 hover:text-amber-500"
                        title="Set as default"
                      >
                        <Star size={15} fill={tpl.isDefault ? '#D97706' : 'none'} className={tpl.isDefault ? 'text-amber-600' : ''} />
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleUseTemplate(tpl)}
                          className="btn btn-sm btn-outline-primary text-xs"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTpl(tpl)}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                          title="Preview"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(tpl);
                            setRenameText(tpl.templateName);
                          }}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                          title="Rename"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => exportTemplateAsJson(tpl)}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                          title="Export JSON"
                        >
                          <Download size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => dispatch(duplicateTemplate(tpl.id))}
                          className="btn btn-sm btn-outline-secondary p-1.5"
                          title="Duplicate"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tpl)}
                          className="btn btn-sm btn-outline-danger p-1.5"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Protected Built-in Templates (only shown when built-in templates exist) */}
      {builtInTemplates.length > 0 && (
        <section className="portal-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900 m-0">
              Protected Built-In Templates ({builtInTemplates.length})
            </h2>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 fw-semibold">Template Name</th>
                  <th className="py-2.5 px-3 fw-semibold">Category</th>
                  <th className="py-2.5 px-3 fw-semibold">Languages</th>
                  <th className="py-2.5 px-3 fw-semibold">Default</th>
                  <th className="py-2.5 px-4 text-end fw-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {builtInTemplates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{tpl.templateName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{tpl.categoryName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{tpl.supportedLanguages.join(' / ')}</td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => dispatch(updateTemplate({ id: tpl.id, payload: { isDefault: true } }))}
                        className="bg-transparent border-0 p-1 text-slate-400 hover:text-amber-500"
                      >
                        <Star size={15} fill={tpl.isDefault ? '#D97706' : 'none'} className={tpl.isDefault ? 'text-amber-600' : ''} />
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleUseTemplate(tpl)}
                          className="btn btn-sm btn-outline-primary text-xs"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await dispatch(duplicateTemplate(tpl.id));
                            setNotice(`Duplicated "${tpl.templateName}" into Custom Templates.`);
                          }}
                          className="btn btn-sm btn-outline-secondary text-xs d-inline-flex align-items-center gap-1"
                        >
                          <Copy size={12} />
                          <span>Customize Copy</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={handleCreateCustom} className="bg-white rounded-xl border border-slate-200 p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-semibold m-0">Create Template From Scratch</h3>
            <div>
              <label className="form-label text-xs font-semibold">Template Name</label>
              <input type="text" className="form-control" required value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div>
              <label className="form-label text-xs font-semibold">Category</label>
              <select className="form-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                <option value="newsletter">Newsletter</option>
                <option value="government">Government &amp; Official</option>
                <option value="business">Business Correspondence</option>
                <option value="notices">Notices &amp; Invitations</option>
                <option value="administrative">Administrative</option>
              </select>
            </div>
            <div>
              <label className="form-label text-xs font-semibold">Description</label>
              <textarea className="form-control" rows={2} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-sm btn-outline-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-sm text-white" style={{ backgroundColor: '#5B3B8C' }}>
                Create Template
              </button>
            </div>
          </form>
        </div>
      )}

      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!renameText.trim()) return;
              await dispatch(updateTemplate({ id: renameTarget.id, payload: { templateName: renameText.trim() } }));
              setRenameTarget(null);
            }}
            className="bg-white rounded-xl border border-slate-200 p-5 max-w-md w-full space-y-4"
          >
            <h3 className="text-base font-semibold m-0">Rename Custom Template</h3>
            <input type="text" className="form-control" value={renameText} onChange={(e) => setRenameText(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="btn btn-sm btn-outline-secondary">
                Cancel
              </button>
              <button type="submit" className="btn btn-sm text-white" style={{ backgroundColor: '#5B3B8C' }}>
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Custom Template"
        message={`Delete "${deleteTarget?.templateName}"? Existing documents created from this template will not be affected.`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await dispatch(deleteTemplate(deleteTarget.id));
            setDeleteTarget(null);
            setNotice('Custom template deleted.');
          }
        }}
      />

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
          setNotice(`Imported ${count} template${count === 1 ? '' : 's'} into Custom Saved Templates.`);
        }}
      />
    </div>
  );
}
