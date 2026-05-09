import React, { useRef, useCallback } from 'react';
import { GanttTask, ViewMode, ZoomLevel, BarStyle } from '../../types/gantt';
import { colorWithAlpha, darkenColor, lightenColor, hexToRgb } from '../../utils/colors';
import {
  dateToPixels, snapToUnit, PIXELS_PER_DAY, parseDateString, toDateString,
} from '../../utils/dates';

const ROW_H        = 48;
const BAR_H        = 20;
const HANDLE_W     = 7;
const DIAMOND_HALF = 13;  // half-diagonal of milestone diamond

interface Props {
  task: GanttTask;
  startDate: Date;
  zoom: ZoomLevel;
  ppd: number;
  viewMode: ViewMode;
  projectBarStyle: BarStyle;
  autoMilestone: boolean;
  onUpdate: (id: string, partial: Partial<GanttTask>) => void;
  isSelected: boolean;
}

interface BarSlot {
  dateStart: string;
  dateEnd: string;
  topOffset: number;   // px from top of row
  opacity: number;
  isActual: boolean;
}

// ── Style helpers ────────────────────────────────────────────────────────────
function getBorderRadius(style: BarStyle): string {
  if (style === 'flat')    return '0';
  if (style === 'pill')    return `${BAR_H / 2}px`;
  return '5px'; // rounded, gradient, outline, striped, glossy, neon
}

function getBackground(style: BarStyle, color: string, isActual: boolean): string {
  const [r, g, b] = (() => { const rgb = hexToRgb(color); return rgb ? [rgb.r, rgb.g, rgb.b] : [128, 128, 128]; })();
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
    case 'glossy':
    case 'neon':
    case 'rounded':
    case 'flat':
    case 'pill':
    default:
      return color;
  }
}

function getBoxShadow(style: BarStyle, color: string, isSelected: boolean): string {
  const [r, g, b] = (() => { const rgb = hexToRgb(color); return rgb ? [rgb.r, rgb.g, rgb.b] : [128, 128, 128]; })();
  const sel = isSelected ? `, 0 0 0 2px rgba(${r},${g},${b},0.6)` : '';

  if (style === 'neon') {
    return `0 0 8px rgba(${r},${g},${b},0.7), 0 0 18px rgba(${r},${g},${b},0.35)${sel}`;
  }
  if (style === 'outline') {
    return isSelected ? `0 0 0 2px rgba(${r},${g},${b},0.6)` : 'none';
  }
  return isSelected ? `0 0 0 2px rgba(${r},${g},${b},0.6)` : '0 1px 3px rgba(0,0,0,0.25)';
}

function getBorder(style: BarStyle, color: string): string {
  if (style === 'outline') return `2px solid ${color}`;
  if (style === 'neon')    return `1px solid ${lightenColor(color, 0.3)}`;
  return `1px solid ${colorWithAlpha(color, 0.4)}`;
}

// Progress fill inside the bar
function ProgressFill({ style, color, progress, barWidth }: {
  style: BarStyle; color: string; progress: number; barWidth: number;
}) {
  if (progress <= 0) return null;
  if (style === 'outline' || style === 'striped') return null; // handled differently

  const w = `${progress}%`;
  const radius = getBorderRadius(style);

  if (style === 'gradient') {
    return (
      <div style={{
        position: 'absolute', inset: 0,
        width: w, borderRadius: radius,
        background: `linear-gradient(90deg, ${darkenColor(lightenColor(color, 0.28), 0.2)} 0%, ${darkenColor(color, 0.18)} 100%)`,
      }} />
    );
  }

  return (
    <div style={{
      position: 'absolute', top: 0, left: 0, bottom: 0,
      width: w,
      background: darkenColor(color, 0.22),
      borderRadius: `${radius} 0 0 ${radius}`,
    }} />
  );
}

// Glossy shine overlay
function GlossyOverlay() {
  return (
    <div style={{
      position: 'absolute', top: 0, left: 0, right: 0,
      height: '55%',
      background: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)',
      borderRadius: 'inherit',
      pointerEvents: 'none',
    }} />
  );
}

// Outline progress tick marks
function OutlineProgress({ progress, color }: { progress: number; color: string }) {
  if (progress <= 0) return null;
  return (
    <div style={{
      position: 'absolute', top: 2, left: 2, bottom: 2,
      width: `calc(${progress}% - 4px)`,
      background: colorWithAlpha(color, 0.25),
      borderRadius: 3,
    }} />
  );
}

