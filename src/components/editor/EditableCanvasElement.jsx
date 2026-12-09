import React, { useEffect, useRef, useState } from 'react';
import { Lock, Move, RotateCw } from 'lucide-react';
import {
  resolveBorderCssProperties,
  resolveBorderGradientOverlayStyle,
  resolveEffectsCss,
  resolveFillCss,
  resolveTextGradientStyle,
} from '../../shared/styleHelpers';
import {
  StaticElementVisual,
  resolveElementRichHtml,
  sanitizeRichHtml,
} from '../renderer/DocumentPageRenderer';
import VectorPointEditor from './VectorPointEditor';

function rgbToHex(colorStr) {
  if (!colorStr) return null;
  const trimmed = String(colorStr).trim();
  if (!trimmed || trimmed === 'transparent' || trimmed === 'inherit' || trimmed === 'initial') return null;
  if (trimmed.startsWith('#')) {
    if (trimmed.length === 4) {
      return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
    }
    return trimmed.slice(0, 7).toUpperCase();
  }
  const m = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return null;
  if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
  const toHex = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
}

function findExplicitStyleInAncestors(node, rootEl, prop) {
  let curr = node?.nodeType === 3 ? node.parentElement : node;
  while (curr && curr !== rootEl) {
    if (curr.style && curr.style[prop]) {
      return curr.style[prop];
    }
    if (prop === 'fontFamily' && curr.tagName === 'FONT' && curr.getAttribute('face')) {
      return curr.getAttribute('face');
    }
    if (prop === 'color' && curr.tagName === 'FONT' && curr.getAttribute('color')) {
      return curr.getAttribute('color');
    }
    curr = curr.parentElement;
  }
  return null;
}

function hasAncestorTag(node, rootEl, tagNames) {
  let curr = node?.nodeType === 3 ? node.parentElement : node;
  const set = new Set(tagNames);
  while (curr && curr !== rootEl) {
    if (set.has(curr.tagName)) return true;
    curr = curr.parentElement;
  }
  return false;
}

