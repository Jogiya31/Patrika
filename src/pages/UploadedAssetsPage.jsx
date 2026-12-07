import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Upload, Trash2 } from 'lucide-react';
import { fetchAssets, uploadAsset, deleteAsset } from '../store/assetsSlice';
import { resolveAssetUrl } from '../api/client';
import { deriveFontFamilyName, formatCssFontFamily, isFontAsset } from '../shared/fontCatalog';
import ConfirmDialog from '../components/common/ConfirmDialog';

const ASSET_CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'logo', label: 'Organization Logos' },
  { value: 'letterhead', label: 'Letterhead Images' },
  { value: 'photo', label: 'Photographs' },
  { value: 'illustration', label: 'Illustrations' },
  { value: 'signature', label: 'Digital Signature Images' },
  { value: 'seal', label: 'Official Seals & Stamps' },
  { value: 'font', label: 'Custom Fonts (.ttf, .otf, .woff2)' },
];

export default function UploadedAssetsPage() {
  const dispatch = useDispatch();
  const { items, loading, uploading, error } = useSelector((s) => s.assets);

  const [filterCat, setFilterCat] = useState('');
  const [uploadCat, setUploadCat] = useState('logo');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    dispatch(fetchAssets(filterCat ? { category: filterCat } : {}));
  }, [dispatch, filterCat]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      await dispatch(uploadAsset({ file, category: uploadCat })).unwrap();
    } catch (err) {
      setUploadError(err?.message || 'Upload rejected. Check file type (PNG/JPEG/WebP/SVG) and size.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">Uploaded Assets</h1>
          <p className="text-sm text-slate-600 mt-1 mb-0">
            Manage logos, letterheads, photographs, illustrations, visual signature images, and official seals stored as Base64 strings in the database.
          </p>
        </div>
      </div>

      {/* Upload Box */}
      <div className="portal-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="form-label text-xs font-semibold text-slate-700 mb-1">Asset Category</label>
            <select
              className="form-select form-select-sm"
              value={uploadCat}
              onChange={(e) => setUploadCat(e.target.value)}
            >
              {ASSET_CATEGORIES.filter((c) => c.value).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pt-4">
            <label
              className="btn btn-sm text-white d-inline-flex align-items-center gap-2 cursor-pointer mb-0"
              style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
            >
              <Upload size={14} />
              <span>
                {uploading
                  ? 'Uploading...'
                  : uploadCat === 'font'
                  ? 'Upload Font File'
                  : 'Upload Image Asset'}
              </span>
              <input
                type="file"
                accept={
                  uploadCat === 'font'
                    ? '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2'
                    : 'image/png,image/jpeg,image/webp,image/svg+xml'
                }
                className="d-none"
                onChange={handleFileChange}
                disabled={uploading}
              />
            </label>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          Allowed: PNG, JPEG, WebP, safe SVG images, or TTF / OTF / WOFF / WOFF2 fonts (max 5 MB).
        </div>
      </div>

      {(uploadError || error) && (
        <div className="alert alert-danger py-2 px-3 text-sm mb-0">{uploadError || error}</div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {ASSET_CATEGORIES.map((c) => (
          <button
            key={c.value || 'all'}
            type="button"
            onClick={() => setFilterCat(c.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border-0 transition-colors whitespace-nowrap ${
              filterCat === c.value
                ? 'bg-white text-slate-900 shadow-sm'
                : 'bg-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="portal-card h-48 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="portal-card p-10 text-center text-sm text-slate-500">
          No assets uploaded in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((asset) => (
            <div key={asset.id} className="portal-card overflow-hidden flex flex-col">
              <div className="h-40 bg-slate-50 border-b border-slate-200 p-4 flex items-center justify-center">
                {isFontAsset(asset) ? (
                  <div
                    className="text-center space-y-1 px-2 overflow-hidden"
                    style={{
                      fontFamily: formatCssFontFamily(
                        asset.fontFamilyName || deriveFontFamilyName(asset.originalName)
                      ),
                    }}
                  >
                    <div className="text-2xl font-semibold text-slate-800 truncate">Aa Bb Cc</div>
                    <div className="text-base text-slate-700 truncate">अ आ इ · 0123456789</div>
                    <div className="text-[11px] text-slate-500">
                      {(asset.fileExtension || 'font').toUpperCase()} Custom Font
                    </div>
                  </div>
                ) : (
                  <img
                    src={asset.dataUrl || resolveAssetUrl(asset.url)}
                    alt={asset.originalName}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain"
                  />
                )}
              </div>
              <div className="p-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate" title={asset.originalName}>
                    {asset.originalName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {asset.assetCategory} · {(asset.fileSizeBytes / 1024).toFixed(1)} KB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(asset)}
                  className="btn btn-sm btn-outline-danger p-1.5 shrink-0"
                  title="Delete asset"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Uploaded Asset"
        message={`Delete "${deleteTarget?.originalName}" from the database?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await dispatch(deleteAsset(deleteTarget.id));
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
