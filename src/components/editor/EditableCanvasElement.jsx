import React, { useEffect, useRef, useState } from 'react';
import { Lock, Move, RotateCw } from 'lucide-react';
import { resolveEffectsCss, resolveFillCss } from '../../shared/styleHelpers';
import {
  StaticElementVisual,
  resolveElementRichHtml,
  sanitizeRichHtml,
} from '../renderer/DocumentPageRenderer';

export default function EditableCanvasElement({
  element,
  isSelected,
  isMultiSelected = false,
  isEditingTextProp = false,
  zoom,
  gridSnap = 4,
  snapEnabled = true,
  allElements = [],
  selectedElements = [],
  pageDims = { w: 794, h: 1123 },
  disabledInteraction = false,
  onSelect,
  onUpdate,
  onMoveElements,
  onCaptureSnapshot,
  onSnapGuidesChange,
  onEditingTextChange,
}) {
  const [localEditingText, setLocalEditingText] = useState(false);
  const [rotatingAngle, setRotatingAngle] = useState(null);
  const textRef = useRef(null);
  const elRef = useRef(null);
  const interactionRef = useRef(null);
  const savedRangeRef = useRef(null);
  const lastLiveHtmlRef = useRef(null);
  const wasEditingRef = useRef(false);
  const elementRef = useRef(element);
  elementRef.current = element;

  const isTextLike = element.type === 'text' || element.type === 'header' || element.type === 'footer';
  const isEditingText = isTextLike && (isEditingTextProp || localEditingText);
  const isLine = element.type === 'divider' || element.shapeKind === 'line';

  const saveCurrentSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !textRef.current) return;
    const range = sel.getRangeAt(0);
    if (textRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const commitRichText = (recordHistory = true) => {
    if (!textRef.current) return;
    const nextHtml = sanitizeRichHtml(textRef.current.innerHTML);
    const nextText = textRef.current.innerText;
    lastLiveHtmlRef.current = nextHtml;
    onUpdate(elementRef.current.id, { html: nextHtml, text: nextText }, recordHistory);
  };

  const finishTextEditing = () => {
    commitRichText(true);
    setLocalEditingText(false);
    onEditingTextChange?.(elementRef.current.id, false, null);
  };

  const execRichCommand = (cmd, val = null) => {
    if (!textRef.current) return false;
    textRef.current.focus();
    const sel = window.getSelection();
    if (
      savedRangeRef.current &&
      sel &&
      (!sel.rangeCount || !textRef.current.contains(sel.getRangeAt(0).commonAncestorContainer))
    ) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }

    if (cmd === 'createLink') {
      const safeUrl = String(val || '').trim();
      if (!safeUrl.startsWith('http://') && !safeUrl.startsWith('https://')) return false;
      const activeRange = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      if (!activeRange || activeRange.collapsed) {
        const safeText = safeUrl
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        document.execCommand(
          'insertHTML',
          false,
          `<a href="${safeText}" target="_blank" rel="noopener noreferrer">${safeText}</a>`
        );
      } else {
        document.execCommand('createLink', false, safeUrl);
      }
    } else if (cmd === 'foreColor' || cmd === 'hiliteColor' || cmd === 'fontName') {
      try {
        document.execCommand('styleWithCSS', false, true);
      } catch {
        // ignore unsupported browsers
      }
      document.execCommand(cmd, false, val);
    } else {
      document.execCommand(cmd, false, val);
    }

    saveCurrentSelection();
    commitRichText(true);
    return true;
  };

  useEffect(() => {
    if (!isSelected && isEditingText) {
      commitRichText(true);
      setLocalEditingText(false);
      onEditingTextChange?.(elementRef.current.id, false, null);
    }
  }, [isSelected]);

  useEffect(() => {
    if (isEditingText && !wasEditingRef.current && textRef.current) {
      wasEditingRef.current = true;
      const initialHtml = resolveElementRichHtml(elementRef.current);
      textRef.current.innerHTML = initialHtml;
      lastLiveHtmlRef.current = initialHtml;
      textRef.current.focus();
      try {
        const range = document.createRange();
        range.selectNodeContents(textRef.current);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        savedRangeRef.current = range.cloneRange();
      } catch {
        // ignore range error
      }
      onEditingTextChange?.(elementRef.current.id, true, {
        execCommand: execRichCommand,
        finishEdit: finishTextEditing,
        hasSelection: () => Boolean(savedRangeRef.current && !savedRangeRef.current.collapsed),
      });
    } else if (!isEditingText && wasEditingRef.current) {
      wasEditingRef.current = false;
      savedRangeRef.current = null;
      onEditingTextChange?.(elementRef.current.id, false, null);
    }
  }, [isEditingText]);

  useEffect(() => {
    if (
      isEditingText &&
      textRef.current &&
      document.activeElement !== textRef.current &&
      element.html !== undefined &&
      element.html !== lastLiveHtmlRef.current
    ) {
      const synced = resolveElementRichHtml(element);
      textRef.current.innerHTML = synced;
      lastLiveHtmlRef.current = synced;
    }
  }, [element.html, isEditingText]);

  const snap = (val) => (snapEnabled ? Math.round(val / gridSnap) * gridSnap : Math.round(val));

  const computeSmartSnap = (rawX, rawY, w, h, excludedIds = new Set([element.id])) => {
    if (!snapEnabled) return { x: Math.round(rawX), y: Math.round(rawY), guides: [] };

    const threshold = 5;
    let bestX = snap(rawX);
    let bestY = snap(rawY);
    const guides = [];

    const xTargets = [
      { pos: 0, type: 'page-edge' },
      { pos: pageDims.w / 2, type: 'page-center' },
      { pos: pageDims.w, type: 'page-edge' },
    ];
    const yTargets = [
      { pos: 0, type: 'page-edge' },
      { pos: pageDims.h / 2, type: 'page-center' },
      { pos: pageDims.h, type: 'page-edge' },
    ];

    for (const other of allElements) {
      if (excludedIds.has(other.id)) continue;
      xTargets.push({ pos: other.x }, { pos: other.x + other.w / 2 }, { pos: other.x + other.w });
      yTargets.push({ pos: other.y }, { pos: other.y + other.h / 2 }, { pos: other.y + other.h });
    }

    const myXAnchors = [
      { offset: 0, val: rawX },
      { offset: w / 2, val: rawX + w / 2 },
      { offset: w, val: rawX + w },
    ];
    for (const anchor of myXAnchors) {
      for (const target of xTargets) {
        if (Math.abs(anchor.val - target.pos) <= threshold) {
          bestX = Math.round(target.pos - anchor.offset);
          guides.push({ axis: 'x', pos: target.pos });
          break;
        }
      }
      if (guides.some((g) => g.axis === 'x')) break;
    }

    const myYAnchors = [
      { offset: 0, val: rawY },
      { offset: h / 2, val: rawY + h / 2 },
      { offset: h, val: rawY + h },
    ];
    for (const anchor of myYAnchors) {
      for (const target of yTargets) {
        if (Math.abs(anchor.val - target.pos) <= threshold) {
          bestY = Math.round(target.pos - anchor.offset);
          guides.push({ axis: 'y', pos: target.pos });
          break;
        }
      }
      if (guides.some((g) => g.axis === 'y')) break;
    }

    return { x: bestX, y: bestY, guides };
  };

  const startDrag = (e) => {
    if (disabledInteraction) return;
    if (isEditingText) return;
    e.stopPropagation();

    if (e.shiftKey) {
      onSelect(element.id, { shiftKey: true, altKey: e.altKey });
      return;
    }

    onSelect(element.id, { shiftKey: false, altKey: e.altKey });

    let dragTargets;
    if (e.altKey) {
      dragTargets = [element];
    } else if (selectedElements.length > 1 && selectedElements.some((s) => s.id === element.id)) {
      dragTargets = selectedElements;
    } else if (element.groupId) {
      dragTargets = allElements.filter((el) => el.groupId === element.groupId);
    } else {
      dragTargets = [element];
    }

    const movableTargets = dragTargets.filter((el) => !el.locked);
    if (movableTargets.length === 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const targetIdSet = new Set(movableTargets.map((m) => m.id));
    const origPositions = movableTargets.map((m) => ({ id: m.id, x: m.x, y: m.y }));
    const origMinX = Math.min(...movableTargets.map((m) => m.x));
    const origMinY = Math.min(...movableTargets.map((m) => m.y));
    const origMaxX = Math.max(...movableTargets.map((m) => m.x + m.w));
    const origMaxY = Math.max(...movableTargets.map((m) => m.y + m.h));
    const boxW = origMaxX - origMinX;
    const boxH = origMaxY - origMinY;

    interactionRef.current = { moved: false, snapshotCaptured: false };

    const handleMove = (mv) => {
      const dx = (mv.clientX - startX) / zoom;
      const dy = (mv.clientY - startY) / zoom;
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
        interactionRef.current.moved = true;
      }
      if (!interactionRef.current.moved) return;

      if (!interactionRef.current.snapshotCaptured) {
        interactionRef.current.snapshotCaptured = true;
        onCaptureSnapshot?.();
      }

      let snappedDx;
      let snappedDy;
      if (mv.altKey) {
        onSnapGuidesChange?.([]);
        snappedDx = Math.round(dx);
        snappedDy = Math.round(dy);
      } else {
        const snapped = computeSmartSnap(origMinX + dx, origMinY + dy, boxW, boxH, targetIdSet);
        onSnapGuidesChange?.(snapped.guides);
        snappedDx = snapped.x - origMinX;
        snappedDy = snapped.y - origMinY;
      }

      if (origPositions.length === 1) {
        onUpdate(
          origPositions[0].id,
          { x: Math.round(origPositions[0].x + snappedDx), y: Math.round(origPositions[0].y + snappedDy) },
          false
        );
      } else if (onMoveElements) {
        onMoveElements(
          origPositions.map((p) => ({
            id: p.id,
            x: Math.round(p.x + snappedDx),
            y: Math.round(p.y + snappedDy),
          })),
          false
        );
      } else {
        origPositions.forEach((p) => {
          onUpdate(
            p.id,
            { x: Math.round(p.x + snappedDx), y: Math.round(p.y + snappedDy) },
            false
          );
        });
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      onSnapGuidesChange?.([]);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startResize = (e, dir) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: element.x, y: element.y, w: element.w, h: element.h };
    const aspect = orig.h > 0 ? orig.w / orig.h : 1;
    const minW = 12;
    const minH = isLine ? 2 : 12;
    let snapshotCaptured = false;

    const handleMove = (mv) => {
      const dx = (mv.clientX - startX) / zoom;
      const dy = (mv.clientY - startY) / zoom;
      if (!snapshotCaptured && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      let nextX = orig.x;
      let nextY = orig.y;
      let nextW = orig.w;
      let nextH = orig.h;

      if (dir.includes('e')) nextW = Math.max(minW, snap(orig.w + dx));
      if (dir.includes('s')) nextH = Math.max(minH, snap(orig.h + dy));
      if (dir.includes('w')) {
        const w = Math.max(minW, snap(orig.w - dx));
        nextX = orig.x + (orig.w - w);
        nextW = w;
      }
      if (dir.includes('n')) {
        const h = Math.max(minH, snap(orig.h - dy));
        nextY = orig.y + (orig.h - h);
        nextH = h;
      }

      if ((mv.shiftKey || element.aspectRatioLocked) && dir.length === 2) {
        nextH = Math.max(minH, Math.round(nextW / aspect));
        if (dir.includes('n')) nextY = orig.y + (orig.h - nextH);
      }

      onUpdate(element.id, { x: nextX, y: nextY, w: nextW, h: nextH }, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const startRotate = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!elRef.current || element.locked) return;
    const rect = elRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let snapshotCaptured = false;

    const handleMove = (mv) => {
      if (!snapshotCaptured) {
        snapshotCaptured = true;
        onCaptureSnapshot?.();
      }
      const rad = Math.atan2(mv.clientY - cy, mv.clientX - cx);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (deg > 180) deg -= 360;
      if (deg <= -180) deg += 360;
      if (mv.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      }
      setRotatingAngle(deg);
      onUpdate(element.id, { style: { rotation: deg } }, false);
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      setRotatingAngle(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleTextBlur = (e) => {
    if (!textRef.current) return;
    saveCurrentSelection();
    const nextFocus = e.relatedTarget;
    if (nextFocus && nextFocus.closest?.('[data-properties-panel="true"]')) {
      commitRichText(false);
      return;
    }
    finishTextEditing();
  };

  const s = element.style || {};
  const rot = s.rotation ? `rotate(${s.rotation}deg)` : undefined;
  const textEffects = resolveEffectsCss(s);
  const textFill = resolveFillCss(s, 'transparent');
  const textJustify =
    s.verticalAlign === 'middle'
      ? 'center'
      : s.verticalAlign === 'bottom'
      ? 'flex-end'
      : 'flex-start';

  if (element.hidden && !isSelected) {
    return null;
  }

  const resizeHandles = [
    { dir: 'nw', style: { top: -5, left: -5, width: 9, height: 9, cursor: 'nwse-resize' } },
    { dir: 'ne', style: { top: -5, right: -5, width: 9, height: 9, cursor: 'nesw-resize' } },
    { dir: 'sw', style: { bottom: -5, left: -5, width: 9, height: 9, cursor: 'nesw-resize' } },
    { dir: 'se', style: { bottom: -5, right: -5, width: 9, height: 9, cursor: 'nwse-resize' } },
    { dir: 'n', style: { top: -4, left: '50%', transform: 'translateX(-50%)', width: 12, height: 6, cursor: 'ns-resize' } },
    { dir: 's', style: { bottom: -4, left: '50%', transform: 'translateX(-50%)', width: 12, height: 6, cursor: 'ns-resize' } },
    { dir: 'w', style: { top: '50%', left: -4, transform: 'translateY(-50%)', width: 6, height: 12, cursor: 'ew-resize' } },
    { dir: 'e', style: { top: '50%', right: -4, transform: 'translateY(-50%)', width: 6, height: 12, cursor: 'ew-resize' } },
  ];

  return (
    <div
      ref={elRef}
      onPointerDown={startDrag}
      onDoubleClick={(e) => {
        if (disabledInteraction) return;
        if (isTextLike && !element.locked) {
          e.stopPropagation();
          onSelect(element.id, { isolate: true });
          setLocalEditingText(true);
        } else if (element.groupId && !element.locked) {
          e.stopPropagation();
          onSelect(element.id, { isolate: true });
        }
      }}
      style={{
        position: 'absolute',
        left: `${element.x}px`,
        top: `${element.y}px`,
        width: `${element.w}px`,
        height: `${element.h}px`,
        zIndex: element.zIndex || 1,
        transform: rot,
        opacity: element.hidden ? 0.25 : 1,
        cursor: disabledInteraction
          ? 'crosshair'
          : isEditingText
          ? 'text'
          : element.locked
          ? 'not-allowed'
          : 'move',
        outline: isEditingText
          ? '2px dashed #5B3B8C'
          : isSelected
          ? element.locked
            ? '1.5px dashed #DC2626'
            : element.hidden
            ? '1.5px dashed #64748B'
            : isMultiSelected
            ? '1.5px solid rgba(91, 59, 140, 0.65)'
            : '1.5px solid #5B3B8C'
          : '1px dashed transparent',
        outlineOffset: '1px',
        boxSizing: 'border-box',
        pointerEvents: disabledInteraction ? 'none' : 'auto',
      }}
      className="group hover:outline-purple-300"
    >
      {isEditingText && isTextLike ? (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget && textRef.current) {
              textRef.current.focus();
            }
          }}
          style={{
            width: '100%',
            height: '100%',
            fontFamily: s.fontFamily || "'DM Sans', 'Noto Sans Devanagari', sans-serif",
            fontSize: `${s.fontSize || 13}px`,
            fontWeight: s.fontWeight || '400',
            fontStyle: s.fontStyle || 'normal',
            textDecoration: s.textDecoration || 'none',
            textTransform: s.textTransform || 'none',
            color: s.color || '#1E293B',
            background: textFill.isNone ? 'transparent' : textFill.backgroundCss,
            textAlign: s.textAlign || 'left',
            lineHeight: s.lineHeight ?? 1.5,
            letterSpacing: s.letterSpacing ? `${s.letterSpacing}px` : undefined,
            padding: `${s.padding ?? 4}px`,
            borderRadius: s.borderRadius || '0px',
            border: s.borderWidth
              ? `${s.borderWidth}px ${s.borderStyle || 'solid'} ${s.borderColor || '#CBD5E1'}`
              : undefined,
            boxShadow: textEffects.boxShadow || 'inset 0 0 0 1px rgba(91, 59, 140, 0.28)',
            filter: textEffects.layerBlurFilter,
            mixBlendMode: s.mixBlendMode && s.mixBlendMode !== 'normal' ? s.mixBlendMode : undefined,
            opacity: s.opacity ?? 1,
            boxSizing: 'border-box',
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: textJustify,
            cursor: 'text',
          }}
        >
          <div
            ref={textRef}
            contentEditable
            suppressContentEditableWarning
            onInput={() => {
              saveCurrentSelection();
              commitRichText(false);
            }}
            onMouseUp={saveCurrentSelection}
            onKeyUp={saveCurrentSelection}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                finishTextEditing();
              }
            }}
            onBlur={handleTextBlur}
            onPointerDown={(e) => e.stopPropagation()}
            className="doc-editable-rich focus:outline-none"
            style={{ width: '100%', minHeight: '1em', cursor: 'text' }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '-20px',
              left: 0,
              fontSize: '10px',
              backgroundColor: '#5B3B8C',
              color: '#FFFFFF',
              padding: '1px 6px',
              borderRadius: '4px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 101,
            }}
          >
            Editing text · Esc or click outside to finish
          </div>
        </div>
      ) : (
        <StaticElementVisual element={element} />
      )}

      {/* Selection Handles, Rotation Handle & Dimensions Tag */}
      {isSelected && !isMultiSelected && !isEditingText && (
        <>
          <div
            className="position-absolute d-flex align-items-center gap-1 px-1.5 py-0.5 text-white rounded shadow-sm"
            style={{
              bottom: '-22px',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '10px',
              backgroundColor: element.locked ? '#DC2626' : '#5B3B8C',
              zIndex: 99,
              whiteSpace: 'nowrap',
            }}
          >
            {element.locked ? <Lock size={9} /> : <Move size={9} />}
            <span className="font-mono-tabular">
              {Math.round(element.w)} × {Math.round(element.h)}
            </span>
            {rotatingAngle !== null && (
              <span className="font-mono-tabular">· {rotatingAngle}°</span>
            )}
          </div>

          {!element.locked && (
            <>
              {/* Rotation Stem & Knob */}
              <div
                style={{
                  position: 'absolute',
                  top: '-22px',
                  left: '50%',
                  width: '1px',
                  height: '18px',
                  backgroundColor: '#5B3B8C',
                  transform: 'translateX(-50%)',
                  pointerEvents: 'none',
                  zIndex: 98,
                }}
              />
              <button
                type="button"
                title="Rotate (hold Shift for 15° steps)"
                onPointerDown={startRotate}
                className="d-flex align-items-center justify-content-center p-0"
                style={{
                  position: 'absolute',
                  top: '-34px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '18px',
                  height: '18px',
                  borderRadius: '9999px',
                  backgroundColor: '#FFFFFF',
                  border: '1.5px solid #5B3B8C',
                  color: '#5B3B8C',
                  cursor: 'grab',
                  zIndex: 100,
                }}
              >
                <RotateCw size={10} />
              </button>

              {resizeHandles.map((h) => (
                <div
                  key={h.dir}
                  onPointerDown={(e) => startResize(e, h.dir)}
                  style={{
                    position: 'absolute',
                    backgroundColor: '#FFFFFF',
                    border: '1.5px solid #5B3B8C',
                    borderRadius: '2px',
                    zIndex: 100,
                    ...h.style,
                  }}
                />
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
