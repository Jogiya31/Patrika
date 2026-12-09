import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderOpen,
  Group,
  Image as ImageIcon,
  Lock,
  Search,
  Shapes,
  Table as TableIcon,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';

function getElementIcon(el) {
  if (el.type === 'text' || el.type === 'header' || el.type === 'footer') return Type;
  if (el.type === 'image' || el.type === 'logo-card') return ImageIcon;
  if (el.type === 'table' || el.type === 'stat-cards') return TableIcon;
  return Shapes;
}

function getElementDisplayName(el) {
  if (el.name && String(el.name).trim()) return el.name.trim();
  if (el.type === 'shape' || el.type === 'divider') {
    return `${el.shapeKind === 'custom' ? 'Custom Shape' : el.shapeKind || 'Rectangle'}`;
  }
  if (el.text) {
    const clean = String(el.text).replace(/\s+/g, ' ').trim();
    if (clean) return clean.slice(0, 26);
  }
  return `${el.type} · ${el.semanticRole || el.id.slice(-4)}`;
}

function buildHierarchyNodes(elements = [], groupsMap = {}) {
  const sorted = [...elements].sort((a, b) => (b.zIndex || 1) - (a.zIndex || 1));
  const groupRegistry = new Map();

  for (const [gid, meta] of Object.entries(groupsMap || {})) {
    groupRegistry.set(gid, {
      kind: 'group',
      groupId: gid,
      name: meta?.name || 'Group',
      parentGroupId: meta?.parentGroupId || null,
      collapsed: Boolean(meta?.collapsed),
      children: [],
      memberIds: [],
      maxZ: 0,
    });
  }

  for (const el of sorted) {
    if (el.groupId && !groupRegistry.has(el.groupId)) {
      groupRegistry.set(el.groupId, {
        kind: 'group',
        groupId: el.groupId,
        name: el.groupName || 'Group',
        parentGroupId: null,
        collapsed: false,
        children: [],
        memberIds: [],
        maxZ: el.zIndex || 1,
      });
    }
  }

  const rootItems = [];

  for (const el of sorted) {
    const leaf = { kind: 'element', el, maxZ: el.zIndex || 1 };
    if (el.groupId && groupRegistry.has(el.groupId)) {
      const grp = groupRegistry.get(el.groupId);
      grp.children.push(leaf);
      grp.maxZ = Math.max(grp.maxZ, leaf.maxZ);
    } else {
      rootItems.push(leaf);
    }
  }

  // Attach nested sub-groups into parent groups
  for (const grp of groupRegistry.values()) {
    if (grp.children.length === 0 && !Array.from(groupRegistry.values()).some((g) => g.parentGroupId === grp.groupId)) {
      continue;
    }
    if (grp.parentGroupId && groupRegistry.has(grp.parentGroupId) && grp.parentGroupId !== grp.groupId) {
      const parent = groupRegistry.get(grp.parentGroupId);
      parent.children.push(grp);
      parent.maxZ = Math.max(parent.maxZ, grp.maxZ);
    } else {
      rootItems.push(grp);
    }
  }

  const finalizeGroup = (node) => {
    if (node.kind !== 'group') return [node.el.id];
    node.children.sort((a, b) => b.maxZ - a.maxZ);
    const ids = [];
    for (const child of node.children) {
      ids.push(...finalizeGroup(child));
    }
    node.memberIds = ids;
    return ids;
  };

  rootItems.sort((a, b) => b.maxZ - a.maxZ);
  rootItems.forEach((item) => finalizeGroup(item));

  return rootItems.filter((item) => item.kind === 'element' || item.memberIds.length > 0);
}

