import { ZoomLevel } from '../types/gantt';

export const PIXELS_PER_DAY: Record<ZoomLevel, number> = {
  day: 40,
  week: 20,
  month: 8,
  quarter: 4,
};

export function dateToPixels(date: Date, startDate: Date, pixelsPerDay: number): number {
  const diffMs = date.getTime() - startDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays * pixelsPerDay;
}

export function pixelsToDate(pixels: number, startDate: Date, pixelsPerDay: number): Date {
  const diffDays = pixels / pixelsPerDay;
  const result = new Date(startDate.getTime() + diffDays * 24 * 60 * 60 * 1000);
  return result;
}

export function formatDate(date: Date, format: string): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthFull = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  return format
    .replace('YYYY', String(year))
    .replace('MMM', monthNames[month - 1])
    .replace('MMMM', monthFull[month - 1])
    .replace('MM', String(month).padStart(2, '0'))
    .replace('DD', String(day).padStart(2, '0'))
    .replace('D', String(day));
}

export function snapToUnit(date: Date, unit: ZoomLevel): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  if (unit === 'day') {
    return d;
  }
  if (unit === 'week') {
    const dayOfWeek = d.getDay(); // 0=Sun
    d.setDate(d.getDate() - dayOfWeek);
    return d;
  }
  if (unit === 'month') {
    d.setDate(1);
    return d;
  }
  if (unit === 'quarter') {
    const month = d.getMonth();
    const quarterStart = Math.floor(month / 3) * 3;
    d.setMonth(quarterStart, 1);
    return d;
  }
  return d;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateString(s: string): Date {
  // Parse YYYY-MM-DD as local time (not UTC)
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Returns an array of "column" dates for the timeline header.
 * For day zoom: every day
 * For week zoom: every Monday (or Sunday)
 * For month zoom: every 1st of month
 * For quarter zoom: every quarter start
 */
export function getTimelineColumns(startDate: Date, endDate: Date, zoom: ZoomLevel): Date[] {
  const cols: Date[] = [];
  let current = snapToUnit(new Date(startDate), zoom);

  while (current <= endDate) {
    cols.push(new Date(current));
    if (zoom === 'day') {
      current = addDays(current, 1);
    } else if (zoom === 'week') {
      current = addDays(current, 7);
    } else if (zoom === 'month') {
      current = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    } else if (zoom === 'quarter') {
      current = new Date(current.getFullYear(), current.getMonth() + 3, 1);
    }
  }
  return cols;
}

export function getColumnWidth(zoom: ZoomLevel): number {
  if (zoom === 'day') return PIXELS_PER_DAY.day;       // 40px per day-column
  if (zoom === 'week') return PIXELS_PER_DAY.week * 7; // 140px per week-column
  if (zoom === 'month') {
    return PIXELS_PER_DAY.month * 30; // ~240px per month-column (approx)
  }
  if (zoom === 'quarter') return PIXELS_PER_DAY.quarter * 91; // ~364px per quarter
  return 40;
}
