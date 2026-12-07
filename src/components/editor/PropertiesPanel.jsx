import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Subscript,
  Superscript,
  Minus,
  Plus,
  RemoveFormatting,
  Highlighter,
  Pencil,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Link2,
  Unlink2,
  Maximize2,
  ArrowLeftRight,
  RotateCcw,
  RotateCw,
  List,
  ListOrdered,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowUpToLine,
  ArrowDownToLine,
  Link as LinkIcon,
  RefreshCw,
  Upload,
  Group,
  Ungroup,
  ClipboardCopy,
  Layers,
} from 'lucide-react';
import { resolveAssetUrl } from '../../api/client';
import { deleteAsset, uploadAsset } from '../../store/assetsSlice';
import { getPageDimensions } from '../renderer/DocumentPageRenderer';
import { resolveAlignmentContext } from '../../shared/alignmentHelpers';
import {
  BUILTIN_FONT_GROUPS,
  TEXT_STYLE_PRESETS,
  deriveFontFamilyName,
  formatCssFontFamily,
  getCustomFontOptions,
  isFontAsset,
} from '../../shared/fontCatalog';
import { COLOR_PRESETS, SHAPE_CATEGORIES } from '../../shared/shapeCatalog';
import {
  BLEND_MODES,
  GRADIENT_PRESETS,
  SHADOW_PRESETS,
  formatCornerRadius,
  parseCornerRadius,
} from '../../shared/styleHelpers';

const SPECIAL_CHARS = ['।', '॥', '»', '•', '–', '—', '₹', '©', '™', '°'];
const FONT_WEIGHT_OPTIONS = [
  { value: '100', label: '100 · Thin' },
  { value: '200', label: '200 · ExtraLight' },
  { value: '300', label: '300 · Light' },
  { value: '400', label: '400 · Regular' },
  { value: '500', label: '500 · Medium' },
  { value: '600', label: '600 · SemiBold' },
  { value: '700', label: '700 · Bold' },
  { value: '800', label: '800 · ExtraBold' },
  { value: '900', label: '900 · Black' },
];
const RADIUS_PRESETS = [
  { label: '0', value: '0px' },
  { label: '4', value: '4px' },
  { label: '8', value: '8px' },
  { label: '16', value: '16px' },
  { label: '32', value: '32px' },
  { label: 'Pill', value: '9999px' },
];