// ── Diamond / Milestone ──────────────────────────────────────────────────────
interface DiamondProps {
  color: string;
  centerX: number;
  centerY: number;
  opacity: number;
  isSelected: boolean;
  outline?: boolean; // planned bar in comparison mode
  label?: string;
  onMouseDown: (e: React.MouseEvent) => void;
}

const Diamond: React.FC<DiamondProps> = ({ color, centerX, centerY, opacity, isSelected, outline, label, onMouseDown }) => {
  const [r, g, b] = (() => { const rgb = hexToRgb(color); return rgb ? [rgb.r, rgb.g, rgb.b] : [128, 128, 128]; })();
  const size = DIAMOND_HALF;

  return (
    <g style={{ cursor: 'grab' }} onMouseDown={onMouseDown}>
      {/* Outer glow when selected */}
      {isSelected && (
        <rect
          x={centerX - size - 3} y={centerY - size - 3}
          width={(size + 3) * 2} height={(size + 3) * 2}
          transform={`rotate(45 ${centerX} ${centerY})`}
          fill="none"
          stroke={color} strokeWidth={2}
          rx={3} opacity={0.5}
        />
      )}
      {/* Main diamond */}
      <rect
        x={centerX - size} y={centerY - size}
        width={size * 2} height={size * 2}
        transform={`rotate(45 ${centerX} ${centerY})`}
        fill={outline ? 'transparent' : color}
        stroke={color} strokeWidth={outline ? 2 : 1}
        rx={3}
        opacity={opacity}
      />
      {/* Shine for non-outline */}
      {!outline && (
        <rect
          x={centerX - size + 3} y={centerY - size + 3}
          width={(size - 3) * 2} height={size - 6}
          transform={`rotate(45 ${centerX} ${centerY})`}
          fill={`rgba(255,255,255,0.22)`}
          rx={2}
          opacity={opacity}
        />
      )}
      {/* Label */}
      {label && (
        <text
          x={centerX + size + 6}
          y={centerY + 4}
          fill={color}
          fontSize={10}
          fontWeight={600}
          fontFamily="system-ui, -apple-system, sans-serif"
          opacity={opacity}
        >
          {label}
        </text>
      )}
    </g>
  );
};

