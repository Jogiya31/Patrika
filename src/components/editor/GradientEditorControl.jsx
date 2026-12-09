import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowLeftRight, BookmarkPlus, Plus, Trash2, X } from 'lucide-react';
import { saveSettings } from '../../store/settingsSlice';
import {
  GRADIENT_PRESETS,
  buildCssGradient,
  formatRgbString,
  hexToRgba,
  interpolateGradientColorAt,
  makeGradientStopId,
  normalizeGradientConfig,
  parseColorInput,
  sortGradientStops,
} from '../../shared/styleHelpers';

const LOCAL_PRESETS_KEY = 'patrika_custom_gradient_presets_v1';

const DIRECTION_QUICK_ANGLES = [
  { angle: 0, label: '↑' },
  { angle: 45, label: '↗' },
  { angle: 90, label: '→' },
  { angle: 135, label: '↘' },
  { angle: 180, label: '↓' },
  { angle: 225, label: '↙' },
  { angle: 270, label: '←' },
  { angle: 315, label: '↖' },
];

const CHECKERBOARD_BG =
  'linear-gradient(45deg, #E2E8F0 25%, transparent 25%), linear-gradient(-45deg, #E2E8F0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #E2E8F0 75%), linear-gradient(-45deg, transparent 75%, #E2E8F0 75%)';

