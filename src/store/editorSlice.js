import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { documentsApi } from '../api/client';

export const loadDocumentForEdit = createAsyncThunk('editor/loadDocument', async (id) => {
  return await documentsApi.get(id);
});

export const saveEditorDocument = createAsyncThunk(
  'editor/saveDocument',
  async ({ createVersionSnapshot = false, changeSummary = '' } = {}, { getState, rejectWithValue }) => {
    const { doc } = getState().editor;
    if (!doc) return rejectWithValue('No active document');
    try {
      return await documentsApi.update(doc.id, {
        title: doc.title,
        templateId: doc.templateId,
        documentType: doc.documentType,
        languageMode: doc.languageMode,
        status: doc.status,
        editableContent: doc.editableContent,
        layoutStructure: doc.layoutStructure,
        pageConfiguration: doc.pageConfiguration,
        version: doc.version,
        createVersionSnapshot,
        changeSummary,
      });
    } catch (err) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.error || err.message || 'Save failed';
      return rejectWithValue({ status, message: msg });
    }
  }
);

function cloneSnapshot(doc) {
  return JSON.parse(
    JSON.stringify({
      title: doc.title,
      languageMode: doc.languageMode,
      status: doc.status,
      editableContent: doc.editableContent,
      layoutStructure: doc.layoutStructure,
      pageConfiguration: doc.pageConfiguration,
    })
  );
}

function pushUndoSnapshot(state) {
  if (!state.doc) return;
  state.past.push(cloneSnapshot(state.doc));
  if (state.past.length > 60) {
    state.past.shift();
  }
  state.future = [];
  state.isDirty = true;
}

function syncSelection(state, ids) {
  const unique = Array.from(new Set((ids || []).filter(Boolean)));
  state.selectedElementIds = unique;
  state.selectedElementId = unique[0] || null;
}

function getEffectiveSelectionIds(state, explicitIds) {
  if (Array.isArray(explicitIds)) {
    return Array.from(new Set(explicitIds.filter(Boolean)));
  }
  if (typeof explicitIds === 'string' && explicitIds) {
    return [explicitIds];
  }
  if (state.selectedElementIds?.length > 0) {
    return state.selectedElementIds;
  }
  return state.selectedElementId ? [state.selectedElementId] : [];
}

function pruneSelectionToActivePage(state) {
  const page = state.doc?.editableContent?.pages?.[state.activePageIndex];
  if (!page) {
    syncSelection(state, []);
    return;
  }
  const existing = new Set((page.elements || []).map((e) => e.id));
  const kept = (state.selectedElementIds || []).filter((id) => existing.has(id));
  syncSelection(state, kept);
}

function cloneElementsWithRemappedIds(elements, offsetX = 24, offsetY = 24, baseZ = 1) {
  const now = Date.now();
  const groupMap = new Map();
  const sorted = [...(elements || [])].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));

  return sorted.map((source, idx) => {
    const clone = JSON.parse(JSON.stringify(source));
    clone.id = `el-${now}-${idx}-${Math.floor(Math.random() * 10000)}`;
    clone.x = Math.round((clone.x || 0) + offsetX);
    clone.y = Math.round((clone.y || 0) + offsetY);
    clone.zIndex = baseZ + idx + 1;
    delete clone.sharedGroupKey;

    if (source.groupId) {
      if (!groupMap.has(source.groupId)) {
        groupMap.set(
          source.groupId,
          `grp-${now}-${groupMap.size}-${Math.floor(Math.random() * 10000)}`
        );
      }
      clone.groupId = groupMap.get(source.groupId);
    }

    return clone;
  });
}