function readSelectionStyle(rootEl, range, baseStyle = {}) {
  const validRange = Boolean(
    rootEl && range && rootEl.contains(range.commonAncestorContainer)
  );
  const hasSelection = Boolean(validRange && !range.collapsed && range.toString().length > 0);
  const selectedText = hasSelection ? range.toString() : '';

  if (!validRange) {
    return {
      hasSelection: false,
      selectedText: '',
      fontFamily: baseStyle.fontFamily || "'DM Sans', sans-serif",
      fontSize: baseStyle.fontSize || 13,
      fontWeight: baseStyle.fontWeight === 'bold' ? '700' : String(baseStyle.fontWeight || '400'),
      fontStyle: baseStyle.fontStyle === 'italic' ? 'italic' : 'normal',
      isUnderline: baseStyle.textDecoration === 'underline',
      isLineThrough: baseStyle.textDecoration === 'line-through',
      isSubscript: false,
      isSuperscript: false,
      textTransform: baseStyle.textTransform || 'none',
      letterSpacing: baseStyle.letterSpacing ?? 0,
      color: (baseStyle.color || '#1E293B').toUpperCase(),
      backgroundColor: '',
    };
  }

  let anchorNode = range.startContainer;
  if (anchorNode.nodeType !== 3 && anchorNode.childNodes.length > 0) {
    const idx = Math.min(range.startOffset, anchorNode.childNodes.length - 1);
    anchorNode = anchorNode.childNodes[idx] || anchorNode;
  }
  const targetEl = anchorNode.nodeType === 3 ? anchorNode.parentElement : anchorNode;
  const computed = targetEl ? window.getComputedStyle(targetEl) : null;

  const explicitFamily = findExplicitStyleInAncestors(anchorNode, rootEl, 'fontFamily');
  const explicitBg = findExplicitStyleInAncestors(anchorNode, rootEl, 'backgroundColor');
  const rawWeight = computed?.fontWeight || baseStyle.fontWeight || '400';
  const normWeight =
    rawWeight === 'bold' ? '700' : rawWeight === 'normal' ? '400' : String(rawWeight);

  const decoLine = computed?.textDecorationLine || computed?.textDecoration || '';
  const isUnderline =
    decoLine.includes('underline') || hasAncestorTag(anchorNode, rootEl, ['U']);
  const isLineThrough =
    decoLine.includes('line-through') || hasAncestorTag(anchorNode, rootEl, ['S', 'STRIKE', 'DEL']);

  return {
    hasSelection,
    selectedText,
    fontFamily:
      (explicitFamily ? explicitFamily.replace(/"/g, "'") : null) ||
      baseStyle.fontFamily ||
      "'DM Sans', sans-serif",
    fontSize: computed ? Math.round(parseFloat(computed.fontSize) || (baseStyle.fontSize || 13)) : baseStyle.fontSize || 13,
    fontWeight: normWeight,
    fontStyle: computed?.fontStyle === 'italic' ? 'italic' : 'normal',
    isUnderline,
    isLineThrough,
    isSubscript: hasAncestorTag(anchorNode, rootEl, ['SUB']),
    isSuperscript: hasAncestorTag(anchorNode, rootEl, ['SUP']),
    textTransform: computed?.textTransform || baseStyle.textTransform || 'none',
    letterSpacing:
      computed && computed.letterSpacing && computed.letterSpacing !== 'normal'
        ? Math.round((parseFloat(computed.letterSpacing) || 0) * 10) / 10
        : baseStyle.letterSpacing ?? 0,
    color: (computed && rgbToHex(computed.color)) || (baseStyle.color || '#1E293B').toUpperCase(),
    backgroundColor: (explicitBg && rgbToHex(explicitBg)) || '',
  };
}

function collectSelectedTextNodes(rootEl, range) {
  if (!rootEl || !range || range.collapsed) return [];

  let startNode = range.startContainer;
  let startOffset = range.startOffset;
  let endNode = range.endContainer;
  let endOffset = range.endOffset;

  if (startNode === endNode && startNode.nodeType === 3) {
    let target = startNode;
    if (endOffset < target.length) {
      target.splitText(endOffset);
    }
    if (startOffset > 0) {
      target = target.splitText(startOffset);
    }
    return target.nodeValue.length > 0 ? [target] : [];
  }

  if (endNode.nodeType === 3 && endOffset > 0 && endOffset < endNode.length) {
    endNode.splitText(endOffset);
  }
  if (startNode.nodeType === 3 && startOffset > 0 && startOffset < startNode.length) {
    startNode = startNode.splitText(startOffset);
    startOffset = 0;
  }

  const nextRange = document.createRange();
  nextRange.setStart(startNode, startNode.nodeType === 3 ? startOffset : startOffset);
  nextRange.setEnd(endNode, endNode.nodeType === 3 ? endNode.length : endOffset);

  const nodes = [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let current;
  while ((current = walker.nextNode())) {
    if (!current.nodeValue || current.nodeValue.length === 0) continue;
    if (nextRange.intersectsNode(current)) {
      if (current === nextRange.startContainer && nextRange.startOffset >= current.length) continue;
      if (current === nextRange.endContainer && nextRange.endOffset <= 0) continue;
      nodes.push(current);
    }
  }
  return nodes;
}

export default function EditableCanvasElement({
  element,
  isSelected,
  isMultiSelected = false,
  isEditingTextProp = false,
  isEditingPointsProp = false,
  pointToolMode = 'edit',
  selectedPointIds = [],
  selectedSegmentIndex = null,
  zoom,
  gridSnap = 4,
  snapEnabled = true,
  allElements = [],
  selectedElements = [],
  userGuides = [],
  pageDims = { w: 794, h: 1123 },
  disabledInteraction = false,
  onSelect,
  onUpdate,
  onMoveElements,
  onCaptureSnapshot,
  onSnapGuidesChange,
  onEditingTextChange,
  onSelectionStateChange,
  onEditingPointsChange,
  onPointSelectionChange,
  onContextMenuElement,
  onDropImageOnShape,
  onRequestReshapeElement,
}) {
  const [localEditingText, setLocalEditingText] = useState(false);
  const [localEditingPoints, setLocalEditingPoints] = useState(false);
  const [rotatingAngle, setRotatingAngle] = useState(null);
  const [dragOverImage, setDragOverImage] = useState(false);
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
  const isCustomShape =
    element.shapeKind === 'custom' && Boolean(element.customPath?.nodes?.length);
  const isEditingPoints =
    isCustomShape && !element.locked && (isEditingPointsProp || localEditingPoints);
  const isLine = element.type === 'divider' || element.shapeKind === 'line';

  const emitSelectionState = () => {
    if (!textRef.current) return;
    const info = readSelectionStyle(
      textRef.current,
      savedRangeRef.current,
      elementRef.current?.style || {}
    );
    onSelectionStateChange?.(elementRef.current.id, info);
  };

  const saveCurrentSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !textRef.current) return;
    const range = sel.getRangeAt(0);
    if (textRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
      emitSelectionState();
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

  const restoreRange = (focusEditor = false) => {
    if (!textRef.current) return null;
    if (focusEditor) textRef.current.focus();
    const sel = window.getSelection();
    if (focusEditor && savedRangeRef.current && sel) {
      if (!sel.rangeCount || !textRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
    if (sel && sel.rangeCount > 0 && textRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      return sel.getRangeAt(0);
    }
    return savedRangeRef.current;
  };

  const applyInlineStyle = (stylePatch) => {
    if (!textRef.current || !stylePatch) return false;
    let activeRange = restoreRange(false);
    if (!activeRange || activeRange.collapsed) return false;

    if (stylePatch.toggleDecoration === 'underline' || stylePatch.toggleDecoration === 'line-through') {
      const legacyTags =
        stylePatch.toggleDecoration === 'underline' ? ['U'] : ['S', 'STRIKE', 'DEL'];
      const previewNodes = collectSelectedTextNodes(textRef.current, activeRange);
      if (previewNodes.some((n) => hasAncestorTag(n, textRef.current, legacyTags))) {
        restoreRange(true);
        document.execCommand(
          stylePatch.toggleDecoration === 'underline' ? 'underline' : 'strikeThrough',
          false,
          null
        );
        saveCurrentSelection();
        commitRichText(true);
        return true;
      }
    }

    const textNodes = collectSelectedTextNodes(textRef.current, activeRange);
    if (textNodes.length === 0) return false;

    const styledNodes = [];
    for (const tn of textNodes) {
      let span;
      const parent = tn.parentElement;
      if (parent && parent !== textRef.current && parent.tagName === 'SPAN' && parent.childNodes.length === 1) {
        span = parent;
      } else {
        span = document.createElement('span');
        tn.parentNode.insertBefore(span, tn);
        span.appendChild(tn);
      }

      if (stylePatch.fontFamily !== undefined) {
        span.style.fontFamily = stylePatch.fontFamily || '';
      }
      if (stylePatch.fontSize !== undefined) {
        span.style.fontSize =
          typeof stylePatch.fontSize === 'number'
            ? `${stylePatch.fontSize}px`
            : stylePatch.fontSize || '';
      }
      if (stylePatch.fontWeight !== undefined) {
        span.style.fontWeight = String(stylePatch.fontWeight);
      }
      if (stylePatch.fontStyle !== undefined) {
        span.style.fontStyle = stylePatch.fontStyle;
      }
      if (stylePatch.color !== undefined) {
        span.style.color = stylePatch.color;
      }
      if (stylePatch.backgroundColor !== undefined) {
        if (!stylePatch.backgroundColor || stylePatch.backgroundColor === 'transparent') {
          span.style.backgroundColor = '';
        } else {
          span.style.backgroundColor = stylePatch.backgroundColor;
        }
      }
      if (stylePatch.letterSpacing !== undefined) {
        span.style.letterSpacing =
          typeof stylePatch.letterSpacing === 'number'
            ? `${stylePatch.letterSpacing}px`
            : stylePatch.letterSpacing || '';
      }
      if (stylePatch.textTransform !== undefined) {
        span.style.textTransform = stylePatch.textTransform;
      }
      if (stylePatch.textDecoration !== undefined) {
        span.style.textDecoration = stylePatch.textDecoration;
      }
      if (stylePatch.toggleDecoration) {
        const compDeco = window.getComputedStyle(span).textDecorationLine || '';
        const hasU = compDeco.includes('underline') || hasAncestorTag(span, textRef.current, ['U']);
        const hasS =
          compDeco.includes('line-through') ||
          hasAncestorTag(span, textRef.current, ['S', 'STRIKE', 'DEL']);
        let nextU = hasU;
        let nextS = hasS;
        if (stylePatch.toggleDecoration === 'underline') nextU = !hasU;
        if (stylePatch.toggleDecoration === 'line-through') nextS = !hasS;
        const parts = [];
        if (nextU) parts.push('underline');
        if (nextS) parts.push('line-through');
        span.style.textDecoration = parts.length > 0 ? parts.join(' ') : 'none';
      }

      styledNodes.push(tn);
    }

    if (styledNodes.length > 0) {
      const nextRange = document.createRange();
      nextRange.setStart(styledNodes[0], 0);
      const last = styledNodes[styledNodes.length - 1];
      nextRange.setEnd(last, last.length);
      savedRangeRef.current = nextRange.cloneRange();

      if (document.activeElement === textRef.current) {
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
      }
    }

    commitRichText(true);
    emitSelectionState();
    return true;
  };

  const clearInlineFormatting = () => {
    if (!textRef.current) return false;
    const activeRange = restoreRange(true);
    if (!activeRange) return false;

    if (!activeRange.collapsed) {
      const textNodes = collectSelectedTextNodes(textRef.current, activeRange);
      for (const tn of textNodes) {
        let curr = tn.parentElement;
        while (curr && curr !== textRef.current) {
          const parent = curr.parentElement;
          if (curr.tagName === 'SPAN' && curr.childNodes.length === 1) {
            curr.removeAttribute('style');
            if (!curr.attributes.length && parent) {
              parent.replaceChild(tn, curr);
            }
          } else if (['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUB', 'SUP', 'FONT'].includes(curr.tagName)) {
            // unwrap if it only wraps this text node
            if (curr.childNodes.length === 1 && parent) {
              parent.replaceChild(tn, curr);
            }
          }
          curr = parent;
        }
      }
      try {
        document.execCommand('removeFormat', false, null);
      } catch {
        // ignore
      }
      if (textNodes.length > 0) {
        const nextRange = document.createRange();
        nextRange.setStart(textNodes[0], 0);
        const last = textNodes[textNodes.length - 1];
        nextRange.setEnd(last, last.length);
        savedRangeRef.current = nextRange.cloneRange();
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
      }
    } else {
      document.execCommand('removeFormat', false, null);
    }

    commitRichText(true);
    emitSelectionState();
    return true;
  };

  const collapseSelection = () => {
    if (!textRef.current) return;
    const sel = window.getSelection();
    if (savedRangeRef.current) {
      const collapsed = savedRangeRef.current.cloneRange();
      collapsed.collapse(false);
      savedRangeRef.current = collapsed;
      if (document.activeElement === textRef.current) {
        sel?.removeAllRanges();
        sel?.addRange(collapsed);
      }
    }
    emitSelectionState();
  };

  const execRichCommand = (cmd, val = null) => {
    if (!textRef.current) return false;

    if (cmd === 'applyStyle' && val && typeof val === 'object') {
      return applyInlineStyle(val);
    }
    if (cmd === 'clearInline') {
      return clearInlineFormatting();
    }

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
    if ((!isSelected || !isCustomShape) && localEditingPoints) {
      setLocalEditingPoints(false);
      onEditingPointsChange?.(elementRef.current.id, false);
    }
  }, [isSelected, isCustomShape]);

  useEffect(() => {
    if (!isEditingPointsProp && localEditingPoints && !isSelected) {
      setLocalEditingPoints(false);
    }
  }, [isEditingPointsProp, isSelected, localEditingPoints]);

  useEffect(() => {
    if (!isEditingText) return;
    const handleSelectionChange = () => {
      if (!textRef.current || document.activeElement !== textRef.current) return;
      saveCurrentSelection();
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [isEditingText]);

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
      emitSelectionState();
      onEditingTextChange?.(elementRef.current.id, true, {
        execCommand: execRichCommand,
        applyInlineStyle,
        clearInlineFormatting,
        collapseSelection,
        finishEdit: finishTextEditing,
        hasSelection: () => Boolean(savedRangeRef.current && !savedRangeRef.current.collapsed),
      });
    } else if (!isEditingText && wasEditingRef.current) {
      wasEditingRef.current = false;
      savedRangeRef.current = null;
      onSelectionStateChange?.(elementRef.current.id, null);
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

    for (const guide of userGuides || []) {
      if (guide?.axis === 'x') xTargets.push({ pos: Number(guide.position), type: 'guide' });
      else if (guide?.axis === 'y') yTargets.push({ pos: Number(guide.position), type: 'guide' });
    }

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
    if (isEditingText || isEditingPoints) return;
    if (e.button === 2) return;
    e.stopPropagation();

    const isAdditive = Boolean(e.shiftKey || e.ctrlKey || e.metaKey);
    if (isAdditive) {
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
  const textGradStyle = resolveTextGradientStyle(s);
  const editBorderRadius = s.borderRadius || '0px';
  const editBorderProps = resolveBorderCssProperties(s, '#CBD5E1', s.borderWidth);
  const editBorderOverlay = resolveBorderGradientOverlayStyle(s, editBorderRadius, editBorderProps.width);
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

  const acceptsImageDrop = element.type === 'shape' && !element.locked;

  return (
    <div
      ref={elRef}
      onPointerDown={startDrag}
      onContextMenu={(e) => {
        if (disabledInteraction) return;
        e.preventDefault();
        e.stopPropagation();
        if (!isSelected) {
          onSelect(element.id, { shiftKey: false, altKey: e.altKey });
        }
        onContextMenuElement?.(e, element);
      }}
      onDragOver={(e) => {
        if (!acceptsImageDrop) return;
        const types = Array.from(e.dataTransfer?.types || []);
        if (types.includes('Files') || types.includes('application/x-patrika-asset-url')) {
          e.preventDefault();
          e.stopPropagation();
          setDragOverImage(true);
        }
      }}
      onDragLeave={() => {
        if (dragOverImage) setDragOverImage(false);
      }}
      onDrop={(e) => {
        if (!acceptsImageDrop) return;
        const assetUrl = e.dataTransfer?.getData('application/x-patrika-asset-url');
        const file = e.dataTransfer?.files?.[0];
        if (assetUrl || (file && file.type.startsWith('image/'))) {
          e.preventDefault();
          e.stopPropagation();
          setDragOverImage(false);
          onDropImageOnShape?.(element.id, { file, assetUrl });
        } else {
          setDragOverImage(false);
        }
      }}
      onDoubleClick={(e) => {
        if (disabledInteraction) return;
        if (element.groupId && isMultiSelected && !element.locked) {
          e.stopPropagation();
          onSelect(element.id, { isolate: true });
          return;
        }
        if (isTextLike && !element.locked) {
          e.stopPropagation();
          onSelect(element.id, { isolate: true });
          setLocalEditingText(true);
        } else if (isCustomShape && !element.locked) {
          e.stopPropagation();
          onSelect(element.id, { isolate: true });
          setLocalEditingPoints(true);
          onEditingPointsChange?.(element.id, true);
        } else if (element.type === 'shape' && !element.locked && onRequestReshapeElement) {
          e.stopPropagation();
          onRequestReshapeElement(element.id);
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
          : isEditingPoints
          ? 'default'
          : isEditingText
          ? 'text'
          : element.locked
          ? 'not-allowed'
          : 'move',
        outline: dragOverImage
          ? '2.5px dashed #10B981'
          : isEditingText
          ? '2px dashed #5B3B8C'
          : isEditingPoints
          ? '1.5px dashed #5B3B8C'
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
      {dragOverImage && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(16, 185, 129, 0.16)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 140,
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              background: '#059669',
              color: '#FFFFFF',
              fontSize: '10px',
              fontWeight: 600,
              padding: '2px 7px',
              borderRadius: '4px',
            }}
          >
            Drop image into shape
          </span>
        </div>
      )}
      {isEditingText && isTextLike ? (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget && textRef.current) {
              textRef.current.focus();
            }
          }}
          style={{
            position: 'relative',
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
            borderRadius: editBorderRadius,
            border:
              editBorderProps.width && !editBorderOverlay
                ? `${editBorderProps.width}px ${editBorderProps.borderStyle} ${editBorderProps.color}`
                : undefined,
            outline: editBorderProps.outlineCss,
            outlineOffset: editBorderProps.outlineWidth > 0 ? `${editBorderProps.outlineOffset}px` : undefined,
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
            style={{
              width: '100%',
              minHeight: '1em',
              cursor: 'text',
              ...(textGradStyle || {}),
              caretColor: s.color || '#1E293B',
            }}
          />
          {editBorderOverlay && <div style={editBorderOverlay} />}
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

      {isEditingPoints && (
        <VectorPointEditor
          element={element}
          zoom={zoom}
          pointToolMode={pointToolMode}
          selectedPointIds={selectedPointIds}
          selectedSegmentIndex={selectedSegmentIndex}
          onChangeSelection={(nodeIds, segIdx) =>
            onPointSelectionChange?.(element.id, nodeIds, segIdx)
          }
          onUpdateElement={onUpdate}
          onCaptureSnapshot={onCaptureSnapshot}
          onFinishEditingPoints={() => {
            setLocalEditingPoints(false);
            onEditingPointsChange?.(element.id, false);
          }}
        />
      )}

      {/* Selection Handles, Rotation Handle & Dimensions Tag */}
      {isSelected && !isMultiSelected && !isEditingText && !isEditingPoints && (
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