export default function PropertiesPanel({
  doc,
  activePage,
  selectedElement,
  selectedElements = [],
  assets,
  isEditingActiveText = false,
  selectionInfo = null,
  onToggleEditText,
  onExecRichCommand,
  onApplyInlineStyle,
  onClearInlineFormatting,
  onClearTextSelection,
  hasActiveTextSelection,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onAlignElement,
  onReorderElement,
  onGroupElements,
  onUngroupElements,
  onRenameGroup,
  onDuplicateElements,
  onCopySelection,
  onDeleteElements,
  onAlignElements,
  onReorderElements,
  onUpdateElementsBatch,
  onScaleElements,
  onSelectSingleElement,
  onSelectFullGroup,
  onApplySharedToAllPages,
  onUpdatePageConfig,
  onUpdatePageProps,
}) {
  const dispatch = useDispatch();
  const [linkInput, setLinkInput] = useState('');
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [fontUploading, setFontUploading] = useState(false);
  const [fontUploadError, setFontUploadError] = useState('');
  const [showFontBrowser, setShowFontBrowser] = useState(false);
  const [independentCorners, setIndependentCorners] = useState(false);
  const [radiusDraft, setRadiusDraft] = useState(null);
  const [cornerDrafts, setCornerDrafts] = useState({});
  const [fontSizeDraft, setFontSizeDraft] = useState(null);
  const [lineHeightDraft, setLineHeightDraft] = useState(null);
  const [letterSpacingDraft, setLetterSpacingDraft] = useState(null);
  const [paddingDraft, setPaddingDraft] = useState(null);

  useEffect(() => {
    setRadiusDraft(null);
    setCornerDrafts({});
    setFontSizeDraft(null);
    setLineHeightDraft(null);
    setLetterSpacingDraft(null);
    setPaddingDraft(null);
    setShowLinkBox(false);
    setFontUploadError('');
  }, [selectedElement?.id, selectedElement?.style?.borderRadius, selectedElements.length]);

  useEffect(() => {
    setFontSizeDraft(null);
    setLetterSpacingDraft(null);
  }, [selectionInfo?.selectedText, selectionInfo?.hasSelection]);

  const customFonts = getCustomFontOptions(assets);
  const allBuiltinFontValues = BUILTIN_FONT_GROUPS.flatMap((g) => g.fonts.map((f) => f.value));

  const pageDims = getPageDimensions(doc?.pageConfiguration);

  const runRichCmd = (cmd, val = null) => {
    if (onExecRichCommand) {
      return onExecRichCommand(cmd, val);
    }
    document.execCommand(cmd, false, val);
    return true;
  };

  if (selectedElements.length > 1) {
    const alignmentContext = resolveAlignmentContext(
      activePage?.elements || [],
      selectedElements.map((e) => e.id),
      pageDims.w,
      pageDims.h
    );
    const isContainerMode = alignmentContext.mode === 'container';
    const movableAlignTargets = alignmentContext.directTargets.filter((t) => !t.locked);
    const canAlignSelection = movableAlignTargets.length > 0;
    const canDistributeSelection = movableAlignTargets.length >= 2;
    const alignSuffix = isContainerMode ? 'inside Container' : 'to Page';
    const minX = Math.min(...selectedElements.map((e) => e.x));
    const minY = Math.min(...selectedElements.map((e) => e.y));
    const maxX = Math.max(...selectedElements.map((e) => e.x + e.w));
    const maxY = Math.max(...selectedElements.map((e) => e.y + e.h));
    const boxW = Math.max(12, Math.round(maxX - minX));
    const boxH = Math.max(12, Math.round(maxY - minY));
    const distinctGroupIds = Array.from(
      new Set(selectedElements.map((e) => e.groupId).filter(Boolean))
    );
    const allInOneGroup =
      distinctGroupIds.length === 1 && selectedElements.every((e) => e.groupId === distinctGroupIds[0]);
    const hasAnyGroup = distinctGroupIds.length > 0;
    const allLocked = selectedElements.every((e) => e.locked);
    const allHidden = selectedElements.every((e) => e.hidden);
    const activeGroupId = allInOneGroup ? distinctGroupIds[0] : null;
    const activeGroupName = allInOneGroup ? selectedElements[0]?.groupName || 'Group' : '';

    return (
      <div className="p-3 space-y-3 text-xs overflow-y-auto h-full">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
              <Layers size={13} className="text-[#5B3B8C] shrink-0" />
              <span className="truncate">
                {allInOneGroup ? activeGroupName : `${selectedElements.length} Elements Selected`}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {allInOneGroup
                ? `Grouped UI · ${selectedElements.length} items`
                : 'Group them to move & clone together'}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              title={allHidden ? 'Show All' : 'Hide All'}
              onClick={() => onUpdateElementsBatch?.({ hidden: !allHidden })}
              className={`btn btn-sm p-1 ${allHidden ? 'btn-secondary' : 'btn-outline-secondary'}`}
            >
              {allHidden ? <EyeOff size={13} /> : <Eye size={13} />}
            </button>
            <button
              type="button"
              title={allLocked ? 'Unlock All' : 'Lock All'}
              onClick={() => onUpdateElementsBatch?.({ locked: !allLocked })}
              className={`btn btn-sm p-1 ${allLocked ? 'btn-danger' : 'btn-outline-secondary'}`}
            >
              {allLocked ? <Lock size={13} /> : <Unlock size={13} />}
            </button>
            <button
              type="button"
              title="Delete Selection (Del)"
              onClick={() => onDeleteElements?.()}
              className="btn btn-sm btn-outline-danger p-1"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Group / Ungroup / Clone / Copy Actions */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            {!allInOneGroup && (
              <button
                type="button"
                onClick={() => onGroupElements?.()}
                className="btn btn-sm text-white flex-1 d-flex align-items-center justify-content-center gap-1.5 text-xs"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                title="Group Selected Elements (Ctrl+G)"
              >
                <Group size={13} />
                <span>Group (Ctrl+G)</span>
              </button>
            )}
            {hasAnyGroup && (
              <button
                type="button"
                onClick={() => onUngroupElements?.()}
                className="btn btn-sm btn-outline-secondary flex-1 d-flex align-items-center justify-content-center gap-1.5 text-xs"
                title="Ungroup Elements (Ctrl+Shift+G)"
              >
                <Ungroup size={13} />
                <span>Ungroup</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDuplicateElements?.()}
              className="btn btn-sm btn-outline-primary flex-1 d-flex align-items-center justify-content-center gap-1.5 text-xs"
              title="Clone Design (Ctrl+D)"
            >
              <Copy size={13} />
              <span>Clone Design (Ctrl+D)</span>
            </button>
            <button
              type="button"
              onClick={() => onCopySelection?.()}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center justify-content-center gap-1 px-2 text-xs"
              title="Copy Selection (Ctrl+C)"
            >
              <ClipboardCopy size={13} />
              <span>Copy</span>
            </button>
          </div>
        </div>

        {allInOneGroup && activeGroupId && (
          <div>
            <label className="form-label text-[11px] font-semibold text-slate-600 mb-1">
              Group Name
            </label>
            <input
              type="text"
              className="form-control form-control-sm text-xs"
              value={activeGroupName}
              onChange={(e) => onRenameGroup?.(activeGroupId, e.target.value)}
              placeholder="e.g. Sector Capsule Badge"
            />
          </div>
        )}

        {/* Align & Z-Order Selection */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between gap-1.5">
            <div className="text-xs font-semibold text-slate-700 truncate">
              {isContainerMode ? 'Align Children in Container' : 'Align to Page & Layer Order'}
            </div>
            {isContainerMode && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3EFFA] text-[#5B3B8C] shrink-0">
                {alignmentContext.directTargets.length}{' '}
                {alignmentContext.directTargets.length === 1 ? 'child' : 'children'}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-1">
            {[
              { id: 'left', title: `Align Left ${alignSuffix}`, Icon: AlignStartVertical },
              { id: 'center-h', title: `Align Horizontal Center ${alignSuffix}`, Icon: AlignCenterVertical },
              { id: 'right', title: `Align Right ${alignSuffix}`, Icon: AlignEndVertical },
              { id: 'top', title: `Align Top ${alignSuffix}`, Icon: AlignStartHorizontal },
              { id: 'center-v', title: `Align Vertical Middle ${alignSuffix}`, Icon: AlignCenterHorizontal },
              { id: 'bottom', title: `Align Bottom ${alignSuffix}`, Icon: AlignEndHorizontal },
            ].map(({ id, title, Icon }) => (
              <button
                key={id}
                type="button"
                title={title}
                disabled={!canAlignSelection}
                onClick={() => onAlignElements?.(id)}
                className="btn btn-sm btn-outline-secondary p-1.5 flex-1 d-flex justify-content-center"
              >
                <Icon size={13} />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canDistributeSelection}
              title={`Distribute Horizontally ${alignSuffix}`}
              onClick={() => onAlignElements?.('distribute-h')}
              className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
            >
              <AlignHorizontalDistributeCenter size={12} />
              <span>Distribute H</span>
            </button>
            <button
              type="button"
              disabled={!canDistributeSelection}
              title={`Distribute Vertically ${alignSuffix}`}
              onClick={() => onAlignElements?.('distribute-v')}
              className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
            >
              <AlignVerticalDistributeCenter size={12} />
              <span>Distribute V</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onReorderElements?.('back')}
              className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
            >
              <ArrowDownToLine size={12} />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => onReorderElements?.('backward')}
              className="btn btn-sm btn-outline-secondary p-1.5"
              title="Send Backward (Ctrl+[)"
            >
              <ArrowDown size={12} />
            </button>
            <button
              type="button"
              onClick={() => onReorderElements?.('forward')}
              className="btn btn-sm btn-outline-secondary p-1.5"
              title="Bring Forward (Ctrl+])"
            >
              <ArrowUp size={12} />
            </button>
            <button
              type="button"
              onClick={() => onReorderElements?.('front')}
              className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
            >
              <ArrowUpToLine size={12} />
              <span>Front</span>
            </button>
          </div>
        </div>

        {/* Combined Bounding Box Frame */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700">Group Position &amp; Size</div>
          <div className="grid grid-cols-4 gap-1.5">
            <div>
              <label className="text-[11px] text-slate-500 block">X</label>
              <input
                type="number"
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={Math.round(minX)}
                onChange={(e) => {
                  const nextX = Number(e.target.value) || 0;
                  const dx = nextX - minX;
                  onScaleElements?.({ dx, dy: 0 });
                }}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 block">Y</label>
              <input
                type="number"
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={Math.round(minY)}
                onChange={(e) => {
                  const nextY = Number(e.target.value) || 0;
                  const dy = nextY - minY;
                  onScaleElements?.({ dx: 0, dy });
                }}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 block">W</label>
              <input
                type="number"
                min={16}
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={boxW}
                onChange={(e) => {
                  const nextW = Math.max(16, Number(e.target.value) || 16);
                  onScaleElements?.({ scaleX: nextW / boxW, scaleY: 1, originX: minX, originY: minY });
                }}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 block">H</label>
              <input
                type="number"
                min={12}
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={boxH}
                onChange={(e) => {
                  const nextH = Math.max(12, Number(e.target.value) || 12);
                  onScaleElements?.({ scaleX: 1, scaleY: nextH / boxH, originX: minX, originY: minY });
                }}
              />
            </div>
          </div>
        </div>

        {/* Individual Members Quick Edit */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700">
            Items in Selection ({selectedElements.length})
          </div>
          <p className="text-[11px] text-slate-500 m-0">
            Double-click any text on the canvas or click Edit below to tweak an item without ungrouping.
          </p>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
            {[...selectedElements]
              .sort((a, b) => (b.zIndex || 1) - (a.zIndex || 1))
              .map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="truncate text-slate-700">
                    {member.type === 'shape' || member.type === 'divider'
                      ? `shape · ${member.shapeKind || 'rect'}`
                      : member.text
                      ? `${member.type} · ${String(member.text).slice(0, 22)}`
                      : `${member.type} · ${member.semanticRole || member.id}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectSingleElement?.(member.id)}
                    className="btn btn-sm btn-outline-secondary py-0 px-2 text-[11px] shrink-0"
                  >
                    Edit
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
    );
  }

  if (!selectedElement) {
    const cfg = doc.pageConfiguration || {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      showPageNumbers: true,
    };

    return (
      <div className="p-3 space-y-3 text-xs">
        <div>
          <h3 className="text-xs font-bold text-slate-900 m-0">Page &amp; Layout Settings</h3>
          <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
            Select an element to edit its properties, or configure page settings below.
          </p>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div>
            <label className="form-label text-xs font-semibold text-slate-700">Page Size</label>
            <select
              className="form-select form-select-sm"
              value={cfg.size}
              onChange={(e) => onUpdatePageConfig({ size: e.target.value })}
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="Letter">Letter (8.5 × 11 in)</option>
              <option value="Legal">Legal (8.5 × 14 in)</option>
            </select>
          </div>

          <div>
            <label className="form-label text-xs font-semibold text-slate-700">Orientation</label>
            <select
              className="form-select form-select-sm"
              value={cfg.orientation}
              onChange={(e) => onUpdatePageConfig({ orientation: e.target.value })}
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {['top', 'right', 'bottom', 'left'].map((side) => (
              <div key={side}>
                <label className="form-label text-xs text-slate-600 capitalize mb-1">
                  Margin {side} (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  className="form-control form-control-sm tabular-nums"
                  value={cfg.margins?.[side] ?? 15}
                  onChange={(e) =>
                    onUpdatePageConfig({
                      margins: { ...cfg.margins, [side]: Number(e.target.value) },
                    })
                  }
                />
              </div>
            ))}
          </div>

          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Page Background Color
            </label>
            <input
              type="color"
              className="form-control form-control-color w-100"
              value={activePage?.backgroundColor || '#FFFFFF'}
              onChange={(e) => onUpdatePageProps({ backgroundColor: e.target.value })}
            />
          </div>

          <div>
            <label className="form-label text-xs font-semibold text-slate-700">
              Active Page Language
            </label>
            <select
              className="form-select form-select-sm"
              value={activePage?.language || 'en'}
              onChange={(e) =>
                onUpdatePageProps({
                  language: e.target.value,
                  label: `Page ${activePage.pageNumber} · ${
                    e.target.value === 'hi' ? 'Hindi (हिन्दी)' : 'English'
                  }`,
                })
              }
            >
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="form-check">
            <input
              id="pageNumCheck"
              type="checkbox"
              className="form-check-input"
              checked={Boolean(cfg.showPageNumbers)}
              onChange={(e) => onUpdatePageConfig({ showPageNumbers: e.target.checked })}
            />
            <label htmlFor="pageNumCheck" className="form-check-label text-xs text-slate-700">
              Show page numbers
            </label>
          </div>
        </div>
      </div>
    );
  }

  const el = selectedElement;
  const s = el.style || {};
  const isTextLike = el.type === 'text' || el.type === 'header' || el.type === 'footer';
  const isShapeLike = el.type === 'shape' || el.type === 'divider';
  const isImageLike = el.type === 'image' || el.type === 'logo-card';
  const isStatCards = el.type === 'stat-cards';
  const isLine = el.type === 'divider' || el.shapeKind === 'line';
  const rawShapeKind = el.shapeKind || (el.type === 'divider' ? 'line' : 'rect');
  const activeShapeKind = rawShapeKind === 'rectangle' ? 'rect' : rawShapeKind;
  const isCssBoxShape = ['rect', 'rounded-rect', 'pill', 'circle', 'circle-ring', 'line'].includes(activeShapeKind);
  const supportsBackdropFill = isShapeLike && !isLine && !isCssBoxShape;
  const isBilingualMultiPage = (doc.editableContent?.pages?.length || 0) > 1;

  const defaultSolidFill = isImageLike || isTextLike
    ? '#FFFFFF'
    : activeShapeKind === 'diagonal-stripes-teal'
    ? '#0D9488'
    : activeShapeKind === 'diagonal-stripes-gray'
    ? '#94A3B8'
    : '#6E479E';

  const fillMode = s.fillType
    ? s.fillType
    : s.backgroundGradient
    ? 'gradient'
    : s.backgroundColor === 'transparent'
    ? 'none'
    : (el.type === 'image' || isTextLike) && !s.backgroundColor
    ? 'none'
    : isStatCards && !s.backgroundColor
    ? 'gradient'
    : 'solid';

  const backdropMode =
    s.backdropFillType ||
    (s.backdropColor && s.backdropColor !== 'transparent' ? 'solid' : 'none');

  const effectiveBorderWidth =
    s.borderWidth ?? (el.type === 'logo-card' ? 1.5 : activeShapeKind === 'circle-ring' ? 6 : 0);
  const effectiveBorderColor =
    s.borderColor || (el.type === 'logo-card' ? '#9E82C4' : isImageLike ? '#CBD5E1' : '#3B1E66');

  const updateStyle = (patch) => onUpdateElement(el.id, { style: patch }, true);

  const defaultBorderRadiusStr =
    activeShapeKind === 'circle' || activeShapeKind === 'circle-ring' || activeShapeKind === 'pill'
      ? '9999px'
      : activeShapeKind === 'rounded-rect'
      ? '14px'
      : isStatCards
      ? '34px'
      : el.type === 'logo-card'
      ? '10px'
      : '0px';
  const effectiveBorderRadiusStr =
    s.borderRadius !== undefined && s.borderRadius !== null && String(s.borderRadius).trim() !== ''
      ? String(s.borderRadius).trim()
      : defaultBorderRadiusStr;
  const cornerInfo = parseCornerRadius(effectiveBorderRadiusStr);
  const showIndependentCorners = independentCorners || cornerInfo.isMixed;

  const activeShadowPreset = s.shadowPreset || (s.shadow ? 'medium' : 'none');
  const shadowPresetObj = SHADOW_PRESETS.find((p) => p.id === activeShadowPreset) || SHADOW_PRESETS[0];
  const shadowEnabled = activeShadowPreset !== 'none' && (s.shadow !== false || Boolean(s.shadowPreset && s.shadowPreset !== 'none'));
  const shadowX = s.shadowX ?? shadowPresetObj.shadowX;
  const shadowY = s.shadowY ?? shadowPresetObj.shadowY;
  const shadowBlur = s.shadowBlur ?? shadowPresetObj.shadowBlur;
  const shadowSpread = s.shadowSpread ?? shadowPresetObj.shadowSpread;
  const shadowColor = s.shadowColor || shadowPresetObj.shadowColor;
  const shadowOpacity = s.shadowOpacity ?? shadowPresetObj.shadowOpacity;
  const shadowInset = s.shadowInset ?? shadowPresetObj.shadowInset;

  const handleDimensionChange = (key, rawVal) => {
    const val = Math.max(key === 'h' && isLine ? 2 : 12, Math.round(Number(rawVal) || 12));
    if (el.aspectRatioLocked && el.w > 0 && el.h > 0) {
      const ratio = el.w / el.h;
      if (key === 'w') {
        onUpdateElement(el.id, { w: val, h: Math.max(4, Math.round(val / ratio)) }, true);
        return;
      }
      if (key === 'h') {
        onUpdateElement(el.id, { h: val, w: Math.max(12, Math.round(val * ratio)) }, true);
        return;
      }
    }
    onUpdateElement(el.id, { [key]: val }, true);
  };

  const applyShadowPreset = (preset) => {
    updateStyle({
      shadowPreset: preset.id,
      shadow: preset.shadow,
      shadowX: preset.shadowX,
      shadowY: preset.shadowY,
      shadowBlur: preset.shadowBlur,
      shadowSpread: preset.shadowSpread,
      shadowColor: preset.shadowColor,
      shadowOpacity: preset.shadowOpacity,
      shadowInset: preset.shadowInset,
    });
  };

  const updateCustomShadow = (patch) => {
    updateStyle({
      shadowPreset: 'custom',
      shadow: true,
      shadowX,
      shadowY,
      shadowBlur,
      shadowSpread,
      shadowColor,
      shadowOpacity,
      shadowInset,
      ...patch,
    });
  };

  return (
    <div className="p-3 space-y-3 text-xs overflow-y-auto h-full">
      {el.groupId && (
        <div className="p-2 rounded-lg bg-[#F3EFFA] border border-[#D8C9EE] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#5B3B8C] truncate">
              In {el.groupName || 'Group'}
            </div>
            <div className="text-[10px] text-slate-600">Editing individual item</div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onSelectFullGroup?.(el.groupId)}
              className="btn btn-sm py-0.5 px-2 text-[11px] text-white"
              style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
            >
              Select Group
            </button>
            <button
              type="button"
              onClick={() => onUngroupElements?.(el.groupId)}
              className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 text-[11px]"
              title="Ungroup (Ctrl+Shift+G)"
            >
              <Ungroup size={11} />
            </button>
          </div>
        </div>
      )}

      {/* Header & Quick Actions */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 capitalize truncate">
            {isShapeLike ? `Shape · ${el.shapeKind || 'rect'}` : `${el.type} Properties`}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            {el.semanticRole || 'element'} · z:{el.zIndex || 1}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title={el.hidden ? 'Show Layer' : 'Hide Layer'}
            onClick={() => onUpdateElement(el.id, { hidden: !el.hidden }, true)}
            className={`btn btn-sm p-1 ${el.hidden ? 'btn-secondary' : 'btn-outline-secondary'}`}
          >
            {el.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
          </button>
          <button
            type="button"
            title={el.locked ? 'Unlock Layer' : 'Lock Layer'}
            onClick={() => onUpdateElement(el.id, { locked: !el.locked }, true)}
            className={`btn btn-sm p-1 ${el.locked ? 'btn-danger' : 'btn-outline-secondary'}`}
          >
            {el.locked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>
          <button
            type="button"
            title="Duplicate (Ctrl+D)"
            onClick={() => onDuplicateElement(el.id)}
            className="btn btn-sm btn-outline-secondary p-1"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            title="Delete (Del)"
            onClick={() => onDeleteElement(el.id)}
            className="btn btn-sm btn-outline-danger p-1"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Figma-Style Alignment & Layer Order */}
      {(() => {
        const alignmentContext = resolveAlignmentContext(
          activePage?.elements || [],
          [el.id],
          pageDims.w,
          pageDims.h
        );
        const isContainerMode = alignmentContext.mode === 'container';
        const movableTargets = alignmentContext.directTargets.filter((t) => !t.locked);
        const canAlign = isContainerMode ? movableTargets.length > 0 : !el.locked;
        const canDistribute = isContainerMode && movableTargets.length >= 2;
        const alignSuffix = isContainerMode ? 'inside Container' : 'to Page';

        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 truncate">
                {isContainerMode ? 'Align Children in Container' : 'Align to Page'}
              </span>
              {isContainerMode && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3EFFA] text-[#5B3B8C] shrink-0">
                  {alignmentContext.directTargets.length}{' '}
                  {alignmentContext.directTargets.length === 1 ? 'child' : 'children'}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-1">
              {[
                { id: 'left', title: `Align Left ${alignSuffix}`, Icon: AlignStartVertical },
                { id: 'center-h', title: `Align Horizontal Center ${alignSuffix}`, Icon: AlignCenterVertical },
                { id: 'right', title: `Align Right ${alignSuffix}`, Icon: AlignEndVertical },
                { id: 'top', title: `Align Top ${alignSuffix}`, Icon: AlignStartHorizontal },
                { id: 'center-v', title: `Align Vertical Middle ${alignSuffix}`, Icon: AlignCenterHorizontal },
                { id: 'bottom', title: `Align Bottom ${alignSuffix}`, Icon: AlignEndHorizontal },
              ].map(({ id, title, Icon }) => (
                <button
                  key={id}
                  type="button"
                  title={title}
                  disabled={!canAlign}
                  onClick={() => onAlignElement(el.id, id)}
                  className="btn btn-sm btn-outline-secondary p-1.5 flex-1 d-flex justify-content-center"
                >
                  <Icon size={13} />
                </button>
              ))}
            </div>

            {isContainerMode && alignmentContext.directTargets.length >= 2 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canDistribute}
                  title="Distribute Children Horizontally inside Container"
                  onClick={() => onAlignElement(el.id, 'distribute-h')}
                  className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
                >
                  <AlignHorizontalDistributeCenter size={12} />
                  <span>Distribute H</span>
                </button>
                <button
                  type="button"
                  disabled={!canDistribute}
                  title="Distribute Children Vertically inside Container"
                  onClick={() => onAlignElement(el.id, 'distribute-v')}
                  className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
                >
                  <AlignVerticalDistributeCenter size={12} />
                  <span>Distribute V</span>
                </button>
              </div>
            )}
          </div>
        );
      })()}

      <div className="space-y-2">

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Send to Back"
            onClick={() => onReorderElement(el.id, 'back')}
            className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
          >
            <ArrowDownToLine size={12} />
            <span>Back</span>
          </button>
          <button
            type="button"
            title="Send Backward (Ctrl+[)"
            onClick={() => onReorderElement(el.id, 'backward')}
            className="btn btn-sm btn-outline-secondary p-1.5"
          >
            <ArrowDown size={12} />
          </button>
          <button
            type="button"
            title="Bring Forward (Ctrl+])"
            onClick={() => onReorderElement(el.id, 'forward')}
            className="btn btn-sm btn-outline-secondary p-1.5"
          >
            <ArrowUp size={12} />
          </button>
          <button
            type="button"
            title="Bring to Front"
            onClick={() => onReorderElement(el.id, 'front')}
            className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
          >
            <ArrowUpToLine size={12} />
            <span>Front</span>
          </button>
        </div>
      </div>

      {/* Bilingual Shared Design Sync */}
      {isBilingualMultiPage && el.sharedGroupKey && (
        <div className="p-2.5 rounded-lg bg-[#F3EFFA] border border-[#D8C9EE] space-y-1.5">
          <div className="text-xs font-semibold text-[#5B3B8C]">Shared Bilingual Element</div>
          <p className="text-[11px] text-slate-600 m-0">
            Apply layout, logo, color, or card styling changes to both Hindi &amp; English pages while keeping text independent.
          </p>
          <button
            type="button"
            onClick={() => onApplySharedToAllPages(el.id)}
            className="btn btn-sm w-100 text-white d-flex align-items-center justify-content-center gap-1.5 text-xs"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <RefreshCw size={12} />
            <span>Apply Design to Both Languages</span>
          </button>
        </div>
      )}

      {/* Transform: Position, Size, Aspect Lock, Rotation, Flip, Corner Radius */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Position &amp; Frame</span>
          <button
            type="button"
            title={el.aspectRatioLocked ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
            onClick={() => onUpdateElement(el.id, { aspectRatioLocked: !el.aspectRatioLocked }, true)}
            className={`btn btn-sm py-0.5 px-1.5 d-inline-flex align-items-center gap-1 text-[11px] ${
              el.aspectRatioLocked ? 'btn-dark' : 'btn-outline-secondary'
            }`}
          >
            {el.aspectRatioLocked ? <Link2 size={11} /> : <Unlink2 size={11} />}
            <span>Ratio</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[
            { key: 'x', label: 'X' },
            { key: 'y', label: 'Y' },
          ].map((coord) => (
            <div key={coord.key}>
              <label className="text-[11px] text-slate-500 block">{coord.label}</label>
              <input
                type="number"
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={Math.round(el[coord.key] || 0)}
                onChange={(e) => onUpdateElement(el.id, { [coord.key]: Number(e.target.value) }, true)}
              />
            </div>
          ))}
          {[
            { key: 'w', label: 'W' },
            { key: 'h', label: 'H' },
          ].map((dim) => (
            <div key={dim.key}>
              <label className="text-[11px] text-slate-500 block">{dim.label}</label>
              <input
                type="number"
                min={dim.key === 'h' && isLine ? 2 : 12}
                className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
                value={Math.round(el[dim.key] || 0)}
                onChange={(e) => handleDimensionChange(dim.key, e.target.value)}
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5 items-end">
          <div>
            <label className="text-[11px] text-slate-500 block">Angle (°)</label>
            <input
              type="number"
              className="form-control form-control-sm px-1.5 font-mono-tabular text-xs"
              value={Math.round(s.rotation || 0)}
              onChange={(e) => updateStyle({ rotation: Number(e.target.value) })}
            />
          </div>
          <button
            type="button"
            onClick={() => updateStyle({ flipX: !s.flipX })}
            className={`btn btn-sm py-1 text-xs d-flex align-items-center justify-content-center gap-1 ${
              s.flipX ? 'btn-dark' : 'btn-outline-secondary'
            }`}
            title="Flip Horizontal"
          >
            <FlipHorizontal2 size={13} />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ flipY: !s.flipY })}
            className={`btn btn-sm py-1 text-xs d-flex align-items-center justify-content-center gap-1 ${
              s.flipY ? 'btn-dark' : 'btn-outline-secondary'
            }`}
            title="Flip Vertical"
          >
            <FlipVertical2 size={13} />
            <span>Flip V</span>
          </button>
        </div>

        {/* Quick Rotation Presets */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateStyle({ rotation: ((s.rotation || 0) - 90) % 360 })}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[11px] d-flex align-items-center justify-content-center gap-1"
            title="Rotate -90°"
          >
            <RotateCcw size={11} />
            <span>-90°</span>
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ rotation: 0 })}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[11px]"
            title="Reset Angle to 0°"
          >
            0°
          </button>
          <button
            type="button"
            onClick={() => updateStyle({ rotation: ((s.rotation || 0) + 90) % 360 })}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[11px] d-flex align-items-center justify-content-center gap-1"
            title="Rotate +90°"
          >
            <RotateCw size={11} />
            <span>+90°</span>
          </button>
        </div>

        {/* Figma-Style Corner Radius (works on Stripes, Dot Grid, Shapes, Images, Text, Tables) */}
        {!isLine && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 mb-0">
                Corner Radius{' '}
                <span className="text-[10px] font-normal text-slate-400 font-mono-tabular">
                  ({cornerInfo.isMixed ? effectiveBorderRadiusStr : `${cornerInfo.uniform}px`})
                </span>
              </label>
              <button
                type="button"
                title="Toggle Independent Corners (TL, TR, BR, BL)"
                onClick={() => {
                  if (showIndependentCorners) {
                    updateStyle({ borderRadius: `${cornerInfo.uniform}px` });
                    setIndependentCorners(false);
                  } else {
                    setIndependentCorners(true);
                  }
                }}
                className={`btn btn-sm py-0.5 px-1.5 d-inline-flex align-items-center gap-1 text-[10px] ${
                  showIndependentCorners ? 'btn-dark' : 'btn-outline-secondary'
                }`}
              >
                <Maximize2 size={10} />
                <span>Corners</span>
              </button>
            </div>

            {!showIndependentCorners ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    className="form-control form-control-sm font-mono-tabular text-xs"
                    style={{ width: '74px' }}
                    value={radiusDraft !== null ? radiusDraft : String(cornerInfo.uniform)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setRadiusDraft(raw);
                      if (raw !== '' && !Number.isNaN(Number(raw))) {
                        updateStyle({ borderRadius: `${Math.max(0, Math.round(Number(raw)))}px` });
                      }
                    }}
                    onBlur={() => {
                      if (radiusDraft === '') {
                        updateStyle({ borderRadius: '0px' });
                      }
                      setRadiusDraft(null);
                    }}
                  />
                  <div className="flex flex-1 gap-1">
                    {RADIUS_PRESETS.map((p) => {
                      const isActive =
                        effectiveBorderRadiusStr === p.value ||
                        (p.value === '9999px' && cornerInfo.uniform >= 999);
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setRadiusDraft(null);
                            updateStyle({ borderRadius: p.value });
                          }}
                          className={`btn btn-sm py-0.5 px-1 flex-1 text-[10px] ${
                            isActive ? 'btn-dark' : 'btn-outline-secondary'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  className="form-range"
                  value={Math.min(100, cornerInfo.uniform)}
                  onChange={(e) => {
                    setRadiusDraft(null);
                    updateStyle({ borderRadius: `${Math.max(0, Number(e.target.value) || 0)}px` });
                  }}
                />
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { key: 'tl', label: 'TL', val: cornerInfo.tl },
                  { key: 'tr', label: 'TR', val: cornerInfo.tr },
                  { key: 'br', label: 'BR', val: cornerInfo.br },
                  { key: 'bl', label: 'BL', val: cornerInfo.bl },
                ].map((c) => (
                  <div key={c.key}>
                    <label className="text-[10px] text-slate-500 block">{c.label}</label>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                      value={cornerDrafts[c.key] !== undefined ? cornerDrafts[c.key] : String(c.val)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setCornerDrafts((prev) => ({ ...prev, [c.key]: raw }));
                        if (raw !== '' && !Number.isNaN(Number(raw))) {
                          const next = {
                            tl: cornerInfo.tl,
                            tr: cornerInfo.tr,
                            br: cornerInfo.br,
                            bl: cornerInfo.bl,
                            [c.key]: Math.max(0, Math.round(Number(raw))),
                          };
                          updateStyle({
                            borderRadius: formatCornerRadius(next.tl, next.tr, next.br, next.bl),
                          });
                        }
                      }}
                      onBlur={() => {
                        if (cornerDrafts[c.key] === '') {
                          const next = {
                            tl: cornerInfo.tl,
                            tr: cornerInfo.tr,
                            br: cornerInfo.br,
                            bl: cornerInfo.bl,
                            [c.key]: 0,
                          };
                          updateStyle({
                            borderRadius: formatCornerRadius(next.tl, next.tr, next.br, next.bl),
                          });
                        }
                        setCornerDrafts((prev) => {
                          const copy = { ...prev };
                          delete copy[c.key];
                          return copy;
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Figma-Style Layer Section: Opacity & Blend Mode */}
      <div className="space-y-2 pt-2 border-t border-slate-200">
        <div className="text-xs font-semibold text-slate-700">Layer</div>
        <div className="grid grid-cols-2 gap-2 items-center">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-600 mb-0.5">
              <span>Opacity</span>
              <span className="font-mono-tabular">{Math.round((s.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              className="form-range"
              value={s.opacity ?? 1}
              onChange={(e) => updateStyle({ opacity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-600 block mb-0.5">Blend Mode</label>
            <select
              className="form-select form-select-sm text-xs"
              value={s.mixBlendMode || 'normal'}
              onChange={(e) => updateStyle({ mixBlendMode: e.target.value })}
            >
              {BLEND_MODES.map((bm) => (
                <option key={bm.value} value={bm.value}>
                  {bm.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Text / Header / Footer Controls */}
      {isTextLike &&
        (() => {
          const isSelectionActive = Boolean(
            isEditingActiveText && (selectionInfo?.hasSelection || hasActiveTextSelection?.())
          );
          const activeTypo = isSelectionActive && selectionInfo
            ? selectionInfo
            : {
                fontFamily: s.fontFamily || "'DM Sans', sans-serif",
                fontSize: s.fontSize || 13,
                fontWeight: s.fontWeight === 'bold' ? '700' : String(s.fontWeight || '400'),
                fontStyle: s.fontStyle === 'italic' ? 'italic' : 'normal',
                isUnderline: s.textDecoration === 'underline',
                isLineThrough: s.textDecoration === 'line-through',
                isSubscript: false,
                isSuperscript: false,
                textTransform: s.textTransform || 'none',
                letterSpacing: s.letterSpacing ?? 0,
                color: (s.color || '#1E293B').toUpperCase(),
                backgroundColor: '',
              };

          const applyTypoPatch = (patch) => {
            if (isSelectionActive && onApplyInlineStyle) {
              onApplyInlineStyle(patch);
            } else {
              updateStyle(patch);
            }
          };

          const isBoldActive = Number(activeTypo.fontWeight) >= 600 || activeTypo.fontWeight === 'bold';
          const isItalicActive = activeTypo.fontStyle === 'italic';
          const curWeightNum = String(
            activeTypo.fontWeight === 'bold'
              ? '700'
              : activeTypo.fontWeight === 'normal'
              ? '400'
              : activeTypo.fontWeight || '400'
          );

          return (
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700">Text &amp; Formatting</div>
                <button
                  type="button"
                  onClick={() => onToggleEditText?.()}
                  className={`btn btn-sm py-0.5 px-2 text-[11px] d-inline-flex align-items-center gap-1 ${
                    isEditingActiveText ? 'btn-success' : 'btn-outline-primary'
                  }`}
                >
                  {isEditingActiveText ? <Check size={11} /> : <Pencil size={11} />}
                  <span>{isEditingActiveText ? 'Done Editing' : 'Edit Text'}</span>
                </button>
              </div>

              <div
                className={`px-2 py-1.5 rounded text-[11px] border flex items-center justify-between gap-1.5 ${
                  isSelectionActive
                    ? 'bg-[#F3EFFA] border-[#C4B0E3] text-[#4A2E75]'
                    : isEditingActiveText
                    ? 'bg-sky-50 border-sky-200 text-sky-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <span className="truncate">
                  {isSelectionActive
                    ? `Selected: "${(selectionInfo?.selectedText || '').trim().slice(0, 22)}${
                        (selectionInfo?.selectedText || '').trim().length > 22 ? '…' : ''
                      }"`
                    : isEditingActiveText
                    ? 'Highlight text on canvas to customize selected words.'
                    : 'Whole box mode · Double-click text to style words.'}
                </span>
                {isSelectionActive && onClearTextSelection && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onClearTextSelection()}
                    className="btn btn-sm py-0 px-1.5 text-[10px] bg-white border border-[#C4B0E3] text-[#5B3B8C] shrink-0"
                    title="Switch back to styling whole text box"
                  >
                    Whole Box
                  </button>
                )}
              </div>

              <div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    title={isSelectionActive ? 'Bold Selected Text' : 'Bold Entire Box'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isSelectionActive) {
                        applyTypoPatch({ fontWeight: isBoldActive ? '400' : '700' });
                      } else if (isEditingActiveText) {
                        runRichCmd('bold');
                      } else {
                        updateStyle({ fontWeight: isBoldActive ? '400' : '700' });
                      }
                    }}
                    className={`btn btn-sm p-1.5 ${
                      isBoldActive ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Bold size={12} />
                  </button>
                  <button
                    type="button"
                    title={isSelectionActive ? 'Italic Selected Text' : 'Italic Entire Box'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isSelectionActive) {
                        applyTypoPatch({ fontStyle: isItalicActive ? 'normal' : 'italic' });
                      } else if (isEditingActiveText) {
                        runRichCmd('italic');
                      } else {
                        updateStyle({ fontStyle: isItalicActive ? 'normal' : 'italic' });
                      }
                    }}
                    className={`btn btn-sm p-1.5 ${
                      isItalicActive ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Italic size={12} />
                  </button>
                  <button
                    type="button"
                    title={isSelectionActive ? 'Underline Selected Text' : 'Underline Entire Box'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isSelectionActive && onApplyInlineStyle) {
                        onApplyInlineStyle({ toggleDecoration: 'underline' });
                      } else if (isEditingActiveText) {
                        runRichCmd('underline');
                      } else {
                        updateStyle({
                          textDecoration: s.textDecoration === 'underline' ? 'none' : 'underline',
                        });
                      }
                    }}
                    className={`btn btn-sm p-1.5 ${
                      activeTypo.isUnderline ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Underline size={12} />
                  </button>
                  <button
                    type="button"
                    title={isSelectionActive ? 'Strikethrough Selected Text' : 'Strikethrough Entire Box'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isSelectionActive && onApplyInlineStyle) {
                        onApplyInlineStyle({ toggleDecoration: 'line-through' });
                      } else if (isEditingActiveText) {
                        runRichCmd('strikeThrough');
                      } else {
                        updateStyle({
                          textDecoration: s.textDecoration === 'line-through' ? 'none' : 'line-through',
                        });
                      }
                    }}
                    className={`btn btn-sm p-1.5 ${
                      activeTypo.isLineThrough ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Strikethrough size={12} />
                  </button>
                  <button
                    type="button"
                    title="Subscript"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runRichCmd('subscript')}
                    className={`btn btn-sm p-1.5 ${
                      activeTypo.isSubscript ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Subscript size={12} />
                  </button>
                  <button
                    type="button"
                    title="Superscript"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runRichCmd('superscript')}
                    className={`btn btn-sm p-1.5 ${
                      activeTypo.isSuperscript ? 'btn-dark' : 'btn-outline-secondary'
                    }`}
                  >
                    <Superscript size={12} />
                  </button>
                  <button
                    type="button"
                    title="Bullet List"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runRichCmd('insertUnorderedList')}
                    className="btn btn-sm btn-outline-secondary p-1.5"
                  >
                    <List size={12} />
                  </button>
                  <button
                    type="button"
                    title="Numbered List"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runRichCmd('insertOrderedList')}
                    className="btn btn-sm btn-outline-secondary p-1.5"
                  >
                    <ListOrdered size={12} />
                  </button>
                  <button
                    type="button"
                    title="Insert Hyperlink"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowLinkBox((v) => !v)}
                    className={`btn btn-sm p-1.5 ${showLinkBox ? 'btn-dark' : 'btn-outline-secondary'}`}
                  >
                    <LinkIcon size={12} />
                  </button>
                  <button
                    type="button"
                    title={isSelectionActive ? 'Clear Formatting on Selection' : 'Clear Formatting'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isEditingActiveText && onClearInlineFormatting) {
                        onClearInlineFormatting();
                      } else if (isEditingActiveText) {
                        runRichCmd('removeFormat');
                      } else {
                        const plain = el.text || '';
                        const escaped = String(plain)
                          .replace(/&/g, '&amp;')
                          .replace(/</g, '&lt;')
                          .replace(/>/g, '&gt;')
                          .replace(/\n/g, '<br/>');
                        onUpdateElement(
                          el.id,
                          {
                            html: escaped,
                            style: {
                              fontWeight: '400',
                              fontStyle: 'normal',
                              textDecoration: 'none',
                              textTransform: 'none',
                            },
                          },
                          true
                        );
                      }
                    }}
                    className="btn btn-sm btn-outline-secondary p-1.5"
                  >
                    <RemoveFormatting size={12} />
                  </button>
                </div>

                {showLinkBox && (
                  <div className="flex gap-1 mt-2">
                    <input
                      type="url"
                      className="form-control form-control-sm text-xs"
                      placeholder="https://..."
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const normalized = /^https?:\/\//i.test(linkInput.trim())
                            ? linkInput.trim()
                            : linkInput.trim()
                            ? `https://${linkInput.trim()}`
                            : '';
                          if (normalized) {
                            runRichCmd('createLink', normalized);
                          }
                          setShowLinkBox(false);
                          setLinkInput('');
                        }
                      }}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const normalized = /^https?:\/\//i.test(linkInput.trim())
                          ? linkInput.trim()
                          : linkInput.trim()
                          ? `https://${linkInput.trim()}`
                          : '';
                        if (normalized) {
                          runRichCmd('createLink', normalized);
                        }
                        setShowLinkBox(false);
                        setLinkInput('');
                      }}
                      className="btn btn-sm btn-primary text-xs"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex gap-1 flex-1">
                    {[
                      { align: 'left', title: 'Align Left', Icon: AlignLeft },
                      { align: 'center', title: 'Align Center', Icon: AlignCenter },
                      { align: 'right', title: 'Align Right', Icon: AlignRight },
                      { align: 'justify', title: 'Justify', Icon: AlignJustify },
                    ].map(({ align, title, Icon }) => (
                      <button
                        key={align}
                        type="button"
                        title={title}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => updateStyle({ textAlign: align })}
                        className={`btn btn-sm p-1 flex-1 d-flex justify-content-center ${
                          (s.textAlign || 'left') === align ? 'btn-dark' : 'btn-outline-secondary'
                        }`}
                      >
                        <Icon size={12} />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    {[
                      { vAlign: 'top', title: 'Vertical Top', Icon: AlignVerticalJustifyStart },
                      { vAlign: 'middle', title: 'Vertical Middle', Icon: AlignVerticalJustifyCenter },
                      { vAlign: 'bottom', title: 'Vertical Bottom', Icon: AlignVerticalJustifyEnd },
                    ].map(({ vAlign, title, Icon }) => (
                      <button
                        key={vAlign}
                        type="button"
                        title={title}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => updateStyle({ verticalAlign: vAlign })}
                        className={`btn btn-sm p-1 ${
                          (s.verticalAlign || 'top') === vAlign ? 'btn-dark' : 'btn-outline-secondary'
                        }`}
                      >
                        <Icon size={12} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {/* Quick Typography Presets */}
                <div>
                  <label className="form-label text-[11px] font-semibold text-slate-700 mb-1">
                    {isSelectionActive ? 'Selection Style Presets' : 'Text Style Presets'}
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {TEXT_STYLE_PRESETS.map((preset) => {
                      const isActivePreset =
                        Number(activeTypo.fontSize || 13) === preset.fontSize &&
                        curWeightNum === preset.fontWeight &&
                        activeTypo.fontStyle === preset.fontStyle;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setFontSizeDraft(null);
                            setLineHeightDraft(null);
                            setLetterSpacingDraft(null);
                            if (isSelectionActive && onApplyInlineStyle) {
                              onApplyInlineStyle({
                                fontSize: preset.fontSize,
                                fontWeight: preset.fontWeight,
                                fontStyle: preset.fontStyle,
                                letterSpacing: preset.letterSpacing,
                              });
                            } else {
                              updateStyle({
                                fontSize: preset.fontSize,
                                fontWeight: preset.fontWeight,
                                fontStyle: preset.fontStyle,
                                lineHeight: preset.lineHeight,
                                letterSpacing: preset.letterSpacing,
                              });
                            }
                          }}
                          className={`btn btn-sm py-0.5 px-1.5 text-[10px] ${
                            isActivePreset ? 'btn-dark' : 'btn-outline-secondary'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <label className="form-label text-[11px] font-semibold text-slate-700 mb-0">
                    {isSelectionActive ? 'Selection Font Family' : 'Font Family'}
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowFontBrowser((v) => !v)}
                      className={`btn btn-sm py-0 px-1.5 text-[10px] ${
                        showFontBrowser ? 'btn-dark' : 'btn-outline-secondary'
                      }`}
                    >
                      {showFontBrowser ? 'Hide' : 'Preview'}
                    </button>
                    <label
                      className="btn btn-sm btn-outline-primary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-1 cursor-pointer mb-0"
                      title="Upload Custom Font (.ttf, .otf, .woff, .woff2)"
                    >
                      <Upload size={10} />
                      <span>{fontUploading ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
                        className="d-none"
                        disabled={fontUploading}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setFontUploading(true);
                          setFontUploadError('');
                          try {
                            const uploaded = await dispatch(
                              uploadAsset({ file, category: 'font' })
                            ).unwrap();
                            const familyName =
                              uploaded.fontFamilyName || deriveFontFamilyName(uploaded.originalName);
                            const cssFamily = formatCssFontFamily(familyName);
                            applyTypoPatch({ fontFamily: cssFamily });
                          } catch (err) {
                            setFontUploadError(
                              err?.response?.data?.error ||
                                err?.message ||
                                'Font upload failed. Upload .ttf, .otf, .woff, or .woff2.'
                            );
                          } finally {
                            setFontUploading(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                {fontUploadError && (
                  <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded px-2 py-1">
                    {fontUploadError}
                  </div>
                )}

                <select
                  className="form-select form-select-sm text-xs"
                  style={{ fontFamily: activeTypo.fontFamily || "'DM Sans', sans-serif" }}
                  value={activeTypo.fontFamily || "'DM Sans', sans-serif"}
                  onChange={(e) => applyTypoPatch({ fontFamily: e.target.value })}
                >
                  {!allBuiltinFontValues.includes(activeTypo.fontFamily || "'DM Sans', sans-serif") &&
                    !customFonts.some((cf) => cf.value === activeTypo.fontFamily) &&
                    activeTypo.fontFamily && (
                      <option value={activeTypo.fontFamily}>
                        {activeTypo.fontFamily.replace(/['"]/g, '')}
                      </option>
                    )}
                  {customFonts.length > 0 && (
                    <optgroup label="Uploaded Custom Fonts">
                      {customFonts.map((f) => (
                        <option key={f.id} value={f.value} style={{ fontFamily: f.value }}>
                          {f.label} ({f.format.toUpperCase()})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {BUILTIN_FONT_GROUPS.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.fonts.map((f) => (
                        <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                {showFontBrowser && (
                  <div className="p-2 rounded border border-slate-200 bg-slate-50 max-h-52 overflow-y-auto space-y-2">
                    {BUILTIN_FONT_GROUPS.map((grp) => (
                      <div key={grp.label} className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide px-0.5">
                          {grp.label}
                        </div>
                        <div className="grid grid-cols-1 gap-1">
                          {grp.fonts.map((f) => {
                            const isActiveFont =
                              (activeTypo.fontFamily || "'DM Sans', sans-serif") === f.value;
                            return (
                              <button
                                key={f.value}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => applyTypoPatch({ fontFamily: f.value })}
                                className={`w-100 text-left px-2 py-1 rounded border text-xs flex items-center justify-between gap-2 ${
                                  isActiveFont
                                    ? 'bg-[#F3EFFA] border-[#5B3B8C] text-[#5B3B8C]'
                                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                                }`}
                              >
                                <span className="truncate" style={{ fontFamily: f.value, fontSize: '12px' }}>
                                  {f.label.split(' (')[0]}
                                </span>
                                <span
                                  className="text-[11px] text-slate-500 shrink-0"
                                  style={{ fontFamily: f.value }}
                                >
                                  Aa अआ
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {customFonts.length > 0 && (
                  <div className="space-y-1 p-1.5 rounded border border-slate-200 bg-slate-50 max-h-24 overflow-y-auto">
                    <div className="text-[10px] font-semibold text-slate-500 px-0.5">
                      Uploaded Custom Fonts ({customFonts.length})
                    </div>
                    {customFonts.map((cf) => {
                      const isActive = (activeTypo.fontFamily || '') === cf.value;
                      return (
                        <div
                          key={cf.id}
                          className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded text-[11px] ${
                            isActive ? 'bg-[#F3EFFA] text-[#5B3B8C] font-semibold' : 'bg-white text-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => applyTypoPatch({ fontFamily: cf.value })}
                            className="border-0 bg-transparent p-0 text-left truncate flex-1"
                            style={{ fontFamily: cf.value, color: 'inherit' }}
                            title={`Apply ${cf.label}`}
                          >
                            {cf.label}
                          </button>
                          <button
                            type="button"
                            onClick={() => dispatch(deleteAsset(cf.id))}
                            className="btn btn-sm border-0 bg-transparent text-slate-400 hover:text-red-600 p-0"
                            title={`Delete ${cf.label}`}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Font Weight, Font Style (Normal/Italic) & Text Case */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="form-label text-[11px] text-slate-600 mb-0.5">
                      {isSelectionActive ? 'Selection Weight' : 'Font Weight'}
                    </label>
                    <select
                      className="form-select form-select-sm text-xs"
                      value={curWeightNum}
                      onChange={(e) => applyTypoPatch({ fontWeight: e.target.value })}
                    >
                      {!FONT_WEIGHT_OPTIONS.some((o) => o.value === curWeightNum) && (
                        <option value={curWeightNum}>Weight ({curWeightNum})</option>
                      )}
                      {FONT_WEIGHT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label text-[11px] text-slate-600 mb-0.5">
                      {isSelectionActive ? 'Selection Style' : 'Font Style'}
                    </label>
                    <select
                      className="form-select form-select-sm text-xs"
                      value={activeTypo.fontStyle || 'normal'}
                      onChange={(e) => applyTypoPatch({ fontStyle: e.target.value })}
                    >
                      <option value="normal">Normal</option>
                      <option value="italic">Italic</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="form-label text-[11px] text-slate-600 mb-0.5">
                    {isSelectionActive ? 'Selection Text Case' : 'Text Case'}
                  </label>
                  <div className="flex gap-1">
                    {[
                      { id: 'none', label: '—', title: 'As Typed' },
                      { id: 'uppercase', label: 'AA', title: 'UPPERCASE' },
                      { id: 'lowercase', label: 'aa', title: 'lowercase' },
                      { id: 'capitalize', label: 'Aa', title: 'Capitalize Words' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        title={c.title}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyTypoPatch({ textTransform: c.id })}
                        className={`btn btn-sm py-0.5 px-1 flex-1 text-[11px] ${
                          (activeTypo.textTransform || 'none') === c.id
                            ? 'btn-dark'
                            : 'btn-outline-secondary'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="form-label text-[11px] text-slate-600 mb-0.5">
                    {isSelectionActive ? 'Selection Size (px)' : 'Font Size (px)'}
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Decrease Font Size"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const next = Math.max(8, Number(activeTypo.fontSize || 13) - 1);
                        setFontSizeDraft(null);
                        applyTypoPatch({ fontSize: next });
                      }}
                      className="btn btn-sm btn-outline-secondary px-1.5 py-0.5"
                    >
                      <Minus size={11} />
                    </button>
                    <input
                      type="number"
                      min={8}
                      max={140}
                      className="form-control form-control-sm tabular-nums text-center px-1"
                      value={fontSizeDraft !== null ? fontSizeDraft : String(activeTypo.fontSize || 13)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFontSizeDraft(raw);
                        if (raw !== '' && !Number.isNaN(Number(raw))) {
                          const num = Number(raw);
                          if (num >= 6) applyTypoPatch({ fontSize: Math.min(140, num) });
                        }
                      }}
                      onBlur={() => {
                        if (fontSizeDraft !== null) {
                          const parsed = Number(fontSizeDraft);
                          applyTypoPatch({
                            fontSize:
                              fontSizeDraft === '' || Number.isNaN(parsed)
                                ? 13
                                : Math.max(8, Math.min(140, parsed)),
                          });
                        }
                        setFontSizeDraft(null);
                      }}
                    />
                    <button
                      type="button"
                      title="Increase Font Size"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const next = Math.min(140, Number(activeTypo.fontSize || 13) + 1);
                        setFontSizeDraft(null);
                        applyTypoPatch({ fontSize: next });
                      }}
                      className="btn btn-sm btn-outline-secondary px-1.5 py-0.5"
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="form-label text-[11px] text-slate-600 mb-0.5">
                    {isSelectionActive ? 'Letter Spacing (px)' : 'Letter Spacing'}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={-4}
                    max={20}
                    className="form-control form-control-sm tabular-nums"
                    value={
                      letterSpacingDraft !== null
                        ? letterSpacingDraft
                        : String(activeTypo.letterSpacing ?? 0)
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      setLetterSpacingDraft(raw);
                      if (raw !== '' && raw !== '-' && !Number.isNaN(Number(raw))) {
                        applyTypoPatch({ letterSpacing: Math.max(-4, Math.min(20, Number(raw))) });
                      }
                    }}
                    onBlur={() => {
                      if (letterSpacingDraft !== null) {
                        const parsed = Number(letterSpacingDraft);
                        applyTypoPatch({
                          letterSpacing:
                            letterSpacingDraft === '' || Number.isNaN(parsed)
                              ? 0
                              : Math.max(-4, Math.min(20, parsed)),
                        });
                      }
                      setLetterSpacingDraft(null);
                    }}
                  />
                </div>
                <div>
                  <label className="form-label text-[11px] text-slate-600 mb-0.5">Line Height</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.8}
                    max={3}
                    className="form-control form-control-sm tabular-nums"
                    value={lineHeightDraft !== null ? lineHeightDraft : String(s.lineHeight ?? 1.5)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setLineHeightDraft(raw);
                      if (raw !== '' && !Number.isNaN(Number(raw))) {
                        const num = Number(raw);
                        if (num >= 0.8) updateStyle({ lineHeight: Math.min(3, num) });
                      }
                    }}
                    onBlur={() => {
                      if (lineHeightDraft !== null) {
                        const parsed = Number(lineHeightDraft);
                        updateStyle({
                          lineHeight:
                            lineHeightDraft === '' || Number.isNaN(parsed)
                              ? 1.5
                              : Math.max(0.8, Math.min(3, parsed)),
                        });
                      }
                      setLineHeightDraft(null);
                    }}
                  />
                </div>
                <div>
                  <label className="form-label text-[11px] text-slate-600 mb-0.5">Padding (px)</label>
                  <input
                    type="number"
                    min={0}
                    max={64}
                    className="form-control form-control-sm tabular-nums"
                    value={paddingDraft !== null ? paddingDraft : String(s.padding ?? 4)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setPaddingDraft(raw);
                      if (raw !== '' && !Number.isNaN(Number(raw))) {
                        updateStyle({ padding: Math.max(0, Math.min(64, Number(raw))) });
                      }
                    }}
                    onBlur={() => {
                      if (paddingDraft !== null) {
                        const parsed = Number(paddingDraft);
                        updateStyle({
                          padding:
                            paddingDraft === '' || Number.isNaN(parsed)
                              ? 0
                              : Math.max(0, Math.min(64, parsed)),
                        });
                      }
                      setPaddingDraft(null);
                    }}
                  />
                </div>
              </div>

              {/* Text Color & Selection Highlight */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="form-label text-[11px] text-slate-600 mb-0.5">
                      {isSelectionActive ? 'Selection Color' : 'Text Color'}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        className="form-control form-control-color shrink-0"
                        value={activeTypo.color || '#1E293B'}
                        onChange={(e) => applyTypoPatch({ color: e.target.value })}
                      />
                      <input
                        type="text"
                        className="form-control form-control-sm font-mono-tabular text-xs"
                        value={activeTypo.color || '#1E293B'}
                        onChange={(e) => applyTypoPatch({ color: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 flex items-center justify-between mb-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Highlighter size={10} />
                        <span>Highlight</span>
                      </span>
                      {isEditingActiveText && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            if (isSelectionActive && onApplyInlineStyle) {
                              onApplyInlineStyle({ backgroundColor: 'transparent' });
                            } else {
                              runRichCmd('hiliteColor', 'transparent');
                            }
                          }}
                          className="text-[10px] text-slate-500 hover:text-slate-800 border-0 bg-transparent p-0"
                        >
                          Clear
                        </button>
                      )}
                    </label>
                    <input
                      type="color"
                      disabled={!isEditingActiveText}
                      title={
                        isEditingActiveText
                          ? 'Highlight selected text'
                          : 'Enter Edit Text mode to highlight words'
                      }
                      className="form-control form-control-color w-100"
                      value={activeTypo.backgroundColor || '#FEF08A'}
                      onChange={(e) => {
                        if (isSelectionActive && onApplyInlineStyle) {
                          onApplyInlineStyle({ backgroundColor: e.target.value });
                        } else {
                          runRichCmd('hiliteColor', e.target.value);
                        }
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={`txt-${hex}`}
                      type="button"
                      title={hex}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyTypoPatch({ color: hex })}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        backgroundColor: hex,
                        border:
                          (activeTypo.color || '').toUpperCase() === hex.toUpperCase()
                            ? '2px solid #5B3B8C'
                            : '1px solid #CBD5E1',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="form-label text-[11px] text-slate-600 mb-0.5">
                  Insert Special Character
                </label>
                <div className="flex flex-wrap gap-1">
                  {SPECIAL_CHARS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        runRichCmd('insertText', ch);
                      }}
                      className="btn btn-sm btn-outline-secondary px-1.5 py-0.5 text-xs"
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Image / Logo Card Controls */}
      {isImageLike && (
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div>
            <label className="form-label text-xs font-semibold text-slate-700 mb-1">
              Built-in Institutional Emblems
            </label>
            <select
              className="form-select form-select-sm text-xs"
              value={el.src?.startsWith('svg:') ? el.src : ''}
              onChange={(e) => {
                if (e.target.value) onUpdateElement(el.id, { src: e.target.value }, true);
              }}
            >
              <option value="">-- Select Built-In Logo --</option>
              <option value="svg:nic-logo">NIC Logo (White)</option>
              <option value="svg:nic-logo-dark">NIC Logo (Dark)</option>
              <option value="svg:digital-india">Digital India</option>
              <option value="svg:prayas-logo">PRAYAS Logo</option>
              <option value="svg:vias-logo">ViAS Logo</option>
            </select>
          </div>

          <div>
            <label className="form-label text-xs font-semibold text-slate-700 mb-1">
              Or Replace With Uploaded Asset ({assets.filter((a) => !isFontAsset(a)).length})
            </label>
            <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto p-1 bg-slate-50 rounded border border-slate-200">
              {assets.filter((a) => !isFontAsset(a)).length === 0 ? (
                <div className="col-span-3 text-[11px] text-slate-400 text-center py-3">
                  No uploaded image assets yet
                </div>
              ) : (
                assets
                  .filter((a) => !isFontAsset(a))
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        onUpdateElement(el.id, { src: a.dataUrl || a.url, alt: a.originalName }, true)
                      }
                      className="p-1 bg-white border border-slate-200 rounded hover:border-[#5B3B8C] h-14 flex items-center justify-center"
                      title={a.originalName}
                    >
                      <img
                        src={a.dataUrl || resolveAssetUrl(a.url)}
                        alt={a.originalName}
                        className="max-h-full max-w-full object-contain"
                      />
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stat Cards Controls */}
      {el.type === 'stat-cards' && el.cards && (
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700">Statistical Cards Content</div>
          {el.cards.map((card, idx) => (
            <div key={card.id || idx} className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  className="form-control form-control-sm text-xs"
                  value={card.label}
                  placeholder="Label"
                  onChange={(e) => {
                    const nextCards = el.cards.map((c, i) =>
                      i === idx ? { ...c, label: e.target.value } : c
                    );
                    onUpdateElement(el.id, { cards: nextCards }, true);
                  }}
                />
                <input
                  type="text"
                  className="form-control form-control-sm text-xs tabular-nums"
                  value={card.value}
                  placeholder="Value"
                  onChange={(e) => {
                    const nextCards = el.cards.map((c, i) =>
                      i === idx ? { ...c, value: e.target.value } : c
                    );
                    onUpdateElement(el.id, { cards: nextCards }, true);
                  }}
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  className="form-select form-select-sm text-xs"
                  value={card.iconKey}
                  onChange={(e) => {
                    const nextCards = el.cards.map((c, i) =>
                      i === idx ? { ...c, iconKey: e.target.value } : c
                    );
                    onUpdateElement(el.id, { cards: nextCards }, true);
                  }}
                >
                  <option value="pie">Pie Chart</option>
                  <option value="building">Ministry Building</option>
                  <option value="network">Network Nodes</option>
                  <option value="kpi">KPI Badge</option>
                </select>
                <input
                  type="color"
                  className="form-control form-control-color"
                  value={card.iconColor || '#6E479E'}
                  onChange={(e) => {
                    const nextCards = el.cards.map((c, i) =>
                      i === idx ? { ...c, iconColor: e.target.value } : c
                    );
                    onUpdateElement(el.id, { cards: nextCards }, true);
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table Editor Controls */}
      {el.type === 'table' && el.rows && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Table Cells</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  const cols = el.rows[0]?.length || 2;
                  onUpdateElement(
                    el.id,
                    { rows: [...el.rows, Array(cols).fill('Cell')] },
                    true
                  );
                }}
                className="btn btn-sm btn-outline-secondary text-[11px] px-2 py-0.5"
              >
                + Row
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateElement(
                    el.id,
                    { rows: el.rows.map((r) => [...r, 'Col']) },
                    true
                  );
                }}
                className="btn btn-sm btn-outline-secondary text-[11px] px-2 py-0.5"
              >
                + Col
              </button>
            </div>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {el.rows.map((row, rIdx) => (
              <div key={rIdx} className="flex gap-1">
                {row.map((cell, cIdx) => (
                  <input
                    key={cIdx}
                    type="text"
                    className="form-control form-control-sm text-xs px-1.5"
                    value={cell}
                    onChange={(e) => {
                      const nextRows = el.rows.map((r, ri) =>
                        ri === rIdx ? r.map((c, ci) => (ci === cIdx ? e.target.value : c)) : r
                      );
                      onUpdateElement(el.id, { rows: nextRows }, true);
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Image Fit & Padding (Images & Logo-Cards) */}
      {isImageLike && (
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Image Fit</label>
            <select
              className="form-select form-select-sm text-xs"
              value={s.objectFit || 'contain'}
              onChange={(e) => updateStyle({ objectFit: e.target.value })}
            >
              <option value="contain">Contain</option>
              <option value="cover">Cover (Crop)</option>
              <option value="fill">Stretch</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Inner Padding (px)</label>
            <input
              type="number"
              min={0}
              max={48}
              className="form-control form-control-sm font-mono-tabular text-xs"
              value={s.padding ?? (el.type === 'logo-card' ? 8 : 0)}
              onChange={(e) => updateStyle({ padding: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
        </div>
      )}

      {/* Shape Geometry, Fill & Background (Shapes, Images, Logo-Cards, Stat Cards, Text Boxes) */}
      {(isShapeLike || isImageLike || isStatCards || isTextLike) && (
        <div className="space-y-3 pt-2 border-t border-slate-200">
          {isShapeLike && (
            <div>
              <label className="form-label text-xs font-semibold text-slate-700 mb-1">Shape Geometry</label>
              <select
                className="form-select form-select-sm text-xs"
                value={activeShapeKind}
                onChange={(e) => {
                  const nextKind = e.target.value;
                  onUpdateElement(
                    el.id,
                    {
                      type: nextKind === 'line' ? 'divider' : 'shape',
                      shapeKind: nextKind,
                    },
                    true
                  );
                }}
              >
                {SHAPE_CATEGORIES.map((cat) => (
                  <optgroup key={cat.id} label={cat.label}>
                    {cat.items.map((item) => (
                      <option key={item.kind} value={item.kind}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="form-label text-xs font-semibold text-slate-700 mb-1">
              {isTextLike
                ? 'Text Box Background'
                : isImageLike
                ? 'Graphic Background'
                : isStatCards
                ? 'Ribbon Background'
                : supportsBackdropFill
                ? 'Shape / Pattern Color'
                : 'Background & Fill'}
            </label>
            <div className="flex gap-1 p-1 bg-slate-100 rounded-md mb-2">
              {[
                { id: 'solid', label: 'Solid' },
                { id: 'gradient', label: 'Gradient' },
                { id: 'none', label: 'No Fill' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    updateStyle({
                      fillType: m.id,
                      backgroundColor:
                        m.id === 'none'
                          ? 'transparent'
                          : s.backgroundColor && s.backgroundColor !== 'transparent'
                          ? s.backgroundColor
                          : defaultSolidFill,
                      backgroundGradient: undefined,
                    })
                  }
                  className={`flex-1 py-1 text-[11px] font-medium rounded border-0 ${
                    fillMode === m.id ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {fillMode === 'solid' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    className="form-control form-control-color"
                    value={s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : defaultSolidFill}
                    onChange={(e) =>
                      updateStyle({ fillType: 'solid', backgroundColor: e.target.value, backgroundGradient: undefined })
                    }
                  />
                  <input
                    type="text"
                    className="form-control form-control-sm font-mono-tabular text-xs"
                    value={s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : defaultSolidFill}
                    onChange={(e) =>
                      updateStyle({ fillType: 'solid', backgroundColor: e.target.value, backgroundGradient: undefined })
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() =>
                        updateStyle({ fillType: 'solid', backgroundColor: hex, backgroundGradient: undefined })
                      }
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 4,
                        backgroundColor: hex,
                        border: '1px solid #CBD5E1',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {fillMode === 'gradient' && (
              <div className="space-y-2 p-2 rounded border border-slate-200 bg-slate-50">
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Start</label>
                    <input
                      type="color"
                      className="form-control form-control-color w-100"
                      value={s.gradientStart || '#6E479E'}
                      onChange={(e) =>
                        updateStyle({ fillType: 'gradient', gradientStart: e.target.value, backgroundGradient: undefined })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">End</label>
                    <input
                      type="color"
                      className="form-control form-control-color w-100"
                      value={s.gradientEnd || '#D96497'}
                      onChange={(e) =>
                        updateStyle({ fillType: 'gradient', gradientEnd: e.target.value, backgroundGradient: undefined })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Angle°</label>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      className="form-control form-control-sm font-mono-tabular text-xs"
                      value={s.gradientAngle ?? 90}
                      onChange={(e) =>
                        updateStyle({ fillType: 'gradient', gradientAngle: Number(e.target.value), backgroundGradient: undefined })
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1">
                  <div className="flex gap-1">
                    {GRADIENT_PRESETS.map((gp) => (
                      <button
                        key={gp.id}
                        type="button"
                        title={gp.label}
                        onClick={() =>
                          updateStyle({
                            fillType: 'gradient',
                            gradientStart: gp.start,
                            gradientEnd: gp.end,
                            gradientAngle: gp.angle,
                            backgroundGradient: undefined,
                          })
                        }
                        style={{
                          width: 22,
                          height: 18,
                          borderRadius: 4,
                          background: `linear-gradient(${gp.angle}deg, ${gp.start}, ${gp.end})`,
                          border: '1px solid #CBD5E1',
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    title="Swap Gradient Colors"
                    onClick={() =>
                      updateStyle({
                        fillType: 'gradient',
                        gradientStart: s.gradientEnd || '#D96497',
                        gradientEnd: s.gradientStart || '#6E479E',
                        backgroundGradient: undefined,
                      })
                    }
                    className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 text-[10px] d-inline-flex align-items-center gap-1"
                  >
                    <ArrowLeftRight size={10} />
                    <span>Swap</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Container Background behind SVG Shapes & Pattern Strips */}
          {supportsBackdropFill && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="form-label text-xs font-semibold text-slate-700 mb-0">
                  Container Background
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-500">Pad</span>
                  <input
                    type="number"
                    min={0}
                    max={48}
                    className="form-control form-control-sm px-1 font-mono-tabular text-[11px]"
                    style={{ width: '52px' }}
                    value={s.padding ?? 0}
                    onChange={(e) => updateStyle({ padding: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </div>
              </div>

              <div className="flex gap-1 p-1 bg-slate-100 rounded-md">
                {[
                  { id: 'none', label: 'None' },
                  { id: 'solid', label: 'Solid' },
                  { id: 'gradient', label: 'Gradient' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      updateStyle({
                        backdropFillType: m.id,
                        backdropColor:
                          m.id === 'solid'
                            ? s.backdropColor && s.backdropColor !== 'transparent'
                              ? s.backdropColor
                              : '#F3EFFA'
                            : m.id === 'none'
                            ? 'transparent'
                            : s.backdropColor,
                      })
                    }
                    className={`flex-1 py-1 text-[11px] font-medium rounded border-0 ${
                      backdropMode === m.id ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-600'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {backdropMode === 'solid' && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      className="form-control form-control-color"
                      value={s.backdropColor && s.backdropColor !== 'transparent' ? s.backdropColor : '#F3EFFA'}
                      onChange={(e) => updateStyle({ backdropFillType: 'solid', backdropColor: e.target.value })}
                    />
                    <input
                      type="text"
                      className="form-control form-control-sm font-mono-tabular text-xs"
                      value={s.backdropColor && s.backdropColor !== 'transparent' ? s.backdropColor : '#F3EFFA'}
                      onChange={(e) => updateStyle({ backdropFillType: 'solid', backdropColor: e.target.value })}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.map((hex) => (
                      <button
                        key={`bd-${hex}`}
                        type="button"
                        title={hex}
                        onClick={() => updateStyle({ backdropFillType: 'solid', backdropColor: hex })}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 4,
                          backgroundColor: hex,
                          border: '1px solid #CBD5E1',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {backdropMode === 'gradient' && (
                <div className="grid grid-cols-3 gap-1.5 p-2 rounded border border-slate-200 bg-slate-50">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Start</label>
                    <input
                      type="color"
                      className="form-control form-control-color w-100"
                      value={s.backdropGradientStart || '#F3EFFA'}
                      onChange={(e) =>
                        updateStyle({ backdropFillType: 'gradient', backdropGradientStart: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">End</label>
                    <input
                      type="color"
                      className="form-control form-control-color w-100"
                      value={s.backdropGradientEnd || '#E0E7FF'}
                      onChange={(e) =>
                        updateStyle({ backdropFillType: 'gradient', backdropGradientEnd: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Angle°</label>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      className="form-control form-control-sm font-mono-tabular text-xs"
                      value={s.backdropGradientAngle ?? 135}
                      onChange={(e) =>
                        updateStyle({ backdropFillType: 'gradient', backdropGradientAngle: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stroke & Border (Shapes, Graphics, Images, Logo-Cards, Stat Cards, Text Boxes) */}
      {(isShapeLike || isImageLike || isTextLike || isStatCards) && (
        <div className="pt-2 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <label className="form-label text-xs font-semibold text-slate-700 mb-0">Stroke &amp; Border</label>
            {effectiveBorderWidth > 0 && (
              <button
                type="button"
                onClick={() => updateStyle({ borderWidth: 0 })}
                className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px]"
              >
                None
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className="text-[10px] text-slate-500 block">Color</label>
              <input
                type="color"
                className="form-control form-control-color w-100"
                value={effectiveBorderColor}
                onChange={(e) =>
                  updateStyle({
                    borderColor: e.target.value,
                    borderWidth: effectiveBorderWidth === 0 ? 2 : effectiveBorderWidth,
                  })
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">Width (px)</label>
              <input
                type="number"
                min={0}
                max={24}
                className="form-control form-control-sm tabular-nums text-xs"
                value={effectiveBorderWidth}
                onChange={(e) =>
                  updateStyle({
                    borderWidth: Math.max(0, Number(e.target.value) || 0),
                    borderColor: effectiveBorderColor,
                  })
                }
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-500 block">Style</label>
              <select
                className="form-select form-select-sm text-xs"
                value={s.borderStyle || 'solid'}
                onChange={(e) =>
                  updateStyle({
                    borderStyle: e.target.value,
                    borderWidth: effectiveBorderWidth === 0 ? 2 : effectiveBorderWidth,
                    borderColor: effectiveBorderColor,
                  })
                }
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {[0, 1, 2, 4, 8].map((bw) => (
              <button
                key={bw}
                type="button"
                onClick={() =>
                  updateStyle({
                    borderWidth: bw,
                    borderColor: effectiveBorderColor,
                  })
                }
                className={`btn btn-sm py-0.5 px-1 flex-1 text-[10px] ${
                  effectiveBorderWidth === bw ? 'btn-dark' : 'btn-outline-secondary'
                }`}
              >
                {bw === 0 ? '0px' : `${bw}px`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Figma-Style Effects Panel (Shadow Presets + Custom Drop/Inner Shadow + Layer Blur) */}
      <div className="pt-2 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Effects &amp; Shadows</span>
          {shadowEnabled && (
            <button
              type="button"
              onClick={() => applyShadowPreset(SHADOW_PRESETS[0])}
              className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px]"
            >
              Clear
            </button>
          )}
        </div>

        {/* Shadow Presets Grid */}
        <div className="grid grid-cols-4 gap-1">
          {SHADOW_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyShadowPreset(preset)}
              className={`btn btn-sm py-1 px-1 text-[11px] ${
                activeShadowPreset === preset.id ? 'btn-dark' : 'btn-outline-secondary'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Detailed Figma Shadow Inspector */}
        {shadowEnabled && (
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex gap-1 p-0.5 bg-slate-200/70 rounded">
              {[
                { label: 'Drop Shadow', inset: false },
                { label: 'Inner Shadow', inset: true },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => updateCustomShadow({ shadowInset: opt.inset })}
                  className={`flex-1 py-0.5 text-[11px] font-medium rounded border-0 ${
                    Boolean(shadowInset) === opt.inset
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'bg-transparent text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <div>
                <label className="text-[10px] text-slate-500 block">X (px)</label>
                <input
                  type="number"
                  min={-60}
                  max={60}
                  className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                  value={shadowX}
                  onChange={(e) => updateCustomShadow({ shadowX: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block">Y (px)</label>
                <input
                  type="number"
                  min={-60}
                  max={60}
                  className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                  value={shadowY}
                  onChange={(e) => updateCustomShadow({ shadowY: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block">Blur</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                  value={shadowBlur}
                  onChange={(e) => updateCustomShadow({ shadowBlur: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block">Spread</label>
                <input
                  type="number"
                  min={-30}
                  max={40}
                  className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                  value={shadowSpread}
                  onChange={(e) => updateCustomShadow({ shadowSpread: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 items-center">
              <div>
                <label className="text-[10px] text-slate-500 block">Shadow Color</label>
                <input
                  type="color"
                  className="form-control form-control-color w-100"
                  value={shadowColor}
                  onChange={(e) => updateCustomShadow({ shadowColor: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
                  <span>Shadow Opacity</span>
                  <span className="font-mono-tabular">{Math.round(shadowOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  className="form-range"
                  value={shadowOpacity}
                  onChange={(e) => updateCustomShadow({ shadowOpacity: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Layer Blur */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-600 mb-0.5">
            <span>Layer Blur</span>
            <span className="font-mono-tabular">{s.blur || 0}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            step={1}
            className="form-range"
            value={s.blur || 0}
            onChange={(e) => updateStyle({ blur: Number(e.target.value) })}
          />
        </div>
      </div>
    </div>
  );
}
