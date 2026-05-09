import React, { useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { GanttTask, GanttProject, ViewMode, ZoomLevel } from '../../types/gantt';
import { GanttHeader } from './GanttHeader';
import { GanttRow } from './GanttRow';
import { GanttBar } from './GanttBar';
import {
  parseDateString, addDays, dateToPixels, PIXELS_PER_DAY,
  toDateString, daysInMonth, getTimelineColumns,
} from '../../utils/dates';
import { t } from '../../i18n';

const ROW_HEIGHT = 48;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 5;

interface Props {
  project: GanttProject;
  selectedTaskId: string | null;
  viewMode: ViewMode;
  zoom: ZoomLevel;
  onSelectTask: (id: string | null) => void;
  onUpdateTask: (id: string, partial: Partial<GanttTask>) => void;
  onDeleteTask: (id: string) => void;
  onDuplicateTask: (id: string) => void;
  onMoveTask: (id: string, dir: 'up' | 'down') => void;
  onAddSubtask: (parentId: string) => void;
  collapsedIds: Set<string>;
  ganttRef?: React.RefObject<HTMLDivElement>;
  projectBarStyle: import('../../types/gantt').BarStyle;
  autoMilestone: boolean;
  scrollToTodayTrigger?: number;
}

export const GanttChart: React.FC<Props> = ({
  project, selectedTaskId, viewMode, zoom, onSelectTask, onUpdateTask,
  onDeleteTask, onDuplicateTask, onMoveTask, onAddSubtask,
  collapsedIds, ganttRef, projectBarStyle, autoMilestone, scrollToTodayTrigger,
}) => {
  const [chartZoom, setChartZoom] = useState(1);

  const { timelineStart, timelineEnd } = useMemo(() => {
    const dates: Date[] = [];
    project.tasks.forEach(task => {
      dates.push(parseDateString(task.planned.start), parseDateString(task.planned.end));
      if (task.actual) { dates.push(parseDateString(task.actual.start), parseDateString(task.actual.end)); }
    });
    const today = new Date();
    dates.push(today);
    if (dates.length === 0) return { timelineStart: addDays(today, -30), timelineEnd: addDays(today, 60) };
    const min = new Date(Math.min(...dates.map(d => d.getTime())));
    const max = new Date(Math.max(...dates.map(d => d.getTime())));
    return { timelineStart: addDays(min, -14), timelineEnd: addDays(max, 30) };
  }, [project.tasks]);

  const basePpd = PIXELS_PER_DAY[zoom];
  const ppd = basePpd * chartZoom;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayX = dateToPixels(today, timelineStart, ppd);

  // Scroll to today on mount and when triggered
  useEffect(() => {
    if (!ganttRef?.current) return;
    const container = ganttRef.current;
    const offset = Math.max(0, todayX - container.clientWidth / 2);
    container.scrollTo({ left: offset, behavior: scrollToTodayTrigger === 0 ? 'instant' : 'smooth' });
  }, [scrollToTodayTrigger]);

  // Ctrl+Wheel zoom, centered on cursor position
  useEffect(() => {
    const container = ganttRef?.current;
    if (!container) return;
    const handler = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const cursorX = e.clientX - rect.left + container.scrollLeft;
      setChartZoom(prev => {
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, prev * factor));
        // Adjust scroll so the point under cursor stays fixed
        const ratio = next / prev;
        requestAnimationFrame(() => {
          container.scrollLeft = cursorX * ratio - (e.clientX - rect.left);
        });
        return next;
      });
    };
    container.addEventListener('wheel', handler, { passive: false });
    return () => container.removeEventListener('wheel', handler);
  }, [ganttRef]);

  const totalWidth = useMemo(() => {
    const columns = getTimelineColumns(timelineStart, timelineEnd, zoom);
    let w = 0;
    columns.forEach(col => {
      if (zoom === 'day') w += ppd;
      else if (zoom === 'week') w += ppd * 7;
      else if (zoom === 'month') w += daysInMonth(col.getFullYear(), col.getMonth()) * ppd;
      else if (zoom === 'quarter') {
        let days = 0;
        for (let m = 0; m < 3; m++) days += daysInMonth(col.getFullYear(), col.getMonth() + m);
        w += days * ppd;
      }
    });
    return Math.max(w, 800);
  }, [timelineStart, timelineEnd, zoom, ppd]);

  // Build visible tasks in the same depth-first order as the sidebar renders them
  const visibleTasks = useMemo(() => {
    const result: GanttTask[] = [];
    function walk(parentId?: string) {
      project.tasks
        .filter(t => t.parentId === parentId)
        .forEach(t => {
          result.push(t);
          if (!collapsedIds.has(t.id)) walk(t.id);
        });
    }
    walk(undefined);
    return result;
  }, [project.tasks, collapsedIds]);

  const arrows = useMemo(() => {
    const result: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
    visibleTasks.forEach((task, rowIdx) => {
      task.dependencies.forEach(depId => {
        const depIdx = visibleTasks.findIndex(tk => tk.id === depId);
        if (depIdx === -1) return;
        const depTask = visibleTasks[depIdx];
        const depEnd = parseDateString(viewMode === 'actual' && depTask.actual ? depTask.actual.end : depTask.planned.end);
        const taskStart = parseDateString(viewMode === 'actual' && task.actual ? task.actual.start : task.planned.start);
        result.push({
          x1: dateToPixels(depEnd, timelineStart, ppd),
          y1: depIdx * ROW_HEIGHT + ROW_HEIGHT / 2,
          x2: dateToPixels(taskStart, timelineStart, ppd),
          y2: rowIdx * ROW_HEIGHT + ROW_HEIGHT / 2,
          color: task.color,
        });
      });
    });
    return result;
  }, [visibleTasks, viewMode, timelineStart, ppd]);

  const zoomPct = Math.round(chartZoom * 100);

  return (
    <div
      ref={ganttRef}
      data-gantt-scroll="true"
      className="flex-1 overflow-auto relative"
      style={{ scrollbarWidth: 'thin' }}
    >
      <div style={{ width: totalWidth, position: 'relative' }}>
        <GanttHeader startDate={timelineStart} endDate={timelineEnd} zoom={zoom} ppd={ppd} />
        <div className="relative" style={{ height: visibleTasks.length * ROW_HEIGHT }}>
          {/* Dependency arrows */}
          <svg className="absolute inset-0 pointer-events-none z-10" style={{ width: totalWidth, height: visibleTasks.length * ROW_HEIGHT }}>
            {arrows.map((a, i) => (
              <g key={i}>
                <path
                  d={`M ${a.x1} ${a.y1} C ${a.x1 + 20} ${a.y1}, ${a.x2 - 20} ${a.y2}, ${a.x2} ${a.y2}`}
                  fill="none" stroke={a.color} strokeWidth={1.5} strokeDasharray="4 3" opacity={0.6}
                />
                <polygon
                  points={`${a.x2},${a.y2} ${a.x2 - 7},${a.y2 - 4} ${a.x2 - 7},${a.y2 + 4}`}
                  fill={a.color} opacity={0.6}
                />
              </g>
            ))}
          </svg>

          {/* Today line */}
          {todayX >= 0 && (
            <div
              className="absolute top-0 bottom-0 z-20 pointer-events-none"
              style={{ left: todayX, width: 2, borderLeft: '2px dashed rgb(var(--danger))' }}
            >
              <div
                className="absolute -top-0 -left-[38px] text-[10px] font-bold px-1 rounded whitespace-nowrap"
                style={{ color: 'rgb(var(--danger))', background: 'rgb(var(--bg-card))' }}
              >
                {t.aujourdhui}
              </div>
            </div>
          )}

          {/* Task rows */}
          {visibleTasks.map((task, idx) => (
            <GanttRow
              key={task.id}
              task={task}
              index={idx}
              isSelected={task.id === selectedTaskId}
              startDate={timelineStart}
              endDate={timelineEnd}
              zoom={zoom}
              ppd={ppd}
              onClick={() => onSelectTask(task.id === selectedTaskId ? null : task.id)}
            >
              <GanttBar
                task={task}
                startDate={timelineStart}
                zoom={zoom}
                ppd={ppd}
                viewMode={viewMode}
                projectBarStyle={projectBarStyle}
                autoMilestone={autoMilestone}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
                onDuplicate={onDuplicateTask}
                onMoveUp={id => onMoveTask(id, 'up')}
                onMoveDown={id => onMoveTask(id, 'down')}
                onAddSubtask={onAddSubtask}
                isSelected={task.id === selectedTaskId}
              />
            </GanttRow>
          ))}
        </div>
      </div>

      {/* Zoom badge — shown when zoomed away from 100% */}
      {chartZoom !== 1 && (
        <button
          onClick={() => setChartZoom(1)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-lg transition-all hover:scale-105"
          style={{
            background: 'rgb(var(--primary))',
            color: '#fff',
          }}
          title="Réinitialiser le zoom (100%)"
        >
          <span>{zoomPct}%</span>
          <span className="opacity-70 text-[10px]">↺</span>
        </button>
      )}
    </div>
  );
};
