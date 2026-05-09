import jsPDF from 'jspdf';
import { GanttProject, GanttTask, Theme, ViewMode, ZoomLevel, BarStyle } from '../types/gantt';
import {
  parseDateString, dateToPixels, PIXELS_PER_DAY,
  getTimelineColumns, daysInMonth, addDays,
} from './dates';
import { t } from '../i18n';

export type ExportFormat = 'pdf' | 'png' | 'jpeg';

// ── Constants ────────────────────────────────────────────────────────────────
const SCALE      = 2;
const SIDEBAR_W  = 280;
const ROW_H      = 48;
const HEADER_H1  = 32;
const HEADER_H2  = 28;
const HEADER_H   = HEADER_H1 + HEADER_H2;
const BAR_H      = 18;     // height of a single bar
const CMP_GAP    = 3;      // gap between planned/actual in comparison mode
const FONT       = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const DM_HALF    = 11;     // diamond half-diagonal

// ── Theme palettes ───────────────────────────────────────────────────────────
interface Palette {
  card: string; elevated: string;
  fg: string; fgMuted: string; fgSubtle: string;
  line: string; lineFaint: string; stripe: string;
  danger: string;
}

const PALETTES: Record<Theme, Palette> = {
  dark: {
    card: '#161b27', elevated: '#1e2538',
    fg: '#ffffff', fgMuted: 'rgba(255,255,255,0.65)', fgSubtle: 'rgba(255,255,255,0.35)',
    line: 'rgba(255,255,255,0.10)', lineFaint: 'rgba(255,255,255,0.055)',
    stripe: 'rgba(255,255,255,0.022)', danger: '#f43f5e',
  },
  light: {
    card: '#ffffff', elevated: '#e8edf5',
    fg: '#0f172a', fgMuted: 'rgba(15,23,42,0.60)', fgSubtle: 'rgba(15,23,42,0.38)',
    line: 'rgba(0,0,0,0.10)', lineFaint: 'rgba(0,0,0,0.055)',
    stripe: 'rgba(0,0,0,0.022)', danger: '#f43f5e',
  },
  solarized: {
    card: '#073642', elevated: '#083f4d',
    fg: '#839496', fgMuted: 'rgba(131,148,150,0.75)', fgSubtle: 'rgba(131,148,150,0.45)',
    line: 'rgba(131,148,150,0.20)', lineFaint: 'rgba(131,148,150,0.09)',
    stripe: 'rgba(131,148,150,0.04)', danger: '#dc322f',
  },
  owl: {
    card: '#01111d', elevated: '#0d2035',
    fg: '#d6deeb', fgMuted: 'rgba(214,222,235,0.65)', fgSubtle: 'rgba(214,222,235,0.38)',
    line: 'rgba(214,222,235,0.10)', lineFaint: 'rgba(214,222,235,0.055)',
    stripe: 'rgba(214,222,235,0.022)', danger: '#ff5874',
  },
  nord: {
    card: '#2e3440', elevated: '#3b4252',
    fg: '#eceff4', fgMuted: 'rgba(236,239,244,0.65)', fgSubtle: 'rgba(236,239,244,0.38)',
    line: 'rgba(236,239,244,0.10)', lineFaint: 'rgba(236,239,244,0.055)',
    stripe: 'rgba(236,239,244,0.022)', danger: '#bf616a',
  },
  dracula: {
    card: '#21222c', elevated: '#30323e',
    fg: '#f8f8f2', fgMuted: 'rgba(248,248,242,0.65)', fgSubtle: 'rgba(248,248,242,0.38)',
    line: 'rgba(248,248,242,0.10)', lineFaint: 'rgba(248,248,242,0.055)',
    stripe: 'rgba(248,248,242,0.022)', danger: '#ff5555',
  },
  monokai: {
    card: '#2f3022', elevated: '#393a32',
    fg: '#f8f8f2', fgMuted: 'rgba(248,248,242,0.65)', fgSubtle: 'rgba(248,248,242,0.38)',
    line: 'rgba(248,248,242,0.10)', lineFaint: 'rgba(248,248,242,0.055)',
    stripe: 'rgba(248,248,242,0.022)', danger: '#f92672',
  },
  rosepine: {
    card: '#1f1d2e', elevated: '#26233a',
    fg: '#e0def4', fgMuted: 'rgba(224,222,244,0.65)', fgSubtle: 'rgba(224,222,244,0.38)',
    line: 'rgba(224,222,244,0.10)', lineFaint: 'rgba(224,222,244,0.055)',
    stripe: 'rgba(224,222,244,0.022)', danger: '#eb6f92',
  },
  catppuccin: {
    card: '#24243a', elevated: '#31324a',
    fg: '#cdd6f4', fgMuted: 'rgba(205,214,244,0.65)', fgSubtle: 'rgba(205,214,244,0.38)',
    line: 'rgba(205,214,244,0.10)', lineFaint: 'rgba(205,214,244,0.055)',
    stripe: 'rgba(205,214,244,0.022)', danger: '#f38ba8',
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────
function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [128, 128, 128];
}
function hexA(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function darker(hex: string, n: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.max(0,r-n)},${Math.max(0,g-n)},${Math.max(0,b-n)})`;
}
function lighter(hex: string, pct: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255,r+(255-r)*pct|0)},${Math.min(255,g+(255-g)*pct|0)},${Math.min(255,b+(255-b)*pct|0)})`;
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clip(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

function colW(col: Date, zoom: ZoomLevel, ppd: number) {
  if (zoom === 'day')   return ppd;
  if (zoom === 'week')  return ppd * 7;
  if (zoom === 'month') return daysInMonth(col.getFullYear(), col.getMonth()) * ppd;
  let d = 0; for (let m = 0; m < 3; m++) d += daysInMonth(col.getFullYear(), col.getMonth() + m);
  return d * ppd;
}
function colL(col: Date, zoom: ZoomLevel) {
  if (zoom === 'day')   return String(col.getDate());
  if (zoom === 'week') {
    const j = new Date(col.getFullYear(), 0, 1);
    return `S${Math.ceil(((col.getTime()-j.getTime())/86400000+j.getDay()+1)/7)}`;
  }
  if (zoom === 'month') return t.moisCourts[col.getMonth()];
  return `T${Math.floor(col.getMonth()/3)+1} ${col.getFullYear()}`;
}
function topGroups(cols: Date[], zoom: ZoomLevel, ppd: number) {
  const out: {label:string;width:number}[] = [];
  const addGroup = (label: string, w: number) => { if(w>0) out.push({label,width:w}); };
  if (zoom === 'day' || zoom === 'week') {
    let cm=-1,cy=-1,acc=0;
    cols.forEach(c=>{const w=colW(c,zoom,ppd);if(c.getMonth()!==cm||c.getFullYear()!==cy){addGroup(`${t.moisComplets[cm]} ${cy}`,acc);cm=c.getMonth();cy=c.getFullYear();acc=w;}else acc+=w;});
    addGroup(`${t.moisComplets[cm]} ${cy}`,acc);
  } else {
    let cy=-1,acc=0;
    cols.forEach(c=>{const w=colW(c,zoom,ppd);if(c.getFullYear()!==cy){addGroup(String(cy),acc);cy=c.getFullYear();acc=w;}else acc+=w;});
    addGroup(String(cy),acc);
  }
  return out;
}

// ── Bar renderer ─────────────────────────────────────────────────────────────
function drawStyledBar(
  ctx: CanvasRenderingContext2D,
  bx: number, by: number, bw: number, bh: number,
  color: string, style: BarStyle, alpha: number,
  progress: number, taskName: string,
) {
  const [r, g, b] = hexToRgb(color);
  const radius = style === 'flat' ? 0 : style === 'pill' ? bh / 2 : 4;

  ctx.save();

  // Shadow/glow for neon
  if (style === 'neon') {
    ctx.shadowColor = `rgba(${r},${g},${b},0.75)`;
    ctx.shadowBlur = 8 * SCALE;
  }

  // Clip region
  rrect(ctx, bx, by, bw, bh, radius);
  ctx.clip();

  // Background fill
  if (style === 'gradient') {
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, hexA(lighter(color, 0.32), alpha));
    grad.addColorStop(1, hexA(color, alpha));
    ctx.fillStyle = grad;
    ctx.fill();
  } else if (style === 'outline') {
    // transparent, border drawn after
  } else if (style === 'striped') {
    ctx.fillStyle = hexA(color, alpha * 0.85);
    ctx.fillRect(bx, by, bw, bh);
    // Diagonal stripes
    ctx.strokeStyle = `rgba(255,255,255,0.22)`;
    ctx.lineWidth = 3.5;
    for (let sx = bx - bh * 2; sx < bx + bw + bh; sx += 9) {
      ctx.beginPath();
      ctx.moveTo(sx, by);
      ctx.lineTo(sx + bh * 1.5, by + bh);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = hexA(color, alpha);
    ctx.fill();
  }

  // Progress fill (clipped)
  if (progress > 0 && style !== 'outline' && style !== 'striped') {
    const pw = bw * (progress / 100);
    ctx.fillStyle = hexA(darker(color, 38), alpha);
    ctx.fillRect(bx, by, pw, bh);
  }

  // Glossy shine
  if (style === 'glossy') {
    const shine = ctx.createLinearGradient(0, by, 0, by + bh * 0.55);
    shine.addColorStop(0, 'rgba(255,255,255,0.3)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(bx, by, bw, bh * 0.55);
  }

  // Label inside bar
  if (style !== 'outline') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `500 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(clip(ctx, taskName, bw - 10), bx + 6, by + bh / 2 + 4);
  }

  ctx.restore();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // Outline border (drawn outside clip)
  if (style === 'outline') {
    rrect(ctx, bx, by, bw, bh, radius);
    ctx.strokeStyle = hexA(color, alpha);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Outline progress
    if (progress > 0) {
      ctx.save();
      rrect(ctx, bx, by, bw, bh, radius);
      ctx.clip();
      ctx.fillStyle = hexA(color, alpha * 0.22);
      ctx.fillRect(bx + 2, by + 2, (bw - 4) * progress / 100, bh - 4);
      ctx.restore();
    }
    // Outline label (colored)
    ctx.fillStyle = hexA(color, alpha);
    ctx.font = `500 10px ${FONT}`;
    ctx.textAlign = 'left';
    const lbl = progress > 0 ? `${taskName} ${progress}%` : taskName;
    ctx.fillText(clip(ctx, lbl, bw - 10), bx + 6, by + bh / 2 + 4);
  } else if (style !== 'neon') {
    // Subtle border for other styles
    rrect(ctx, bx, by, bw, bh, radius);
    ctx.strokeStyle = hexA(color, alpha * 0.35);
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
}

// ── Diamond milestone ─────────────────────────────────────────────────────────
function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, color: string, alpha: number, outline: boolean, label?: string,
) {
  const s = DM_HALF;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);

  if (outline) {
    ctx.strokeStyle = hexA(color, alpha);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-s, -s, s * 2, s * 2, 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = hexA(color, alpha);
    ctx.shadowColor = hexA(color, 0.4);
    ctx.shadowBlur = 6 * SCALE;
    ctx.beginPath();
    ctx.roundRect(-s, -s, s * 2, s * 2, 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Shine
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-s + 3, -s + 3, (s - 3) * 2, s - 5);
  }

  ctx.restore();

  // Label to the right
  if (label) {
    ctx.fillStyle = hexA(color, alpha);
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, cx + s + 7, cy + 4);
  }
}

// ── Main canvas builder ───────────────────────────────────────────────────────
export function buildGanttCanvas(
  project: GanttProject,
  theme: Theme,
  viewMode: ViewMode,
  zoom: ZoomLevel,
): HTMLCanvasElement {
  const p  = PALETTES[theme];
  const ppd = PIXELS_PER_DAY[zoom];

  // Timeline bounds
  const dates: Date[] = [];
  project.tasks.forEach(tk => {
    dates.push(parseDateString(tk.planned.start), parseDateString(tk.planned.end));
    if (tk.actual) dates.push(parseDateString(tk.actual.start), parseDateString(tk.actual.end));
  });
  const now = new Date(); now.setHours(0, 0, 0, 0);
  dates.push(now);

  const tMin   = new Date(Math.min(...dates.map(d => d.getTime())));
  const tMax   = new Date(Math.max(...dates.map(d => d.getTime())));
  const tStart = addDays(tMin, -14);
  const tEnd   = addDays(tMax, 30);

  const columns = getTimelineColumns(tStart, tEnd, zoom);
  let chartW = 0;
  columns.forEach(c => { chartW += colW(c, zoom, ppd); });
  chartW = Math.max(chartW, 600);

  const totalW = SIDEBAR_W + chartW;
  const totalH = HEADER_H + project.tasks.length * ROW_H + 1;

  const canvas = document.createElement('canvas');
  canvas.width  = totalW * SCALE;
  canvas.height = totalH * SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);

  // Background
  ctx.fillStyle = p.card;
  ctx.fillRect(0, 0, totalW, totalH);

  // ── SIDEBAR ───────────────────────────────────────────────────────────────
  ctx.fillStyle = p.elevated;
  ctx.fillRect(0, 0, SIDEBAR_W, HEADER_H);
  ctx.fillStyle = p.fgMuted;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TÂCHE', 16, HEADER_H / 2 + 4);
  ctx.fillStyle = p.line;
  ctx.fillRect(SIDEBAR_W - 1, 0, 1, totalH);
  ctx.fillStyle = p.line;
  ctx.fillRect(0, HEADER_H, totalW, 1);

  project.tasks.forEach((task, idx) => {
    const rowY  = HEADER_H + idx * ROW_H;
    const indent = (task.level ?? 0) * 14;

    if (idx % 2 !== 0) { ctx.fillStyle = p.stripe; ctx.fillRect(0, rowY, SIDEBAR_W - 1, ROW_H); }
    ctx.fillStyle = p.lineFaint; ctx.fillRect(0, rowY + ROW_H - 1, SIDEBAR_W - 1, 1);

    // Color dot
    ctx.fillStyle = task.color;
    ctx.beginPath(); ctx.arc(18 + indent, rowY + ROW_H / 2 - 4, 4, 0, Math.PI * 2); ctx.fill();

    // Name
    const nx = 30 + indent;
    ctx.fillStyle = p.fg; ctx.font = `500 12px ${FONT}`;
    ctx.fillText(clip(ctx, task.name, SIDEBAR_W - nx - 12), nx, rowY + ROW_H / 2 - 2);

    // Dates
    ctx.fillStyle = p.fgSubtle; ctx.font = `400 9px ${FONT}`;
    ctx.fillText(clip(ctx, `${task.planned.start} → ${task.planned.end}`, SIDEBAR_W - nx - 12), nx, rowY + ROW_H / 2 + 10);
  });

  // ── CHART HEADER ──────────────────────────────────────────────────────────
  const CX = SIDEBAR_W;
  ctx.fillStyle = p.elevated;
  ctx.fillRect(CX, 0, chartW, HEADER_H);

  const groups = topGroups(columns, zoom, ppd);
  let gx = CX;
  groups.forEach(g => {
    ctx.save(); ctx.beginPath(); ctx.rect(gx, 0, g.width, HEADER_H1); ctx.clip();
    ctx.fillStyle = p.fgMuted; ctx.font = `600 11px ${FONT}`;
    ctx.fillText(g.label, gx + 8, HEADER_H1 / 2 + 4);
    ctx.restore();
    ctx.fillStyle = p.line; ctx.fillRect(gx + g.width - 1, 0, 1, HEADER_H1);
    gx += g.width;
  });
  ctx.fillStyle = p.line; ctx.fillRect(CX, HEADER_H1, chartW, 1);

  let cx = CX;
  columns.forEach(col => {
    const w   = colW(col, zoom, ppd);
    const lbl = colL(col, zoom);
    const isWE = zoom === 'day' && (col.getDay() === 0 || col.getDay() === 6);
    ctx.fillStyle = isWE ? p.fgSubtle : p.fgMuted;
    ctx.font = `400 10px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(lbl, cx + w / 2, HEADER_H1 + HEADER_H2 / 2 + 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = p.lineFaint; ctx.fillRect(cx + w - 1, HEADER_H1, 1, HEADER_H2);
    cx += w;
  });

  // ── TASK ROWS + BARS ─────────────────────────────────────────────────────
  project.tasks.forEach((task, idx) => {
    const rowY  = HEADER_H + idx * ROW_H;
    const style: BarStyle = task.barStyle ?? project.barStyle ?? 'rounded';
    const isOneDay = task.planned.start === task.planned.end;
    const isMilestone = task.isMilestone || (project.autoMilestone && isOneDay);

    // Stripe + grid
    if (idx % 2 !== 0) { ctx.fillStyle = p.stripe; ctx.fillRect(CX, rowY, chartW, ROW_H); }
    let vcx = CX;
    columns.forEach(col => {
      const w   = colW(col, zoom, ppd);
      const isWE = zoom === 'day' && (col.getDay() === 0 || col.getDay() === 6);
      if (isWE) { ctx.fillStyle = p.stripe; ctx.fillRect(vcx, rowY, w, ROW_H); }
      ctx.fillStyle = p.lineFaint; ctx.fillRect(vcx + w - 1, rowY, 1, ROW_H);
      vcx += w;
    });
    ctx.fillStyle = p.lineFaint; ctx.fillRect(CX, rowY + ROW_H - 1, chartW, 1);

    const rowCenterY = rowY + ROW_H / 2;

    if (isMilestone) {
      // ── Milestone (diamond) ───────────────────────────────────────
      if (viewMode === 'planned' || viewMode === 'comparison') {
        const sd  = parseDateString(task.planned.start);
        const mcx = CX + dateToPixels(sd, tStart, ppd) + ppd / 2;
        const mcy = viewMode === 'comparison' && task.actual ? rowCenterY - BAR_H / 2 - 2 : rowCenterY;
        drawDiamond(ctx, mcx, mcy, task.color, viewMode === 'comparison' ? 0.45 : 1,
          viewMode === 'comparison' && !!task.actual, viewMode !== 'comparison' ? task.name : undefined);
      }
      if ((viewMode === 'actual' || viewMode === 'comparison') && task.actual) {
        const isOneDayActual = task.actual.start === task.actual.end;
        const sd  = parseDateString(task.actual.start);
        const mcx = CX + dateToPixels(sd, tStart, ppd) + ppd / 2;
        const mcy = viewMode === 'comparison' ? rowCenterY + BAR_H / 2 + 2 : rowCenterY;
        if (isOneDayActual || task.isMilestone) {
          drawDiamond(ctx, mcx, mcy, task.color, 1, false, task.name);
        } else {
          // actual is multi-day even though planned was 1-day — draw as bar
          const ed  = parseDateString(task.actual.end);
          const bx  = CX + dateToPixels(sd, tStart, ppd);
          const bw  = Math.max(CX + dateToPixels(ed, tStart, ppd) - bx, 6);
          const by  = rowCenterY - BAR_H / 2;
          drawStyledBar(ctx, bx, by, bw, BAR_H, task.color, style, 1, task.progress, task.name);
        }
      }
    } else {
      // ── Regular bars ─────────────────────────────────────────────
      // In comparison mode: planned ABOVE center, actual BELOW (no overlap)
      if (viewMode === 'planned' || viewMode === 'comparison') {
        const sd  = parseDateString(task.planned.start);
        const ed  = parseDateString(task.planned.end);
        const bx  = CX + dateToPixels(sd, tStart, ppd);
        const bw  = Math.max(CX + dateToPixels(ed, tStart, ppd) - bx, 6);
        const by  = viewMode === 'comparison' && task.actual
          ? rowY + CMP_GAP                         // top band
          : rowCenterY - BAR_H / 2;
        const bh  = viewMode === 'comparison' && task.actual ? BAR_H - 2 : BAR_H;
        const alpha = viewMode === 'comparison' ? 0.48 : 1;
        drawStyledBar(ctx, bx, by, bw, bh, task.color, style, alpha,
          viewMode === 'comparison' ? 0 : task.progress, task.name);
      }
      if ((viewMode === 'actual' || viewMode === 'comparison') && task.actual) {
        const sd  = parseDateString(task.actual.start);
        const ed  = parseDateString(task.actual.end);
        const bx  = CX + dateToPixels(sd, tStart, ppd);
        const bw  = Math.max(CX + dateToPixels(ed, tStart, ppd) - bx, 6);
        const by  = viewMode === 'comparison'
          ? rowY + ROW_H - CMP_GAP - BAR_H         // bottom band
          : rowCenterY - BAR_H / 2;
        drawStyledBar(ctx, bx, by, bw, BAR_H, task.color, style, 1, task.progress, task.name);
      }
    }
  });

  // ── DEPENDENCY ARROWS ─────────────────────────────────────────────────────
  project.tasks.forEach((task, rowIdx) => {
    task.dependencies.forEach(depId => {
      const depIdx = project.tasks.findIndex(tk => tk.id === depId);
      if (depIdx === -1) return;
      const dep  = project.tasks[depIdx];
      const dEnd = parseDateString(viewMode==='actual'&&dep.actual?dep.actual.end:dep.planned.end);
      const tSt  = parseDateString(viewMode==='actual'&&task.actual?task.actual.start:task.planned.start);
      const x1 = CX + dateToPixels(dEnd, tStart, ppd);
      const y1 = HEADER_H + depIdx * ROW_H + ROW_H / 2;
      const x2 = CX + dateToPixels(tSt, tStart, ppd);
      const y2 = HEADER_H + rowIdx * ROW_H + ROW_H / 2;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = hexA(task.color, 0.55);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.bezierCurveTo(x1+20,y1,x2-20,y2,x2,y2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hexA(task.color, 0.55);
      ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(x2-7,y2-4); ctx.lineTo(x2-7,y2+4); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  });

  // ── TODAY LINE ────────────────────────────────────────────────────────────
  const todayX = CX + dateToPixels(now, tStart, ppd);
  if (todayX >= CX && todayX <= CX + chartW) {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = p.danger; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(todayX, 0); ctx.lineTo(todayX, totalH); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 9px ${FONT}`; ctx.textAlign = 'center';
    const lbl = t.aujourdhui;
    const lw  = ctx.measureText(lbl).width;
    ctx.fillStyle = p.card; ctx.fillRect(todayX - lw/2 - 4, 1, lw + 8, 15);
    ctx.fillStyle = p.danger; ctx.fillText(lbl, todayX, 12);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  return canvas;
}

// ── Public API ────────────────────────────────────────────────────────────────
export async function exportChart(
  project: GanttProject,
  theme: Theme,
  viewMode: ViewMode,
  zoom: ZoomLevel,
  format: ExportFormat,
  filename: string,
  quality: number = 0.92,
): Promise<void> {
  const canvas = buildGanttCanvas(project, theme, viewMode, zoom);
  const lw = canvas.width / SCALE;
  const lh = canvas.height / SCALE;

  if (format === 'pdf') {
    const mmW = lw * 0.264583;
    const mmH = lh * 0.264583;
    const pdf = new jsPDF({ orientation: mmW > mmH ? 'l' : 'p', unit: 'mm', format: [mmW, mmH] });
    pdf.addImage(canvas.toDataURL('image/jpeg', quality), 'JPEG', 0, 0, mmW, mmH);
    pdf.save(filename + '.pdf');
  } else {
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const url  = canvas.toDataURL(mime, format === 'png' ? undefined : quality);
    const a = document.createElement('a');
    a.href = url; a.download = filename + (format === 'png' ? '.png' : '.jpg');
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
}
