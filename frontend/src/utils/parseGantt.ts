import { GanttProject, GanttTask, BarStyle } from '../types/gantt';
import { v4 as uuidv4 } from 'uuid';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const VALID_BAR_STYLES = new Set<string>(['rounded', 'flat', 'pill', 'gradient', 'outline', 'striped', 'glossy', 'neon', 'sketchy', 'shadow3d']);
const POISON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const MAX_TASKS = 2000;
const MAX_STR = 500;
const MAX_NOTES = 4000;

function safeStr(v: unknown, max = MAX_STR): string {
  if (typeof v !== 'string') return '';
  return v
    .slice(0, max)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]{0,200}>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/on\w{1,30}\s*=/gi, '');
}

function safeDate(v: unknown): string {
  if (typeof v === 'string' && DATE_RE.test(v)) return v;
  return new Date().toISOString().slice(0, 10);
}

function safeColor(v: unknown): string {
  return typeof v === 'string' && COLOR_RE.test(v) ? v : '#6366f1';
}

function safeProgress(v: unknown): number {
  const n = Number(v);
  return isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
}

function safeBarStyle(v: unknown): BarStyle | undefined {
  return typeof v === 'string' && VALID_BAR_STYLES.has(v) ? (v as BarStyle) : undefined;
}

function isPoisoned(obj: Record<string, unknown>): boolean {
  return Object.keys(obj).some(k => POISON_KEYS.has(k));
}

function sanitizeTask(raw: unknown, validIds: Set<string>): GanttTask | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (isPoisoned(o)) return null;

  const planned = o.planned && typeof o.planned === 'object' && !Array.isArray(o.planned)
    ? (o.planned as Record<string, unknown>)
    : {};
  const actual = o.actual && typeof o.actual === 'object' && !Array.isArray(o.actual)
    ? (o.actual as Record<string, unknown>)
    : null;

  const id = typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 100) : uuidv4();

  const dependencies = Array.isArray(o.dependencies)
    ? (o.dependencies as unknown[]).filter(d => typeof d === 'string' && validIds.has(d)) as string[]
    : [];

  return {
    id,
    name: safeStr(o.name, 200) || 'Tâche',
    color: safeColor(o.color),
    planned: { start: safeDate(planned.start), end: safeDate(planned.end) },
    actual: actual ? { start: safeDate(actual.start), end: safeDate(actual.end) } : undefined,
    progress: safeProgress(o.progress),
    dependencies,
    parentId: typeof o.parentId === 'string' ? o.parentId.slice(0, 100) : undefined,
    level: typeof o.level === 'number' ? Math.max(0, Math.min(10, Math.floor(o.level))) : 0,
    notes: safeStr(o.notes, MAX_NOTES),
    barStyle: safeBarStyle(o.barStyle),
    isMilestone: o.isMilestone === true,
  };
}

export interface ParseResult {
  ok: true;
  project: GanttProject;
  warnings: string[];
}
export interface ParseError {
  ok: false;
  error: string;
}

export function parseGanttFile(raw: string): ParseResult | ParseError {
  // --- 1. JSON parse ---
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Fichier JSON invalide ou corrompu.' };
  }

  // --- 2. Top-level shape ---
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Format non reconnu : la racine doit être un objet.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (isPoisoned(obj)) {
    return { ok: false, error: 'Fichier rejeté : structure non sécurisée détectée.' };
  }

  // --- 3. Tasks array ---
  if (!Array.isArray(obj.tasks)) {
    return { ok: false, error: 'Champ « tasks » manquant ou invalide.' };
  }
  if (obj.tasks.length > MAX_TASKS) {
    return { ok: false, error: `Trop de tâches (${obj.tasks.length} > ${MAX_TASKS}).` };
  }

  const warnings: string[] = [];

  // Collect all declared IDs first (to validate cross-references)
  const declaredIds = new Set<string>(
    (obj.tasks as unknown[])
      .filter(t => t && typeof t === 'object' && !Array.isArray(t))
      .map(t => (t as Record<string, unknown>).id)
      .filter(id => typeof id === 'string' && (id as string).trim())
      .map(id => (id as string).trim().slice(0, 100))
  );

  const tasks: GanttTask[] = (obj.tasks as unknown[])
    .map((t, i) => {
      const result = sanitizeTask(t, declaredIds);
      if (!result) warnings.push(`Tâche #${i + 1} ignorée (structure invalide).`);
      return result;
    })
    .filter(Boolean) as GanttTask[];

  const project: GanttProject = {
    id: typeof obj.id === 'string' ? obj.id.slice(0, 100) : uuidv4(),
    name: safeStr(obj.name, 200) || 'Projet importé',
    description: safeStr(obj.description, MAX_NOTES),
    tasks,
    barStyle: safeBarStyle(obj.barStyle) ?? 'rounded',
    autoMilestone: obj.autoMilestone === true,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 50) : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { ok: true, project, warnings };
}