export default function LayersPanel({
  elements = [],
  groupsMap = {},
  selectedIds = [],
  onSelectElementOrGroup,
  onSelectIds,
  onToggleGroupCollapsed,
  onRenameGroup,
  onRenameElement,
  onUpdateElement,
  onUpdateBatch,
  onGroupSelected,
  onUngroup,
  onDuplicate,
  onDeleteElements,
  onReorderDirection,
  onDragDropReorder,
}) {
  const [search, setSearch] = useState('');
  const [editingTarget, setEditingTarget] = useState(null); // { kind: 'group'|'element', id, value }
  const [lastAnchorId, setLastAnchorId] = useState(null);
  const [dragState, setDragState] = useState(null); // { draggedIds: string[] }
  const [dropTarget, setDropTarget] = useState(null); // { id, kind, pos: 'before'|'after'|'into' }

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const tree = useMemo(() => buildHierarchyNodes(elements, groupsMap), [elements, groupsMap]);

  const query = search.trim().toLowerCase();

  const flatVisibleElementIds = useMemo(() => {
    const out = [];
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.kind === 'element') {
          if (!query || getElementDisplayName(n.el).toLowerCase().includes(query)) {
            out.push(n.el.id);
          }
        } else {
          if (!n.collapsed || query) walk(n.children);
        }
      }
    };
    walk(tree);
    return out;
  }, [tree, query]);

  const commitRename = () => {
    if (!editingTarget) return;
    if (editingTarget.kind === 'group') {
      onRenameGroup?.(editingTarget.id, editingTarget.value.trim() || 'Group');
    } else {
      onRenameElement?.(editingTarget.id, editingTarget.value);
    }
    setEditingTarget(null);
  };

  const handleElementClick = (el, e) => {
    e.stopPropagation();
    if (e.shiftKey && lastAnchorId && flatVisibleElementIds.includes(lastAnchorId)) {
      const aIdx = flatVisibleElementIds.indexOf(lastAnchorId);
      const bIdx = flatVisibleElementIds.indexOf(el.id);
      if (aIdx !== -1 && bIdx !== -1) {
        const [start, end] = aIdx < bIdx ? [aIdx, bIdx] : [bIdx, aIdx];
        const rangeIds = flatVisibleElementIds.slice(start, end + 1);
        const merged = Array.from(new Set([...selectedIds, ...rangeIds]));
        onSelectIds?.(merged);
        return;
      }
    }
    setLastAnchorId(el.id);
    if (e.ctrlKey || e.metaKey) {
      onSelectElementOrGroup?.({ id: el.id, additive: true, isolate: true });
    } else {
      onSelectIds?.([el.id]);
    }
  };

  const canGroupSelected =
    selectedIds.length >= 2 &&
    !elements
      .filter((el) => selectedSet.has(el.id))
      .every((el) => el.groupId && el.groupId === elements.find((x) => selectedSet.has(x.id))?.groupId);

  const renderNode = (node, depth = 0) => {
    if (node.kind === 'group') {
      const memberEls = elements.filter((el) => node.memberIds.includes(el.id));
      if (query) {
        const groupMatches = node.name.toLowerCase().includes(query);
        const hasChildMatch = memberEls.some((el) =>
          getElementDisplayName(el).toLowerCase().includes(query)
        );
        if (!groupMatches && !hasChildMatch) return null;
      }

      const allSelected =
        node.memberIds.length > 0 && node.memberIds.every((mid) => selectedSet.has(mid));
      const allHidden = memberEls.length > 0 && memberEls.every((m) => m.hidden);
      const allLocked = memberEls.length > 0 && memberEls.every((m) => m.locked);
      const isEditing = editingTarget?.kind === 'group' && editingTarget.id === node.groupId;
      const isDropInto = dropTarget?.kind === 'group' && dropTarget.id === node.groupId;

      return (
        <div
          key={`grp-${node.groupId}`}
          className={`rounded border ${
            isDropInto
              ? 'border-[#5B3B8C] bg-[#F3EFFA]/70'
              : 'border-slate-200 bg-slate-50/70'
          }`}
          style={{ marginLeft: depth > 0 ? 8 : 0 }}
        >
          <div
            draggable={!isEditing}
            onDragStart={(e) => {
              e.stopPropagation();
              setDragState({ draggedIds: node.memberIds });
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragEnd={() => {
              setDragState(null);
              setDropTarget(null);
            }}
            onDragOver={(e) => {
              if (!dragState) return;
              if (node.memberIds.every((mid) => dragState.draggedIds.includes(mid))) return;
              e.preventDefault();
              e.stopPropagation();
              setDropTarget({ kind: 'group', id: node.groupId, pos: 'into' });
            }}
            onDrop={(e) => {
              if (!dragState) return;
              e.preventDefault();
              e.stopPropagation();
              const validDragged = dragState.draggedIds.filter(
                (did) => !node.memberIds.includes(did)
              );
              if (validDragged.length > 0) {
                onDragDropReorder?.({
                  draggedIds: validDragged,
                  targetId: node.memberIds[0] || null,
                  position: 'before',
                  targetGroupId: node.groupId,
                });
              }
              setDragState(null);
              setDropTarget(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectElementOrGroup?.({
                groupId: node.groupId,
                additive: e.shiftKey || e.ctrlKey || e.metaKey,
              });
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditingTarget({ kind: 'group', id: node.groupId, value: node.name });
            }}
            className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] cursor-pointer ${
              allSelected
                ? 'bg-[#5B3B8C] text-white'
                : 'text-slate-800 hover:bg-slate-100 font-semibold'
            }`}
          >
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleGroupCollapsed?.(node.groupId);
                }}
                className={`bg-transparent border-0 p-0 ${
                  allSelected ? 'text-white' : 'text-slate-500'
                }`}
              >
                {node.collapsed && !query ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
              </button>
              {node.collapsed ? (
                <Folder size={11} className="shrink-0" />
              ) : (
                <FolderOpen size={11} className="shrink-0" />
              )}
              {isEditing ? (
                <input
                  type="text"
                  autoFocus
                  value={editingTarget.value}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setEditingTarget((prev) => (prev ? { ...prev, value: e.target.value } : prev))
                  }
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename();
                    if (e.key === 'Escape') setEditingTarget(null);
                  }}
                  className="form-control form-control-sm py-0 px-1 text-[11px] text-slate-900 bg-white h-5"
                />
              ) : (
                <span
                  className={`truncate ${allHidden ? 'opacity-50 line-through' : ''}`}
                  title="Double-click to rename group"
                >
                  {node.name} ({node.memberIds.length})
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                title="Clone Group"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate?.(node.memberIds);
                }}
                className={`bg-transparent border-0 p-0.5 ${
                  allSelected ? 'text-white' : 'text-slate-400 hover:text-[#5B3B8C]'
                }`}
              >
                <Copy size={10} />
              </button>
              <button
                type="button"
                title="Ungroup"
                onClick={(e) => {
                  e.stopPropagation();
                  onUngroup?.(node.groupId);
                }}
                className={`bg-transparent border-0 p-0.5 ${
                  allSelected ? 'text-white' : 'text-slate-400 hover:text-[#5B3B8C]'
                }`}
              >
                <Ungroup size={10} />
              </button>
              <button
                type="button"
                title={allHidden ? 'Show Group' : 'Hide Group'}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateBatch?.(node.memberIds, { hidden: !allHidden });
                }}
                className={`bg-transparent border-0 p-0.5 ${
                  allSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                {allHidden ? <EyeOff size={10} /> : <Eye size={10} />}
              </button>
              <button
                type="button"
                title={allLocked ? 'Unlock Group' : 'Lock Group'}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateBatch?.(node.memberIds, { locked: !allLocked });
                }}
                className={`bg-transparent border-0 p-0.5 ${
                  allSelected ? 'text-white' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                {allLocked ? <Lock size={10} /> : <Unlock size={10} />}
              </button>
            </div>
          </div>

          {(!node.collapsed || query) && (
            <div className="pl-2.5 pr-1 pb-1 pt-0.5 space-y-0.5">
              {node.children.map((child) => renderNode(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    const el = node.el;
    const label = getElementDisplayName(el);
    if (query && !label.toLowerCase().includes(query) && !(el.groupName || '').toLowerCase().includes(query)) {
      return null;
    }

    const Icon = getElementIcon(el);
    const isRowSelected = selectedSet.has(el.id);
    const isEditing = editingTarget?.kind === 'element' && editingTarget.id === el.id;
    const isDropBefore =
      dropTarget?.kind === 'element' && dropTarget.id === el.id && dropTarget.pos === 'before';
    const isDropAfter =
      dropTarget?.kind === 'element' && dropTarget.id === el.id && dropTarget.pos === 'after';

    return (
      <div
        key={el.id}
        draggable={!isEditing}
        onDragStart={(e) => {
          e.stopPropagation();
          const ids = selectedSet.has(el.id) && selectedIds.length > 1 ? selectedIds : [el.id];
          setDragState({ draggedIds: ids });
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDragState(null);
          setDropTarget(null);
        }}
        onDragOver={(e) => {
          if (!dragState || dragState.draggedIds.includes(el.id)) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
          setDropTarget({ kind: 'element', id: el.id, pos });
        }}
        onDrop={(e) => {
          if (!dragState || dragState.draggedIds.includes(el.id)) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
          onDragDropReorder?.({
            draggedIds: dragState.draggedIds,
            targetId: el.id,
            position: pos,
            targetGroupId: el.groupId || null,
          });
          setDragState(null);
          setDropTarget(null);
        }}
        onClick={(e) => handleElementClick(el, e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditingTarget({ kind: 'element', id: el.id, value: label });
        }}
        className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] cursor-pointer ${
          isRowSelected
            ? 'bg-[#5B3B8C] text-white'
            : 'bg-white border border-slate-200/80 text-slate-700 hover:bg-slate-50'
        }`}
        style={{
          borderTop: isDropBefore ? '2px solid #5B3B8C' : undefined,
          borderBottom: isDropAfter ? '2px solid #5B3B8C' : undefined,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Icon size={11} className="shrink-0 opacity-75" />
          {isEditing ? (
            <input
              type="text"
              autoFocus
              value={editingTarget.value}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                setEditingTarget((prev) => (prev ? { ...prev, value: e.target.value } : prev))
              }
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setEditingTarget(null);
              }}
              className="form-control form-control-sm py-0 px-1 text-[11px] text-slate-900 bg-white h-5"
            />
          ) : (
            <span
              className={`truncate ${el.hidden ? 'opacity-50 line-through' : ''}`}
              title={`${label} (Double-click to rename, drag to reorder)`}
            >
              {label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <span
            className={`text-[9px] font-mono-tabular px-0.5 ${
              isRowSelected ? 'text-white/75' : 'text-slate-400'
            }`}
          >
            {el.zIndex || 1}
          </span>
          <button
            type="button"
            title={el.hidden ? 'Show' : 'Hide'}
            onClick={(e) => {
              e.stopPropagation();
              onUpdateElement?.(el.id, { hidden: !el.hidden });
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
              onUpdateElement?.(el.id, { locked: !el.locked });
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
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-2 border-b border-slate-200 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-bold text-slate-800">
            Layers ({elements.length})
          </span>
          <div className="flex items-center gap-1">
            {canGroupSelected && (
              <button
                type="button"
                onClick={() => onGroupSelected?.()}
                className="btn btn-sm py-0 px-1.5 text-[10px] text-white d-inline-flex align-items-center gap-1"
                style={{ backgroundColor: '#5B3B8C', borderColor: '#5B3B8C' }}
                title="Group Selected (Ctrl+G)"
              >
                <Group size={10} />
                <span>Group</span>
              </button>
            )}
            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  title="Bring Forward"
                  onClick={() => onReorderDirection?.('forward')}
                  className="btn btn-sm btn-outline-secondary p-0.5"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  title="Send Backward"
                  onClick={() => onReorderDirection?.('backward')}
                  className="btn btn-sm btn-outline-secondary p-0.5"
                >
                  <ArrowDown size={11} />
                </button>
                <button
                  type="button"
                  title="Delete Selected"
                  onClick={() => onDeleteElements?.()}
                  className="btn btn-sm btn-outline-danger p-0.5"
                >
                  <Trash2 size={11} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="relative">
          <Search
            size={11}
            className="position-absolute text-slate-400"
            style={{ left: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter layers..."
            className="form-control form-control-sm text-[11px]"
            style={{ paddingLeft: '24px' }}
          />
        </div>
        <div className="text-[10px] text-slate-400">
          Drag to reorder · Double-click to rename · Shift/Ctrl to multi-select
        </div>
      </div>

      <div
        className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0"
        onDragOver={(e) => {
          if (!dragState) return;
          e.preventDefault();
        }}
        onDrop={(e) => {
          if (!dragState) return;
          e.preventDefault();
          onDragDropReorder?.({
            draggedIds: dragState.draggedIds,
            targetId: null,
            position: 'before',
            targetGroupId: null,
          });
          setDragState(null);
          setDropTarget(null);
        }}
      >
        {tree.length === 0 ? (
          <div className="text-[11px] text-slate-400 text-center py-6">
            No layers on this page yet.
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>
    </div>
  );
}
