const NON_CONTAINER_SHAPES = new Set(['line', 'arrow', 'double-arrow']);

export function getEffectiveBox(el) {
  const x = Number(el?.x || 0);
  const y = Number(el?.y || 0);
  const w = Math.max(1, Number(el?.w || 0));
  const h = Math.max(1, Number(el?.h || 0));
  const rot = Number(el?.style?.rotation || 0);
  const normRot = ((rot % 360) + 360) % 360;
  if (normRot === 90 || normRot === 270) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    return { x: cx - h / 2, y: cy - w / 2, w: h, h: w };
  }
  return { x, y, w, h };
}

export function isContainerElement(el, elements = []) {
  if (!el || el.hidden) return false;
  if (el.type === 'shape') {
    const kind = el.shapeKind || 'rect';
    return !NON_CONTAINER_SHAPES.has(kind);
  }
  if (el.type === 'logo-card') return true;
  return elements.some(
    (other) => !other.hidden && other.id !== el.id && other.parentId === el.id
  );
}

export function getContainerContentRect(el) {
  const box = getEffectiveBox(el);
  const s = el?.style || {};
  const defaultBorder =
    el?.type === 'logo-card' ? 1.5 : el?.shapeKind === 'circle-ring' ? 6 : 0;
  const bw = Math.max(0, Number(s.borderWidth ?? defaultBorder) || 0);
  const pad = Math.max(0, Number(s.padding ?? (el?.type === 'logo-card' ? 8 : 0)) || 0);
  const totalInset = bw + pad;
  const insetX = Math.min(totalInset, Math.max(0, Math.floor((box.w - 2) / 2)));
  const insetY = Math.min(totalInset, Math.max(0, Math.floor((box.h - 2) / 2)));
  return {
    x: box.x + insetX,
    y: box.y + insetY,
    w: Math.max(2, box.w - insetX * 2),
    h: Math.max(2, box.h - insetY * 2),
  };
}

export function isSpatiallyContained(child, parent) {
  if (!child || !parent || child.id === parent.id) return false;
  if (child.hidden || parent.hidden) return false;

  const cb = getEffectiveBox(child);
  const pb = getEffectiveBox(parent);
  const childArea = cb.w * cb.h;
  const parentArea = pb.w * pb.h;
  if (childArea <= 0 || parentArea <= 0) return false;
  if (childArea >= parentArea * 0.98) return false;

  const ix1 = Math.max(cb.x, pb.x);
  const iy1 = Math.max(cb.y, pb.y);
  const ix2 = Math.min(cb.x + cb.w, pb.x + pb.w);
  const iy2 = Math.min(cb.y + cb.h, pb.y + pb.h);
  if (ix2 <= ix1 || iy2 <= iy1) return false;

  const interArea = (ix2 - ix1) * (iy2 - iy1);
  const overlapRatio = interArea / childArea;

  const sameGroup = Boolean(child.groupId && parent.groupId && child.groupId === parent.groupId);
  if (sameGroup) {
    return overlapRatio >= 0.25;
  }

  const cx = cb.x + cb.w / 2;
  const cy = cb.y + cb.h / 2;
  if (cx < pb.x - 2 || cx > pb.x + pb.w + 2 || cy < pb.y - 2 || cy > pb.y + pb.h + 2) {
    return false;
  }

  return overlapRatio >= 0.75;
}

