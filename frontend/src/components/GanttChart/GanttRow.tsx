import React, { useState } from 'react';
import { GanttTask, ZoomLevel } from '../../types/gantt';
import { getTimelineColumns, PIXELS_PER_DAY, daysInMonth } from '../../utils/dates';

interface Props {
  task: GanttTask;
  index: number;
  isSelected: boolean;
  startDate: Date;
  endDate: Date;
  zoom: ZoomLevel;
  ppd: number;
  onClick: () => void;
  children?: React.ReactNode;
}

export const GanttRow: React.FC<Props> = ({
  task, index, isSelected, startDate, endDate, zoom, ppd, onClick, children,
}) => {
  const [hovered, setHovered] = useState(false);
  const columns = getTimelineColumns(startDate, endDate, zoom);

  const colWidth = (col: Date): number => {
    if (zoom === 'day') return ppd;
    if (zoom === 'week') return ppd * 7;
    if (zoom === 'month') return daysInMonth(col.getFullYear(), col.getMonth()) * ppd;
    if (zoom === 'quarter') {
      let days = 0;
      for (let m = 0; m < 3; m++) days += daysInMonth(col.getFullYear(), col.getMonth() + m);
      return days * ppd;
    }
    return ppd;
  };

  let bg = 'transparent';
  if (isSelected) bg = 'rgb(var(--primary) / 0.08)';
  else if (hovered) bg = 'rgb(var(--fg) / 0.04)';
  else if (index % 2 !== 0) bg = 'rgb(var(--fg) / 0.02)';

  return (
    <div
      className="relative flex cursor-pointer"
      style={{ height: 48, background: bg, transition: 'background 120ms' }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {columns.map((col, i) => {
        const w = colWidth(col);
        const isWeekend = zoom === 'day' && (col.getDay() === 0 || col.getDay() === 6);
        return (
          <div
            key={i}
            className="flex-shrink-0 h-full"
            style={{
              width: w,
              borderRight: '1px solid rgb(var(--line) / 0.06)',
              background: isWeekend ? 'rgb(var(--fg) / 0.015)' : undefined,
            }}
          />
        );
      })}
      <div className="absolute inset-0 pointer-events-none">{children}</div>
    </div>
  );
};
