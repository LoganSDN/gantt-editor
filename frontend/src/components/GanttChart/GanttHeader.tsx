import React from 'react';
import { ZoomLevel } from '../../types/gantt';
import { getTimelineColumns, PIXELS_PER_DAY, daysInMonth } from '../../utils/dates';
import { t } from '../../i18n';

interface Props {
  startDate: Date;
  endDate: Date;
  zoom: ZoomLevel;
  ppd: number;
}

function getLabel(col: Date, zoom: ZoomLevel): string {
  if (zoom === 'day') return String(col.getDate());
  if (zoom === 'week') {
    const start = new Date(col.getFullYear(), 0, 1);
    const weekNum = Math.ceil(((col.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
    return `S${weekNum}`;
  }
  if (zoom === 'month') return t.moisCourts[col.getMonth()];
  if (zoom === 'quarter') {
    const q = Math.floor(col.getMonth() / 3) + 1;
    return `T${q} ${col.getFullYear()}`;
  }
  return '';
}

function getColWidth(col: Date, zoom: ZoomLevel, ppd: number): number {
  if (zoom === 'day') return ppd;
  if (zoom === 'week') return ppd * 7;
  if (zoom === 'month') return daysInMonth(col.getFullYear(), col.getMonth()) * ppd;
  if (zoom === 'quarter') {
    let days = 0;
    for (let m = 0; m < 3; m++) days += daysInMonth(col.getFullYear(), col.getMonth() + m);
    return days * ppd;
  }
  return ppd;
}

export const GanttHeader: React.FC<Props> = ({ startDate, endDate, zoom, ppd }) => {
  const columns = getTimelineColumns(startDate, endDate, zoom);

  // Top row groupings
  const topHeaders: { label: string; width: number }[] = [];
  if (zoom === 'day' || zoom === 'week') {
    let curMonth = -1, curYear = -1, acc = 0;
    columns.forEach(col => {
      const w = getColWidth(col, zoom, ppd);
      if (col.getMonth() !== curMonth || col.getFullYear() !== curYear) {
        if (acc > 0) topHeaders.push({ label: `${t.moisComplets[curMonth]} ${curYear}`, width: acc });
        curMonth = col.getMonth(); curYear = col.getFullYear(); acc = w;
      } else { acc += w; }
    });
    if (acc > 0) topHeaders.push({ label: `${t.moisComplets[curMonth]} ${curYear}`, width: acc });
  } else if (zoom === 'month') {
    let curYear = -1, acc = 0;
    columns.forEach(col => {
      const w = getColWidth(col, zoom, ppd);
      if (col.getFullYear() !== curYear) {
        if (acc > 0) topHeaders.push({ label: String(curYear), width: acc });
        curYear = col.getFullYear(); acc = w;
      } else { acc += w; }
    });
    if (acc > 0) topHeaders.push({ label: String(curYear), width: acc });
  } else {
    let curYear = -1, acc = 0;
    columns.forEach(col => {
      const w = getColWidth(col, zoom, ppd);
      if (col.getFullYear() !== curYear) {
        if (acc > 0) topHeaders.push({ label: String(curYear), width: acc });
        curYear = col.getFullYear(); acc = w;
      } else { acc += w; }
    });
    if (acc > 0) topHeaders.push({ label: String(curYear), width: acc });
  }

  return (
    <div
      className="sticky top-0 z-20 select-none"
      style={{ background: 'rgb(var(--bg-card))', borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
    >
      {/* Top row */}
      <div className="flex h-8" style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}>
        {topHeaders.map((h, i) => (
          <div
            key={i}
            className="flex-shrink-0 flex items-center px-2 text-xs font-semibold overflow-hidden"
            style={{ width: h.width, color: 'rgb(var(--fg) / 0.7)', borderRight: '1px solid rgb(var(--line) / 0.1)' }}
          >
            <span className="truncate">{h.label}</span>
          </div>
        ))}
      </div>
      {/* Bottom row */}
      <div className="flex h-7">
        {columns.map((col, i) => {
          const w = getColWidth(col, zoom, ppd);
          const label = getLabel(col, zoom);
          const isWeekend = zoom === 'day' && (col.getDay() === 0 || col.getDay() === 6);
          return (
            <div
              key={i}
              className="flex-shrink-0 flex items-center justify-center text-xs overflow-hidden"
              style={{
                width: w,
                color: isWeekend ? 'rgb(var(--fg) / 0.3)' : 'rgb(var(--fg) / 0.5)',
                borderRight: '1px solid rgb(var(--line) / 0.1)',
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
};