export function buildElementHierarchy(elements = []) {
  const validEls = (elements || []).filter((el) => el && !el.hidden);
  const byId = new Map(validEls.map((el) => [el.id, el]));
  const areaById = new Map(
    validEls.map((el) => {
      const b = getEffectiveBox(el);
      return [el.id, b.w * b.h];
    })
  );

  const parentById = new Map();
  const childrenByParentId = new Map();

  for (const child of validEls) {
    let parentId = null;
    if (child.parentId && child.parentId !== child.id && byId.has(child.parentId)) {
      parentId = child.parentId;
    } else {
      let bestParent = null;
      let bestArea = Infinity;
      for (const candidate of validEls) {
        if (candidate.id === child.id) continue;
        if (!isContainerElement(candidate, validEls)) continue;
        if (!isSpatiallyContained(child, candidate)) continue;
        const candArea = areaById.get(candidate.id) ?? Infinity;
        if (candArea < bestArea) {
          bestArea = candArea;
          bestParent = candidate;
        } else if (candArea === bestArea && bestParent) {
          if ((candidate.zIndex || 1) > (bestParent.zIndex || 1)) {
            bestParent = candidate;
          }
        }
      }
      if (bestParent) {
        parentId = bestParent.id;
      }
    }

    if (parentId) {
      parentById.set(child.id, parentId);
      if (!childrenByParentId.has(parentId)) {
        childrenByParentId.set(parentId, []);
      }
      childrenByParentId.get(parentId).push(child);
    }
  }

  // Guard against hypothetical cycles (e.g., malformed explicit parentId)
  for (const el of validEls) {
    const visited = new Set([el.id]);
    let curr = parentById.get(el.id);
    while (curr) {
      if (visited.has(curr)) {
        const prevParent = el.id;
        parentById.delete(prevParent);
        const list = childrenByParentId.get(curr);
        if (list) {
          childrenByParentId.set(
            curr,
            list.filter((item) => item.id !== prevParent)
          );
        }
        break;
      }
      visited.add(curr);
      curr = parentById.get(curr);
    }
  }

  const getDescendantIds = (rootId) => {
    const result = new Set();
    const stack = [...(childrenByParentId.get(rootId) || [])];
    while (stack.length > 0) {
      const item = stack.pop();
      if (!item || result.has(item.id)) continue;
      result.add(item.id);
      const kids = childrenByParentId.get(item.id);
      if (kids?.length) {
        stack.push(...kids);
      }
    }
    return result;
  };

  return {
    byId,
    parentById,
    childrenByParentId,
    getDescendantIds,
  };
}

function getContainerLabel(el) {
  if (!el) return 'Container';
  if (el.groupName) return el.groupName;
  if (el.semanticRole && el.semanticRole !== 'decoration') return el.semanticRole;
  if (el.shapeKind) return el.shapeKind;
  return el.type || 'Container';
}

