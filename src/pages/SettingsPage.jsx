import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Save } from 'lucide-react';
import { fetchSettings, saveSettings } from '../store/settingsSlice';

export default function SettingsPage() {
  const dispatch = useDispatch();
  const { data, saving } = useSelector((s) => s.settings);
  const [form, setForm] = useState(data);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  useEffect(() => {
    setForm(data);
  }, [data]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await dispatch(saveSettings(form));
    setSavedNotice('Portal settings updated.');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">Portal Settings</h1>
        <p className="text-sm text-slate-600 mt-1 mb-0">
          Configure division contact defaults, autosave cadence, export resolution, and office deployment parameters.
        </p>
      </div>

      {savedNotice && (
        <div className="alert alert-success py-2 px-3 text-sm d-flex justify-content-between align-items-center mb-0">
          <span>{savedNotice}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setSavedNotice('')} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="portal-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Organization / Division Name (English)
            </label>
            <input
              type="text"
              className="form-control"
              value={form.organizationName || ''}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Organization / Division Name (Hindi)
            </label>
            <input
              type="text"
              className="form-control"
              style={{ fontFamily: "'Noto Sans Devanagari', sans-serif" }}
              value={form.organizationNameHi || ''}
              onChange={(e) => setForm({ ...form, organizationNameHi: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">Telephone</label>
            <input
              type="text"
              className="form-control"
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              className="form-control"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Default Language Mode
            </label>
            <select
              className="form-select"
              value={form.defaultLanguageMode || 'bilingual'}
              onChange={(e) => setForm({ ...form, defaultLanguageMode: e.target.value })}
            >
              <option value="bilingual">Hindi + English (Bilingual)</option>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Default Page Size
            </label>
            <select
              className="form-select"
              value={form.defaultPageSize || 'A4'}
              onChange={(e) => setForm({ ...form, defaultPageSize: e.target.value })}
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="Letter">Letter</option>
              <option value="Legal">Legal</option>
            </select>
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Autosave Debounce (ms)
            </label>
            <input
              type="number"
              min={800}
              max={30000}
              className="form-control tabular-nums"
              value={form.autosaveIntervalMs ?? 2000}
              onChange={(e) => setForm({ ...form, autosaveIntervalMs: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">PDF Export DPI</label>
            <input
              type="number"
              min={96}
              max={600}
              className="form-control tabular-nums"
              value={form.pdfDpi ?? 300}
              onChange={(e) => setForm({ ...form, pdfDpi: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="form-check pt-2">
          <input
            id="auditLoggingCheck"
            type="checkbox"
            className="form-check-input"
            checked={Boolean(form.enableAuditLogging)}
            onChange={(e) => setForm({ ...form, enableAuditLogging: e.target.checked })}
          />
          <label htmlFor="auditLoggingCheck" className="form-check-label text-sm text-slate-700">
            Enable server-side audit logging for document, template, asset, and export actions
          </label>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <strong>Network Security Note:</strong> This portal operates without user login or per-user document isolation. When deployed on an internal office network via IIS, restrict access using IIS IP Address and Domain Restrictions or corporate VPN.
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn text-white d-flex align-items-center gap-2 px-4"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Audit Activity */}
      <section className="portal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 m-0">Recent Audit Log</h2>
        </div>
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0 text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="py-2 px-4">Timestamp</th>
                <th className="py-2 px-3">Entity</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {(data.auditLogs || []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-4 text-slate-500">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                (data.auditLogs || []).map((log) => (
                  <tr key={log.auditLogId}>
                    <td className="py-2 px-4 font-mono-tabular text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-800">{log.entityType}</td>
                    <td className="py-2 px-3 text-slate-700">{log.action}</td>
                    <td className="py-2 px-3 text-slate-500 truncate" style={{ maxWidth: '300px' }}>
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