// ── Main component ───────────────────────────────────────────────────────────
export const GanttBar: React.FC<Props> = ({
  task, startDate, zoom, ppd, viewMode, projectBarStyle, autoMilestone, onUpdate, isSelected,
}) => {
  const dragRef = useRef<{
    type: 'move' | 'resize-left' | 'resize-right';
    startX: number;
    originalStart: Date;
    originalEnd: Date;
    isActual: boolean;
    isMilestone: boolean;
  } | null>(null);

  // Resolve effective bar style (per-task overrides project)
  const effectiveStyle: BarStyle = task.barStyle ?? projectBarStyle;

  // Detect milestone
  const isOneDayPlanned = task.planned.start === task.planned.end;
  const isOneDayActual  = task.actual ? task.actual.start === task.actual.end : false;
  const showAsMilestone = task.isMilestone || (autoMilestone && isOneDayPlanned);

  // Build bar slots
  const bars: BarSlot[] = [];
  if (viewMode === 'planned' || viewMode === 'comparison') {
    bars.push({
      dateStart: task.planned.start,
      dateEnd:   task.planned.end,
      topOffset: viewMode === 'comparison'
        ? ROW_H / 2 - BAR_H - 2
        : ROW_H / 2 - BAR_H / 2,
      opacity: viewMode === 'comparison' ? 0.52 : 1,
      isActual: false,
    });
  }
  if ((viewMode === 'actual' || viewMode === 'comparison') && task.actual) {
    bars.push({
      dateStart: task.actual.start,
      dateEnd:   task.actual.end,
      topOffset: viewMode === 'comparison'
        ? ROW_H / 2 + 2
        : ROW_H / 2 - BAR_H / 2,
      opacity: 1,
      isActual: true,
    });
  }

  // Drag handler
  const handleMouseDown = useCallback((
    e: React.MouseEvent,
    type: 'move' | 'resize-left' | 'resize-right',
    isActual: boolean,
    dateStart: string,
    dateEnd: string,
    isMilestoneSlot: boolean,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = {
      type,
      startX: e.clientX,
      originalStart: parseDateString(dateStart),
      originalEnd:   parseDateString(dateEnd),
      isActual,
      isMilestone: isMilestoneSlot,
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const daysDelta = dx / ppd;
      const { originalStart, originalEnd, isActual: isAct, isMilestone: isMs } = dragRef.current;

      let newStart = new Date(originalStart);
      let newEnd   = new Date(originalEnd);

      if (type === 'move') {
        newStart = snapToUnit(new Date(originalStart.getTime() + daysDelta * 86400000), zoom);
        if (isMs) {
          newEnd = new Date(newStart); // milestone stays 1 day
        } else {
          const dur = originalEnd.getTime() - originalStart.getTime();
          newEnd = new Date(newStart.getTime() + dur);
        }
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

    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [ppd, zoom, task.id, onUpdate]);

  // ── Milestone rendering (SVG overlay) ──────────────────────────────────
  if (showAsMilestone) {
    const milestoneSlots = bars.filter(b =>
      b.isActual ? isOneDayActual : isOneDayPlanned || task.isMilestone
    );

    return (
      <svg
        className="absolute inset-0 overflow-visible pointer-events-none"
        style={{ width: '100%', height: ROW_H }}
      >
        {bars.map((bar, i) => {
          const sd = parseDateString(bar.dateStart);
          const cx = dateToPixels(sd, startDate, ppd) + ppd / 2;
          const cy = bar.topOffset + BAR_H / 2;
          const isOutline = viewMode === 'comparison' && !bar.isActual;
          const showLabel = !bar.isActual || viewMode !== 'comparison';

          return (
            <Diamond
              key={i}
              color={task.color}
              centerX={cx}
              centerY={cy}
              opacity={bar.opacity}
              isSelected={isSelected}
              outline={isOutline}
              label={showLabel ? task.name : undefined}
              onMouseDown={(e) => handleMouseDown(e, 'move', bar.isActual, bar.dateStart, bar.dateEnd, true)}
            />
          );
        })}
      </svg>
    );
  }

  // ── Normal bar rendering ───────────────────────────────────────────────
  return (
    <>
      {bars.map((bar, idx) => {
        const start = parseDateString(bar.dateStart);
        const end   = parseDateString(bar.dateEnd);
        const left  = dateToPixels(start, startDate, ppd);
        const right = dateToPixels(end, startDate, ppd);
        const width = Math.max(right - left, ppd * 0.8);

        const style = effectiveStyle;
        const bg    = getBackground(style, task.color, bar.isActual);
        const br    = getBorderRadius(style);
        const bs    = getBoxShadow(style, task.color, isSelected);
        const brd   = getBorder(style, task.color);

        return (
          <div
            key={idx}
            className="absolute select-none"
            style={{
              left,
              top: bar.topOffset,
              width,
              height: BAR_H,
              opacity: bar.opacity,
              borderRadius: br,
              background: bg,
              border: brd,
              boxShadow: bs,
              cursor: 'grab',
              pointerEvents: 'all',
              overflow: 'hidden',
              transition: 'box-shadow 120ms',
            }}
            onMouseDown={e => handleMouseDown(e, 'move', bar.isActual, bar.dateStart, bar.dateEnd, false)}
          >
            {/* Progress fill */}
            <ProgressFill style={style} color={task.color} progress={task.progress} barWidth={width} />

            {/* Outline progress */}
            {style === 'outline' && <OutlineProgress progress={task.progress} color={task.color} />}

            {/* Glossy shine */}
            {style === 'glossy' && <GlossyOverlay />}

            {/* Label */}
            <div
              className="absolute inset-0 flex items-center px-2 text-[10px] font-semibold truncate"
              style={{
                color: style === 'outline' ? task.color : '#fff',
                textShadow: style === 'outline' ? 'none' : '0 1px 2px rgba(0,0,0,0.55)',
                zIndex: 2,
                pointerEvents: 'none',
              }}
            >
              {task.name}{task.progress > 0 ? ` ${task.progress}%` : ''}
            </div>

            {/* Resize: left */}
            <div
              className="absolute left-0 top-0 h-full z-10 flex items-center justify-center"
              style={{ width: HANDLE_W, cursor: 'ew-resize', background: 'rgba(0,0,0,0.18)' }}
              onMouseDown={e => handleMouseDown(e, 'resize-left', bar.isActual, bar.dateStart, bar.dateEnd, false)}
            >
              <div style={{ width: 1, height: '50%', background: 'rgba(255,255,255,0.4)' }} />
            </div>

            {/* Resize: right */}
            <div
              className="absolute right-0 top-0 h-full z-10 flex items-center justify-center"
              style={{ width: HANDLE_W, cursor: 'ew-resize', background: 'rgba(0,0,0,0.18)' }}
              onMouseDown={e => handleMouseDown(e, 'resize-right', bar.isActual, bar.dateStart, bar.dateEnd, false)}
            >
              <div style={{ width: 1, height: '50%', background: 'rgba(255,255,255,0.4)' }} />
            </div>
          </div>
        );
      })}
    </>
  );
};