export function resolveAlignmentContext(
  elements = [],
  selectedIds = [],
  pageWidth = 794,
  pageHeight = 1123,
  alignTarget = 'auto'
) {
  const idSet = new Set((selectedIds || []).filter(Boolean));
  const selectedElements = (elements || []).filter((el) => idSet.has(el.id) && !el.hidden);
  const fullHierarchy = buildElementHierarchy(elements);

  if (selectedElements.length === 0) {
    return {
      mode: 'page',
      canTogglePageTarget: false,
      containerElement: null,
      containerRect: { x: 0, y: 0, w: pageWidth, h: pageHeight },
      directTargets: [],
      descendantIdsByTarget: new Map(),
      containerLabel: 'Page',
    };
  }

  if (selectedElements.length === 1) {
    const sel = selectedElements[0];
    const directChildren = fullHierarchy.childrenByParentId.get(sel.id) || [];
    const hasContainerChildren = directChildren.length > 0 && isContainerElement(sel, elements);

    if (hasContainerChildren && alignTarget !== 'page') {
      const descendantIdsByTarget = new Map();
      for (const child of directChildren) {
        descendantIdsByTarget.set(child.id, fullHierarchy.getDescendantIds(child.id));
      }
      return {
        mode: 'container',
        canTogglePageTarget: true,
        containerElement: sel,
        containerRect: getContainerContentRect(sel),
        directTargets: directChildren,
        descendantIdsByTarget,
        containerLabel: getContainerLabel(sel),
      };
    }

    const subtreeIds = hasContainerChildren ? fullHierarchy.getDescendantIds(sel.id) : new Set();
    return {
      mode: 'page',
      canTogglePageTarget: hasContainerChildren,
      containerElement: hasContainerChildren ? sel : null,
      containerRect: { x: 0, y: 0, w: pageWidth, h: pageHeight },
      directTargets: [sel],
      descendantIdsByTarget: new Map([[sel.id, subtreeIds]]),
      containerLabel: 'Page',
    };
  }

  // Multi-selection or Group: inspect hierarchy within the selected set
  const selHierarchy = buildElementHierarchy(selectedElements);
  const roots = selectedElements.filter((el) => !selHierarchy.parentById.has(el.id));

  if (roots.length === 1) {
    const root = roots[0];
    const directChildren = selHierarchy.childrenByParentId.get(root.id) || [];
    const hasContainerChildren = directChildren.length > 0 && isContainerElement(root, selectedElements);
    if (hasContainerChildren && alignTarget !== 'page') {
      const distinctGroupIds = Array.from(
        new Set(selectedElements.map((e) => e.groupId).filter(Boolean))
      );
      const allInOneGroup =
        distinctGroupIds.length === 1 &&
        selectedElements.every((e) => e.groupId === distinctGroupIds[0]);

      const descendantIdsByTarget = new Map();
      for (const child of directChildren) {
        const descIds = allInOneGroup
          ? selHierarchy.getDescendantIds(child.id)
          : fullHierarchy.getDescendantIds(child.id);
        descendantIdsByTarget.set(child.id, descIds);
      }

      return {
        mode: 'container',
        canTogglePageTarget: true,
        containerElement: root,
        containerRect: getContainerContentRect(root),
        directTargets: directChildren,
        descendantIdsByTarget,
        containerLabel: getContainerLabel(root),
      };
    }
    if (hasContainerChildren && alignTarget === 'page') {
      return {
        mode: 'page',
        canTogglePageTarget: true,
        containerElement: root,
        containerRect: { x: 0, y: 0, w: pageWidth, h: pageHeight },
        directTargets: selectedElements,
        descendantIdsByTarget: new Map(selectedElements.map((el) => [el.id, new Set()])),
        containerLabel: 'Page',
      };
    }
  }

  // Standalone multi-selection or group without an enclosing container root
  const descendantIdsByTarget = new Map();
  for (const el of selectedElements) {
    descendantIdsByTarget.set(el.id, new Set());
  }

  // Check if all selected elements share a common external parent container (for 2-item distribution)
  const parentIds = selectedElements.map((el) => fullHierarchy.parentById.get(el.id) || null);
  const commonParentId =
    parentIds.length > 0 && parentIds[0] && parentIds.every((pid) => pid === parentIds[0])
      ? parentIds[0]
      : null;
  const commonParent = commonParentId ? fullHierarchy.byId.get(commonParentId) || null : null;

  return {
    mode: 'page',
    canTogglePageTarget: false,
    containerElement: null,
    containerRect: { x: 0, y: 0, w: pageWidth, h: pageHeight },
    commonParent,
    directTargets: selectedElements,
    descendantIdsByTarget,
    containerLabel: 'Page',
  };
}

