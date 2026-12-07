import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Save,
  Eye,
  Download,
  RefreshCw,
  History,
  BookmarkPlus,
  Type,
  Heading1,
  Table as TableIcon,
  BarChart3,
  Trash2,
  Upload,
  MousePointer2,
  Grid3X3,
  Magnet,
  Lock,
  Unlock,
  EyeOff,
  Copy,
  Shapes,
  Printer,
  Search,
  Group,
  Ungroup,
  ClipboardCopy,
  ClipboardPaste,
  ChevronDown,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  loadDocumentForEdit,
  saveEditorDocument,
  setActivePageIndex,
  setSelectedElementId,
  setSelectedElementIds,
  selectElementOrGroup,
  setZoom,
  captureUndoSnapshot,
  updateDocumentMeta,
  updatePageConfiguration,
  updatePageProperties,
  addPage,
  removePage,
  duplicatePage,
  addElement,
  updateElement,
  moveElements,
  updateElementsBatch,
  groupSelectedElements,
  ungroupSelectedElements,
  renameGroup,
  applySharedDesignToAllPages,
  deleteElement,
  deleteSelectedElements,
  alignElement,
  alignElements,
  reorderElement,
  reorderElements,
  duplicateElement,
  duplicateElements,
  copySelectedElement,
  pasteElement,
  undoEdit,
  redoEdit,
  restoreVersionContent,
  replaceLoadedDocument,
} from '../store/editorSlice';
import { fetchTemplates } from '../store/templatesSlice';
import { fetchAssets, uploadAsset } from '../store/assetsSlice';
import { documentsApi, resolveAssetUrl, templatesApi } from '../api/client';
import { getPageDimensions } from '../components/renderer/DocumentPageRenderer';
import { BrandVector } from '../components/renderer/BrandVectors';
import { ShapeToolIcon } from '../components/renderer/ShapeVisual';
import { ALL_SHAPE_ITEMS, SHAPE_CATEGORIES, createShapeElement } from '../shared/shapeCatalog';
import { isFontAsset } from '../shared/fontCatalog';
import EditableCanvasElement from '../components/editor/EditableCanvasElement';
import PropertiesPanel from '../components/editor/PropertiesPanel';
import SwitchTemplateModal from '../components/editor/SwitchTemplateModal';
import PreviewAndExportModal from '../components/editor/PreviewAndExportModal';
import VersionHistoryModal from '../components/editor/VersionHistoryModal';

const BUILTIN_EMBLEMS = [
  { src: 'svg:nic-logo-dark', label: 'NIC (Dark)', darkBg: false, w: 170, h: 46 },
  { src: 'svg:nic-logo', label: 'NIC (White)', darkBg: true, w: 170, h: 46 },
  { src: 'svg:digital-india', label: 'Digital India', darkBg: true, w: 160, h: 46 },
  { src: 'svg:prayas-logo', label: 'PRAYAS', darkBg: false, w: 150, h: 60 },
  { src: 'svg:vias-logo', label: 'ViAS', darkBg: false, w: 150, h: 62 },
];

