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
  PenTool,
  Spline,
  PlusCircle,
  MinusCircle,
  CornerDownRight,
  Shapes,
  Image as ImageIcon,
  ImageOff,
  Paintbrush,
  ClipboardPaste,
  Sparkles,
  Grid,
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
  clonePathNodes,
  convertElementToCustomShape,
  convertNodesToCorner,
  convertNodesToSmooth,
  convertNodesToSymmetric,
  convertSegmentToCurve,
  deleteNodesFromPath,
  detectPredefinedShapeFromPath,
  insertPointOnSegment,
  refitCustomShapeBounds,
} from '../../shared/customShapeHelpers';
import {
  BLEND_MODES,
  PATTERN_PRESETS,
  SHADOW_PRESETS,
  buildCssGradient,
  formatCornerRadius,
  normalizeGradientConfig,
  parseCornerRadius,
  resolveElementGradientConfig,
  resolveShadowLayers,
} from '../../shared/styleHelpers';
import GradientEditorControl from './GradientEditorControl';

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
  onCaptureSnapshot,
  isEditingPoints = false,
  pointToolMode = 'edit',
  pointSelection = { elementId: null, nodeIds: [], segIdx: null },
  onSetEditingPoints,
  onSetPointToolMode,
  onPointSelectionChange,
  hasClipboardStyle = false,
  onCopyStyle,
  onPasteStyle,
  onResetTransform,
  onRequestReshapeElement,
}) {
  const dispatch = useDispatch();
  const [linkInput, setLinkInput] = useState('');
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [fontUploading, setFontUploading] = useState(false);
  const [fontUploadError, setFontUploadError] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');
  const [imageDropActive, setImageDropActive] = useState(false);
  const [showFontBrowser, setShowFontBrowser] = useState(false);
  const [independentCorners, setIndependentCorners] = useState(false);
  const [alignTarget, setAlignTarget] = useState('auto');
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
    setImageUploadError('');
    setAlignTarget('auto');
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
      pageDims.h,
      alignTarget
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

          {hasClipboardStyle && (
            <button
              type="button"
              onClick={() => onPasteStyle?.()}
              className="btn btn-sm btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-1.5 text-xs"
              title="Paste Copied Style to All Selected (Ctrl+Alt+V)"
            >
              <ClipboardPaste size={13} />
              <span>Paste Style to Selection</span>
            </button>
          )}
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
            {alignmentContext.canTogglePageTarget ? (
              <div className="flex gap-0.5 p-0.5 bg-slate-100 rounded shrink-0">
                <button
                  type="button"
                  onClick={() => setAlignTarget('children')}
                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                    isContainerMode ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-500'
                  }`}
                >
                  Children
                </button>
                <button
                  type="button"
                  onClick={() => setAlignTarget('page')}
                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                    !isContainerMode ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-500'
                  }`}
                >
                  Page
                </button>
              </div>
            ) : isContainerMode ? (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3EFFA] text-[#5B3B8C] shrink-0">
                {alignmentContext.directTargets.length}{' '}
                {alignmentContext.directTargets.length === 1 ? 'child' : 'children'}
              </span>
            ) : null}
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
                onClick={() => onAlignElements?.(id, alignTarget)}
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
              onClick={() => onAlignElements?.('distribute-h', alignTarget)}
              className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
            >
              <AlignHorizontalDistributeCenter size={12} />
              <span>Distribute H</span>
            </button>
            <button
              type="button"
              disabled={!canDistributeSelection}
              title={`Distribute Vertically ${alignSuffix}`}
              onClick={() => onAlignElements?.('distribute-v', alignTarget)}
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

          <div className="space-y-2">
            <label className="form-label text-xs font-semibold text-slate-700 mb-0">
              Page Background
            </label>
            <div className="flex gap-1 p-1 bg-slate-100 rounded-md">
              {[
                { id: 'solid', label: 'Solid' },
                { id: 'gradient', label: 'Gradient' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdatePageProps({
                      backgroundFillType: m.id,
                      backgroundColor: activePage?.backgroundColor || '#FFFFFF',
                      backgroundGradientConfig:
                        m.id === 'gradient'
                          ? normalizeGradientConfig(
                              activePage?.backgroundGradientConfig,
                              activePage?.backgroundColor || '#FFFFFF',
                              '#F3EFFA',
                              135
                            )
                          : activePage?.backgroundGradientConfig,
                    })
                  }
                  className={`flex-1 py-1 text-[11px] font-medium rounded border-0 ${
                    (activePage?.backgroundFillType || 'solid') === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'bg-transparent text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {(activePage?.backgroundFillType || 'solid') === 'solid' ? (
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  className="form-control form-control-color"
                  value={activePage?.backgroundColor || '#FFFFFF'}
                  onChange={(e) =>
                    onUpdatePageProps({ backgroundFillType: 'solid', backgroundColor: e.target.value })
                  }
                />
                <input
                  type="text"
                  className="form-control form-control-sm font-mono-tabular text-xs"
                  value={activePage?.backgroundColor || '#FFFFFF'}
                  onChange={(e) =>
                    onUpdatePageProps({ backgroundFillType: 'solid', backgroundColor: e.target.value })
                  }
                />
              </div>
            ) : (
              <GradientEditorControl
                compact
                value={normalizeGradientConfig(
                  activePage?.backgroundGradientConfig,
                  activePage?.backgroundColor || '#FFFFFF',
                  '#F3EFFA',
                  135
                )}
                onCaptureSnapshot={onCaptureSnapshot}
                onChange={(cfg, record) =>
                  onUpdatePageProps(
                    {
                      backgroundFillType: 'gradient',
                      backgroundGradientConfig: cfg,
                    },
                    record
                  )
                }
              />
            )}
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

  const updateStyle = (patch, recordHistory = true) =>
    onUpdateElement(el.id, { style: patch }, recordHistory);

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

  const shadowLayers = resolveShadowLayers(s);
  const activeShadowPreset =
    Array.isArray(s.shadows) && s.shadows.length > 0
      ? s.shadows.some((l) => l.enabled !== false)
        ? s.shadowPreset || 'custom'
        : 'none'
      : s.shadowPreset || (s.shadow ? 'medium' : 'none');
  const shadowEnabled = shadowLayers.some((l) => l.enabled);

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

  const commitShadowLayers = (nextLayers, presetId = 'custom') => {
    const enabled = nextLayers.filter((l) => l.enabled !== false);
    const primary = enabled[0];
    updateStyle({
      shadows: nextLayers,
      shadowPreset: enabled.length > 0 ? presetId : 'none',
      shadow: enabled.length > 0,
      shadowX: primary ? primary.x : 0,
      shadowY: primary ? primary.y : 0,
      shadowBlur: primary ? primary.blur : 0,
      shadowSpread: primary ? primary.spread || 0 : 0,
      shadowColor: primary ? primary.color : '#0F172A',
      shadowOpacity: primary ? primary.opacity : 0,
      shadowInset: primary ? Boolean(primary.inset) : false,
    });
  };

  const applyShadowPreset = (preset) => {
    if (!preset.shadow) {
      commitShadowLayers([], 'none');
      return;
    }
    commitShadowLayers(
      [
        {
          id: `sh-${preset.id}`,
          type: preset.shadowInset ? 'inner' : preset.id === 'glow' ? 'glow' : 'drop',
          enabled: true,
          x: preset.shadowX,
          y: preset.shadowY,
          blur: preset.shadowBlur,
          spread: preset.shadowSpread,
          color: preset.shadowColor,
          opacity: preset.shadowOpacity,
          inset: Boolean(preset.shadowInset),
        },
      ],
      preset.id
    );
  };

  const addShadowLayer = (type = 'drop') => {
    const template =
      type === 'inner'
        ? { x: 0, y: 4, blur: 12, spread: 0, color: '#0F172A', opacity: 0.28, inset: true }
        : type === 'glow'
        ? { x: 0, y: 0, blur: 22, spread: 4, color: '#6E479E', opacity: 0.48, inset: false }
        : { x: 0, y: 8, blur: 20, spread: 0, color: '#0F172A', opacity: 0.2, inset: false };
    commitShadowLayers(
      [
        ...shadowLayers,
        {
          id: `sh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          type,
          enabled: true,
          ...template,
        },
      ],
      'custom'
    );
  };

  const updateShadowLayerAt = (index, patch) => {
    const next = shadowLayers.map((layer, idx) =>
      idx === index
        ? {
            ...layer,
            ...patch,
            type:
              patch.inset !== undefined
                ? patch.inset
                  ? 'inner'
                  : layer.type === 'glow'
                  ? 'glow'
                  : 'drop'
                : patch.type || layer.type,
          }
        : layer
    );
    commitShadowLayers(next, 'custom');
  };

  const removeShadowLayerAt = (index) => {
    commitShadowLayers(shadowLayers.filter((_, idx) => idx !== index), 'custom');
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
            {el.name || (isShapeLike ? `Shape · ${el.shapeKind || 'rect'}` : `${el.type} Properties`)}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-tabular">
            {el.semanticRole || 'element'} · z:{el.zIndex || 1}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Copy Style (Ctrl+Alt+C)"
            onClick={() => onCopyStyle?.(el.id)}
            className="btn btn-sm btn-outline-secondary p-1"
          >
            <Paintbrush size={13} />
          </button>
          {hasClipboardStyle && (
            <button
              type="button"
              title="Paste Style (Ctrl+Alt+V)"
              onClick={() => onPasteStyle?.(el.id)}
              className="btn btn-sm btn-outline-primary p-1"
            >
              <ClipboardPaste size={13} />
            </button>
          )}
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
          pageDims.h,
          alignTarget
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
              {alignmentContext.canTogglePageTarget ? (
                <div className="flex gap-0.5 p-0.5 bg-slate-100 rounded shrink-0">
                  <button
                    type="button"
                    onClick={() => setAlignTarget('children')}
                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                      isContainerMode ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-500'
                    }`}
                  >
                    Children
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlignTarget('page')}
                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                      !isContainerMode ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-500'
                    }`}
                  >
                    Page
                  </button>
                </div>
              ) : isContainerMode ? (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3EFFA] text-[#5B3B8C] shrink-0">
                  {alignmentContext.directTargets.length}{' '}
                  {alignmentContext.directTargets.length === 1 ? 'child' : 'children'}
                </span>
              ) : null}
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
                  onClick={() => onAlignElement(el.id, id, alignTarget)}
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
                  onClick={() => onAlignElement(el.id, 'distribute-h', alignTarget)}
                  className="btn btn-sm btn-outline-secondary py-1 px-1.5 flex-1 d-flex align-items-center justify-content-center gap-1 text-[11px]"
                >
                  <AlignHorizontalDistributeCenter size={12} />
                  <span>Distribute H</span>
                </button>
                <button
                  type="button"
                  disabled={!canDistribute}
                  title="Distribute Children Vertically inside Container"
                  onClick={() => onAlignElement(el.id, 'distribute-v', alignTarget)}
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
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs font-semibold text-slate-700">Position &amp; Frame</span>
          <div className="flex items-center gap-1">
            {(Boolean(s.rotation) || Boolean(s.flipX) || Boolean(s.flipY)) && (
              <button
                type="button"
                title="Reset Rotation & Flip"
                onClick={() =>
                  onResetTransform
                    ? onResetTransform(el.id)
                    : updateStyle({ rotation: 0, flipX: false, flipY: false })
                }
                className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 d-inline-flex align-items-center gap-1 text-[11px]"
              >
                <RotateCcw size={10} />
                <span>Reset</span>
              </button>
            )}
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
        {!isLine && activeShapeKind !== 'custom' && (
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
              <div className="space-y-2">
                {!isSelectionActive && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700">Text Fill</span>
                    <div className="flex gap-1 p-0.5 bg-slate-100 rounded">
                      {[
                        { id: 'solid', label: 'Solid' },
                        { id: 'gradient', label: 'Gradient' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            updateStyle({
                              textFillType: m.id,
                              textGradient:
                                m.id === 'gradient'
                                  ? resolveElementGradientConfig(s, 'text')
                                  : s.textGradient,
                            })
                          }
                          className={`px-2 py-0.5 text-[10px] font-medium rounded border-0 ${
                            (s.textFillType || 'solid') === m.id
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'bg-transparent text-slate-600'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isSelectionActive || (s.textFillType || 'solid') === 'solid' ? (
                  <>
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
                            onChange={(e) => {
                              if (isSelectionActive) applyTypoPatch({ color: e.target.value });
                              else updateStyle({ textFillType: 'solid', color: e.target.value });
                            }}
                          />
                          <input
                            type="text"
                            className="form-control form-control-sm font-mono-tabular text-xs"
                            value={activeTypo.color || '#1E293B'}
                            onChange={(e) => {
                              if (isSelectionActive) applyTypoPatch({ color: e.target.value });
                              else updateStyle({ textFillType: 'solid', color: e.target.value });
                            }}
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
                          onClick={() => {
                            if (isSelectionActive) applyTypoPatch({ color: hex });
                            else updateStyle({ textFillType: 'solid', color: hex });
                          }}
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
                  </>
                ) : (
                  <GradientEditorControl
                    compact
                    value={resolveElementGradientConfig(s, 'text')}
                    onCaptureSnapshot={onCaptureSnapshot}
                    onChange={(cfg, record) =>
                      updateStyle(
                        {
                          textFillType: 'gradient',
                          textGradient: cfg,
                          color: cfg.stops[0]?.color || s.color || '#5B3B8C',
                        },
                        record
                      )
                    }
                  />
                )}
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
          {isShapeLike && activeShapeKind !== 'custom' && (
            <div className="space-y-2">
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
              {!['diagonal-stripes-teal', 'diagonal-stripes-gray', 'dot-grid'].includes(activeShapeKind) && (
                <button
                  type="button"
                  onClick={() => {
                    if (onRequestReshapeElement) {
                      onRequestReshapeElement(el.id);
                      return;
                    }
                    const converted = convertElementToCustomShape(el);
                    if (!converted) return;
                    onUpdateElement(el.id, converted, true);
                    onSetEditingPoints?.(el.id, true);
                  }}
                  className="btn btn-sm btn-outline-primary w-100 d-flex align-items-center justify-content-center gap-1.5 text-xs bg-[#F8F5FC]"
                >
                  <PenTool size={12} />
                  <span>Reshape Shape (Anchor Points)</span>
                </button>
              )}
            </div>
          )}

          {isShapeLike && activeShapeKind === 'custom' && el.customPath && (() => {
            const cp = el.customPath;
            const nodes = cp.nodes || [];
            const activeNodeIds = pointSelection.elementId === el.id ? pointSelection.nodeIds || [] : [];
            const activeSegIdx = pointSelection.elementId === el.id ? pointSelection.segIdx : null;
            const minNodes = cp.closed ? 3 : 2;
            const canDeletePts = activeNodeIds.length > 0 && nodes.length - activeNodeIds.length >= minNodes;
            const detectedShape = detectPredefinedShapeFromPath(cp);

            const applyCustomPath = (nextPath, shouldRefit = true) => {
              if (!nextPath) return;
              if (shouldRefit) {
                const refitted = refitCustomShapeBounds(el, nextPath);
                onUpdateElement(el.id, refitted, true);
              } else {
                onUpdateElement(el.id, { customPath: nextPath }, true);
              }
            };

            return (
              <div className="p-2.5 rounded-lg border border-[#D8C9EE] bg-[#F8F5FC] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#4A2E75] flex items-center gap-1">
                      <PenTool size={12} />
                      <span>Custom Shape Path</span>
                    </div>
                    <div className="text-[10px] text-slate-600">
                      {nodes.length} points · {cp.closed ? 'Closed' : 'Open'}
                      {activeNodeIds.length > 0 ? ` · ${activeNodeIds.length} selected` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetEditingPoints?.(el.id, !isEditingPoints)}
                    className={`btn btn-sm py-0.5 px-2 text-[11px] d-inline-flex align-items-center gap-1 ${
                      isEditingPoints ? 'btn-success' : 'text-white'
                    }`}
                    style={!isEditingPoints ? { backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' } : undefined}
                  >
                    {isEditingPoints ? <Check size={11} /> : <Pencil size={11} />}
                    <span>{isEditingPoints ? 'Done Points' : 'Edit Points'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isEditingPoints) {
                        onSetEditingPoints?.(el.id, true);
                        onSetPointToolMode?.('add');
                        return;
                      }
                      if (activeSegIdx !== null && activeSegIdx !== undefined) {
                        const res = insertPointOnSegment(cp, activeSegIdx, 0.5);
                        if (res) {
                          applyCustomPath(res.customPath, false);
                          const newId = res.insertedId || res.newNodeId;
                          onPointSelectionChange?.(el.id, newId ? [newId] : [], null);
                        }
                      } else {
                        onSetPointToolMode?.(pointToolMode === 'add' ? 'edit' : 'add');
                      }
                    }}
                    className={`btn btn-sm py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1 ${
                      isEditingPoints && pointToolMode === 'add'
                        ? 'btn-dark'
                        : 'btn-outline-secondary bg-white'
                    }`}
                    title="Click an edge on canvas to insert a new point"
                  >
                    <PlusCircle size={11} />
                    <span>Add Point</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canDeletePts}
                    onClick={() => {
                      const nextPath = deleteNodesFromPath(cp, activeNodeIds);
                      if (!nextPath) return;
                      applyCustomPath(nextPath, true);
                      onPointSelectionChange?.(el.id, [], null);
                    }}
                    className="btn btn-sm btn-outline-danger bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    title="Delete selected anchor points (Del)"
                  >
                    <MinusCircle size={11} />
                    <span>Delete Point</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (activeSegIdx !== null && activeSegIdx !== undefined && activeNodeIds.length === 0) {
                        applyCustomPath(convertSegmentToCurve(cp, activeSegIdx), true);
                      } else {
                        const targetIds =
                          activeNodeIds.length > 0 ? activeNodeIds : nodes.map((n) => n.id);
                        applyCustomPath(convertNodesToSmooth(cp, targetIds), true);
                      }
                    }}
                    className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    title="Convert selected points or edge into smooth Bézier curve"
                  >
                    <Spline size={11} />
                    <span>Smooth</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const targetIds =
                        activeNodeIds.length > 0 ? activeNodeIds : nodes.map((n) => n.id);
                      applyCustomPath(convertNodesToSymmetric(cp, targetIds), true);
                    }}
                    className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    title="Convert selected points into mirrored symmetric Bézier handles"
                  >
                    <Sparkles size={11} />
                    <span>Symmetric</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const targetIds =
                        activeNodeIds.length > 0 ? activeNodeIds : nodes.map((n) => n.id);
                      applyCustomPath(convertNodesToCorner(cp, targetIds), true);
                    }}
                    className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1 col-span-2"
                    title="Convert selected points into sharp straight corners"
                  >
                    <CornerDownRight size={11} />
                    <span>Convert to Corner</span>
                  </button>

                  {!cp.closed ? (
                    <button
                      type="button"
                      disabled={nodes.length < 3}
                      onClick={() => {
                        const patch = {
                          customPath: { ...cp, closed: true },
                        };
                        if ((s.fillType === 'none' || s.backgroundColor === 'transparent') && !s.gradientConfig) {
                          patch.style = {
                            fillType: 'solid',
                            backgroundColor: s.borderColor || '#6E479E',
                          };
                        }
                        onUpdateElement(el.id, patch, true);
                      }}
                      className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    >
                      <span>Close Path</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const patch = {
                          customPath: { ...cp, closed: false },
                        };
                        if (!s.borderWidth) {
                          patch.style = {
                            borderWidth: 3,
                            borderColor:
                              s.backgroundColor && s.backgroundColor !== 'transparent'
                                ? s.backgroundColor
                                : s.borderColor || '#6E479E',
                          };
                        }
                        onUpdateElement(el.id, patch, true);
                      }}
                      className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    >
                      <span>Open Path</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const resetNodes = cp.initialNodes?.length
                        ? clonePathNodes(cp.initialNodes)
                        : clonePathNodes(nodes);
                      onUpdateElement(
                        el.id,
                        {
                          customPath: {
                            ...cp,
                            closed: cp.initialClosed ?? cp.closed,
                            nodes: resetNodes,
                          },
                        },
                        true
                      );
                      onPointSelectionChange?.(el.id, [], null);
                    }}
                    className="btn btn-sm btn-outline-secondary bg-white py-1 px-1.5 text-[11px] d-flex align-items-center justify-content-center gap-1"
                    title="Reset points back to initial custom shape geometry"
                  >
                    <RotateCcw size={11} />
                    <span>Reset Shape</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const targetKind = detectedShape?.kind || (cp.closed ? 'rect' : 'line');
                    onSetEditingPoints?.(el.id, false);
                    onUpdateElement(
                      el.id,
                      {
                        type: targetKind === 'line' ? 'divider' : 'shape',
                        shapeKind: targetKind,
                        customPath: undefined,
                        style: {
                          borderRadius: targetKind === 'circle' ? '9999px' : '0px',
                        },
                      },
                      true
                    );
                  }}
                  className="btn btn-sm btn-outline-secondary bg-white w-100 py-1 text-[11px] d-flex align-items-center justify-content-center gap-1"
                >
                  <Shapes size={11} />
                  <span>
                    Convert to Shape{detectedShape ? ` (${detectedShape.label})` : ''}
                  </span>
                </button>
              </div>
            );
          })()}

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
            {(() => {
              const supportsImageAndPattern =
                isShapeLike &&
                !isLine &&
                !['diagonal-stripes-teal', 'diagonal-stripes-gray', 'dot-grid'].includes(activeShapeKind);
              const fillModes = supportsImageAndPattern
                ? [
                    { id: 'solid', label: 'Solid' },
                    { id: 'gradient', label: 'Grad' },
                    { id: 'image', label: 'Image' },
                    { id: 'pattern', label: 'Pattern' },
                    { id: 'none', label: 'None' },
                  ]
                : [
                    { id: 'solid', label: 'Solid' },
                    { id: 'gradient', label: 'Gradient' },
                    { id: 'none', label: 'No Fill' },
                  ];
              const imageAssets = (assets || []).filter((a) => !isFontAsset(a));
              const imgFill = s.imageFill || {};
              const patFill = s.patternFill || {};

              const handleImageFileUpload = async (file) => {
                if (!file) return;
                setImageUploading(true);
                setImageUploadError('');
                try {
                  const uploaded = await dispatch(uploadAsset({ file, category: 'photo' })).unwrap();
                  if (uploaded?.url) {
                    updateStyle({
                      fillType: 'image',
                      imageFill: {
                        fit: 'cover',
                        zoom: 1,
                        offsetX: 0,
                        offsetY: 0,
                        opacity: 1,
                        blur: 0,
                        brightness: 1,
                        overlayType: 'none',
                        overlayOpacity: 0.35,
                        overlayColor: '#0F172A',
                        ...imgFill,
                        src: uploaded.url,
                      },
                    });
                  }
                } catch (err) {
                  setImageUploadError(typeof err === 'string' ? err : err?.message || 'Image upload failed');
                } finally {
                  setImageUploading(false);
                }
              };

              return (
                <>
                  <div className="flex gap-1 p-1 bg-slate-100 rounded-md mb-2">
                    {fillModes.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (m.id === 'image') {
                            updateStyle({
                              fillType: 'image',
                              imageFill: {
                                src: imgFill.src || imageAssets[0]?.url || '',
                                fit: imgFill.fit || 'cover',
                                zoom: imgFill.zoom ?? 1,
                                offsetX: imgFill.offsetX ?? 0,
                                offsetY: imgFill.offsetY ?? 0,
                                opacity: imgFill.opacity ?? 1,
                                blur: imgFill.blur ?? 0,
                                brightness: imgFill.brightness ?? 1,
                                overlayType: imgFill.overlayType || 'none',
                                overlayColor: imgFill.overlayColor || '#0F172A',
                                overlayOpacity: imgFill.overlayOpacity ?? 0.35,
                                overlayGradient: imgFill.overlayGradient,
                              },
                            });
                            return;
                          }
                          if (m.id === 'pattern') {
                            updateStyle({
                              fillType: 'pattern',
                              patternFill: {
                                preset: patFill.preset || 'stripes',
                                color: patFill.color || (s.backgroundColor && s.backgroundColor !== 'transparent' ? s.backgroundColor : '#6E479E'),
                                backgroundColor: patFill.backgroundColor || '#F8FAFC',
                                scale: patFill.scale ?? 1,
                                angle: patFill.angle ?? -38,
                                opacity: patFill.opacity ?? 0.85,
                              },
                            });
                            return;
                          }
                          updateStyle({
                            fillType: m.id,
                            backgroundColor:
                              m.id === 'none'
                                ? 'transparent'
                                : s.backgroundColor && s.backgroundColor !== 'transparent'
                                ? s.backgroundColor
                                : defaultSolidFill,
                            backgroundGradient: undefined,
                          });
                        }}
                        className={`flex-1 py-1 px-1 text-[11px] font-medium rounded border-0 truncate ${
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
                    <GradientEditorControl
                      value={resolveElementGradientConfig(s, 'fill')}
                      onCaptureSnapshot={onCaptureSnapshot}
                      onChange={(cfg, record) =>
                        updateStyle(
                          {
                            fillType: 'gradient',
                            gradientConfig: cfg,
                            gradientStart: cfg.stops[0]?.color || '#6E479E',
                            gradientEnd: cfg.stops[cfg.stops.length - 1]?.color || '#D96497',
                            gradientAngle: cfg.angle,
                            backgroundGradient: buildCssGradient(cfg),
                          },
                          record
                        )
                      }
                    />
                  )}

                  {fillMode === 'image' && (
                    <div className="space-y-2.5 p-2.5 rounded border border-slate-200 bg-slate-50">
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setImageDropActive(true);
                        }}
                        onDragLeave={() => setImageDropActive(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setImageDropActive(false);
                          const droppedAssetUrl = e.dataTransfer?.getData('application/x-patrika-asset-url');
                          if (droppedAssetUrl) {
                            updateStyle({
                              fillType: 'image',
                              imageFill: {
                                fit: 'cover',
                                zoom: 1,
                                offsetX: 0,
                                offsetY: 0,
                                opacity: 1,
                                blur: 0,
                                brightness: 1,
                                overlayType: 'none',
                                overlayOpacity: 0.35,
                                overlayColor: '#0F172A',
                                ...imgFill,
                                src: droppedAssetUrl,
                              },
                            });
                            return;
                          }
                          const file = e.dataTransfer?.files?.[0];
                          if (file && /^image\//i.test(file.type)) {
                            handleImageFileUpload(file);
                          }
                        }}
                        className={`p-2 rounded border border-dashed text-center transition-colors ${
                          imageDropActive
                            ? 'border-[#5B3B8C] bg-[#F3EFFA]'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <label className="btn btn-sm btn-outline-primary flex-1 py-1 text-[11px] d-inline-flex align-items-center justify-content-center gap-1.5 mb-0 cursor-pointer">
                            <Upload size={11} />
                            <span>
                              {imageUploading
                                ? 'Uploading...'
                                : imgFill.src
                                ? 'Replace Image'
                                : 'Upload Image'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/svg+xml"
                              className="hidden"
                              disabled={imageUploading}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleImageFileUpload(file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {imgFill.src && (
                            <button
                              type="button"
                              title="Remove Image Fill (keep shape)"
                              onClick={() =>
                                updateStyle({
                                  fillType: 'solid',
                                  imageFill: undefined,
                                  backgroundColor:
                                    s.backgroundColor && s.backgroundColor !== 'transparent'
                                      ? s.backgroundColor
                                      : defaultSolidFill,
                                })
                              }
                              className="btn btn-sm btn-outline-danger py-1 px-2 text-[11px] d-inline-flex align-items-center gap-1"
                            >
                              <ImageOff size={11} />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          JPG, PNG, SVG, WebP · or drop image onto shape
                        </div>
                        {imageUploadError && (
                          <div className="text-[10px] text-red-600 mt-1">{imageUploadError}</div>
                        )}
                      </div>

                      {imageAssets.length > 0 && (
                        <div>
                          <div className="text-[10px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                            <ImageIcon size={10} />
                            <span>Project Assets</span>
                          </div>
                          <div className="grid grid-cols-5 gap-1 max-h-20 overflow-y-auto">
                            {imageAssets.slice(0, 15).map((asset) => {
                              const activeImg = imgFill.src === asset.url;
                              return (
                                <button
                                  key={asset.id}
                                  type="button"
                                  title={asset.name}
                                  onClick={() =>
                                    updateStyle({
                                      fillType: 'image',
                                      imageFill: {
                                        fit: 'cover',
                                        zoom: 1,
                                        offsetX: 0,
                                        offsetY: 0,
                                        opacity: 1,
                                        blur: 0,
                                        brightness: 1,
                                        overlayType: 'none',
                                        overlayOpacity: 0.35,
                                        overlayColor: '#0F172A',
                                        ...imgFill,
                                        src: asset.url,
                                      },
                                    })
                                  }
                                  className={`p-0.5 rounded border overflow-hidden h-9 bg-white ${
                                    activeImg ? 'border-[#5B3B8C] ring-1 ring-[#5B3B8C]' : 'border-slate-200'
                                  }`}
                                >
                                  <img
                                    src={resolveAssetUrl(asset.url)}
                                    alt={asset.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {imgFill.src && (
                        <>
                          <div className="grid grid-cols-2 gap-1.5 items-end">
                            <div>
                              <label className="text-[10px] text-slate-500 block">Fit Mode</label>
                              <select
                                className="form-select form-select-sm text-xs"
                                value={imgFill.fit || 'cover'}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, fit: e.target.value } })
                                }
                              >
                                <option value="cover">Cover</option>
                                <option value="contain">Contain</option>
                                <option value="fill">Fill (Stretch)</option>
                                <option value="original">Original Size</option>
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateStyle({
                                  imageFill: { ...imgFill, zoom: 1, offsetX: 0, offsetY: 0 },
                                })
                              }
                              className="btn btn-sm btn-outline-secondary py-1 text-[11px]"
                            >
                              Reset Crop/Pan
                            </button>
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-slate-500">
                              <span>Zoom</span>
                              <span className="font-mono-tabular">{Math.round((imgFill.zoom ?? 1) * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0.2}
                              max={4}
                              step={0.05}
                              className="form-range"
                              value={imgFill.zoom ?? 1}
                              onChange={(e) =>
                                updateStyle({ imageFill: { ...imgFill, zoom: Number(e.target.value) } })
                              }
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Pan X</span>
                                <span className="font-mono-tabular">{Math.round(imgFill.offsetX ?? 0)}%</span>
                              </div>
                              <input
                                type="range"
                                min={-100}
                                max={100}
                                step={1}
                                className="form-range"
                                value={imgFill.offsetX ?? 0}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, offsetX: Number(e.target.value) } })
                                }
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Pan Y</span>
                                <span className="font-mono-tabular">{Math.round(imgFill.offsetY ?? 0)}%</span>
                              </div>
                              <input
                                type="range"
                                min={-100}
                                max={100}
                                step={1}
                                className="form-range"
                                value={imgFill.offsetY ?? 0}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, offsetY: Number(e.target.value) } })
                                }
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Opacity</span>
                                <span className="font-mono-tabular">{Math.round((imgFill.opacity ?? 1) * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                className="form-range"
                                value={imgFill.opacity ?? 1}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, opacity: Number(e.target.value) } })
                                }
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Blur</span>
                                <span className="font-mono-tabular">{imgFill.blur ?? 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={20}
                                step={1}
                                className="form-range"
                                value={imgFill.blur ?? 0}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, blur: Number(e.target.value) } })
                                }
                              />
                            </div>
                            <div>
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Bright</span>
                                <span className="font-mono-tabular">{Math.round((imgFill.brightness ?? 1) * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={0.3}
                                max={2}
                                step={0.05}
                                className="form-range"
                                value={imgFill.brightness ?? 1}
                                onChange={(e) =>
                                  updateStyle({ imageFill: { ...imgFill, brightness: Number(e.target.value) } })
                                }
                              />
                            </div>
                          </div>

                          <div className="pt-1.5 border-t border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-semibold text-slate-600">Image Tint Overlay</span>
                              <div className="flex gap-0.5 p-0.5 bg-slate-200/70 rounded">
                                {[
                                  { id: 'none', label: 'None' },
                                  { id: 'solid', label: 'Solid' },
                                  { id: 'gradient', label: 'Grad' },
                                ].map((ov) => (
                                  <button
                                    key={ov.id}
                                    type="button"
                                    onClick={() =>
                                      updateStyle({
                                        imageFill: {
                                          ...imgFill,
                                          overlayType: ov.id,
                                          overlayColor: imgFill.overlayColor || '#0F172A',
                                          overlayOpacity: imgFill.overlayOpacity ?? 0.35,
                                        },
                                      })
                                    }
                                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                                      (imgFill.overlayType || 'none') === ov.id
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'bg-transparent text-slate-600'
                                    }`}
                                  >
                                    {ov.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {imgFill.overlayType === 'solid' && (
                              <div className="grid grid-cols-3 gap-2 items-center">
                                <input
                                  type="color"
                                  className="form-control form-control-color w-100"
                                  value={imgFill.overlayColor || '#0F172A'}
                                  onChange={(e) =>
                                    updateStyle({
                                      imageFill: { ...imgFill, overlayColor: e.target.value },
                                    })
                                  }
                                />
                                <div className="col-span-2">
                                  <div className="flex justify-between text-[10px] text-slate-500">
                                    <span>Overlay Opacity</span>
                                    <span className="font-mono-tabular">
                                      {Math.round((imgFill.overlayOpacity ?? 0.35) * 100)}%
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    className="form-range"
                                    value={imgFill.overlayOpacity ?? 0.35}
                                    onChange={(e) =>
                                      updateStyle({
                                        imageFill: { ...imgFill, overlayOpacity: Number(e.target.value) },
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            )}

                            {imgFill.overlayType === 'gradient' && (
                              <GradientEditorControl
                                compact
                                value={normalizeGradientConfig(
                                  imgFill.overlayGradient,
                                  '#6E479E',
                                  '#0F172A',
                                  135
                                )}
                                onCaptureSnapshot={onCaptureSnapshot}
                                onChange={(cfg, record) =>
                                  updateStyle(
                                    {
                                      imageFill: {
                                        ...imgFill,
                                        overlayType: 'gradient',
                                        overlayGradient: cfg,
                                      },
                                    },
                                    record
                                  )
                                }
                              />
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {fillMode === 'pattern' && (
                    <div className="space-y-2 p-2.5 rounded border border-slate-200 bg-slate-50">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                          <Grid size={10} />
                          <span>Pattern Preset</span>
                        </label>
                        <select
                          className="form-select form-select-sm text-xs"
                          value={patFill.preset || 'stripes'}
                          onChange={(e) =>
                            updateStyle({
                              fillType: 'pattern',
                              patternFill: { ...patFill, preset: e.target.value },
                            })
                          }
                        >
                          {PATTERN_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block">Pattern Color</label>
                          <div className="flex items-center gap-1">
                            <input
                              type="color"
                              className="form-control form-control-color"
                              value={patFill.color || '#6E479E'}
                              onChange={(e) =>
                                updateStyle({
                                  fillType: 'pattern',
                                  patternFill: { ...patFill, color: e.target.value },
                                })
                              }
                            />
                            <input
                              type="text"
                              className="form-control form-control-sm font-mono-tabular text-[11px]"
                              value={patFill.color || '#6E479E'}
                              onChange={(e) =>
                                updateStyle({
                                  fillType: 'pattern',
                                  patternFill: { ...patFill, color: e.target.value },
                                })
                              }
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block">Base Color</label>
                          <div className="flex items-center gap-1">
                            <input
                              type="color"
                              className="form-control form-control-color"
                              value={patFill.backgroundColor || '#F8FAFC'}
                              onChange={(e) =>
                                updateStyle({
                                  fillType: 'pattern',
                                  patternFill: { ...patFill, backgroundColor: e.target.value },
                                })
                              }
                            />
                            <input
                              type="text"
                              className="form-control form-control-sm font-mono-tabular text-[11px]"
                              value={patFill.backgroundColor || '#F8FAFC'}
                              onChange={(e) =>
                                updateStyle({
                                  fillType: 'pattern',
                                  patternFill: { ...patFill, backgroundColor: e.target.value },
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500">
                            <span>Scale</span>
                            <span className="font-mono-tabular">{(patFill.scale ?? 1).toFixed(1)}x</span>
                          </div>
                          <input
                            type="range"
                            min={0.4}
                            max={3}
                            step={0.1}
                            className="form-range"
                            value={patFill.scale ?? 1}
                            onChange={(e) =>
                              updateStyle({
                                fillType: 'pattern',
                                patternFill: { ...patFill, scale: Number(e.target.value) },
                              })
                            }
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500">
                            <span>Angle</span>
                            <span className="font-mono-tabular">{Math.round(patFill.angle ?? -38)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={5}
                            className="form-range"
                            value={patFill.angle ?? -38}
                            onChange={(e) =>
                              updateStyle({
                                fillType: 'pattern',
                                patternFill: { ...patFill, angle: Number(e.target.value) },
                              })
                            }
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-500">
                            <span>Opacity</span>
                            <span className="font-mono-tabular">{Math.round((patFill.opacity ?? 0.85) * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.05}
                            max={1}
                            step={0.05}
                            className="form-range"
                            value={patFill.opacity ?? 0.85}
                            onChange={(e) =>
                              updateStyle({
                                fillType: 'pattern',
                                patternFill: { ...patFill, opacity: Number(e.target.value) },
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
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
                <GradientEditorControl
                  compact
                  value={resolveElementGradientConfig(s, 'backdrop')}
                  onCaptureSnapshot={onCaptureSnapshot}
                  onChange={(cfg, record) =>
                    updateStyle(
                      {
                        backdropFillType: 'gradient',
                        backdropGradientConfig: cfg,
                        backdropGradientStart: cfg.stops[0]?.color || '#F3EFFA',
                        backdropGradientEnd: cfg.stops[cfg.stops.length - 1]?.color || '#E0E7FF',
                        backdropGradientAngle: cfg.angle,
                      },
                      record
                    )
                  }
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Stroke & Border (Shapes, Graphics, Images, Logo-Cards, Stat Cards, Text Boxes) */}
      {(isShapeLike || isImageLike || isTextLike || isStatCards) && (
        <div className="pt-2 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <label className="form-label text-xs font-semibold text-slate-700 mb-0">Stroke &amp; Border</label>
            <div className="flex items-center gap-1">
              {!isLine && (
                <div className="flex gap-0.5 p-0.5 bg-slate-100 rounded">
                  {[
                    { id: 'solid', label: 'Solid' },
                    { id: 'gradient', label: 'Grad' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updateStyle({
                          borderFillType: m.id,
                          borderGradient:
                            m.id === 'gradient'
                              ? resolveElementGradientConfig(s, 'border')
                              : s.borderGradient,
                          borderWidth: effectiveBorderWidth === 0 ? 2 : effectiveBorderWidth,
                          borderColor: effectiveBorderColor,
                        })
                      }
                      className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                        (s.borderFillType || 'solid') === m.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'bg-transparent text-slate-600'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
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
          </div>

          <div className={`grid ${!isLine && s.borderFillType === 'gradient' ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
            {(isLine || (s.borderFillType || 'solid') === 'solid') && (
              <div>
                <label className="text-[10px] text-slate-500 block">Color</label>
                <input
                  type="color"
                  className="form-control form-control-color w-100"
                  value={effectiveBorderColor}
                  onChange={(e) =>
                    updateStyle({
                      borderFillType: 'solid',
                      borderColor: e.target.value,
                      borderWidth: effectiveBorderWidth === 0 ? 2 : effectiveBorderWidth,
                    })
                  }
                />
              </div>
            )}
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
                <option value="double">Double</option>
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

          {effectiveBorderWidth > 0 && (
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
                <span>Border Opacity</span>
                <span className="font-mono-tabular">{Math.round((s.borderOpacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                className="form-range"
                value={s.borderOpacity ?? 1}
                onChange={(e) => updateStyle({ borderOpacity: Number(e.target.value) })}
              />
            </div>
          )}

          {!isLine && (
            <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600">Outer Outline</span>
                {Number(s.outlineWidth || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => updateStyle({ outlineWidth: 0 })}
                    className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="text-[10px] text-slate-500 block">Color</label>
                  <input
                    type="color"
                    className="form-control form-control-color w-100"
                    value={s.outlineColor || '#6E479E'}
                    onChange={(e) =>
                      updateStyle({
                        outlineColor: e.target.value,
                        outlineWidth: Number(s.outlineWidth || 0) === 0 ? 2 : s.outlineWidth,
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
                    className="form-control form-control-sm font-mono-tabular text-xs"
                    value={Number(s.outlineWidth || 0)}
                    onChange={(e) =>
                      updateStyle({
                        outlineWidth: Math.max(0, Number(e.target.value) || 0),
                        outlineColor: s.outlineColor || '#6E479E',
                      })
                    }
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block">Offset (px)</label>
                  <input
                    type="number"
                    min={-8}
                    max={24}
                    className="form-control form-control-sm font-mono-tabular text-xs"
                    value={Number(s.outlineOffset ?? 2)}
                    onChange={(e) =>
                      updateStyle({
                        outlineOffset: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {!isLine && s.borderFillType === 'gradient' && (
            <GradientEditorControl
              compact
              value={resolveElementGradientConfig(s, 'border')}
              onCaptureSnapshot={onCaptureSnapshot}
              onChange={(cfg, record) =>
                updateStyle(
                  {
                    borderFillType: 'gradient',
                    borderGradient: cfg,
                    borderColor: cfg.stops[0]?.color || effectiveBorderColor,
                    borderWidth: effectiveBorderWidth === 0 ? 2 : effectiveBorderWidth,
                  },
                  record
                )
              }
            />
          )}
        </div>
      )}

      {/* Figma-Style Effects Panel (Shadow Presets + Stacked Drop/Inner/Glow Layers + Layer Blur) */}
      <div className="pt-2 border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Effects &amp; Shadows</span>
          {shadowEnabled && (
            <button
              type="button"
              onClick={() => applyShadowPreset(SHADOW_PRESETS[0])}
              className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px]"
            >
              Clear All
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

        {/* Add Stacked Shadow Layer Buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => addShadowLayer('drop')}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[10px]"
          >
            + Drop
          </button>
          <button
            type="button"
            onClick={() => addShadowLayer('inner')}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[10px]"
          >
            + Inner
          </button>
          <button
            type="button"
            onClick={() => addShadowLayer('glow')}
            className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 flex-1 text-[10px]"
          >
            + Glow
          </button>
        </div>

        {/* Stacked Shadow Layers Inspector */}
        {shadowLayers.length > 0 && (
          <div className="space-y-2">
            {shadowLayers.map((layer, idx) => (
              <div
                key={layer.id || idx}
                className={`p-2 rounded border space-y-2 ${
                  layer.enabled ? 'border-slate-200 bg-slate-50' : 'border-slate-200 bg-slate-100/60 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <label className="d-inline-flex align-items-center gap-1.5 text-[11px] font-semibold text-slate-700 mb-0 cursor-pointer">
                    <input
                      type="checkbox"
                      className="form-check-input mt-0"
                      checked={layer.enabled !== false}
                      onChange={(e) => updateShadowLayerAt(idx, { enabled: e.target.checked })}
                    />
                    <span>
                      Layer {idx + 1} · {layer.inset ? 'Inner' : layer.type === 'glow' ? 'Glow' : 'Drop'}
                    </span>
                  </label>
                  <div className="flex items-center gap-1">
                    <div className="flex gap-0.5 p-0.5 bg-slate-200/70 rounded">
                      {[
                        { label: 'Drop', inset: false },
                        { label: 'Inner', inset: true },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => updateShadowLayerAt(idx, { inset: opt.inset })}
                          className={`px-1.5 py-0.5 text-[10px] font-medium rounded border-0 ${
                            Boolean(layer.inset) === opt.inset
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'bg-transparent text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      title="Remove shadow layer"
                      onClick={() => removeShadowLayerAt(idx)}
                      className="btn btn-sm btn-outline-danger py-0 px-1 text-[10px]"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-500 block">X (px)</label>
                    <input
                      type="number"
                      min={-60}
                      max={60}
                      className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                      value={layer.x}
                      onChange={(e) => updateShadowLayerAt(idx, { x: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Y (px)</label>
                    <input
                      type="number"
                      min={-60}
                      max={60}
                      className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                      value={layer.y}
                      onChange={(e) => updateShadowLayerAt(idx, { y: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Blur</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                      value={layer.blur}
                      onChange={(e) =>
                        updateShadowLayerAt(idx, { blur: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Spread</label>
                    <input
                      type="number"
                      min={-30}
                      max={40}
                      className="form-control form-control-sm px-1 font-mono-tabular text-xs"
                      value={layer.spread || 0}
                      onChange={(e) => updateShadowLayerAt(idx, { spread: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 items-center">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Color</label>
                    <input
                      type="color"
                      className="form-control form-control-color w-100"
                      value={layer.color || '#0F172A'}
                      onChange={(e) => updateShadowLayerAt(idx, { color: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
                      <span>Opacity</span>
                      <span className="font-mono-tabular">{Math.round((layer.opacity ?? 0.2) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      className="form-range"
                      value={layer.opacity ?? 0.2}
                      onChange={(e) => updateShadowLayerAt(idx, { opacity: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
            ))}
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