function distributeTargetsInBounds(targets, axis, boundsStart, boundsSize, evenlyInContainer) {
  if (targets.length === 0) return [];
  const items = targets
    .map((el) => ({ el, box: getEffectiveBox(el) }))
    .sort((a, b) => {
      const primary = axis === 'x' ? a.box.x - b.box.x : a.box.y - b.box.y;
      if (primary !== 0) return primary;
      const secondary = axis === 'x' ? a.box.y - b.box.y : a.box.x - b.box.x;
      if (secondary !== 0) return secondary;
      return (a.el.zIndex || 1) - (b.el.zIndex || 1);
    });

  if (items.length === 1) {
    const item = items[0];
    const size = axis === 'x' ? item.box.w : item.box.h;
    const pos = axis === 'x' ? item.box.x : item.box.y;
    const delta = Math.round(boundsStart + (boundsSize - size) / 2 - pos);
    return [{ el: item.el, dx: axis === 'x' ? delta : 0, dy: axis === 'y' ? delta : 0 }];
  }

  if (evenlyInContainer) {
    const totalSize = items.reduce(
      (sum, item) => sum + (axis === 'x' ? item.box.w : item.box.h),
      0
    );
    const freeSpace = boundsSize - totalSize;
    if (freeSpace >= 0) {
      const gap = freeSpace / (items.length + 1);
      let cursor = boundsStart + gap;
      return items.map((item) => {
        const size = axis === 'x' ? item.box.w : item.box.h;
        const pos = axis === 'x' ? item.box.x : item.box.y;
        const targetPos = Math.round(cursor);
        const delta = targetPos - pos;
        cursor += size + gap;
        return { el: item.el, dx: axis === 'x' ? delta : 0, dy: axis === 'y' ? delta : 0 };
      });
    }

    // Overflow fallback: distribute centers evenly while clamping inside container bounds
    const firstSize = axis === 'x' ? items[0].box.w : items[0].box.h;
    const lastSize = axis === 'x' ? items[items.length - 1].box.w : items[items.length - 1].box.h;
    const firstCenter = boundsStart + Math.min(firstSize / 2, boundsSize / 2);
    const lastCenter = boundsStart + boundsSize - Math.min(lastSize / 2, boundsSize / 2);
    return items.map((item, idx) => {
      const size = axis === 'x' ? item.box.w : item.box.h;
      const pos = axis === 'x' ? item.box.x : item.box.y;
      const targetCenter =
        firstCenter + (idx / (items.length - 1)) * (lastCenter - firstCenter);
      let targetPos = targetCenter - size / 2;
      if (size <= boundsSize) {
        targetPos = Math.max(boundsStart, Math.min(boundsStart + boundsSize - size, targetPos));
      } else {
        targetPos = boundsStart;
      }
      const delta = Math.round(targetPos) - pos;
      return { el: item.el, dx: axis === 'x' ? delta : 0, dy: axis === 'y' ? delta : 0 };
    });
  }

  // Standalone multi-selection (>= 3 items): distribute evenly between outermost items
  const minEdge = Math.min(...items.map((i) => (axis === 'x' ? i.box.x : i.box.y)));
  const maxEdge = Math.max(
    ...items.map((i) => (axis === 'x' ? i.box.x + i.box.w : i.box.y + i.box.h))
  );
  const totalSize = items.reduce(
    (sum, item) => sum + (axis === 'x' ? item.box.w : item.box.h),
    0
  );
  const gap = (maxEdge - minEdge - totalSize) / (items.length - 1);
  let cursor = minEdge;
  return items.map((item, idx) => {
    const size = axis === 'x' ? item.box.w : item.box.h;
    const pos = axis === 'x' ? item.box.x : item.box.y;
    const targetPos = idx === 0 ? minEdge : Math.round(cursor);
    const delta = targetPos - pos;
    cursor += size + gap;
    return { el: item.el, dx: axis === 'x' ? delta : 0, dy: axis === 'y' ? delta : 0 };
  });
}

