import React, { useState } from 'react';
import { X, RefreshCw, AlertTriangle } from 'lucide-react';
import { DocumentPageRenderer } from '../renderer/DocumentPageRenderer';

export default function SwitchTemplateModal({
  open,
  templates,
  currentTemplateId,
  hasUnsavedChanges,
  onClose,
  onConfirmSwitch,
}) {
  const [selectedId, setSelectedId] = useState('');
  const [contentStrategy, setContentStrategy] = useState('retain_compatible');
  const [saveMode, setSaveMode] = useState('new_document');
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const targetTemplate =
    templates.find((t) => t.id === selectedId) ||
    templates.find((t) => t.id !== currentTemplateId) ||
    templates[0];

  const previewPage = targetTemplate?.defaultContent?.pages?.[0];

  const handleApply = async () => {
    if (!targetTemplate) return;
    if (saveMode === 'replace_current' && !confirmReplaceChecked) return;
    setSubmitting(true);
    try {
      await onConfirmSwitch({
        targetTemplateId: targetTemplate.id,
        contentStrategy,
        saveMode,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 m-0">Switch Document Template</h3>
            <div className="text-xs text-slate-500 mt-0.5">
              Choose a new template, preview its layout, and decide how to preserve your existing content.
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 bg-transparent border-0"
          >
            <X size={18} />
          </button>
        </div>

        {hasUnsavedChanges && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-700 shrink-0" />
            <span>
              You have unsaved edits in the current document. Switching will save your current work first so no changes are lost.
            </span>
          </div>
        )}

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Template Selector List */}
          <div className="lg:col-span-4 border-r border-slate-200 overflow-y-auto p-3 space-y-2">
            {templates.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">
                No templates available. Save a document as a template or create one in Saved Templates first.
              </div>
            ) : (
              templates.map((tpl) => {
                const active = targetTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(tpl.id);
                      setConfirmReplaceChecked(false);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      active
                        ? 'border-[#5B3B8C] bg-[#F3EFFA]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      {tpl.templateName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {tpl.categoryName} · {tpl.supportedLanguages.join(' / ')}
                      {tpl.id === currentTemplateId ? ' · Current' : ''}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Center: Live Preview */}
          <div className="lg:col-span-5 bg-slate-100 overflow-auto p-4 flex flex-col items-center justify-center">
            {previewPage ? (
              <div className="bg-white shadow">
                <DocumentPageRenderer
                  page={previewPage}
                  pageConfiguration={targetTemplate.pageConfiguration}
                  scale={0.44}
                />
              </div>
            ) : (
              <div className="text-xs text-slate-500">No template preview available.</div>
            )}
          </div>

          {/* Right: Options */}
          <div className="lg:col-span-3 p-4 border-l border-slate-200 flex flex-col justify-between bg-white overflow-y-auto">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1.5">Content Handling</div>
                <div className="space-y-2">
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="contentStrategy"
                      checked={contentStrategy === 'retain_compatible'}
                      onChange={() => setContentStrategy('retain_compatible')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Retain existing content</strong> where compatible (titles, body text, uploaded images).
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="contentStrategy"
                      checked={contentStrategy === 'use_template_defaults'}
                      onChange={() => setContentStrategy('use_template_defaults')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Use new template defaults</strong> (fresh sample content from target template).
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs font-bold text-slate-700 mb-1.5">Save Result As</div>
                <div className="space-y-2">
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="saveMode"
                      checked={saveMode === 'new_document'}
                      onChange={() => {
                        setSaveMode('new_document');
                        setConfirmReplaceChecked(false);
                      }}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Save as New Document</strong> (Recommended — keeps your original document intact).
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="saveMode"
                      checked={saveMode === 'replace_current'}
                      onChange={() => setSaveMode('replace_current')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong>Replace Current Document</strong> (records a snapshot in Version History).
                    </span>
                  </label>
                </div>

                {saveMode === 'replace_current' && (
                  <label className="mt-3 p-2.5 rounded bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmReplaceChecked}
                      onChange={(e) => setConfirmReplaceChecked(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I confirm replacing the current document structure with the selected template.</span>
                  </label>
                )}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200 flex flex-col gap-2">
              <button
                type="button"
                disabled={!targetTemplate || submitting || (saveMode === 'replace_current' && !confirmReplaceChecked)}
                onClick={handleApply}
                className="btn btn-sm text-white w-100 d-flex align-items-center justify-content-center gap-1.5"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
              >
                <RefreshCw size={13} />
                <span>{submitting ? 'Applying...' : 'Apply Template'}</span>
              </button>
              <button type="button" onClick={onClose} className="btn btn-sm btn-outline-secondary w-100">
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