export default function EditorPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    doc,
    activePageIndex,
    selectedElementId,
    selectedElementIds = [],
    clipboardElements = [],
    zoom,
    loading,
    error,
    isDirty,
    saveStatus,
    saveError,
    past,
    future,
  } = useSelector((s) => s.editor);
  const { items: templates } = useSelector((s) => s.templates);
  const { items: assets } = useSelector((s) => s.assets);
  const autosaveMs = useSelector((s) => s.settings.data?.autosaveIntervalMs || 2000);

  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [previewModalMode, setPreviewModalMode] = useState(null); // null | 'preview' | 'export'
  const [showVersionsModal, setShowVersionsModal] = useState(false);
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [customTplName, setCustomTplName] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Figma-style canvas tool state
  const [activeTool, setActiveTool] = useState({ mode: 'select', shapeMeta: null, isHeading: false });
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [snapGuides, setSnapGuides] = useState([]);
  const [drawBox, setDrawBox] = useState(null);
  const [marqueeBox, setMarqueeBox] = useState(null);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [showAllShapesMenu, setShowAllShapesMenu] = useState(false);
  const [shapeSearch, setShapeSearch] = useState('');
  const [assetSearch, setAssetSearch] = useState('');
  const [editingTextId, setEditingTextId] = useState(null);
  const [textSelectionInfo, setTextSelectionInfo] = useState(null);
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('patrika_editor_left_width'));
      if (Number.isFinite(saved) && saved >= 176 && saved <= 400) return saved;
    } catch {
      // ignore
    }
    return 220;
  });
  const [rightSidebarWidth, setRightSidebarWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('patrika_editor_right_width'));
      if (Number.isFinite(saved) && saved >= 220 && saved <= 460) return saved;
    } catch {
      // ignore
    }
    return 268;
  });
  const [resizingSide, setResizingSide] = useState(null);
  const canvasSheetRef = useRef(null);
  const activeRichRef = useRef({
    id: null,
    execCommand: null,
    applyInlineStyle: null,
    clearInlineFormatting: null,
    collapseSelection: null,
    finishEdit: null,
  });
  const pendingRichCmdRef = useRef(null);

  const startSidebarResize = (side, e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = side === 'left' ? leftSidebarWidth : rightSidebarWidth;
    setResizingSide(side);

    const onMove = (mv) => {
      const delta = mv.clientX - startX;
      if (side === 'left') {
        setLeftSidebarWidth(Math.max(176, Math.min(400, Math.round(startW + delta))));
      } else {
        setRightSidebarWidth(Math.max(220, Math.min(460, Math.round(startW - delta))));
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setResizingSide(null);
      if (side === 'left') {
        setLeftSidebarWidth((latest) => {
          try {
            localStorage.setItem('patrika_editor_left_width', String(latest));
          } catch {
            // ignore
          }
          return latest;
        });
      } else {
        setRightSidebarWidth((latest) => {
          try {
            localStorage.setItem('patrika_editor_right_width', String(latest));
          } catch {
            // ignore
          }
          return latest;
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  useEffect(() => {
    if (editingTextId && (selectedElementIds.length !== 1 || selectedElementId !== editingTextId)) {
      activeRichRef.current?.finishEdit?.();
      setEditingTextId(null);
      setTextSelectionInfo(null);
    }
  }, [selectedElementId, selectedElementIds.length, editingTextId]);

  useEffect(() => {
    if (id) {
      dispatch(loadDocumentForEdit(id));
    }
    dispatch(fetchTemplates());
    dispatch(fetchAssets());
  }, [dispatch, id]);

  // Debounced autosave
  useEffect(() => {
    if (!doc || !isDirty || saveStatus === 'saving' || saveStatus === 'conflict') return;
    const timer = setTimeout(() => {
      dispatch(saveEditorDocument({ createVersionSnapshot: false }));
    }, autosaveMs);
    return () => clearTimeout(timer);
  }, [doc, isDirty, saveStatus, autosaveMs, dispatch]);

  const activePageForKeys = doc?.editableContent?.pages?.[activePageIndex] || doc?.editableContent?.pages?.[0];
  const selectedIdsForKeys =
    selectedElementIds.length > 0 ? selectedElementIds : selectedElementId ? [selectedElementId] : [];
  const selectedIdSetForKeys = new Set(selectedIdsForKeys);
  const selectedElsForKeys =
    activePageForKeys?.elements?.filter((el) => selectedIdSetForKeys.has(el.id)) || [];

  // Keyboard shortcuts (Select, Shape tools, Group/Ungroup, Nudge, Layer order, Undo/Redo, Duplicate/Clone, Copy/Paste)
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const isTyping =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        dispatch(saveEditorDocument({ createVersionSnapshot: true, changeSummary: 'Manual save' }));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPreviewModalMode('export');
        return;
      }

      if (isTyping) return;

      if (e.key === 'Escape') {
        setActiveTool({ mode: 'select', shapeMeta: null, isHeading: false });
        setShowAllShapesMenu(false);
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const keyLower = e.key.toLowerCase();
        if (keyLower === 'v') {
          setActiveTool({ mode: 'select', shapeMeta: null, isHeading: false });
          return;
        }
        if (keyLower === 't') {
          setActiveTool({ mode: 'text', shapeMeta: null, isHeading: false });
          return;
        }
        if (keyLower === 'r') {
          const rectMeta = ALL_SHAPE_ITEMS.find((i) => i.kind === 'rect');
          setActiveTool({ mode: 'shape', shapeMeta: rectMeta, isHeading: false });
          return;
        }
        if (keyLower === 'o') {
          const circleMeta = ALL_SHAPE_ITEMS.find((i) => i.kind === 'circle');
          setActiveTool({ mode: 'shape', shapeMeta: circleMeta, isHeading: false });
          return;
        }
        if (keyLower === 'l') {
          const lineMeta = ALL_SHAPE_ITEMS.find((i) => i.kind === 'line');
          setActiveTool({ mode: 'shape', shapeMeta: lineMeta, isHeading: false });
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch(undoEdit());
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        dispatch(redoEdit());
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && !e.shiftKey) {
        if (selectedElsForKeys.length >= 2) {
          e.preventDefault();
          dispatch(groupSelectedElements());
        }
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        if (selectedElsForKeys.some((el) => el.groupId)) {
          e.preventDefault();
          dispatch(ungroupSelectedElements());
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedElsForKeys.length > 0) {
          e.preventDefault();
          dispatch(copySelectedElement());
          setToastMsg(
            selectedElsForKeys.length > 1
              ? `Copied ${selectedElsForKeys.length} elements (Ctrl+V to paste/clone).`
              : 'Copied element (Ctrl+V to paste).'
          );
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        dispatch(pasteElement());
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedElsForKeys.length > 0) {
        e.preventDefault();
        dispatch(duplicateElements());
      } else if ((e.ctrlKey || e.metaKey) && e.key === ']' && selectedElsForKeys.length > 0) {
        e.preventDefault();
        dispatch(reorderElements({ direction: 'forward' }));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '[' && selectedElsForKeys.length > 0) {
        e.preventDefault();
        dispatch(reorderElements({ direction: 'backward' }));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElsForKeys.length > 0) {
        const hasUnlocked = selectedElsForKeys.some((el) => !el.locked);
        if (hasUnlocked) {
          e.preventDefault();
          dispatch(deleteSelectedElements());
        }
      } else if (
        selectedElsForKeys.length > 0 &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        const movable = selectedElsForKeys.filter((el) => !el.locked);
        if (movable.length === 0) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        dispatch(
          moveElements({
            moves: movable.map((el) => ({ id: el.id, x: el.x + dx, y: el.y + dy })),
            recordHistory: true,
          })
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, selectedElsForKeys]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] text-slate-600 text-sm">
        Loading document workspace...
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F1F5F9] p-6 gap-3">
        <div className="text-base font-semibold text-slate-900">
          {error || 'Document could not be loaded.'}
        </div>
        <button type="button" onClick={() => navigate('/documents')} className="btn btn-sm btn-primary">
          Back to My Documents
        </button>
      </div>
    );
  }

  const pages = doc.editableContent?.pages || [];
  const activePage = pages[activePageIndex] || pages[0];
  const effectiveSelectedIds =
    selectedElementIds.length > 0 ? selectedElementIds : selectedElementId ? [selectedElementId] : [];
  const effectiveSelectedIdSet = new Set(effectiveSelectedIds);
  const selectedElements =
    activePage?.elements?.filter((el) => effectiveSelectedIdSet.has(el.id)) || [];
  const selectedElement = selectedElements.length === 1 ? selectedElements[0] : null;
  const pageDims = getPageDimensions(doc.pageConfiguration);
  const gridSnap = doc.layoutStructure?.gridSnapPx || 4;

  const insertTextBox = (isHeading = false, coords = {}) => {
    const isHi = activePage?.language === 'hi';
    dispatch(
      addElement({
        type: 'text',
        semanticRole: isHeading ? 'title' : 'body',
        x: Math.round(coords.x ?? 64),
        y: Math.round(coords.y ?? 120),
        w: Math.round(coords.w ?? 420),
        h: Math.round(coords.h ?? (isHeading ? 48 : 96)),
        zIndex: (activePage?.elements?.length || 1) + 5,
        text: isHeading ? (isHi ? 'नया शीर्षक' : 'New Heading') : isHi ? 'यहाँ अपना पाठ लिखें...' : 'Double-click to edit text...',
        html: isHeading
          ? `<div style="font-weight:700;">${isHi ? 'नया शीर्षक' : 'New Heading'}</div>`
          : `<p>${isHi ? 'यहाँ अपना पाठ लिखें...' : 'Double-click to edit text...'}</p>`,
        style: {
          fontFamily: isHi ? "'Noto Sans Devanagari', sans-serif" : "'DM Sans', sans-serif",
          fontSize: isHeading ? 22 : 13,
          fontWeight: isHeading ? '700' : '400',
          color: '#1E293B',
          textAlign: 'left',
          lineHeight: 1.5,
          padding: 6,
        },
      })
    );
  };

  const insertShapeImmediate = (shapeMeta) => {
    const el = createShapeElement(
      shapeMeta,
      {
        x: shapeMeta.kind === 'ribbon-wave' ? 0 : 80 + ((activePage?.elements?.length || 0) % 5) * 16,
        y: 120 + ((activePage?.elements?.length || 0) % 6) * 18,
      },
      (activePage?.elements?.length || 1) + 2
    );
    dispatch(addElement(el));
    setShowAllShapesMenu(false);
  };

  const insertTable = () => {
    dispatch(
      addElement({
        type: 'table',
        semanticRole: 'table',
        x: 64,
        y: 300,
        w: 560,
        h: 130,
        zIndex: (activePage?.elements?.length || 1) + 5,
        rows: [
          ['Column 1', 'Column 2', 'Column 3'],
          ['Item A', 'Details', 'Status'],
          ['Item B', 'Details', 'Status'],
        ],
        style: {
          fontFamily: "'DM Sans', 'Noto Sans Devanagari', sans-serif",
          fontSize: 12,
          color: '#1E293B',
          borderColor: '#CBD5E1',
        },
      })
    );
  };

  const insertStatCards = () => {
    const isHi = activePage?.language === 'hi';
    dispatch(
      addElement({
        type: 'stat-cards',
        semanticRole: 'stat-cards',
        x: 78,
        y: 470,
        w: 638,
        h: 148,
        zIndex: (activePage?.elements?.length || 1) + 5,
        cards: [
          { id: 'sc1', iconKey: 'pie', iconColor: '#C83B54', label: isHi ? 'सेक्टर' : 'Sectors', value: '07' },
          { id: 'sc2', iconKey: 'building', iconColor: '#6D4294', label: isHi ? 'विभाग' : 'Departments', value: '61' },
          { id: 'sc3', iconKey: 'network', iconColor: '#D63E4F', label: isHi ? 'योजनाएं' : 'Schemes', value: '194' },
          { id: 'sc4', iconKey: 'kpi', iconColor: '#13A3A3', label: isHi ? 'संकेतक' : 'Indicators', value: '1240' },
        ],
        style: {
          fontFamily: isHi ? "'Noto Sans Devanagari', sans-serif" : "'DM Sans', sans-serif",
          fontSize: 13,
          color: '#1F2430',
          backgroundGradient: 'linear-gradient(90deg, #8B5BB0 0%, #D96497 55%, #8D5DB2 100%)',
        },
      })
    );
  };

  const insertImageAsset = (src, alt = 'Inserted Asset', dims = {}) => {
    dispatch(
      addElement({
        type: 'image',
        semanticRole: dims.semanticRole || 'image',
        x: 100,
        y: 160,
        w: dims.w || 160,
        h: dims.h || 90,
        zIndex: (activePage?.elements?.length || 1) + 6,
        src,
        alt,
        style: { borderRadius: '0px' },
      })
    );
  };

  const handleQuickUploadToCanvas = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    for (const file of files) {
      const uploaded = await dispatch(uploadAsset({ file, category: 'photo' })).unwrap();
      insertImageAsset(uploaded.dataUrl || uploaded.url, uploaded.originalName);
    }
    e.target.value = '';
  };

  const imageAssets = (assets || []).filter((a) => !isFontAsset(a));
  const shapeQuery = shapeSearch.trim().toLowerCase();
  const filteredShapeCategories = shapeQuery
    ? SHAPE_CATEGORIES.map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.label.toLowerCase().includes(shapeQuery) ||
            item.kind.toLowerCase().includes(shapeQuery) ||
            cat.label.toLowerCase().includes(shapeQuery)
        ),
      })).filter((cat) => cat.items.length > 0)
    : SHAPE_CATEGORIES;

  const assetQuery = assetSearch.trim().toLowerCase();
  const filteredImageAssets = assetQuery
    ? imageAssets.filter((a) =>
        `${a.originalName || ''} ${a.assetCategory || ''}`.toLowerCase().includes(assetQuery)
      )
    : imageAssets;
  const filteredEmblems = assetQuery
    ? BUILTIN_EMBLEMS.filter((em) => em.label.toLowerCase().includes(assetQuery))
    : BUILTIN_EMBLEMS;

  const handleScaleSelection = ({ dx = 0, dy = 0, scaleX = 1, scaleY = 1, originX = 0, originY = 0 }) => {
    const movable = selectedElements.filter((el) => !el.locked);
    if (movable.length === 0) return;
    const textScale = Math.sqrt(scaleX * scaleY);
    const moves = movable.map((el) => {
      const next = {
        id: el.id,
        x: Math.round(originX + (el.x - originX) * scaleX + dx),
        y: Math.round(originY + (el.y - originY) * scaleY + dy),
      };
      if (scaleX !== 1) next.w = Math.max(12, Math.round(el.w * scaleX));
      if (scaleY !== 1) {
        const minH = el.type === 'divider' || el.shapeKind === 'line' ? 2 : 12;
        next.h = Math.max(minH, Math.round(el.h * scaleY));
      }
      if ((scaleX !== 1 || scaleY !== 1) && (el.type === 'text' || el.type === 'header' || el.type === 'footer')) {
        const curSize = el.style?.fontSize || 13;
        next.style = { fontSize: Math.max(8, Math.min(140, Math.round(curSize * textScale))) };
      }
      return next;
    });
    dispatch(moveElements({ moves, recordHistory: true }));
  };

  const handleCanvasPointerDown = (e) => {
    setShowAllShapesMenu(false);
    if (!canvasSheetRef.current) return;

    if (activeTool.mode === 'select') {
      e.stopPropagation();
      const rect = canvasSheetRef.current.getBoundingClientRect();
      const startX = (e.clientX - rect.left) / zoom;
      const startY = (e.clientY - rect.top) / zoom;
      const keepAdditive = e.shiftKey;
      let latestBox = { x: startX, y: startY, w: 0, h: 0 };

      const handleMove = (mv) => {
        const currX = (mv.clientX - rect.left) / zoom;
        const currY = (mv.clientY - rect.top) / zoom;
        latestBox = {
          x: Math.min(startX, currX),
          y: Math.min(startY, currY),
          w: Math.abs(currX - startX),
          h: Math.abs(currY - startY),
        };
        if (latestBox.w > 4 || latestBox.h > 4) {
          setMarqueeBox(latestBox);
        }
      };

      const handleUp = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        setMarqueeBox(null);

        if (latestBox.w > 4 || latestBox.h > 4) {
          const allEls = activePage?.elements || [];
          const matchedIds = new Set(keepAdditive ? effectiveSelectedIds : []);
          const matchedGroups = new Set();

          for (const el of allEls) {
            if (el.hidden) continue;
            const intersects =
              el.x < latestBox.x + latestBox.w &&
              el.x + el.w > latestBox.x &&
              el.y < latestBox.y + latestBox.h &&
              el.y + el.h > latestBox.y;
            if (intersects) {
              matchedIds.add(el.id);
              if (el.groupId) matchedGroups.add(el.groupId);
            }
          }
          if (matchedGroups.size > 0) {
            allEls.forEach((el) => {
              if (el.groupId && matchedGroups.has(el.groupId)) matchedIds.add(el.id);
            });
          }
          dispatch(setSelectedElementIds(Array.from(matchedIds)));
        } else if (!keepAdditive) {
          dispatch(setSelectedElementIds([]));
        }
      };

      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      return;
    }

    e.stopPropagation();
    const rect = canvasSheetRef.current.getBoundingClientRect();
    const snapVal = (v) => (snapEnabled ? Math.round(v / gridSnap) * gridSnap : Math.round(v));
    const startX = snapVal((e.clientX - rect.left) / zoom);
    const startY = snapVal((e.clientY - rect.top) / zoom);

    setDrawBox({ x: startX, y: startY, w: 0, h: 0 });

    let latestBox = { x: startX, y: startY, w: 0, h: 0 };

    const handleMove = (mv) => {
      const currX = snapVal((mv.clientX - rect.left) / zoom);
      const currY = snapVal((mv.clientY - rect.top) / zoom);
      let dx = currX - startX;
      let dy = currY - startY;

      if (mv.shiftKey) {
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        dx = dx >= 0 ? size : -size;
        dy = dy >= 0 ? size : -size;
      }

      latestBox = {
        x: dx >= 0 ? startX : startX + dx,
        y: dy >= 0 ? startY : startY + dy,
        w: Math.abs(dx),
        h: Math.abs(dy),
      };
      setDrawBox(latestBox);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setDrawBox(null);

      const dragged = latestBox.w > 10 || latestBox.h > 10;
      if (activeTool.mode === 'text') {
        insertTextBox(activeTool.isHeading, {
          x: dragged ? latestBox.x : Math.max(20, startX - 160),
          y: dragged ? latestBox.y : Math.max(20, startY - 24),
          w: dragged ? Math.max(80, latestBox.w) : 340,
          h: dragged ? Math.max(36, latestBox.h) : activeTool.isHeading ? 48 : 96,
        });
      } else if (activeTool.mode === 'shape' && activeTool.shapeMeta) {
        const meta = activeTool.shapeMeta;
        const isLine = meta.kind === 'line';
        const coords = dragged
          ? {
              x: latestBox.x,
              y: latestBox.y,
              w: Math.max(16, latestBox.w),
              h: isLine ? Math.max(3, Math.min(24, latestBox.h || 4)) : Math.max(16, latestBox.h),
            }
          : {
              x: Math.max(16, startX - Math.round((meta.defaultW || 140) / 2)),
              y: Math.max(16, startY - Math.round((meta.defaultH || 80) / 2)),
              w: meta.defaultW || 140,
              h: meta.defaultH || 80,
            };
        dispatch(addElement(createShapeElement(meta, coords, (activePage?.elements?.length || 1) + 2)));
      }

      setActiveTool({ mode: 'select', shapeMeta: null, isHeading: false });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleConfirmSwitchTemplate = async ({ targetTemplateId, contentStrategy, saveMode }) => {
    if (isDirty) {
      await dispatch(saveEditorDocument({ createVersionSnapshot: true, changeSummary: 'Pre-template-switch backup' })).unwrap();
    }
    const result = await documentsApi.switchTemplate(doc.id, {
      targetTemplateId,
      contentStrategy,
      saveMode,
    });
    setShowSwitchModal(false);
    if (saveMode === 'new_document') {
      navigate(`/editor/${result.id}`);
    } else {
      dispatch(replaceLoadedDocument(result));
      setToastMsg('Template switched and snapshot saved.');
    }
  };

  const handleSaveAsTemplate = async (e) => {
    e.preventDefault();
    if (!customTplName.trim()) return;
    await templatesApi.create({
      templateName: customTplName.trim(),
      categorySlug: 'administrative',
      documentType: doc.documentType,
      description: `Saved from "${doc.title}"`,
      supportedLanguages: [doc.languageMode],
      layoutStructure: doc.layoutStructure,
      defaultContent: doc.editableContent,
      pageConfiguration: doc.pageConfiguration,
    });
    setShowSaveTemplateModal(false);
    setCustomTplName('');
    setToastMsg('Saved current document layout as a reusable template.');
  };

  const quickTools = [
    { kind: 'rect', label: 'Rectangle (R)' },
    { kind: 'circle', label: 'Circle / Ellipse (O)' },
    { kind: 'line', label: 'Line (L)' },
    { kind: 'arrow', label: 'Arrow' },
    { kind: 'star', label: 'Star' },
    { kind: 'hexagon', label: 'Hexagon' },
    { kind: 'seal-burst', label: 'Official Seal' },
    { kind: 'ribbon-wave', label: 'Wave Banner' },
  ];

  return (
    <div className="h-screen flex flex-col bg-[#EDF0F5] text-slate-900 overflow-hidden no-print">
      {/* Top Document Bar */}
      <header className="bg-white border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/documents')}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 px-2"
            title="Back to My Documents"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline text-xs">Documents</span>
          </button>

          <input
            type="text"
            className="form-control form-control-sm fw-semibold"
            style={{ width: '230px', maxWidth: '30vw' }}
            value={doc.title}
            onChange={(e) => dispatch(updateDocumentMeta({ title: e.target.value }))}
            aria-label="Document Title"
          />

          <select
            className="form-select form-select-sm text-xs"
            style={{ width: '136px' }}
            value={doc.languageMode}
            onChange={(e) => dispatch(updateDocumentMeta({ languageMode: e.target.value }))}
            title="Document Language Mode"
          >
            <option value="bilingual">Hindi + English</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="en">English</option>
          </select>

          <select
            className="form-select form-select-sm text-xs"
            style={{ width: '100px' }}
            value={doc.status}
            onChange={(e) => dispatch(updateDocumentMeta({ status: e.target.value }))}
          >
            <option value="draft">Draft</option>
            <option value="review">Review</option>
            <option value="final">Final</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={past.length === 0}
            onClick={() => dispatch(undoEdit())}
            className="btn btn-sm btn-outline-secondary p-1.5"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={() => dispatch(redoEdit())}
            className="btn btn-sm btn-outline-secondary p-1.5"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>

          <div className="d-inline-flex align-items-center border rounded px-1 bg-slate-50">
            <button
              type="button"
              onClick={() => dispatch(setZoom(zoom - 0.1))}
              className="btn btn-sm border-0 bg-transparent p-1"
              title="Zoom Out"
            >
              <ZoomOut size={13} />
            </button>
            <button
              type="button"
              onClick={() => dispatch(setZoom(1))}
              className="btn btn-sm border-0 bg-transparent text-xs font-mono-tabular px-1"
              title="Reset Zoom to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => dispatch(setZoom(zoom + 0.1))}
              className="btn btn-sm border-0 bg-transparent p-1"
              title="Zoom In"
            >
              <ZoomIn size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSwitchModal(true)}
            className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
          >
            <RefreshCw size={13} />
            <span>Switch Template</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCustomTplName(`${doc.title} Template`);
              setShowSaveTemplateModal(true);
            }}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
            title="Save as Reusable Template"
          >
            <BookmarkPlus size={13} />
            <span className="hidden xl:inline">Save Template</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVersionsModal(true)}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
            title="Version History"
          >
            <History size={13} />
            <span className="hidden xl:inline">Versions</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewModalMode('preview')}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
          >
            <Eye size={13} />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewModalMode('export')}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
            title="Print Document (Ctrl+P)"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewModalMode('export')}
            className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 text-xs whitespace-nowrap"
          >
            <Download size={13} />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch(saveEditorDocument({ createVersionSnapshot: true, changeSummary: 'Manual save' }))
            }
            className="btn btn-sm text-white d-flex align-items-center gap-1 text-xs whitespace-nowrap"
            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
          >
            <Save size={13} />
            <span>Save</span>
          </button>

          <span className="text-xs text-slate-500 px-1 tabular-nums whitespace-nowrap">
            {saveStatus === 'saving'
              ? 'Saving...'
              : saveStatus === 'conflict'
              ? 'Conflict!'
              : saveStatus === 'error'
              ? 'Save error'
              : isDirty
              ? 'Unsaved'
              : `Saved v${doc.version}`}
          </span>
        </div>
      </header>

      {/* Figma-Style Design Tool Strip */}
      <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20 relative">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTool({ mode: 'select', shapeMeta: null, isHeading: false })}
            title="Move / Select Tool (V)"
            className={`btn btn-sm d-flex align-items-center gap-1 px-2.5 py-1 text-xs ${
              activeTool.mode === 'select' ? 'text-white' : 'btn-outline-secondary bg-white'
            }`}
            style={activeTool.mode === 'select' ? { backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' } : undefined}
          >
            <MousePointer2 size={13} />
            <span>Select</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool({ mode: 'text', shapeMeta: null, isHeading: false })}
            title="Draw Text Box on Canvas (T)"
            className={`btn btn-sm d-flex align-items-center gap-1 px-2.5 py-1 text-xs ${
              activeTool.mode === 'text' ? 'text-white' : 'btn-outline-secondary bg-white'
            }`}
            style={activeTool.mode === 'text' ? { backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' } : undefined}
          >
            <Type size={13} />
            <span>Text</span>
          </button>

          <div className="vr mx-1 text-slate-300" />

          {quickTools.map((qt) => {
            const meta = ALL_SHAPE_ITEMS.find((i) => i.kind === qt.kind);
            if (!meta) return null;
            const isActive = activeTool.mode === 'shape' && activeTool.shapeMeta?.kind === qt.kind;
            return (
              <button
                key={qt.kind}
                type="button"
                title={`Draw ${qt.label} (click & drag on canvas)`}
                onClick={() => setActiveTool({ mode: 'shape', shapeMeta: meta, isHeading: false })}
                className={`btn btn-sm d-flex align-items-center justify-content-center p-1.5 ${
                  isActive ? 'text-white' : 'btn-outline-secondary bg-white'
                }`}
                style={isActive ? { backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' } : undefined}
              >
                <ShapeToolIcon kind={qt.kind} active={isActive} />
              </button>
            );
          })}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAllShapesMenu((v) => !v)}
              className="btn btn-sm btn-outline-secondary bg-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
            >
              <Shapes size={13} />
              <span>All Shapes ({ALL_SHAPE_ITEMS.length})</span>
            </button>

            {showAllShapesMenu && (
              <div
                className="position-absolute bg-white border border-slate-200 rounded-xl shadow-xl p-3 mt-1 z-50"
                style={{ width: '360px', left: 0 }}
              >
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-800">Select Shape to Draw on Canvas</span>
                  <span className="text-[11px] text-slate-500">Click or Drag</span>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {SHAPE_CATEGORIES.map((cat) => (
                    <div key={cat.id}>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5">{cat.label}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {cat.items.map((item) => (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() => {
                              setActiveTool({ mode: 'shape', shapeMeta: item, isHeading: false });
                              setShowAllShapesMenu(false);
                            }}
                            className="btn btn-sm btn-outline-secondary d-flex flex-column align-items-center justify-content-center gap-1 py-2 px-1 text-[11px] bg-slate-50 hover:bg-[#F3EFFA]"
                          >
                            <ShapeToolIcon kind={item.kind} />
                            <span className="truncate w-100 text-center">{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {activeTool.mode !== 'select' && (
            <span className="text-xs font-medium text-[#5B3B8C] bg-[#F3EFFA] px-2.5 py-1 rounded">
              {activeTool.mode === 'text'
                ? 'Drag on page to place Text Box (Esc to cancel)'
                : `Drag on page to draw ${activeTool.shapeMeta?.label} · Hold Shift for 1:1 · Esc to cancel`}
            </span>
          )}

          {selectedElements.length >= 2 && (
            <>
              {!(
                selectedElements.every((el) => el.groupId && el.groupId === selectedElements[0]?.groupId)
              ) && (
                <button
                  type="button"
                  onClick={() => dispatch(groupSelectedElements())}
                  className="btn btn-sm text-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
                  style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                  title="Group Selected Elements (Ctrl+G)"
                >
                  <Group size={13} />
                  <span>Group</span>
                </button>
              )}
            </>
          )}

          {selectedElements.some((el) => el.groupId) && (
            <button
              type="button"
              onClick={() => dispatch(ungroupSelectedElements())}
              className="btn btn-sm btn-outline-secondary bg-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
              title="Ungroup (Ctrl+Shift+G)"
            >
              <Ungroup size={13} />
              <span>Ungroup</span>
            </button>
          )}

          {selectedElements.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => dispatch(duplicateElements())}
                className="btn btn-sm btn-outline-secondary bg-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
                title="Clone / Duplicate Selection (Ctrl+D)"
              >
                <Copy size={13} />
                <span>Clone</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  dispatch(copySelectedElement());
                  setToastMsg(
                    selectedElements.length > 1
                      ? `Copied ${selectedElements.length} elements (Ctrl+V to paste/clone).`
                      : 'Copied element (Ctrl+V to paste).'
                  );
                }}
                className="btn btn-sm btn-outline-secondary bg-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
                title="Copy Selection (Ctrl+C)"
              >
                <ClipboardCopy size={13} />
                <span>Copy</span>
              </button>
            </>
          )}

          {clipboardElements.length > 0 && (
            <button
              type="button"
              onClick={() => dispatch(pasteElement())}
              className="btn btn-sm btn-outline-secondary bg-white d-flex align-items-center gap-1 px-2 py-1 text-xs"
              title="Paste / Clone Copied Items (Ctrl+V)"
            >
              <ClipboardPaste size={13} />
              <span>Paste</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={`btn btn-sm d-flex align-items-center gap-1 px-2 py-1 text-xs ${
              snapEnabled ? 'btn-dark' : 'btn-outline-secondary bg-white'
            }`}
            title="Toggle Smart Snap Guides"
          >
            <Magnet size={13} />
            <span>Snap</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`btn btn-sm d-flex align-items-center gap-1 px-2 py-1 text-xs ${
              showGrid ? 'btn-dark' : 'btn-outline-secondary bg-white'
            }`}
            title="Toggle Page Alignment Grid"
          >
            <Grid3X3 size={13} />
            <span>Grid</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-1.5 text-xs text-emerald-800 flex items-center justify-between">
          <span>{toastMsg}</span>
          <button
            type="button"
            className="bg-transparent border-0 text-emerald-800 font-bold"
            onClick={() => setToastMsg('')}
          >
            ×
          </button>
        </div>
      )}

      {saveStatus === 'conflict' && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-800 flex items-center justify-between">
          <span>{saveError}</span>
          <button
            type="button"
            onClick={() => dispatch(loadDocumentForEdit(doc.id))}
            className="btn btn-sm btn-danger py-0 px-2 text-xs"
          >
            Reload Latest Version
          </button>
        </div>
      )}

      {/* Main 3-Column Editor Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Insert, Shapes Library & Layers Rail */}
        <aside
          className="editor-sidebar bg-white border-r border-slate-200 flex flex-col overflow-y-auto shrink-0"
          style={{ width: `${leftSidebarWidth}px` }}
        >
          {/* Pages */}
          <div className="p-2.5 border-b border-slate-200 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Document Pages ({pages.length})</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => dispatch(addPage({ language: 'hi' }))}
                  className="btn btn-sm btn-outline-secondary px-1.5 py-0.5 text-[11px]"
                  title="Add Hindi Page"
                >
                  + HI
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(addPage({ language: 'en' }))}
                  className="btn btn-sm btn-outline-secondary px-1.5 py-0.5 text-[11px]"
                  title="Add English Page"
                >
                  + EN
                </button>
              </div>
            </div>

            <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
              {pages.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer ${
                    idx === activePageIndex
                      ? 'bg-[#F3EFFA] text-[#5B3B8C] font-semibold'
                      : 'hover:bg-slate-100 text-slate-700'
                  }`}
                  onClick={() => dispatch(setActivePageIndex(idx))}
                >
                  <span className="truncate">
                    {p.label || `Page ${p.pageNumber} (${p.language.toUpperCase()})`}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch(duplicatePage(idx));
                      }}
                      className="bg-transparent border-0 p-0.5 text-slate-400 hover:text-[#5B3B8C]"
                      title="Duplicate page"
                    >
                      <Copy size={11} />
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch(removePage(idx));
                        }}
                        className="bg-transparent border-0 p-0.5 text-slate-400 hover:text-red-600"
                        title="Delete page"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Content Blocks */}
          <div className="p-2.5 border-b border-slate-200 space-y-1.5 shrink-0">
            <div className="text-xs font-bold text-slate-700">Insert Blocks</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => insertTextBox(true)}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs justify-content-start"
              >
                <Heading1 size={13} />
                <span>Heading</span>
              </button>
              <button
                type="button"
                onClick={() => insertTextBox(false)}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs justify-content-start"
              >
                <Type size={13} />
                <span>Text Box</span>
              </button>
              <button
                type="button"
                onClick={insertTable}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs justify-content-start"
              >
                <TableIcon size={13} />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={insertStatCards}
                className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 text-xs justify-content-start"
              >
                <BarChart3 size={13} />
                <span>Stat Cards</span>
              </button>
            </div>
          </div>

          {/* Complete Shapes & Newsletter Graphics Palette */}
          <div className="p-2.5 border-b border-slate-200 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Shapes &amp; Graphics ({ALL_SHAPE_ITEMS.length})
              </span>
              <span className="text-[10px] text-slate-400">Click to insert</span>
            </div>
            <div className="relative">
              <Search
                size={11}
                className="position-absolute text-slate-400"
                style={{ left: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={shapeSearch}
                onChange={(e) => setShapeSearch(e.target.value)}
                placeholder="Filter shapes & graphics..."
                className="form-control form-control-sm text-[11px]"
                style={{ paddingLeft: '24px' }}
              />
            </div>
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {filteredShapeCategories.length === 0 ? (
                <div className="text-[11px] text-slate-400 text-center py-3">No matching shapes</div>
              ) : (
                filteredShapeCategories.map((cat) => (
                  <div key={cat.id}>
                    <div className="text-[10px] font-semibold text-slate-500 mb-1">{cat.label}</div>
                    <div className="grid grid-cols-3 gap-1">
                      {cat.items.map((item) => (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => insertShapeImmediate(item)}
                          title={`Insert ${item.label}`}
                          className="btn btn-sm btn-outline-secondary d-flex flex-column align-items-center justify-content-center gap-1 py-1.5 px-1 text-[10px] bg-slate-50 hover:bg-[#F3EFFA] hover:border-[#5B3B8C]"
                        >
                          <ShapeToolIcon kind={item.kind} />
                          <span className="truncate w-100 text-center">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Assets & Signatures Quick Insert */}
          <div className="p-2.5 border-b border-slate-200 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Logos, Seals &amp; Assets ({imageAssets.length + BUILTIN_EMBLEMS.length})
              </span>
              <label className="text-[11px] text-[#5B3B8C] font-semibold cursor-pointer d-inline-flex align-items-center gap-0.5 mb-0">
                <Upload size={11} />
                <span>Upload</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="d-none"
                  onChange={handleQuickUploadToCanvas}
                />
              </label>
            </div>
            <div className="relative">
              <Search
                size={11}
                className="position-absolute text-slate-400"
                style={{ left: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Filter logos, seals, assets..."
                className="form-control form-control-sm text-[11px]"
                style={{ paddingLeft: '24px' }}
              />
            </div>
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {filteredImageAssets.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold text-slate-500 mb-1">
                    Uploaded Assets ({filteredImageAssets.length})
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {filteredImageAssets.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => insertImageAsset(a.dataUrl || a.url, a.originalName)}
                        className="p-1 bg-slate-50 border border-slate-200 rounded hover:border-[#5B3B8C] hover:bg-[#F3EFFA] flex flex-col items-center justify-between h-16"
                        title={`Insert ${a.originalName}`}
                      >
                        <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                          <img
                            src={a.dataUrl || resolveAssetUrl(a.url)}
                            alt={a.originalName}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <span className="text-[9px] text-slate-500 truncate w-full text-center leading-tight">
                          {a.originalName}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredEmblems.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold text-slate-500 mb-1">
                    Built-in Logos &amp; Emblems ({filteredEmblems.length})
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {filteredEmblems.map((em) => (
                      <button
                        key={em.src}
                        type="button"
                        onClick={() =>
                          insertImageAsset(em.src, em.label, {
                            semanticRole: 'logo',
                            w: em.w,
                            h: em.h,
                          })
                        }
                        className="p-1 bg-slate-50 border border-slate-200 rounded hover:border-[#5B3B8C] hover:bg-[#F3EFFA] flex flex-col items-center justify-between h-16"
                        title={`Insert ${em.label}`}
                      >
                        <div
                          className={`flex-1 w-full rounded flex items-center justify-center p-1 overflow-hidden ${
                            em.darkBg ? 'bg-slate-800' : 'bg-white'
                          }`}
                        >
                          <BrandVector kind={em.src} />
                        </div>
                        <span className="text-[9px] text-slate-500 truncate w-full text-center leading-tight">
                          {em.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredImageAssets.length === 0 && filteredEmblems.length === 0 && (
                <div className="text-[11px] text-slate-400 text-center py-3">
                  No matching logos or assets
                </div>
              )}
            </div>
          </div>

          {/* Interactive Layers Panel (with Group Folders) */}
          <div className="p-2.5 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Layers ({activePage?.elements?.length || 0})
              </span>
              {selectedElements.length >= 2 &&
                !selectedElements.every(
                  (el) => el.groupId && el.groupId === selectedElements[0]?.groupId
                ) && (
                  <button
                    type="button"
                    onClick={() => dispatch(groupSelectedElements())}
                    className="btn btn-sm py-0 px-1.5 text-[10px] text-white"
                    style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                    title="Group selected layers (Ctrl+G)"
                  >
                    Group
                  </button>
                )}
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
              {(() => {
                const sorted = [...(activePage?.elements || [])].sort(
                  (a, b) => (b.zIndex || 1) - (a.zIndex || 1)
                );
                const seenGroups = new Set();
                const entries = [];
                for (const el of sorted) {
                  if (el.groupId) {
                    if (seenGroups.has(el.groupId)) continue;
                    seenGroups.add(el.groupId);
                    entries.push({
                      kind: 'group',
                      groupId: el.groupId,
                      groupName: el.groupName || 'Group',
                      members: sorted.filter((m) => m.groupId === el.groupId),
                    });
                  } else {
                    entries.push({ kind: 'single', el });
                  }
                }

                return entries.map((entry) => {
                  if (entry.kind === 'group') {
                    const { groupId, groupName, members } = entry;
                    const isCollapsed = Boolean(collapsedGroups[groupId]);
                    const allGroupSelected =
                      members.length > 0 && members.every((m) => effectiveSelectedIdSet.has(m.id));
                    const allHidden = members.every((m) => m.hidden);
                    const allLocked = members.every((m) => m.locked);
                    const memberIds = members.map((m) => m.id);

                    return (
                      <div key={groupId} className="rounded border border-slate-200 bg-slate-50/70">
                        <div
                          className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] cursor-pointer ${
                            allGroupSelected
                              ? 'bg-[#5B3B8C] text-white'
                              : 'text-slate-800 hover:bg-slate-100 font-semibold'
                          }`}
                          onClick={(e) =>
                            dispatch(
                              selectElementOrGroup({
                                id: members[0].id,
                                additive: e.shiftKey,
                              })
                            )
                          }
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCollapsedGroups((prev) => ({
                                  ...prev,
                                  [groupId]: !prev[groupId],
                                }));
                              }}
                              className={`bg-transparent border-0 p-0 ${
                                allGroupSelected ? 'text-white' : 'text-slate-500'
                              }`}
                            >
                              {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                            </button>
                            <Layers size={11} className="shrink-0" />
                            <span className={`truncate ${allHidden ? 'opacity-50 line-through' : ''}`}>
                              {groupName} ({members.length})
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title="Clone Group"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(duplicateElements(memberIds));
                              }}
                              className={`bg-transparent border-0 p-0.5 ${
                                allGroupSelected ? 'text-white' : 'text-slate-400 hover:text-[#5B3B8C]'
                              }`}
                            >
                              <Copy size={10} />
                            </button>
                            <button
                              type="button"
                              title="Ungroup"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(ungroupSelectedElements({ groupId }));
                              }}
                              className={`bg-transparent border-0 p-0.5 ${
                                allGroupSelected ? 'text-white' : 'text-slate-400 hover:text-[#5B3B8C]'
                              }`}
                            >
                              <Ungroup size={10} />
                            </button>
                            <button
                              type="button"
                              title={allHidden ? 'Show Group' : 'Hide Group'}
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(
                                  updateElementsBatch({
                                    ids: memberIds,
                                    patch: { hidden: !allHidden },
                                  })
                                );
                              }}
                              className={`bg-transparent border-0 p-0.5 ${
                                allGroupSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                              }`}
                            >
                              {allHidden ? <EyeOff size={10} /> : <Eye size={10} />}
                            </button>
                            <button
                              type="button"
                              title={allLocked ? 'Unlock Group' : 'Lock Group'}
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(
                                  updateElementsBatch({
                                    ids: memberIds,
                                    patch: { locked: !allLocked },
                                  })
                                );
                              }}
                              className={`bg-transparent border-0 p-0.5 ${
                                allGroupSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                              }`}
                            >
                              {allLocked ? <Lock size={10} /> : <Unlock size={10} />}
                            </button>
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="pl-3 pr-1 pb-1 pt-0.5 space-y-0.5">
                            {members.map((m) => {
                              const isChildSelected = effectiveSelectedIdSet.has(m.id) && !allGroupSelected;
                              return (
                                <div
                                  key={m.id}
                                  className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                                    isChildSelected
                                      ? 'bg-[#5B3B8C] text-white'
                                      : 'text-slate-600 hover:bg-slate-200/70'
                                  }`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (e.shiftKey) {
                                      dispatch(selectElementOrGroup({ id: m.id, additive: true }));
                                    } else {
                                      dispatch(setSelectedElementId(m.id));
                                    }
                                  }}
                                >
                                  <span className={`truncate ${m.hidden ? 'opacity-50 line-through' : ''}`}>
                                    {m.type === 'shape' || m.type === 'divider'
                                      ? `shape · ${m.shapeKind || 'rect'}`
                                      : m.text
                                      ? `${m.type} · ${String(m.text).slice(0, 18)}`
                                      : `${m.type} · ${m.semanticRole || m.id}`}
                                  </span>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        dispatch(
                                          updateElement({
                                            id: m.id,
                                            patch: { hidden: !m.hidden },
                                            recordHistory: true,
                                          })
                                        );
                                      }}
                                      className={`bg-transparent border-0 p-0.5 ${
                                        isChildSelected ? 'text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      {m.hidden ? <EyeOff size={10} /> : <Eye size={10} />}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const el = entry.el;
                  const isRowSelected = effectiveSelectedIdSet.has(el.id);
                  return (
                    <div
                      key={el.id}
                      className={`flex items-center justify-between gap-1 px-2 py-1 rounded text-[11px] cursor-pointer ${
                        isRowSelected
                          ? 'bg-[#5B3B8C] text-white'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                      onClick={(e) =>
                        dispatch(
                          selectElementOrGroup({
                            id: el.id,
                            additive: e.shiftKey,
                          })
                        )
                      }
                    >
                      <span className={`truncate ${el.hidden ? 'opacity-50 line-through' : ''}`}>
                        {el.type === 'shape' || el.type === 'divider'
                          ? `shape · ${el.shapeKind || 'rect'}`
                          : el.text
                          ? `${el.type} · ${String(el.text).slice(0, 20)}`
                          : `${el.type} · ${el.semanticRole || el.id}`}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title={el.hidden ? 'Show' : 'Hide'}
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch(updateElement({ id: el.id, patch: { hidden: !el.hidden }, recordHistory: true }));
                          }}
                          className={`bg-transparent border-0 p-0.5 ${
                            isRowSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                          }`}
                        >
                          {el.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                        </button>
                        <button
                          type="button"
                          title={el.locked ? 'Unlock' : 'Lock'}
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch(updateElement({ id: el.id, patch: { locked: !el.locked }, recordHistory: true }));
                          }}
                          className={`bg-transparent border-0 p-0.5 ${
                            isRowSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                          }`}
                        >
                          {el.locked ? <Lock size={11} /> : <Unlock size={11} />}
                        </button>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </aside>

        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize left sidebar · Double-click to reset"
          onPointerDown={(e) => startSidebarResize('left', e)}
          onDoubleClick={() => {
            setLeftSidebarWidth(220);
            try {
              localStorage.setItem('patrika_editor_left_width', '220');
            } catch {
              // ignore
            }
          }}
          className={`sidebar-resizer border-r border-slate-200/70 ${resizingSide === 'left' ? 'dragging' : ''}`}
        />

        {/* Center Interactive Document Canvas */}
        <div
          className="flex-1 overflow-auto p-6 md:p-10 flex justify-center items-start"
          onPointerDown={() => {
            setShowAllShapesMenu(false);
            if (activeTool.mode === 'select') {
              dispatch(setSelectedElementIds([]));
            }
          }}
        >
          <div
            style={{
              width: `${pageDims.w * zoom}px`,
              height: `${pageDims.h * zoom}px`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              ref={canvasSheetRef}
              onPointerDown={handleCanvasPointerDown}
              style={{
                width: `${pageDims.w}px`,
                height: `${pageDims.h}px`,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                backgroundColor: activePage?.backgroundColor || '#FFFFFF',
                backgroundImage: showGrid
                  ? 'linear-gradient(to right, rgba(100,116,139,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.12) 1px, transparent 1px)'
                  : undefined,
                backgroundSize: showGrid ? '20px 20px' : undefined,
                position: 'relative',
                boxShadow: '0 8px 30px rgba(15, 23, 42, 0.14)',
                overflow: 'hidden',
                cursor: activeTool.mode !== 'select' ? 'crosshair' : 'default',
              }}
            >
              {(activePage?.elements || []).map((el) => (
                <EditableCanvasElement
                  key={el.id}
                  element={el}
                  isSelected={effectiveSelectedIdSet.has(el.id)}
                  isMultiSelected={selectedElements.length > 1 && effectiveSelectedIdSet.has(el.id)}
                  isEditingTextProp={editingTextId === el.id}
                  zoom={zoom}
                  gridSnap={gridSnap}
                  snapEnabled={snapEnabled}
                  allElements={activePage?.elements || []}
                  selectedElements={selectedElements}
                  pageDims={pageDims}
                  disabledInteraction={activeTool.mode !== 'select'}
                  onSelect={(elId, opts = {}) =>
                    dispatch(
                      selectElementOrGroup({
                        id: elId,
                        additive: Boolean(opts?.shiftKey),
                        isolate: Boolean(opts?.isolate || opts?.altKey),
                      })
                    )
                  }
                  onUpdate={(elId, patch, recordHistory) =>
                    dispatch(updateElement({ id: elId, patch, recordHistory }))
                  }
                  onMoveElements={(moves, recordHistory) =>
                    dispatch(moveElements({ moves, recordHistory }))
                  }
                  onCaptureSnapshot={() => dispatch(captureUndoSnapshot())}
                  onSnapGuidesChange={setSnapGuides}
                  onSelectionStateChange={(elId, info) => {
                    if (info) {
                      setTextSelectionInfo({ elementId: elId, ...info });
                    } else {
                      setTextSelectionInfo((curr) => (curr?.elementId === elId ? null : curr));
                    }
                  }}
                  onEditingTextChange={(elId, active, api) => {
                    if (active) {
                      setEditingTextId(elId);
                      activeRichRef.current = { id: elId, ...api };
                      if (
                        pendingRichCmdRef.current &&
                        pendingRichCmdRef.current.id === elId &&
                        api?.execCommand
                      ) {
                        const { cmd, val } = pendingRichCmdRef.current;
                        pendingRichCmdRef.current = null;
                        api.execCommand(cmd, val);
                      }
                    } else {
                      setEditingTextId((curr) => (curr === elId ? null : curr));
                      setTextSelectionInfo((curr) => (curr?.elementId === elId ? null : curr));
                      if (activeRichRef.current?.id === elId) {
                        activeRichRef.current = {
                          id: null,
                          execCommand: null,
                          applyInlineStyle: null,
                          clearInlineFormatting: null,
                          collapseSelection: null,
                          finishEdit: null,
                        };
                      }
                    }
                  }}
                />
              ))}

              {/* Multi-Selection / Group Bounding Box + Floating Toolbar */}
              {selectedElements.length > 1 &&
                !editingTextId &&
                (() => {
                  const minX = Math.min(...selectedElements.map((e) => e.x));
                  const minY = Math.min(...selectedElements.map((e) => e.y));
                  const maxX = Math.max(...selectedElements.map((e) => e.x + e.w));
                  const maxY = Math.max(...selectedElements.map((e) => e.y + e.h));
                  const boxW = Math.max(12, maxX - minX);
                  const boxH = Math.max(12, maxY - minY);
                  const distinctGroupIds = Array.from(
                    new Set(selectedElements.map((e) => e.groupId).filter(Boolean))
                  );
                  const allInOneGroup =
                    distinctGroupIds.length === 1 &&
                    selectedElements.every((e) => e.groupId === distinctGroupIds[0]);
                  const hasAnyGroup = distinctGroupIds.length > 0;
                  const allLocked = selectedElements.every((e) => e.locked);
                  const barOnBottom = minY < 42;

                  const startGroupResize = (e, dir) => {
                    e.stopPropagation();
                    e.preventDefault();
                    const movable = selectedElements.filter((item) => !item.locked);
                    if (movable.length === 0) return;

                    const startX = e.clientX;
                    const startY = e.clientY;
                    const origEls = movable.map((item) => ({
                      id: item.id,
                      x: item.x,
                      y: item.y,
                      w: item.w,
                      h: item.h,
                      type: item.type,
                      shapeKind: item.shapeKind,
                      fontSize: item.style?.fontSize,
                    }));
                    let snapshotCaptured = false;

                    const handleMove = (mv) => {
                      const dx = (mv.clientX - startX) / zoom;
                      const dy = (mv.clientY - startY) / zoom;
                      if (!snapshotCaptured && (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5)) {
                        snapshotCaptured = true;
                        dispatch(captureUndoSnapshot());
                      }
                      if (!snapshotCaptured) return;

                      let nextX = minX;
                      let nextY = minY;
                      let nextW = boxW;
                      let nextH = boxH;

                      if (dir.includes('e')) nextW = Math.max(20, boxW + dx);
                      if (dir.includes('s')) nextH = Math.max(16, boxH + dy);
                      if (dir.includes('w')) {
                        nextW = Math.max(20, boxW - dx);
                        nextX = minX + (boxW - nextW);
                      }
                      if (dir.includes('n')) {
                        nextH = Math.max(16, boxH - dy);
                        nextY = minY + (boxH - nextH);
                      }
                      if (mv.shiftKey && boxH > 0) {
                        const aspect = boxW / boxH;
                        nextH = Math.max(16, nextW / aspect);
                        if (dir.includes('n')) nextY = minY + (boxH - nextH);
                      }

                      const sx = boxW > 0 ? nextW / boxW : 1;
                      const sy = boxH > 0 ? nextH / boxH : 1;
                      const textScale = Math.sqrt(sx * sy);

                      const moves = origEls.map((item) => {
                        const isLine = item.type === 'divider' || item.shapeKind === 'line';
                        const m = {
                          id: item.id,
                          x: Math.round(nextX + (item.x - minX) * sx),
                          y: Math.round(nextY + (item.y - minY) * sy),
                          w: Math.max(12, Math.round(item.w * sx)),
                          h: Math.max(isLine ? 2 : 12, Math.round(item.h * sy)),
                        };
                        if (
                          item.type === 'text' ||
                          item.type === 'header' ||
                          item.type === 'footer'
                        ) {
                          const baseFont = item.fontSize || 13;
                          m.style = {
                            fontSize: Math.max(8, Math.min(140, Math.round(baseFont * textScale))),
                          };
                        }
                        return m;
                      });
                      dispatch(moveElements({ moves, recordHistory: false }));
                    };

                    const handleUp = () => {
                      window.removeEventListener('pointermove', handleMove);
                      window.removeEventListener('pointerup', handleUp);
                    };

                    window.addEventListener('pointermove', handleMove);
                    window.addEventListener('pointerup', handleUp);
                  };

                  const groupHandles = [
                    { dir: 'nw', style: { top: -5, left: -5, cursor: 'nwse-resize' } },
                    { dir: 'ne', style: { top: -5, right: -5, cursor: 'nesw-resize' } },
                    { dir: 'sw', style: { bottom: -5, left: -5, cursor: 'nesw-resize' } },
                    { dir: 'se', style: { bottom: -5, right: -5, cursor: 'nwse-resize' } },
                  ];

                  return (
                    <div
                      style={{
                        position: 'absolute',
                        left: `${minX}px`,
                        top: `${minY}px`,
                        width: `${boxW}px`,
                        height: `${boxH}px`,
                        border: allInOneGroup ? '1.5px solid #5B3B8C' : '1.5px dashed #5B3B8C',
                        zIndex: 950,
                        pointerEvents: 'none',
                        boxSizing: 'border-box',
                      }}
                    >
                      {/* Floating Group / Clone Quick Toolbar */}
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="d-flex align-items-center gap-1 bg-white border border-slate-200 rounded-lg shadow-lg px-1.5 py-1"
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: barOnBottom ? undefined : '-36px',
                          bottom: barOnBottom ? '-38px' : undefined,
                          pointerEvents: 'auto',
                          whiteSpace: 'nowrap',
                          zIndex: 960,
                        }}
                      >
                        <span className="text-[10px] font-semibold text-[#5B3B8C] px-1">
                          {allInOneGroup
                            ? `${selectedElements[0]?.groupName || 'Group'} · ${selectedElements.length}`
                            : `${selectedElements.length} selected`}
                        </span>
                        {!allInOneGroup && (
                          <button
                            type="button"
                            onClick={() => dispatch(groupSelectedElements())}
                            className="btn btn-sm py-0 px-1.5 text-[10px] text-white d-inline-flex align-items-center gap-1"
                            style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                            title="Group (Ctrl+G)"
                          >
                            <Group size={10} />
                            <span>Group</span>
                          </button>
                        )}
                        {hasAnyGroup && (
                          <button
                            type="button"
                            onClick={() => dispatch(ungroupSelectedElements())}
                            className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-1"
                            title="Ungroup (Ctrl+Shift+G)"
                          >
                            <Ungroup size={10} />
                            <span>Ungroup</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => dispatch(duplicateElements())}
                          className="btn btn-sm btn-outline-primary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-1"
                          title="Clone / Duplicate (Ctrl+D)"
                        >
                          <Copy size={10} />
                          <span>Clone</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            dispatch(copySelectedElement());
                            setToastMsg(`Copied ${selectedElements.length} elements (Ctrl+V to paste).`);
                          }}
                          className="btn btn-sm btn-outline-secondary py-0 px-1.5 text-[10px] d-inline-flex align-items-center gap-1"
                          title="Copy (Ctrl+C)"
                        >
                          <ClipboardCopy size={10} />
                        </button>
                        <button
                          type="button"
                          onClick={() => dispatch(deleteSelectedElements())}
                          className="btn btn-sm btn-outline-danger py-0 px-1 text-[10px]"
                          title="Delete Selection"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>

                      {/* Dimensions Tag */}
                      <div
                        className="px-1.5 py-0.5 text-white rounded font-mono-tabular shadow-sm"
                        style={{
                          position: 'absolute',
                          bottom: '-22px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          fontSize: '10px',
                          backgroundColor: '#5B3B8C',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {Math.round(boxW)} × {Math.round(boxH)}
                      </div>

                      {/* Group Corner Resize Handles */}
                      {!allLocked &&
                        groupHandles.map((h) => (
                          <div
                            key={h.dir}
                            onPointerDown={(e) => startGroupResize(e, h.dir)}
                            style={{
                              position: 'absolute',
                              width: '10px',
                              height: '10px',
                              backgroundColor: '#FFFFFF',
                              border: '2px solid #5B3B8C',
                              borderRadius: '2px',
                              pointerEvents: 'auto',
                              ...h.style,
                            }}
                          />
                        ))}
                    </div>
                  );
                })()}

              {/* Smart Snap Alignment Guides */}
              {snapGuides.map((g, idx) =>
                g.axis === 'x' ? (
                  <div
                    key={`gx-${idx}`}
                    style={{
                      position: 'absolute',
                      left: `${g.pos}px`,
                      top: 0,
                      bottom: 0,
                      width: '1px',
                      backgroundColor: '#EC4899',
                      zIndex: 999,
                      pointerEvents: 'none',
                    }}
                  />
                ) : (
                  <div
                    key={`gy-${idx}`}
                    style={{
                      position: 'absolute',
                      top: `${g.pos}px`,
                      left: 0,
                      right: 0,
                      height: '1px',
                      backgroundColor: '#EC4899',
                      zIndex: 999,
                      pointerEvents: 'none',
                    }}
                  />
                )
              )}

              {/* Marquee Drag Selection Box */}
              {marqueeBox && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${marqueeBox.x}px`,
                    top: `${marqueeBox.y}px`,
                    width: `${Math.max(2, marqueeBox.w)}px`,
                    height: `${Math.max(2, marqueeBox.h)}px`,
                    border: '1px solid #5B3B8C',
                    backgroundColor: 'rgba(91, 59, 140, 0.12)',
                    zIndex: 1000,
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Live Figma-Style Rubberband Draw Preview */}
              {drawBox && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${drawBox.x}px`,
                    top: `${drawBox.y}px`,
                    width: `${Math.max(2, drawBox.w)}px`,
                    height: `${Math.max(2, drawBox.h)}px`,
                    border: '1.5px dashed #5B3B8C',
                    backgroundColor: 'rgba(91, 59, 140, 0.12)',
                    zIndex: 1000,
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    className="px-1.5 py-0.5 text-white rounded font-mono-tabular"
                    style={{
                      position: 'absolute',
                      bottom: '-22px',
                      right: 0,
                      fontSize: '10px',
                      backgroundColor: '#5B3B8C',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {Math.round(drawBox.w)} × {Math.round(drawBox.h)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize right sidebar · Double-click to reset"
          onPointerDown={(e) => startSidebarResize('right', e)}
          onDoubleClick={() => {
            setRightSidebarWidth(268);
            try {
              localStorage.setItem('patrika_editor_right_width', '268');
            } catch {
              // ignore
            }
          }}
          className={`sidebar-resizer border-l border-slate-200/70 ${resizingSide === 'right' ? 'dragging' : ''}`}
        />

        {/* Right Contextual Properties Panel */}
        <aside
          data-properties-panel="true"
          tabIndex={-1}
          className="editor-sidebar bg-white border-l border-slate-200 overflow-y-auto shrink-0 focus:outline-none"
          style={{ width: `${rightSidebarWidth}px` }}
        >
          <PropertiesPanel
            doc={doc}
            activePage={activePage}
            selectedElement={selectedElement}
            selectedElements={selectedElements}
            assets={assets}
            isEditingActiveText={Boolean(selectedElement && editingTextId === selectedElement.id)}
            selectionInfo={
              selectedElement && textSelectionInfo?.elementId === selectedElement.id
                ? textSelectionInfo
                : null
            }
            onToggleEditText={() => {
              if (!selectedElement) return;
              if (editingTextId === selectedElement.id) {
                activeRichRef.current?.finishEdit?.();
                setEditingTextId(null);
                setTextSelectionInfo(null);
              } else {
                setEditingTextId(selectedElement.id);
              }
            }}
            onExecRichCommand={(cmd, val) => {
              if (!selectedElement) return false;
              if (activeRichRef.current?.id === selectedElement.id && activeRichRef.current.execCommand) {
                return activeRichRef.current.execCommand(cmd, val);
              }
              pendingRichCmdRef.current = { id: selectedElement.id, cmd, val };
              setEditingTextId(selectedElement.id);
              return true;
            }}
            onApplyInlineStyle={(stylePatch) => {
              if (!selectedElement) return false;
              if (
                activeRichRef.current?.id === selectedElement.id &&
                activeRichRef.current.applyInlineStyle
              ) {
                return activeRichRef.current.applyInlineStyle(stylePatch);
              }
              return false;
            }}
            onClearInlineFormatting={() => {
              if (!selectedElement) return false;
              if (
                activeRichRef.current?.id === selectedElement.id &&
                activeRichRef.current.clearInlineFormatting
              ) {
                return activeRichRef.current.clearInlineFormatting();
              }
              return false;
            }}
            onClearTextSelection={() => {
              activeRichRef.current?.collapseSelection?.();
            }}
            hasActiveTextSelection={() =>
              Boolean(
                selectedElement &&
                  activeRichRef.current?.id === selectedElement.id &&
                  activeRichRef.current.hasSelection?.()
              )
            }
            onUpdateElement={(elId, patch, recordHistory) =>
              dispatch(updateElement({ id: elId, patch, recordHistory }))
            }
            onDeleteElement={(elId) => dispatch(deleteElement(elId))}
            onDuplicateElement={(elId) => dispatch(duplicateElement(elId))}
            onAlignElement={(elId, alignment) =>
              dispatch(
                alignElement({
                  id: elId,
                  alignment,
                  pageWidth: pageDims.w,
                  pageHeight: pageDims.h,
                })
              )
            }
            onReorderElement={(elId, direction) => dispatch(reorderElement({ id: elId, direction }))}
            onGroupElements={() => dispatch(groupSelectedElements())}
            onUngroupElements={(groupId) => dispatch(ungroupSelectedElements(groupId ? { groupId } : {}))}
            onRenameGroup={(groupId, name) => dispatch(renameGroup({ groupId, name }))}
            onDuplicateElements={() => dispatch(duplicateElements())}
            onCopySelection={() => {
              dispatch(copySelectedElement());
              setToastMsg(`Copied ${selectedElements.length} elements (Ctrl+V to paste).`);
            }}
            onDeleteElements={() => dispatch(deleteSelectedElements())}
            onAlignElements={(alignment) =>
              dispatch(
                alignElements({
                  alignment,
                  pageWidth: pageDims.w,
                  pageHeight: pageDims.h,
                })
              )
            }
            onReorderElements={(direction) => dispatch(reorderElements({ direction }))}
            onUpdateElementsBatch={(patch) => dispatch(updateElementsBatch({ patch }))}
            onScaleElements={handleScaleSelection}
            onSelectSingleElement={(elId) => dispatch(setSelectedElementId(elId))}
            onSelectFullGroup={(groupId) => {
              const members = (activePage?.elements || [])
                .filter((item) => item.groupId === groupId)
                .map((item) => item.id);
              dispatch(setSelectedElementIds(members));
            }}
            onApplySharedToAllPages={(elId) => {
              dispatch(applySharedDesignToAllPages(elId));
              setToastMsg('Applied design change to both Hindi and English pages.');
            }}
            onUpdatePageConfig={(patch) => dispatch(updatePageConfiguration(patch))}
            onUpdatePageProps={(patch) => dispatch(updatePageProperties(patch))}
          />
        </aside>
      </div>

      {/* Modals */}
      <SwitchTemplateModal
        open={showSwitchModal}
        templates={templates}
        currentTemplateId={doc.templateId}
        hasUnsavedChanges={isDirty}
        onClose={() => setShowSwitchModal(false)}
        onConfirmSwitch={handleConfirmSwitchTemplate}
      />

      <PreviewAndExportModal
        open={Boolean(previewModalMode)}
        doc={doc}
        initialMode={previewModalMode || 'preview'}
        onClose={() => setPreviewModalMode(null)}
      />

      <VersionHistoryModal
        open={showVersionsModal}
        documentId={doc.id}
        onClose={() => setShowVersionsModal(false)}
        onRestoreVersion={(ver) => {
          dispatch(restoreVersionContent(ver));
          setToastMsg(`Restored content from version v${ver.versionNumber}.`);
        }}
      />

      {showSaveTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveAsTemplate}
            className="bg-white rounded-xl border border-slate-200 p-5 max-w-md w-full space-y-4"
          >
            <h3 className="text-base font-bold m-0">Save Document as Reusable Template</h3>
            <div>
              <label className="form-label text-xs font-semibold">Template Name</label>
              <input
                type="text"
                className="form-control"
                required
                value={customTplName}
                onChange={(e) => setCustomTplName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveTemplateModal(false)}
                className="btn btn-sm btn-outline-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-sm text-white"
                style={{ backgroundColor: '#5B3B8C' }}
              >
                Save Template
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
