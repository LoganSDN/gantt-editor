import React, { useRef, useCallback, useState } from 'react';
import { Copy, Trash2, PenLine, ArrowUp, ArrowDown, Plus } from 'lucide-react';
import { GanttTask, ViewMode, ZoomLevel, BarStyle } from '../../types/gantt';
import { colorWithAlpha, darkenColor, lightenColor, hexToRgb } from '../../utils/colors';
import { dateToPixels, snapToUnit, parseDateString, toDateString } from '../../utils/dates';
import { ContextMenu, ContextMenuItem } from '../ContextMenu';

const ROW_H        = 48;
const BAR_H        = 20;
const HANDLE_W     = 7;
const DIAMOND_HALF = 13;

interface Props {
  task: GanttTask;
  startDate: Date;
  zoom: ZoomLevel;
  ppd: number;
  viewMode: ViewMode;
  projectBarStyle: BarStyle;
  autoMilestone: boolean;
  onUpdate: (id: string, partial: Partial<GanttTask>) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  onAddSubtask: (parentId: string) => void;
  isSelected: boolean;
}

interface BarSlot {
  dateStart: string;
  dateEnd: string;
  topOffset: number;
  opacity: number;
  isActual: boolean;
}

// ── Style helpers ─────────────────────────────────────────────────────────────

function getBorderRadius(style: BarStyle): string {
  if (style === 'flat')      return '0';
  if (style === 'pill')      return `${BAR_H / 2}px`;
  if (style === 'sketchy')   return '4px 3px 5px 3px / 3px 5px 3px 4px';
  if (style === 'shadow3d')  return '3px';
  return '5px';
}

function getBackground(style: BarStyle, color: string): string {
  const rgb = hexToRgb(color);
  const [r, g, b] = rgb ? [rgb.r, rgb.g, rgb.b] : [128, 128, 128];
  const lighter = lightenColor(color, 0.28);

  switch (style) {
    case 'gradient':
      return `linear-gradient(90deg, ${lighter} 0%, ${color} 100%)`;
    case 'striped': {
      const a  = `rgba(${r},${g},${b},0.85)`;
      const a2 = `rgba(${r},${g},${b},0.45)`;
      return `repeating-linear-gradient(45deg, ${a} 0px, ${a} 5px, ${a2} 5px, ${a2} 10px)`;
    }
    case 'outline':
      return 'transparent';
    case 'shadow3d':
      return `linear-gradient(to bottom, ${lightenColor(color, 0.3)} 0%, ${color} 45%, ${darkenColor(color, 0.2)} 100%)`;
    case 'sketchy':
    case 'glossy':
    case 'neon':
    default:
      return color;
  }
}

function getBoxShadow(style: BarStyle, color: string, isSelected: boolean): string {
  const rgb = hexToRgb(color);
  const [r, g, b] = rgb ? [rgb.r, rgb.g, rgb.b] : [128, 128, 128];
  const sel = isSelected ? `, 0 0 0 2px rgba(${r},${g},${b},0.6)` : '';

  switch (style) {
    case 'neon':
      return `0 0 8px rgba(${r},${g},${b},0.7), 0 0 18px rgba(${r},${g},${b},0.35)${sel}`;
    case 'outline':
      return isSelected ? `0 0 0 2px rgba(${r},${g},${b},0.6)` : 'none';
    case 'shadow3d': {
      const dark = darkenColor(color, 0.45);
      return `3px 3px 0 ${dark}, inset 0 1px 0 rgba(255,255,255,0.25)${sel}`;
    }
    case 'sketchy':
      return `2px 2px 0 ${darkenColor(color, 0.35)}, -1px -1px 0 rgba(0,0,0,0.08)${sel}`;
    default:
      return isSelected ? `0 0 0 2px rgba(${r},${g},${b},0.6)` : '0 1px 3px rgba(0,0,0,0.25)';
  }
}