const editorSlice = createSlice({
  name: 'editor',
  initialState: {
    doc: null,
    activePageIndex: 0,
    selectedElementId: null,
    selectedElementIds: [],
    clipboardElement: null,
    clipboardElements: [],
    zoom: 0.85,
    loading: false,
    error: null,
    isDirty: false,
    saveStatus: 'idle', // 'idle' | 'saving' | 'saved' | 'error' | 'conflict'
    saveError: null,
    lastSavedAt: null,
    past: [],
    future: [],
  },
  reducers: {
    setActivePageIndex: (state, action) => {
      state.activePageIndex = action.payload;
      syncSelection(state, []);
    },
    setSelectedElementId: (state, action) => {
      syncSelection(state, action.payload ? [action.payload] : []);
    },
    setSelectedElementIds: (state, action) => {
      syncSelection(state, Array.isArray(action.payload) ? action.payload : []);
    },
    selectElementOrGroup: (state, action) => {
      const { id, additive = false, isolate = false } = action.payload || {};
      if (!id) {
        if (!additive) syncSelection(state, []);
        return;
      }
      const page = state.doc?.editableContent?.pages?.[state.activePageIndex];
      const el = page?.elements?.find((e) => e.id === id);
      if (!el) {
        if (!additive) syncSelection(state, []);
        return;
      }

      if (isolate) {
        syncSelection(state, [el.id]);
        return;
      }

      const targetIds = el.groupId
        ? page.elements.filter((item) => item.groupId === el.groupId).map((item) => item.id)
        : [el.id];

      if (additive) {
        const current = new Set(state.selectedElementIds || []);
        const allIncluded = targetIds.every((tid) => current.has(tid));
        if (allIncluded) {
          targetIds.forEach((tid) => current.delete(tid));
        } else {
          targetIds.forEach((tid) => current.add(tid));
        }
        syncSelection(state, Array.from(current));
        return;
      }

      if (
        state.selectedElementIds?.includes(el.id) &&
        state.selectedElementIds.length > 1
      ) {
        // Keep current group/multi-selection active when clicking a selected member to drag
        return;
      }

      syncSelection(state, targetIds);
    },
    setZoom: (state, action) => {
      state.zoom = Math.max(0.4, Math.min(1.5, action.payload));
    },
    captureUndoSnapshot: (state) => {
      pushUndoSnapshot(state);
    },
    updateDocumentMeta: (state, action) => {
      if (!state.doc) return;
      pushUndoSnapshot(state);
      Object.assign(state.doc, action.payload);
    },
    updatePageConfiguration: (state, action) => {
      if (!state.doc) return;
      pushUndoSnapshot(state);
      state.doc.pageConfiguration = { ...state.doc.pageConfiguration, ...action.payload };
    },
    updatePageProperties: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      pushUndoSnapshot(state);
      Object.assign(page, action.payload);
    },
    addPage: (state, action) => {
      if (!state.doc) return;
      pushUndoSnapshot(state);
      const pages = state.doc.editableContent.pages;
      const lang = action.payload?.language || (state.doc.languageMode === 'hi' ? 'hi' : 'en');
      const nextNum = pages.length + 1;
      pages.push({
        id: `page-${Date.now()}`,
        pageNumber: nextNum,
        language: lang,
        label: `Page ${nextNum} · ${lang === 'hi' ? 'Hindi (हिन्दी)' : 'English'}`,
        backgroundColor: '#FFFFFF',
        elements: [],
      });
      state.activePageIndex = pages.length - 1;
      syncSelection(state, []);
    },
    removePage: (state, action) => {
      if (!state.doc) return;
      const pages = state.doc.editableContent.pages;
      if (pages.length <= 1) return;
      pushUndoSnapshot(state);
      const idx = action.payload;
      pages.splice(idx, 1);
      pages.forEach((p, i) => {
        p.pageNumber = i + 1;
      });
      state.activePageIndex = Math.max(0, Math.min(state.activePageIndex, pages.length - 1));
      syncSelection(state, []);
    },
    duplicatePage: (state, action) => {
      if (!state.doc) return;
      const pages = state.doc.editableContent.pages;
      const idx = action.payload ?? state.activePageIndex;
      const source = pages[idx];
      if (!source) return;
      pushUndoSnapshot(state);
      const clone = JSON.parse(JSON.stringify(source));
      const now = Date.now();
      const groupMap = new Map();
      clone.id = `page-${now}`;
      clone.elements = (clone.elements || []).map((el, eIdx) => {
        const nextEl = {
          ...el,
          id: `el-${now}-${eIdx}-${Math.floor(Math.random() * 1000)}`,
        };
        if (el.groupId) {
          if (!groupMap.has(el.groupId)) {
            groupMap.set(el.groupId, `grp-${now}-${groupMap.size}-${Math.floor(Math.random() * 1000)}`);
          }
          nextEl.groupId = groupMap.get(el.groupId);
        }
        return nextEl;
      });
      pages.splice(idx + 1, 0, clone);
      pages.forEach((p, i) => {
        p.pageNumber = i + 1;
      });
      state.activePageIndex = idx + 1;
      syncSelection(state, []);
    },
    addElement: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      pushUndoSnapshot(state);
      const newEl = {
        ...action.payload,
        id: action.payload.id || `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      };
      page.elements.push(newEl);
      syncSelection(state, [newEl.id]);
    },
    updateElement: (state, action) => {
      if (!state.doc) return;
      const { id, patch, recordHistory = true } = action.payload;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const idx = page.elements.findIndex((e) => e.id === id);
      if (idx === -1) return;
      if (recordHistory) pushUndoSnapshot(state);
      else state.isDirty = true;

      const current = page.elements[idx];
      page.elements[idx] = {
        ...current,
        ...patch,
        style: patch.style ? { ...current.style, ...patch.style } : current.style,
      };
    },
    moveElements: (state, action) => {
      if (!state.doc) return;
      const { moves = [], recordHistory = false } = action.payload || {};
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page || !moves.length) return;
      if (recordHistory) pushUndoSnapshot(state);
      else state.isDirty = true;

      const moveMap = new Map(moves.map((m) => [m.id, m]));
      page.elements = page.elements.map((el) => {
        const m = moveMap.get(el.id);
        if (!m) return el;
        const next = { ...el };
        if (m.x !== undefined) next.x = m.x;
        if (m.y !== undefined) next.y = m.y;
        if (m.w !== undefined) next.w = m.w;
        if (m.h !== undefined) next.h = m.h;
        if (m.style) next.style = { ...el.style, ...m.style };
        return next;
      });
    },
    updateElementsBatch: (state, action) => {
      if (!state.doc) return;
      const { ids, patch, recordHistory = true } = action.payload || {};
      const targetIds = new Set(getEffectiveSelectionIds(state, ids));
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page || targetIds.size === 0) return;
      if (recordHistory) pushUndoSnapshot(state);
      else state.isDirty = true;

      page.elements = page.elements.map((el) => {
        if (!targetIds.has(el.id)) return el;
        return {
          ...el,
          ...patch,
          style: patch?.style ? { ...el.style, ...patch.style } : el.style,
        };
      });
    },
    groupSelectedElements: (state, action) => {
      if (!state.doc) return;
      const { ids, name } = action.payload || {};
      const targetIds = new Set(getEffectiveSelectionIds(state, ids));
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;

      const members = page.elements.filter((el) => targetIds.has(el.id));
      if (members.length < 2) return;

      pushUndoSnapshot(state);
      const existingGroups = new Set(page.elements.map((el) => el.groupId).filter(Boolean));
      const groupId = `grp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const groupName = (name && String(name).trim()) || `Group ${existingGroups.size + 1}`;

      page.elements = page.elements.map((el) =>
        targetIds.has(el.id) ? { ...el, groupId, groupName } : el
      );
      syncSelection(state, members.map((m) => m.id));
    },
    ungroupSelectedElements: (state, action) => {
      if (!state.doc) return;
      const { ids, groupId } = action.payload || {};
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;

      const targetIds = new Set(getEffectiveSelectionIds(state, ids));
      const groupIdsToBreak = new Set();
      if (groupId) {
        groupIdsToBreak.add(groupId);
      } else {
        page.elements.forEach((el) => {
          if (targetIds.has(el.id) && el.groupId) {
            groupIdsToBreak.add(el.groupId);
          }
        });
      }
      if (groupIdsToBreak.size === 0) return;

      pushUndoSnapshot(state);
      const ungroupedIds = [];
      page.elements = page.elements.map((el) => {
        if (!el.groupId || !groupIdsToBreak.has(el.groupId)) return el;
        ungroupedIds.push(el.id);
        const next = { ...el };
        delete next.groupId;
        delete next.groupName;
        return next;
      });
      syncSelection(state, ungroupedIds);
    },
    renameGroup: (state, action) => {
      if (!state.doc) return;
      const { groupId, name } = action.payload || {};
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page || !groupId) return;
      pushUndoSnapshot(state);
      page.elements = page.elements.map((el) =>
        el.groupId === groupId ? { ...el, groupName: name } : el
      );
    },
    applySharedDesignToAllPages: (state, action) => {
      if (!state.doc) return;
      const sourceElementId = action.payload;
      const activePage = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!activePage) return;
      const sourceEl = activePage.elements.find((e) => e.id === sourceElementId);
      if (!sourceEl || !sourceEl.sharedGroupKey) return;

      pushUndoSnapshot(state);
      const groupKey = sourceEl.sharedGroupKey;
      for (const p of state.doc.editableContent.pages) {
        if (p.id === activePage.id) continue;
        for (let i = 0; i < p.elements.length; i++) {
          if (p.elements[i].sharedGroupKey === groupKey) {
            const target = p.elements[i];
            p.elements[i] = {
              ...target,
              x: sourceEl.x,
              y: sourceEl.y,
              w: sourceEl.w,
              h: sourceEl.h,
              src: sourceEl.src ?? target.src,
              style: { ...target.style, ...sourceEl.style },
              cards:
                sourceEl.cards && target.cards
                  ? target.cards.map((c, cIdx) => ({
                      ...c,
                      iconKey: sourceEl.cards[cIdx]?.iconKey || c.iconKey,
                      iconColor: sourceEl.cards[cIdx]?.iconColor || c.iconColor,
                      value: sourceEl.cards[cIdx]?.value ?? c.value,
                    }))
                  : target.cards,
            };
          }
        }
      }
    },
    deleteElement: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const toRemove = new Set(Array.isArray(action.payload) ? action.payload : [action.payload]);
      pushUndoSnapshot(state);
      page.elements = page.elements.filter((e) => !toRemove.has(e.id));
      syncSelection(
        state,
        (state.selectedElementIds || []).filter((id) => !toRemove.has(id))
      );
    },
    deleteSelectedElements: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const targetIds = new Set(getEffectiveSelectionIds(state, action.payload));
      const removableIds = new Set(
        page.elements.filter((e) => targetIds.has(e.id) && !e.locked).map((e) => e.id)
      );
      if (removableIds.size === 0) return;
      pushUndoSnapshot(state);
      page.elements = page.elements.filter((e) => !removableIds.has(e.id));
      syncSelection(
        state,
        (state.selectedElementIds || []).filter((id) => !removableIds.has(id))
      );
    },
    alignElement: (state, action) => {
      if (!state.doc) return;
      const { id, alignment, pageWidth, pageHeight } = action.payload;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const el = page.elements.find((e) => e.id === id);
      if (!el || el.locked) return;
      pushUndoSnapshot(state);
      if (alignment === 'left') el.x = 0;
      else if (alignment === 'center-h') el.x = Math.round((pageWidth - el.w) / 2);
      else if (alignment === 'right') el.x = Math.round(pageWidth - el.w);
      else if (alignment === 'top') el.y = 0;
      else if (alignment === 'center-v') el.y = Math.round((pageHeight - el.h) / 2);
      else if (alignment === 'bottom') el.y = Math.round(pageHeight - el.h);
    },
    alignElements: (state, action) => {
      if (!state.doc) return;
      const { ids, alignment, pageWidth, pageHeight } = action.payload || {};
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const targetIds = new Set(getEffectiveSelectionIds(state, ids));
      const targets = page.elements.filter((e) => targetIds.has(e.id) && !e.locked);
      if (targets.length === 0) return;

      pushUndoSnapshot(state);
      const minX = Math.min(...targets.map((e) => e.x));
      const minY = Math.min(...targets.map((e) => e.y));
      const maxX = Math.max(...targets.map((e) => e.x + e.w));
      const maxY = Math.max(...targets.map((e) => e.y + e.h));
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

      targets.forEach((el) => {
        el.x = Math.round(el.x + dx);
        el.y = Math.round(el.y + dy);
      });
    },
    reorderElement: (state, action) => {
      if (!state.doc) return;
      const { id, direction } = action.payload; // 'front' | 'back' | 'forward' | 'backward'
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page || !page.elements?.length) return;
      pushUndoSnapshot(state);
      const sorted = [...page.elements].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));
      const idx = sorted.findIndex((e) => e.id === id);
      if (idx === -1) return;
      const [item] = sorted.splice(idx, 1);
      if (direction === 'front') sorted.push(item);
      else if (direction === 'back') sorted.unshift(item);
      else if (direction === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
      else if (direction === 'backward') sorted.splice(Math.max(0, idx - 1), 0, item);
      sorted.forEach((el, i) => {
        el.zIndex = i + 1;
      });
    },
    reorderElements: (state, action) => {
      if (!state.doc) return;
      const { ids, direction } = action.payload || {};
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page || !page.elements?.length) return;
      const targetIds = new Set(getEffectiveSelectionIds(state, ids));
      if (targetIds.size === 0) return;

      pushUndoSnapshot(state);
      const sorted = [...page.elements].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));
      const selected = sorted.filter((e) => targetIds.has(e.id));
      const others = sorted.filter((e) => !targetIds.has(e.id));

      let result = sorted;
      if (direction === 'front') {
        result = [...others, ...selected];
      } else if (direction === 'back') {
        result = [...selected, ...others];
      } else if (direction === 'forward') {
        const copy = [...sorted];
        for (let i = copy.length - 2; i >= 0; i--) {
          if (targetIds.has(copy[i].id) && !targetIds.has(copy[i + 1].id)) {
            [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
          }
        }
        result = copy;
      } else if (direction === 'backward') {
        const copy = [...sorted];
        for (let i = 1; i < copy.length; i++) {
          if (targetIds.has(copy[i].id) && !targetIds.has(copy[i - 1].id)) {
            [copy[i], copy[i - 1]] = [copy[i - 1], copy[i]];
          }
        }
        result = copy;
      }

      result.forEach((el, i) => {
        el.zIndex = i + 1;
      });
    },
    duplicateElement: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const source = page.elements.find((e) => e.id === action.payload);
      if (!source) return;
      pushUndoSnapshot(state);
      const maxZ = page.elements.reduce((acc, el) => Math.max(acc, el.zIndex || 1), 1);
      const [clone] = cloneElementsWithRemappedIds([source], 20, 20, maxZ);
      delete clone.groupId;
      delete clone.groupName;
      page.elements.push(clone);
      syncSelection(state, [clone.id]);
    },
    duplicateElements: (state, action) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;
      const targetIds = new Set(getEffectiveSelectionIds(state, action.payload));
      const sources = page.elements.filter((e) => targetIds.has(e.id));
      if (sources.length === 0) return;

      pushUndoSnapshot(state);
      const maxZ = page.elements.reduce((acc, el) => Math.max(acc, el.zIndex || 1), 1);
      const maxRight = Math.max(...sources.map((s) => s.x + s.w));
      const maxBottom = Math.max(...sources.map((s) => s.y + s.h));
      const offsetX = maxRight + 24 > 790 ? -24 : 24;
      const offsetY = maxBottom + 24 > 1110 ? -24 : 24;

      const clones = cloneElementsWithRemappedIds(sources, offsetX, offsetY, maxZ);
      page.elements.push(...clones);
      syncSelection(state, clones.map((c) => c.id));
    },
    copySelectedElement: (state) => {
      if (!state.doc) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      const targetIds = new Set(getEffectiveSelectionIds(state));
      if (!page || targetIds.size === 0) return;
      const sources = page.elements
        .filter((e) => targetIds.has(e.id))
        .sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));
      if (sources.length > 0) {
        const clones = JSON.parse(JSON.stringify(sources));
        state.clipboardElements = clones;
        state.clipboardElement = clones[0];
      }
    },
    pasteElement: (state) => {
      if (!state.doc) return;
      const clipList =
        state.clipboardElements?.length > 0
          ? state.clipboardElements
          : state.clipboardElement
          ? [state.clipboardElement]
          : [];
      if (clipList.length === 0) return;
      const page = state.doc.editableContent?.pages?.[state.activePageIndex];
      if (!page) return;

      pushUndoSnapshot(state);
      const maxZ = page.elements.reduce((acc, el) => Math.max(acc, el.zIndex || 1), 1);
      const clones = cloneElementsWithRemappedIds(clipList, 24, 24, maxZ);
      page.elements.push(...clones);
      syncSelection(state, clones.map((c) => c.id));
    },
    undoEdit: (state) => {
      if (!state.doc || state.past.length === 0) return;
      state.future.push(cloneSnapshot(state.doc));
      const prev = state.past.pop();
      Object.assign(state.doc, prev);
      state.isDirty = true;
      pruneSelectionToActivePage(state);
    },
    redoEdit: (state) => {
      if (!state.doc || state.future.length === 0) return;
      state.past.push(cloneSnapshot(state.doc));
      const next = state.future.pop();
      Object.assign(state.doc, next);
      state.isDirty = true;
      pruneSelectionToActivePage(state);
    },
    restoreVersionContent: (state, action) => {
      if (!state.doc) return;
      pushUndoSnapshot(state);
      const ver = action.payload;
      state.doc.title = ver.title;
      state.doc.languageMode = ver.languageMode;
      state.doc.editableContent = JSON.parse(JSON.stringify(ver.editableContent));
      state.doc.layoutStructure = JSON.parse(JSON.stringify(ver.layoutStructure));
      state.doc.pageConfiguration = JSON.parse(JSON.stringify(ver.pageConfiguration));
      state.activePageIndex = 0;
      syncSelection(state, []);
    },
    replaceLoadedDocument: (state, action) => {
      state.doc = action.payload;
      state.activePageIndex = 0;
      syncSelection(state, []);
      state.isDirty = false;
      state.past = [];
      state.future = [];
      state.saveStatus = 'saved';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadDocumentForEdit.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadDocumentForEdit.fulfilled, (state, action) => {
        state.loading = false;
        state.doc = action.payload;
        state.activePageIndex = 0;
        syncSelection(state, []);
        state.isDirty = false;
        state.saveStatus = 'saved';
        state.saveError = null;
        state.lastSavedAt = action.payload.updatedAt;
        state.past = [];
        state.future = [];
      })
      .addCase(loadDocumentForEdit.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to load document';
      })
      .addCase(saveEditorDocument.pending, (state) => {
        state.saveStatus = 'saving';
        state.saveError = null;
      })
      .addCase(saveEditorDocument.fulfilled, (state, action) => {
        state.saveStatus = 'saved';
        state.isDirty = false;
        state.lastSavedAt = action.payload.updatedAt;
        if (state.doc) {
          state.doc.version = action.payload.version;
          state.doc.updatedAt = action.payload.updatedAt;
        }
      })
      .addCase(saveEditorDocument.rejected, (state, action) => {
        const payload = action.payload;
        state.saveStatus = payload?.status === 409 ? 'conflict' : 'error';
        state.saveError = payload?.message || 'Save failed';
      });
  },
});

export const {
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
} = editorSlice.actions;

export default editorSlice.reducer;
