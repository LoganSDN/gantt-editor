import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';

interface Props {
  start: string;   // YYYY-MM-DD
  end: string;
  onChange: (start: string, end: string) => void;
  label?: string;
}

const DAYS_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function pad(n: number) { return String(n).padStart(2, '0'); }
function toYMD(y: number, m: number, d: number) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function fmt(s: string) {
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}
function daysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate(); }
function firstDayOfWeek(y: number, m: number) { return (new Date(y, m, 1).getDay() + 6) % 7; } // Mon=0

export const DateRangePicker: React.FC<Props> = ({ start, end, onChange }) => {
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [viewY, setViewY] = useState(() => start ? parseInt(start.split('-')[0]) : today.getFullYear());
  const [viewM, setViewM] = useState(() => start ? parseInt(start.split('-')[1]) - 1 : today.getMonth());
  const [picking, setPicking] = useState<'start' | 'end'>('start');
  const [hovered, setHovered] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const prevMonth = () => {
    if (viewM === 0) { setViewY(y => y - 1); setViewM(11); }
    else setViewM(m => m - 1);
  };
  const nextMonth = () => {
    if (viewM === 11) { setViewY(y => y + 1); setViewM(0); }
    else setViewM(m => m + 1);
  };

  const handleDayClick = (day: string) => {
    if (picking === 'start') {
      onChange(day, day > end ? day : end);
      setPicking('end');
    } else {
      if (day < start) {
        onChange(day, start);
      } else {
        onChange(start, day);
      }
      setPicking('start');
      setOpen(false);
    }
  };

  const previewEnd = picking === 'end' ? (hovered ?? end) : end;

  const renderCalendar = () => {
    const totalDays = daysInMonth(viewY, viewM);
    const offset = firstDayOfWeek(viewY, viewM);
    const cells: React.ReactNode[] = [];

    for (let i = 0; i < offset; i++) {
      cells.push(<div key={`e${i}`} />);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dayStr = toYMD(viewY, viewM, d);
      const isStart = dayStr === start;
      const isEnd = dayStr === previewEnd;
      const inRange = dayStr > start && dayStr < previewEnd;
      const isToday = dayStr === toYMD(today.getFullYear(), today.getMonth(), today.getDate());
      const isPickingStart = picking === 'start';

      cells.push(
        <div
          key={d}
          onMouseEnter={() => picking === 'end' && setHovered(dayStr)}
          onMouseLeave={() => setHovered(null)}
          onClick={() => handleDayClick(dayStr)}
          className="relative flex items-center justify-center cursor-pointer select-none"
          style={{ height: 28 }}
        >
          {/* Range highlight background */}
          {inRange && (
            <div className="absolute inset-y-0 left-0 right-0" style={{ background: 'rgb(var(--primary) / 0.12)' }} />
          )}
          {isStart && previewEnd !== start && (
            <div className="absolute inset-y-0 right-0 w-1/2" style={{ background: 'rgb(var(--primary) / 0.12)' }} />
          )}
          {isEnd && start !== previewEnd && (
            <div className="absolute inset-y-0 left-0 w-1/2" style={{ background: 'rgb(var(--primary) / 0.12)' }} />
          )}
          <div
            className="relative z-10 w-7 h-7 flex items-center justify-center rounded-full text-xs font-medium transition-colors"
            style={{
              background: (isStart || isEnd) ? 'rgb(var(--primary))' : 'transparent',
              color: (isStart || isEnd) ? '#fff' : isToday ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.8)',
              fontWeight: isToday ? 700 : undefined,
            }}
          >
            {d}
          </div>
        </div>
      );
    }
    return cells;
  };

  return (
    <div className="relative" ref={ref}>
      {/* Trigger chip */}
      <button
        type="button"
        onClick={() => { setOpen(o => !o); setPicking('start'); }}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left"
        style={{
          background: 'rgb(var(--bg-elevated))',
          border: `1px solid ${open ? 'rgb(var(--primary) / 0.5)' : 'rgb(var(--line) / 0.15)'}`,
          color: 'rgb(var(--fg) / 0.85)',
        }}
      >
        <CalendarDays className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgb(var(--primary))' }} />
        <span className="flex-1 text-xs font-medium">{fmt(start)}</span>
        <span className="text-fg/30 text-xs">→</span>
        <span className="flex-1 text-xs font-medium text-right">{fmt(end)}</span>
      </button>

      {/* Popover */}
      {open && (
        <div
          className="absolute z-50 mt-1 rounded-xl shadow-2xl p-4"
          style={{
            background: 'rgb(var(--bg-card))',
            border: '1px solid rgb(var(--line) / 0.1)',
            minWidth: 260,
            left: '50%',
            transform: 'translateX(-50%)',
          }}
        >
          {/* Picking indicator */}
          <div className="flex gap-2 mb-3">
            {(['start', 'end'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPicking(p)}
                className="flex-1 text-[10px] font-semibold py-1 rounded-md transition-colors uppercase tracking-wider"
                style={{
                  background: picking === p ? 'rgb(var(--primary))' : 'rgb(var(--bg-elevated))',
                  color: picking === p ? '#fff' : 'rgb(var(--fg) / 0.5)',
                }}
              >
                {p === 'start' ? 'Début' : 'Fin'}
              </button>
            ))}
          </div>

          {/* Month nav */}
          <div className="flex items-center justify-between mb-3">
            <button onClick={prevMonth} className="p-1 rounded hover:bg-fg/10 transition-colors">
              <ChevronLeft className="w-4 h-4" style={{ color: 'rgb(var(--fg) / 0.6)' }} />
            </button>
            <span className="text-xs font-semibold" style={{ color: 'rgb(var(--fg))' }}>
              {MONTHS_FR[viewM]} {viewY}
            </span>
            <button onClick={nextMonth} className="p-1 rounded hover:bg-fg/10 transition-colors">
              <ChevronRight className="w-4 h-4" style={{ color: 'rgb(var(--fg) / 0.6)' }} />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAYS_FR.map((d, i) => (
              <div key={i} className="text-center text-[10px] font-semibold" style={{ color: 'rgb(var(--fg) / 0.35)' }}>
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7">
            {renderCalendar()}
          </div>

          {/* Quick presets */}
          <div className="mt-3 pt-3 flex flex-wrap gap-1.5" style={{ borderTop: '1px solid rgb(var(--line) / 0.08)' }}>
            {[
              { label: 'Cette semaine', days: 7 },
              { label: '2 semaines', days: 14 },
              { label: '1 mois', days: 30 },
            ].map(({ label, days }) => (
              <button
                key={label}
                onClick={() => {
                  const s = toYMD(today.getFullYear(), today.getMonth(), today.getDate());
                  const e = new Date(today); e.setDate(e.getDate() + days);
                  onChange(s, toYMD(e.getFullYear(), e.getMonth(), e.getDate()));
                  setOpen(false);
                }}
                className="px-2 py-0.5 rounded text-[10px] font-medium transition-colors"
                style={{ background: 'rgb(var(--bg-elevated))', color: 'rgb(var(--fg) / 0.6)' }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