function getBorder(style: BarStyle, color: string): string {
  if (style === 'outline')   return `2px solid ${color}`;
  if (style === 'neon')      return `1px solid ${lightenColor(color, 0.3)}`;
  if (style === 'sketchy')   return `2px solid ${darkenColor(color, 0.3)}`;
  if (style === 'shadow3d')  return `1px solid ${darkenColor(color, 0.4)}`;
  return `1px solid ${colorWithAlpha(color, 0.4)}`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ProgressFill({ style, color, progress }: { style: BarStyle; color: string; progress: number }) {
  if (progress <= 0 || style === 'outline' || style === 'striped') return null;
  const radius = getBorderRadius(style);
  if (style === 'gradient') {
    return <div style={{ position: 'absolute', inset: 0, width: `${progress}%`, borderRadius: radius,
      background: `linear-gradient(90deg, ${darkenColor(lightenColor(color, 0.28), 0.2)}, ${darkenColor(color, 0.18)})` }} />;
  }
  return <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${progress}%`,
    background: darkenColor(color, 0.22), borderRadius: `${radius} 0 0 ${radius}` }} />;
}

function GlossyOverlay() {
  return <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%',
    background: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, transparent 100%)',
    borderRadius: 'inherit', pointerEvents: 'none' }} />;
}

function OutlineProgress({ progress, color }: { progress: number; color: string }) {
  if (progress <= 0) return null;
  return <div style={{ position: 'absolute', top: 2, left: 2, bottom: 2,
    width: `calc(${progress}% - 4px)`, background: colorWithAlpha(color, 0.25), borderRadius: 3 }} />;
}

// ── Inline rename input ───────────────────────────────────────────────────────

function RenameInput({ name, onCommit, onCancel, style }: {
  name: string; onCommit: (v: string) => void; onCancel: () => void; style: React.CSSProperties;
}) {
  const [val, setVal] = useState(name);
  return (
    <input
      autoFocus
      value={val}
      onChange={e => setVal(e.target.value)}
      onBlur={() => onCommit(val)}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); onCommit(val); }
        if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      }}
      onClick={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      className="absolute inset-0 w-full px-2 text-[10px] font-semibold outline-none rounded"
      style={{ ...style, zIndex: 20 }}
    />
  );
}

// ── Diamond / Milestone ───────────────────────────────────────────────────────

interface DiamondProps {
  color: string; centerX: number; centerY: number; opacity: number;
  isSelected: boolean; outline?: boolean; label?: string;
  onMouseDown: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}
const Diamond: React.FC<DiamondProps> = ({ color, centerX, centerY, opacity, isSelected, outline, label, onMouseDown, onDoubleClick, onContextMenu }) => {
  const h = DIAMOND_HALF;
  const selColor = isSelected ? color : 'none';
  return (
    <g style={{ cursor: 'grab' }} onMouseDown={onMouseDown} onDoubleClick={onDoubleClick} onContextMenu={onContextMenu}>
      <polygon points={`${centerX},${centerY - h} ${centerX + h},${centerY} ${centerX},${centerY + h} ${centerX - h},${centerY}`}
        fill={outline ? 'none' : color} stroke={color} strokeWidth={outline ? 2 : 1}
        opacity={opacity} />
      {isSelected && <polygon points={`${centerX},${centerY - h - 3} ${centerX + h + 3},${centerY} ${centerX},${centerY + h + 3} ${centerX - h - 3},${centerY}`}
        fill="none" stroke={selColor} strokeWidth={2} opacity={0.6} />}
      {!outline && (
        <polygon points={`${centerX},${centerY - h + 3} ${centerX + h - 3},${centerY} ${centerX - 4},${centerY - 4}`}
          fill="rgba(255,255,255,0.25)" />
      )}
      {label && (
        <text x={centerX + h + 6} y={centerY + 4} fontSize={10} fontWeight={600}
          fill={color} style={{ userSelect: 'none', pointerEvents: 'none' }}>
          {label}
        </text>
      )}
    </g>
  );
};

// ── Main component ────────────────────────────────────────────────────────────

export const GanttBar: React.FC<Props> = ({
  task, startDate, zoom, ppd, viewMode, projectBarStyle, autoMilestone,
  onUpdate, onDelete, onDuplicate, onMoveUp, onMoveDown, onAddSubtask, isSelected,
}) => {
  const dragRef = useRef<{
    type: 'move' | 'resize-left' | 'resize-right';
    startX: number;
    originalStart: Date;
    originalEnd: Date;
    isActual: boolean;
    isMilestone: boolean;
  } | null>(null);

  const [renaming, setRenaming] = useState<{ isActual: boolean } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);

  const effectiveStyle: BarStyle = task.barStyle ?? projectBarStyle;
  const isOneDayPlanned = task.planned.start === task.planned.end;
  const isOneDayActual  = task.actual ? task.actual.start === task.actual.end : false;
  const showAsMilestone = task.isMilestone || (autoMilestone && isOneDayPlanned);

  const bars: BarSlot[] = [];
  if (viewMode === 'planned' || viewMode === 'comparison') {
    bars.push({ dateStart: task.planned.start, dateEnd: task.planned.end,
      topOffset: viewMode === 'comparison' ? ROW_H / 2 - BAR_H - 2 : ROW_H / 2 - BAR_H / 2,
      opacity: viewMode === 'comparison' ? 0.52 : 1, isActual: false });
  }
  if ((viewMode === 'actual' || viewMode === 'comparison') && task.actual) {
    bars.push({ dateStart: task.actual.start, dateEnd: task.actual.end,
      topOffset: viewMode === 'comparison' ? ROW_H / 2 + 2 : ROW_H / 2 - BAR_H / 2,
      opacity: 1, isActual: true });
  }

  const handleMouseDown = useCallback((
    e: React.MouseEvent, type: 'move' | 'resize-left' | 'resize-right',
    isActual: boolean, dateStart: string, dateEnd: string, isMilestoneSlot: boolean,
  ) => {
    e.stopPropagation(); e.preventDefault();
    dragRef.current = { type, startX: e.clientX, originalStart: parseDateString(dateStart),
      originalEnd: parseDateString(dateEnd), isActual, isMilestone: isMilestoneSlot };

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const daysDelta = dx / ppd;
      const { originalStart, originalEnd, isActual: isAct, isMilestone: isMs } = dragRef.current;
      let newStart = new Date(originalStart), newEnd = new Date(originalEnd);
      if (type === 'move') {
        newStart = snapToUnit(new Date(originalStart.getTime() + daysDelta * 86400000), zoom);
        newEnd = isMs ? new Date(newStart) : new Date(newStart.getTime() + (originalEnd.getTime() - originalStart.getTime()));
      } else if (type === 'resize-left') {
        newStart = snapToUnit(new Date(originalStart.getTime() + daysDelta * 86400000), zoom);
        if (newStart >= originalEnd) newStart = new Date(originalEnd.getTime() - 86400000);
      } else if (type === 'resize-right') {
        newEnd = snapToUnit(new Date(originalEnd.getTime() + daysDelta * 86400000), zoom);
        if (newEnd <= originalStart) newEnd = new Date(originalStart.getTime() + 86400000);
      }
      const update = isAct
        ? { actual: { start: toDateString(newStart), end: toDateString(newEnd) } }
        : { planned: { start: toDateString(newStart), end: toDateString(newEnd) } };
      onUpdate(task.id, update);
    };
    const onUp = () => { dragRef.current = null; window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [ppd, zoom, task.id, onUpdate]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const handleDoubleClick = useCallback((e: React.MouseEvent, isActual: boolean) => {
    e.preventDefault(); e.stopPropagation();
    setRenaming({ isActual });
  }, []);

  const commitRename = useCallback((val: string) => {
    if (val.trim()) onUpdate(task.id, { name: val.trim() });
    setRenaming(null);
  }, [task.id, onUpdate]);

  const ctxItems: ContextMenuItem[] = [
    { icon: <PenLine className="w-3.5 h-3.5" />, label: 'Renommer', action: () => setRenaming({ isActual: false }) },
    { icon: <Copy className="w-3.5 h-3.5" />, label: 'Dupliquer', action: () => onDuplicate(task.id) },
    { icon: <Plus className="w-3.5 h-3.5" />, label: 'Ajouter une sous-tâche', action: () => onAddSubtask(task.id) },
    { icon: <ArrowUp className="w-3.5 h-3.5" />, label: 'Monter', action: () => onMoveUp(task.id), divider: true },
    { icon: <ArrowDown className="w-3.5 h-3.5" />, label: 'Descendre', action: () => onMoveDown(task.id) },
    { icon: <Trash2 className="w-3.5 h-3.5" />, label: 'Supprimer', action: () => onDelete(task.id), danger: true, divider: true },
  ];

  // ── Milestone rendering ───────────────────────────────────────────────────
  if (showAsMilestone) {
    return (
      <>
        <svg className="absolute inset-0 overflow-visible pointer-events-none" style={{ width: '100%', height: ROW_H }}>
          {bars.map((bar, i) => {
            const sd = parseDateString(bar.dateStart);
            const cx = dateToPixels(sd, startDate, ppd) + ppd / 2;
            const cy = bar.topOffset + BAR_H / 2;
            const isOutline = viewMode === 'comparison' && !bar.isActual;
            const showLabel = !bar.isActual || viewMode !== 'comparison';
            return (
              <Diamond key={i} color={task.color} centerX={cx} centerY={cy} opacity={bar.opacity}
                isSelected={isSelected} outline={isOutline} label={showLabel ? task.name : undefined}
                onMouseDown={e => handleMouseDown(e, 'move', bar.isActual, bar.dateStart, bar.dateEnd, true)}
                onDoubleClick={e => handleDoubleClick(e, bar.isActual)}
                onContextMenu={handleContextMenu}
              />
            );
          })}
        </svg>
        {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxItems} onClose={() => setCtxMenu(null)} />}
      </>
    );
  }

  // ── Normal bar rendering ──────────────────────────────────────────────────
  return (
    <>
      {bars.map((bar, idx) => {
        const start = parseDateString(bar.dateStart);
        const end   = parseDateString(bar.dateEnd);
        const left  = dateToPixels(start, startDate, ppd);
        const right = dateToPixels(end, startDate, ppd);
        const width = Math.max(right - left, ppd * 0.8);
        const isRenaming = renaming?.isActual === bar.isActual;

        const bg  = getBackground(effectiveStyle, task.color);
        const br  = getBorderRadius(effectiveStyle);
        const bs  = getBoxShadow(effectiveStyle, task.color, isSelected);
        const brd = getBorder(effectiveStyle, task.color);

        return (
          <div
            key={idx}
            className="absolute select-none"
            style={{
              left, top: bar.topOffset, width, height: BAR_H, opacity: bar.opacity,
              borderRadius: br, background: bg, border: brd, boxShadow: bs,
              cursor: 'grab', pointerEvents: 'all', overflow: 'hidden', transition: 'box-shadow 120ms',
            }}
            onMouseDown={e => handleMouseDown(e, 'move', bar.isActual, bar.dateStart, bar.dateEnd, false)}
            onDoubleClick={e => handleDoubleClick(e, bar.isActual)}
            onContextMenu={handleContextMenu}
          >
            <ProgressFill style={effectiveStyle} color={task.color} progress={task.progress} />
            {effectiveStyle === 'outline' && <OutlineProgress progress={task.progress} color={task.color} />}
            {effectiveStyle === 'glossy' && <GlossyOverlay />}

            {/* Label or rename input */}
            {isRenaming ? (
              <RenameInput
                name={task.name}
                onCommit={commitRename}
                onCancel={() => setRenaming(null)}
                style={{
                  background: 'rgba(0,0,0,0.6)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: br,
                }}
              />
            ) : (
              <div className="absolute inset-0 flex items-center px-2 text-[10px] font-semibold truncate"
                style={{ color: effectiveStyle === 'outline' ? task.color : '#fff',
                  textShadow: effectiveStyle === 'outline' ? 'none' : '0 1px 2px rgba(0,0,0,0.55)',
                  zIndex: 2, pointerEvents: 'none' }}>
                {task.name}{task.progress > 0 ? ` ${task.progress}%` : ''}
              </div>
            )}

            {/* Resize handles */}
            {!isRenaming && (
              <>
                <div className="absolute left-0 top-0 h-full z-10 flex items-center justify-center"
                  style={{ width: HANDLE_W, cursor: 'ew-resize', background: 'rgba(0,0,0,0.18)' }}
                  onMouseDown={e => handleMouseDown(e, 'resize-left', bar.isActual, bar.dateStart, bar.dateEnd, false)}>
                  <div style={{ width: 1, height: '50%', background: 'rgba(255,255,255,0.4)' }} />
                </div>
                <div className="absolute right-0 top-0 h-full z-10 flex items-center justify-center"
                  style={{ width: HANDLE_W, cursor: 'ew-resize', background: 'rgba(0,0,0,0.18)' }}
                  onMouseDown={e => handleMouseDown(e, 'resize-right', bar.isActual, bar.dateStart, bar.dateEnd, false)}>
                  <div style={{ width: 1, height: '50%', background: 'rgba(255,255,255,0.4)' }} />
                </div>
              </>
            )}
          </div>
        );
      })}
      {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxItems} onClose={() => setCtxMenu(null)} />}
    </>
  );
};
