import React, { useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Group,
  ImageOff,
  Lock,
  Paintbrush,
  PenTool,
  RotateCcw,
  Scissors,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';

export default function CanvasContextMenu({
  menuState,
  selectedElements = [],
  hasClipboardElements = false,
  hasClipboardStyle = false,
  onClose,
  onCut,
  onCopy,
  onPaste,
  onDuplicate,
  onCopyStyle,
  onPasteStyle,
  onReshapeShape,
  onRemoveImageFill,
  onGroup,
  onUngroup,
  onReorder,
  onResetTransform,
  onToggleLock,
  onToggleHidden,
  onDelete,
}) {
  const ref = useRef(null);

  useEffect(() => {
    if (!menuState) return;
    const handleOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose?.();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuState, onClose]);

  if (!menuState) return null;

  const hasSelection = selectedElements.length > 0;
  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const isShape = single?.type === 'shape';
  const hasImageFill = Boolean(isShape && single?.style?.fillType === 'image' && single?.style?.imageFill?.src);
  const canGroup = selectedElements.length >= 2 && !selectedElements.every((el) => el.groupId && el.groupId === selectedElements[0]?.groupId);
  const canUngroup = selectedElements.some((el) => el.groupId);
  const allLocked = hasSelection && selectedElements.every((el) => el.locked);
  const allHidden = hasSelection && selectedElements.every((el) => el.hidden);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const menuW = 224;
  const approxH = hasSelection ? 410 : 96;
  const left = Math.max(8, Math.min(menuState.x, vw - menuW - 8));
  const top = Math.max(8, Math.min(menuState.y, vh - approxH - 8));

  const Item = ({ icon: Icon, label, shortcut, disabled = false, danger = false, onClick }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onClick?.();
        onClose?.();
      }}
      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs rounded border-0 bg-transparent ${
        disabled
          ? 'text-slate-300 cursor-not-allowed'
          : danger
          ? 'text-red-600 hover:bg-red-50'
          : 'text-slate-700 hover:bg-slate-100'
      }`}
    >
      <span className="flex items-center gap-2 min-w-0">
        {Icon && <Icon size={13} className="shrink-0" />}
        <span className="truncate">{label}</span>
      </span>
      {shortcut && <span className="text-[10px] text-slate-400 font-mono-tabular shrink-0">{shortcut}</span>}
    </button>
  );

  return (
    <div
      ref={ref}
      onContextMenu={(e) => e.preventDefault()}
      className="bg-white border border-slate-200 rounded-lg shadow-xl p-1.5"
      style={{
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        width: `${menuW}px`,
        zIndex: 2500,
      }}
    >
      {hasSelection ? (
        <>
          <Item icon={Scissors} label="Cut" shortcut="Ctrl+X" onClick={onCut} />
          <Item icon={ClipboardCopy} label="Copy" shortcut="Ctrl+C" onClick={onCopy} />
          <Item
            icon={ClipboardPaste}
            label="Paste"
            shortcut="Ctrl+V"
            disabled={!hasClipboardElements}
            onClick={onPaste}
          />
          <Item icon={Copy} label="Duplicate" shortcut="Ctrl+D" onClick={onDuplicate} />

          <div className="my-1 border-t border-slate-100" />

          <Item icon={Paintbrush} label="Copy Style" shortcut="Ctrl+Alt+C" onClick={onCopyStyle} />
          <Item
            icon={Paintbrush}
            label="Paste Style"
            shortcut="Ctrl+Alt+V"
            disabled={!hasClipboardStyle}
            onClick={onPasteStyle}
          />

          {isShape && (
            <>
              <div className="my-1 border-t border-slate-100" />
              <Item
                icon={PenTool}
                label={single.shapeKind === 'custom' ? 'Edit Vector Points' : 'Reshape Shape'}
                onClick={() => onReshapeShape?.(single.id)}
              />
              {hasImageFill && (
                <Item
                  icon={ImageOff}
                  label="Remove Image Fill"
                  onClick={() => onRemoveImageFill?.(single.id)}
                />
              )}
            </>
          )}

          {(canGroup || canUngroup) && <div className="my-1 border-t border-slate-100" />}
          {canGroup && <Item icon={Group} label="Group" shortcut="Ctrl+G" onClick={onGroup} />}
          {canUngroup && (
            <Item icon={Ungroup} label="Ungroup" shortcut="Ctrl+Shift+G" onClick={onUngroup} />
          )}

          <div className="my-1 border-t border-slate-100" />
          <Item
            icon={ArrowUpToLine}
            label="Bring to Front"
            onClick={() => onReorder?.('front')}
          />
          <Item
            icon={ArrowUp}
            label="Bring Forward"
            shortcut="Ctrl+]"
            onClick={() => onReorder?.('forward')}
          />
          <Item
            icon={ArrowDown}
            label="Send Backward"
            shortcut="Ctrl+["
            onClick={() => onReorder?.('backward')}
          />
          <Item
            icon={ArrowDownToLine}
            label="Send to Back"
            onClick={() => onReorder?.('back')}
          />

          <div className="my-1 border-t border-slate-100" />
          <Item icon={RotateCcw} label="Reset Transformations" onClick={onResetTransform} />
          <Item
            icon={allLocked ? Unlock : Lock}
            label={allLocked ? 'Unlock' : 'Lock'}
            onClick={() => onToggleLock?.(!allLocked)}
          />
          <Item
            icon={allHidden ? Eye : EyeOff}
            label={allHidden ? 'Show' : 'Hide'}
            onClick={() => onToggleHidden?.(!allHidden)}
          />

          <div className="my-1 border-t border-slate-100" />
          <Item icon={Trash2} label="Delete" shortcut="Del" danger onClick={onDelete} />
        </>
      ) : (
        <>
          <Item
            icon={ClipboardPaste}
            label="Paste Here"
            shortcut="Ctrl+V"
            disabled={!hasClipboardElements}
            onClick={onPaste}
          />
        </>
      )}
    </div>
  );
}