function loadLocalCustomPresets() {
  try {
    const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function GradientEditorControl({
  value,
  onChange,
  onCaptureSnapshot,
  compact = false,
}) {
  const dispatch = useDispatch();
  const serverPresets = useSelector((s) => s.settings.data?.customGradientPresets);
  const cfg = normalizeGradientConfig(value);
  const stops = cfg.stops;

  const [selectedStopId, setSelectedStopId] = useState(() => stops[0]?.id || null);
  const [colorFormat, setColorFormat] = useState('hex'); // 'hex' | 'rgb' | 'rgba'
  const [colorDraft, setColorDraft] = useState('');
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [localPresets, setLocalPresets] = useState(() => loadLocalCustomPresets());

  const trackRef = useRef(null);
  const padRef = useRef(null);
  const latestCfgRef = useRef(cfg);
  latestCfgRef.current = cfg;

  const customPresets =
    Array.isArray(serverPresets) && serverPresets.length > 0 ? serverPresets : localPresets;

  const activeStop =
    stops.find((s) => s.id === selectedStopId) || stops[0] || {
      id: 'stop-0',
      color: '#6E479E',
      position: 0,
      opacity: 1,
    };

  useEffect(() => {
    if (!stops.some((s) => s.id === selectedStopId)) {
      setSelectedStopId(stops[0]?.id || null);
    }
  }, [stops, selectedStopId]);

  useEffect(() => {
    if (colorFormat === 'hex') {
      setColorDraft(activeStop.color);
    } else if (colorFormat === 'rgb') {
      setColorDraft(formatRgbString(activeStop.color, activeStop.opacity, false));
    } else {
      setColorDraft(formatRgbString(activeStop.color, activeStop.opacity, true));
    }
  }, [activeStop.id, activeStop.color, activeStop.opacity, colorFormat]);

  const emitChange = (nextCfg, recordHistory = true) => {
    const normalized = normalizeGradientConfig(nextCfg);
    onChange?.(normalized, recordHistory);
  };

  const updateActiveStop = (patch, recordHistory = true) => {
    const nextStops = stops.map((s) => (s.id === activeStop.id ? { ...s, ...patch } : s));
    emitChange({ ...cfg, stops: nextStops }, recordHistory);
  };

  const addStopAtPosition = (pos) => {
    const clampedPos = Math.round(Math.max(0, Math.min(100, pos)) * 10) / 10;
    const interp = interpolateGradientColorAt(stops, clampedPos);
    const newStop = {
      id: makeGradientStopId(),
      color: interp.color,
      position: clampedPos,
      opacity: interp.opacity,
    };
    const nextStops = sortGradientStops([...stops, newStop]);
    setSelectedStopId(newStop.id);
    emitChange({ ...cfg, stops: nextStops }, true);
    return newStop;
  };

  const handleAddStopButton = () => {
    const sorted = sortGradientStops(stops);
    const idx = sorted.findIndex((s) => s.id === activeStop.id);
    let targetPos = 50;
    if (idx >= 0 && idx < sorted.length - 1) {
      targetPos = (sorted[idx].position + sorted[idx + 1].position) / 2;
    } else if (idx > 0) {
      targetPos = (sorted[idx - 1].position + sorted[idx].position) / 2;
    }
    addStopAtPosition(targetPos);
  };

  const handleDeleteStop = (stopId = activeStop.id) => {
    if (stops.length <= 2) return;
    const idx = stops.findIndex((s) => s.id === stopId);
    const remaining = stops.filter((s) => s.id !== stopId);
    const fallback = remaining[Math.max(0, Math.min(idx, remaining.length - 1))];
    setSelectedStopId(fallback?.id || null);
    emitChange({ ...cfg, stops: remaining }, true);
  };

  const handleReverseStops = () => {
    const reversed = sortGradientStops(
      stops.map((s) => ({
        ...s,
        position: Math.round((100 - s.position) * 10) / 10,
      }))
    );
    emitChange({ ...cfg, stops: reversed }, true);
  };

  const handleTrackPointerDown = (e) => {
    if (!trackRef.current) return;
    e.preventDefault();
    const rect = trackRef.current.getBoundingClientRect();
    const pos = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const created = addStopAtPosition(pos);

    let snapshotTaken = true;
    const handleMove = (mv) => {
      const nextPos = Math.round(
        Math.max(0, Math.min(100, ((mv.clientX - rect.left) / Math.max(1, rect.width)) * 100)) * 10
      ) / 10;
      const base = latestCfgRef.current;
      const nextStops = base.stops.map((s) =>
        s.id === created.id ? { ...s, position: nextPos } : s
      );
      emitChange({ ...base, stops: nextStops }, false);
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (snapshotTaken) {
        // already snapshotted on initial insert
      }
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleStopMarkerPointerDown = (e, stop) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedStopId(stop.id);
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const startClientX = e.clientX;
    let snapshotCaptured = false;

    const handleMove = (mv) => {
      if (!snapshotCaptured && Math.abs(mv.clientX - startClientX) > 1.5) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      if (!snapshotCaptured) return;
      const nextPos =
        Math.round(
          Math.max(0, Math.min(100, ((mv.clientX - rect.left) / Math.max(1, rect.width)) * 100)) * 10
        ) / 10;
      const base = latestCfgRef.current;
      const nextStops = base.stops.map((s) =>
        s.id === stop.id ? { ...s, position: nextPos } : s
      );
      emitChange({ ...base, stops: nextStops }, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleDirectionalPointDrag = (e, pointKind) => {
    e.stopPropagation();
    e.preventDefault();
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    let snapshotCaptured = false;

    const updatePoint = (mv, record) => {
      const px = Math.round(
        Math.max(0, Math.min(100, ((mv.clientX - rect.left) / Math.max(1, rect.width)) * 100))
      );
      const py = Math.round(
        Math.max(0, Math.min(100, ((mv.clientY - rect.top) / Math.max(1, rect.height)) * 100))
      );
      const base = latestCfgRef.current;
      if (pointKind === 'center') {
        emitChange({ ...base, centerX: px, centerY: py }, record);
      } else if (pointKind === 'start') {
        emitChange({ ...base, startX: px, startY: py }, record);
      } else {
        emitChange({ ...base, endX: px, endY: py }, record);
      }
    };

    const handleMove = (mv) => {
      if (!snapshotCaptured) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      updatePoint(mv, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleColorTextChange = (raw) => {
    setColorDraft(raw);
    const parsed = parseColorInput(raw);
    if (parsed.valid) {
      updateActiveStop(
        {
          color: parsed.hex,
          ...(parsed.opacity !== undefined ? { opacity: parsed.opacity } : {}),
        },
        true
      );
    }
  };

  const handleSaveCustomPreset = () => {
    const cleanName = presetNameInput.trim() || `Custom ${customPresets.length + 1}`;
    const newPreset = {
      id: `custom-gp-${Date.now().toString(36)}`,
      label: cleanName.slice(0, 32),
      config: normalizeGradientConfig(cfg),
    };
    const nextList = [newPreset, ...customPresets].slice(0, 24);
    setLocalPresets(nextList);
    try {
      localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage quota errors
    }
    dispatch(saveSettings({ customGradientPresets: nextList }));
    setPresetNameInput('');
    setShowSavePresetForm(false);
  };

  const handleDeleteCustomPreset = (presetId) => {
    const nextList = customPresets.filter((p) => p.id !== presetId);
    setLocalPresets(nextList);
    try {
      localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore
    }
    dispatch(saveSettings({ customGradientPresets: nextList }));
  };

  const sliderGradientCss = buildCssGradient(cfg, { forceLinear: true });
  const livePreviewCss = buildCssGradient(cfg);

  return (
    <div className={`space-y-2 rounded border border-slate-200 bg-slate-50 ${compact ? 'p-2' : 'p-2.5'}`}>
      {/* Gradient Type Tabs */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wide">
            Gradient Type
          </span>
          <span className="text-[10px] text-slate-500 font-mono-tabular">
            {stops.length} stops
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-200/80 rounded">
          {[
            { id: 'linear', label: 'Linear' },
            { id: 'radial', label: 'Radial' },
            { id: 'conic', label: 'Conic' },
            { id: 'directional', label: 'Vector' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => emitChange({ ...cfg, type: t.id }, true)}
              className={`py-1 text-[10px] font-semibold rounded border-0 ${
                cfg.type === t.id
                  ? 'bg-white text-[#5B3B8C] shadow-sm'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview Bar + Interactive Multi-Stop Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-600">
            Color Stops (click bar to add · drag to move)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Add Color Stop"
              onClick={handleAddStopButton}
              className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-0.5 bg-white"
            >
              <Plus size={10} />
              <span>Stop</span>
            </button>
            <button
              type="button"
              title="Reverse Gradient Stops"
              onClick={handleReverseStops}
              className="btn btn-sm btn-outline-secondary py-0 px-1 text-[10px] bg-white"
            >
              <ArrowLeftRight size={10} />
            </button>
          </div>
        </div>

        {/* Interactive Gradient Track */}
        <div className="relative pt-1 pb-2.5 select-none">
          <div
            ref={trackRef}
            onPointerDown={handleTrackPointerDown}
            title="Click anywhere along the gradient bar to insert a color stop"
            style={{
              height: '20px',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              cursor: 'crosshair',
              position: 'relative',
              backgroundImage: CHECKERBOARD_BG,
              backgroundSize: '8px 8px',
              backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: sliderGradientCss,
                pointerEvents: 'none',
              }}
            />
          </div>

          {/* Stop Markers */}
          {stops.map((stop) => {
            const isSel = stop.id === activeStop.id;
            return (
              <button
                key={stop.id}
                type="button"
                onPointerDown={(e) => handleStopMarkerPointerDown(e, stop)}
                title={`${stop.color} (${Math.round(stop.position)}% · ${Math.round(stop.opacity * 100)}%)`}
                style={{
                  position: 'absolute',
                  left: `calc(${stop.position}% - 7px)`,
                  bottom: '0px',
                  width: '14px',
                  height: '14px',
                  padding: 0,
                  borderRadius: '9999px',
                  border: isSel ? '2px solid #5B3B8C' : '2px solid #FFFFFF',
                  boxShadow: isSel
                    ? '0 0 0 1.5px #FFFFFF, 0 2px 5px rgba(15,23,42,0.4)'
                    : '0 1px 3px rgba(15,23,42,0.38)',
                  backgroundColor: stop.color,
                  cursor: 'grab',
                  zIndex: isSel ? 20 : 10,
                }}
              />
            );
          })}
        </div>

        {/* Stop Selector Chips */}
        <div className="flex flex-wrap gap-1">
          {stops.map((stop, idx) => {
            const isSel = stop.id === activeStop.id;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => setSelectedStopId(stop.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular d-inline-flex align-items-center gap-1 border ${
                  isSel
                    ? 'bg-[#F3EFFA] border-[#5B3B8C] text-[#5B3B8C] font-semibold'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    backgroundColor: hexToRgba(stop.color, stop.opacity),
                    border: '1px solid rgba(15,23,42,0.2)',
                    display: 'inline-block',
                  }}
                />
                <span>{Math.round(stop.position)}%</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Stop Editor */}
      <div className="p-2 rounded border border-slate-200 bg-white space-y-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-semibold text-slate-700">
            Selected Stop ({Math.round(activeStop.position)}%)
          </span>
          <div className="flex items-center gap-1">
            <select
              value={colorFormat}
              onChange={(e) => setColorFormat(e.target.value)}
              className="form-select form-select-sm py-0 px-1 text-[10px]"
              style={{ width: '64px', height: '20px' }}
              title="Color Input Format"
            >
              <option value="hex">HEX</option>
              <option value="rgb">RGB</option>
              <option value="rgba">RGBA</option>
            </select>
            <button
              type="button"
              disabled={stops.length <= 2}
              onClick={() => handleDeleteStop(activeStop.id)}
              title={stops.length <= 2 ? 'Minimum 2 color stops required' : 'Delete Selected Stop'}
              className="btn btn-sm btn-outline-danger py-0 px-1"
              style={{ height: '20px' }}
            >
              <Trash2 size={10} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="color"
            className="form-control form-control-color shrink-0"
            value={activeStop.color}
            onChange={(e) => updateActiveStop({ color: e.target.value.toUpperCase() }, true)}
            title="Pick Stop Color"
          />
          <input
            type="text"
            className="form-control form-control-sm font-mono-tabular text-[11px]"
            value={colorDraft}
            placeholder="#6E479E or rgba(110,71,158,0.8)"
            onChange={(e) => handleColorTextChange(e.target.value)}
            title="Enter HEX, rgb(r,g,b), or rgba(r,g,b,a)"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 items-center">
          <div>
            <label className="text-[10px] text-slate-500 block">Position (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              className="form-control form-control-sm font-mono-tabular text-xs"
              value={Math.round(activeStop.position)}
              onChange={(e) =>
                updateActiveStop(
                  { position: Math.max(0, Math.min(100, Number(e.target.value) || 0)) },
                  true
                )
              }
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>Opacity</span>
              <span className="font-mono-tabular">{Math.round(activeStop.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              className="form-range"
              value={activeStop.opacity}
              onChange={(e) => updateActiveStop({ opacity: Number(e.target.value) }, true)}
            />
          </div>
        </div>
      </div>

      {/* Type-Specific Geometry / Angle / Center Controls */}
      {(cfg.type === 'linear' || cfg.type === 'conic') && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-3 gap-1.5 items-end">
            <div>
              <label className="text-[10px] text-slate-500 block">
                {cfg.type === 'conic' ? 'Start Angle°' : 'Angle°'}
              </label>
              <input
                type="number"
                min={0}
                max={360}
                className="form-control form-control-sm font-mono-tabular text-xs"
                value={Math.round(cfg.angle)}
                onChange={(e) =>
                  emitChange({ ...cfg, angle: ((Number(e.target.value) || 0) + 360) % 360 }, true)
                }
              />
            </div>
            <div className="col-span-2 flex flex-wrap gap-0.5">
              {DIRECTION_QUICK_ANGLES.map((dir) => (
                <button
                  key={dir.angle}
                  type="button"
                  title={`${dir.angle}°`}
                  onClick={() => emitChange({ ...cfg, angle: dir.angle }, true)}
                  className={`btn btn-sm py-0.5 px-1 text-[10px] flex-1 ${
                    Math.round(cfg.angle) === dir.angle ? 'btn-dark' : 'btn-outline-secondary bg-white'
                  }`}
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {cfg.type === 'radial' && (
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="text-[10px] text-slate-500 block">Radial Shape</label>
            <select
              className="form-select form-select-sm text-[11px]"
              value={cfg.radialShape}
              onChange={(e) => emitChange({ ...cfg, radialShape: e.target.value }, true)}
            >
              <option value="ellipse">Ellipse</option>
              <option value="circle">Circle</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 block">Radial Size</label>
            <select
              className="form-select form-select-sm text-[11px]"
              value={cfg.radialSize}
              onChange={(e) => emitChange({ ...cfg, radialSize: e.target.value }, true)}
            >
              <option value="farthest-corner">Farthest Corner</option>
              <option value="closest-corner">Closest Corner</option>
              <option value="farthest-side">Farthest Side</option>
              <option value="closest-side">Closest Side</option>
            </select>
          </div>
        </div>
      )}

      {(cfg.type === 'radial' || cfg.type === 'conic') && (
        <div className="flex items-center gap-2">
          <div
            ref={padRef}
            title="Drag center position"
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              background: livePreviewCss,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onPointerDown={(e) => handleDirectionalPointDrag(e, 'center')}
              style={{
                position: 'absolute',
                left: `calc(${cfg.centerX}% - 6px)`,
                top: `calc(${cfg.centerY}% - 6px)`,
                width: '12px',
                height: '12px',
                borderRadius: '9999px',
                backgroundColor: '#FFFFFF',
                border: '2px solid #5B3B8C',
                padding: 0,
                cursor: 'move',
              }}
              title="Drag gradient center"
            />
          </div>
          <div className="flex-1 grid grid-cols-2 gap-1.5">
            <div>
              <label className="text-[10px] text-slate-500 block">Center X%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm font-mono-tabular text-xs"
                value={Math.round(cfg.centerX)}
                onChange={(e) =>
                  emitChange(
                    { ...cfg, centerX: Math.max(0, Math.min(100, Number(e.target.value) || 0)) },
                    true
                  )
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">Center Y%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm font-mono-tabular text-xs"
                value={Math.round(cfg.centerY)}
                onChange={(e) =>
                  emitChange(
                    { ...cfg, centerY: Math.max(0, Math.min(100, Number(e.target.value) || 0)) },
                    true
                  )
                }
              />
            </div>
          </div>
        </div>
      )}

      {cfg.type === 'directional' && (
        <div className="flex items-center gap-2">
          <div
            ref={padRef}
            title="Drag Start and End handles for custom directional gradient"
            style={{
              width: '66px',
              height: '66px',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              background: livePreviewCss,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <svg
              viewBox="0 0 100 100"
              width="100%"
              height="100%"
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <line
                x1={cfg.startX}
                y1={cfg.startY}
                x2={cfg.endX}
                y2={cfg.endY}
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeDasharray="6 4"
              />
            </svg>
            <button
              type="button"
              onPointerDown={(e) => handleDirectionalPointDrag(e, 'start')}
              title="Drag Start Point"
              style={{
                position: 'absolute',
                left: `calc(${cfg.startX}% - 6px)`,
                top: `calc(${cfg.startY}% - 6px)`,
                width: '12px',
                height: '12px',
                borderRadius: '9999px',
                backgroundColor: stops[0]?.color || '#6E479E',
                border: '2px solid #FFFFFF',
                boxShadow: '0 1px 3px rgba(0,0,0,0.45)',
                padding: 0,
                cursor: 'move',
              }}
            />
            <button
              type="button"
              onPointerDown={(e) => handleDirectionalPointDrag(e, 'end')}
              title="Drag End Point"
              style={{
                position: 'absolute',
                left: `calc(${cfg.endX}% - 6px)`,
                top: `calc(${cfg.endY}% - 6px)`,
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                backgroundColor: stops[stops.length - 1]?.color || '#D96497',
                border: '2px solid #FFFFFF',
                boxShadow: '0 1px 3px rgba(0,0,0,0.45)',
                padding: 0,
                cursor: 'move',
              }}
            />
          </div>
          <div className="flex-1 grid grid-cols-2 gap-1">
            <div>
              <label className="text-[10px] text-slate-500 block">Start X%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm px-1 font-mono-tabular text-[11px]"
                value={Math.round(cfg.startX)}
                onChange={(e) =>
                  emitChange({ ...cfg, startX: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }, true)
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">Start Y%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm px-1 font-mono-tabular text-[11px]"
                value={Math.round(cfg.startY)}
                onChange={(e) =>
                  emitChange({ ...cfg, startY: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }, true)
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">End X%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm px-1 font-mono-tabular text-[11px]"
                value={Math.round(cfg.endX)}
                onChange={(e) =>
                  emitChange({ ...cfg, endX: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }, true)
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">End Y%</label>
              <input
                type="number"
                min={0}
                max={100}
                className="form-control form-control-sm px-1 font-mono-tabular text-[11px]"
                value={Math.round(cfg.endY)}
                onChange={(e) =>
                  emitChange({ ...cfg, endY: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }, true)
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Gradient Presets + Save Custom Preset */}
      <div className="pt-1 border-t border-slate-200 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-600">Gradient Presets</span>
          <button
            type="button"
            onClick={() => {
              setPresetNameInput('');
              setShowSavePresetForm((v) => !v);
            }}
            className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-0.5 bg-white"
          >
            <BookmarkPlus size={10} />
            <span>Save Preset</span>
          </button>
        </div>

        {showSavePresetForm && (
          <div className="flex items-center gap-1">
            <input
              type="text"
              className="form-control form-control-sm text-[11px]"
              placeholder="Preset name..."
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveCustomPreset();
                }
              }}
              autoFocus
            />
            <button
              type="button"
              onClick={handleSaveCustomPreset}
              className="btn btn-sm text-white text-[10px] px-2"
              style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
            >
              Save
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {GRADIENT_PRESETS.map((gp) => {
            const presetCfg = normalizeGradientConfig(
              gp.config,
              gp.start,
              gp.end,
              gp.angle
            );
            return (
              <button
                key={gp.id}
                type="button"
                title={gp.label}
                onClick={() => emitChange(presetCfg, true)}
                style={{
                  width: 22,
                  height: 18,
                  borderRadius: 4,
                  background: buildCssGradient(presetCfg),
                  border: '1px solid #CBD5E1',
                }}
              />
            );
          })}
          {customPresets.map((cp) => {
            const presetCfg = normalizeGradientConfig(cp.config);
            return (
              <div key={cp.id} className="relative group/preset">
                <button
                  type="button"
                  title={`Saved: ${cp.label}`}
                  onClick={() => emitChange(presetCfg, true)}
                  style={{
                    width: 22,
                    height: 18,
                    borderRadius: 4,
                    background: buildCssGradient(presetCfg),
                    border: '1.5px solid #5B3B8C',
                  }}
                />
                <button
                  type="button"
                  title={`Remove ${cp.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCustomPreset(cp.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    width: '12px',
                    height: '12px',
                    borderRadius: '9999px',
                    backgroundColor: '#EF4444',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  className="opacity-0 group-hover/preset:opacity-100"
                >
                  <X size={8} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