export function computeAlignedElementMoves(
  elements = [],
  selectedIds = [],
  alignment,
  pageWidth = 794,
  pageHeight = 1123,
  alignTarget = 'auto'
) {
  const ctx = resolveAlignmentContext(elements, selectedIds, pageWidth, pageHeight, alignTarget);
  const movableTargets = ctx.directTargets.filter((el) => !el.locked);
  if (movableTargets.length === 0) return [];

  const movesById = new Map();
  const byId = new Map((elements || []).map((el) => [el.id, el]));

  const recordMoveWithSubtree = (targetEl, dx, dy) => {
    if (!dx && !dy) return;
    if (!movesById.has(targetEl.id)) {
      movesById.set(targetEl.id, {
        id: targetEl.id,
        x: Math.round(targetEl.x + dx),
        y: Math.round(targetEl.y + dy),
      });
    }
    const descIds = ctx.descendantIdsByTarget.get(targetEl.id);
    if (descIds) {
      for (const descId of descIds) {
        if (movesById.has(descId)) continue;
        const desc = byId.get(descId);
        if (!desc || desc.locked) continue;
        movesById.set(descId, {
          id: descId,
          x: Math.round(desc.x + dx),
          y: Math.round(desc.y + dy),
        });
      }
    }
  };

  if (ctx.mode === 'container') {
    const rect = ctx.containerRect;
    if (alignment === 'distribute-h') {
      const distMoves = distributeTargetsInBounds(movableTargets, 'x', rect.x, rect.w, true);
      distMoves.forEach(({ el, dx, dy }) => recordMoveWithSubtree(el, dx, dy));
    } else if (alignment === 'distribute-v') {
      const distMoves = distributeTargetsInBounds(movableTargets, 'y', rect.y, rect.h, true);
      distMoves.forEach(({ el, dx, dy }) => recordMoveWithSubtree(el, dx, dy));
    } else {
      for (const target of movableTargets) {
        const tb = getEffectiveBox(target);
        let dx = 0;
        let dy = 0;
        if (alignment === 'left') dx = Math.round(rect.x - tb.x);
        else if (alignment === 'center-h') dx = Math.round(rect.x + (rect.w - tb.w) / 2 - tb.x);
        else if (alignment === 'right') dx = Math.round(rect.x + rect.w - tb.w - tb.x);
        else if (alignment === 'top') dy = Math.round(rect.y - tb.y);
        else if (alignment === 'center-v') dy = Math.round(rect.y + (rect.h - tb.h) / 2 - tb.y);
        else if (alignment === 'bottom') dy = Math.round(rect.y + rect.h - tb.h - tb.y);
        recordMoveWithSubtree(target, dx, dy);
      }
    }
    return Array.from(movesById.values());
  }

  // Page-level alignment / distribution for standalone elements or non-container groups
  if (alignment === 'distribute-h' || alignment === 'distribute-v') {
    const axis = alignment === 'distribute-h' ? 'x' : 'y';
    if (movableTargets.length >= 3) {
      const distMoves = distributeTargetsInBounds(movableTargets, axis, 0, axis === 'x' ? pageWidth : pageHeight, false);
      distMoves.forEach(({ el, dx, dy }) => recordMoveWithSubtree(el, dx, dy));
    } else {
      const bounds = ctx.commonParent
        ? getContainerContentRect(ctx.commonParent)
        : { x: 0, y: 0, w: pageWidth, h: pageHeight };
      const distMoves = distributeTargetsInBounds(
        movableTargets,
        axis,
        axis === 'x' ? bounds.x : bounds.y,
        axis === 'x' ? bounds.w : bounds.h,
        true
      );
      distMoves.forEach(({ el, dx, dy }) => recordMoveWithSubtree(el, dx, dy));
    }
    return Array.from(movesById.values());
  }

  const boxes = movableTargets.map((el) => getEffectiveBox(el));
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w));
  const maxY = Math.max(...boxes.map((b) => b.y + b.h));
  const boxW = maxX - minX;
  const boxH = maxY - minY;

  let dx = 0;
  let dy = 0;
  if (alignment === 'left') dx = -minX;
  else if (alignment === 'center-h') dx = Math.round((pageWidth - boxW) / 2) - minX;
  else if (alignment === 'right') dx = Math.round(pageWidth - boxW) - minX;
  else if (alignment === 'top') dy = -minY;
  else if (alignment === 'center-v') dy = Math.round((pageHeight - boxH) / 2) - minY;
  else if (alignment === 'bottom') dy = Math.round(pageHeight - boxH) - minY;

  for (const target of movableTargets) {
    recordMoveWithSubtree(target, Math.round(dx), Math.round(dy));
  }

  return Array.from(movesById.values());
}
