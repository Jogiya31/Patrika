import React, { useEffect, useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { documentsApi } from '../../api/client';

export default function VersionHistoryModal({ open, documentId, onClose, onRestoreVersion }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !documentId) return;
    setLoading(true);
    documentsApi
      .versions(documentId)
      .then((res) => setVersions(res.versions || []))
      .finally(() => setLoading(false));
  }, [open, documentId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-xl w-full overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 m-0">Document Version History</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 bg-transparent border-0"
          >
            <X size={18} />
          </button>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-200">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">Loading version snapshots...</div>
          ) : versions.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No saved snapshots yet.</div>
          ) : (
            versions.map((v) => (
              <div key={v.versionId} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    v{v.versionNumber} · {v.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {v.changeSummary || 'Snapshot'} · {new Date(v.createdAt).toLocaleString()}
                  </div>
                </div>
                {v.editableContent && (
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreVersion(v);
                      onClose();
                    }}
                    className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs shrink-0"
                  >
                    <RotateCcw size={12} />
                    <span>Restore</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
