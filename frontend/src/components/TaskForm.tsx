import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Trash2 } from 'lucide-react';
import { GanttTask, BarStyle } from '../types/gantt';
import { TASK_COLORS } from '../utils/colors';
import { t } from '../i18n';

interface Props {
  task: GanttTask;
  allTasks: GanttTask[];
  onUpdate: (id: string, partial: Partial<GanttTask>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const TaskForm: React.FC<Props> = ({ task, allTasks, onUpdate, onDelete, onClose }) => {
  // Local state only for text fields (name, notes) to show typing in progress
  const [name, setName] = useState(task.name);
  const [notes, setNotes] = useState(task.notes ?? '');
  const nameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync text fields when task changes (different task selected)
  useEffect(() => {
    setName(task.name);
    setNotes(task.notes ?? '');
  }, [task.id]);

  // Immediate update for any non-text field
  const update = useCallback((partial: Partial<GanttTask>) => {
    onUpdate(task.id, partial);
  }, [task.id, onUpdate]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (nameTimer.current) clearTimeout(nameTimer.current);
    nameTimer.current = setTimeout(() => onUpdate(task.id, { name: value }), 400);
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    if (notesTimer.current) clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(() => onUpdate(task.id, { notes: value }), 400);
  };

  const toggleDep = (id: string) => {
    const deps = task.dependencies.includes(id)
      ? task.dependencies.filter(d => d !== id)
      : [...task.dependencies, id];
    update({ dependencies: deps });
  };

  const otherTasks = allTasks.filter(tk => tk.id !== task.id);

  return (
    <div
      className="w-[320px] flex-shrink-0 flex flex-col overflow-hidden"
      style={{ background: 'rgb(var(--bg-card))', borderLeft: '1px solid rgb(var(--line) / 0.1)' }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
      >
        <h3 className="text-sm font-semibold text-fg">{t.modifierTache}</h3>
        <button
          onClick={onClose}
          className="p-1 rounded text-fg/40 hover:text-fg hover:bg-fg/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Form body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Name */}
        <Field label={t.nom}>
          <input
            className="input-field"
            value={name}
            onChange={e => handleNameChange(e.target.value)}
          />
        </Field>

        {/* Color picker */}
        <Field label={t.couleur}>
          <div className="flex flex-wrap gap-2">
            {TASK_COLORS.map(c => (
              <button
                key={c}
                onClick={() => update({ color: c })}
                className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                style={{
                  backgroundColor: c,
                  borderColor: task.color === c ? '#fff' : 'transparent',
                }}
              />
            ))}
            <input
              type="color"
              value={task.color}
              onChange={e => update({ color: e.target.value })}
              className="w-6 h-6 rounded-full cursor-pointer border-0 bg-transparent"
              title="Couleur personnalisée"
            />
          </div>
        </Field>

        {/* Planned dates */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-fg/50 uppercase tracking-wider">Prévisionnel</label>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t.dateDebutPrev}>
              <input
                type="date"
                className="input-field"
                value={task.planned.start}
                onChange={e => update({ planned: { ...task.planned, start: e.target.value } })}
              />
            </Field>
            <Field label={t.dateFinPrev}>
              <input
                type="date"
                className="input-field"
                value={task.planned.end}
                onChange={e => update({ planned: { ...task.planned, end: e.target.value } })}
              />
            </Field>
          </div>
        </div>

        {/* Actual dates */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-fg/50 uppercase tracking-wider">Réel</label>
            {!task.actual && (
              <button
                onClick={() => update({ actual: { start: task.planned.start, end: task.planned.end } })}
                className="text-xs text-accent hover:text-accent/80 transition-colors"
              >
                + Ajouter réel
              </button>
            )}
            {task.actual && (
              <button
                onClick={() => update({ actual: undefined })}
                className="text-xs text-danger hover:text-danger/80 transition-colors"
              >
                Supprimer
              </button>
            )}
          </div>
          {task.actual && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t.dateDebutReel}>
                <input
                  type="date"
                  className="input-field"
                  value={task.actual.start}
                  onChange={e => update({ actual: { ...task.actual!, start: e.target.value } })}
                />
              </Field>
              <Field label={t.dateFinReel}>
                <input
                  type="date"
                  className="input-field"
                  value={task.actual.end}
                  onChange={e => update({ actual: { ...task.actual!, end: e.target.value } })}
                />
              </Field>
            </div>
          )}
        </div>

        {/* Progress */}
        <Field label={`${t.avancement} — ${task.progress}%`}>
          <input
            type="range"
            min={0}
            max={100}
            value={task.progress}
            onChange={e => update({ progress: Number(e.target.value) })}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-[10px] text-fg/30">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </Field>

        {/* Style override */}
        <Field label={t.styleOverride}>
          <select
            className="input-field"
            value={task.barStyle ?? ''}
            onChange={e => update({ barStyle: (e.target.value as BarStyle) || undefined })}
          >
            <option value="">{t.heriter}</option>
            <option value="rounded">{t.styleArrondi}</option>
            <option value="flat">{t.stylePlat}</option>
            <option value="pill">{t.styleCapsule}</option>
            <option value="gradient">{t.styleDegrade}</option>
            <option value="outline">{t.styleContour}</option>
            <option value="striped">{t.styleZebre}</option>
            <option value="glossy">{t.styleBrillant}</option>
            <option value="neon">{t.styleNeon}</option>
          </select>
        </Field>

        {/* Milestone toggle */}
        <button
          onClick={() => update({ isMilestone: !task.isMilestone })}
          className="w-full flex items-center gap-3 p-2.5 rounded-lg transition-all text-left"
          style={{
            background: task.isMilestone ? 'rgb(var(--primary) / 0.1)' : 'rgb(var(--bg-elevated))',
            border: task.isMilestone ? '1px solid rgb(var(--primary) / 0.4)' : '1px solid rgb(var(--line) / 0.1)',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" className="flex-shrink-0">
            <rect x={9} y={9} width={7} height={7}
              transform="rotate(45 9 9)" rx={1}
              fill={task.isMilestone ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.3)'} />
          </svg>
          <div className="flex-1">
            <div className="text-xs font-semibold"
              style={{ color: task.isMilestone ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.7)' }}>
              {t.jalonForce}
            </div>
            <div className="text-[10px] text-fg/40">{t.jalon}</div>
          </div>
          <div className="flex-shrink-0 w-9 h-5 rounded-full relative transition-colors"
            style={{ background: task.isMilestone ? 'rgb(var(--primary))' : 'rgb(var(--line) / 0.2)' }}>
            <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all"
              style={{ left: task.isMilestone ? '18px' : '2px' }} />
          </div>
        </button>

        {/* Notes */}
        <Field label={t.notes}>
          <textarea
            className="input-field resize-none"
            rows={3}
            value={notes}
            onChange={e => handleNotesChange(e.target.value)}
            placeholder="Notes optionnelles…"
          />
        </Field>

        {/* Dependencies */}
        {otherTasks.length > 0 && (
          <Field label={t.dependances}>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {otherTasks.map(tk => (
                <label key={tk.id} className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={task.dependencies.includes(tk.id)}
                    onChange={() => toggleDep(tk.id)}
                    className="accent-primary"
                  />
                  <div
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tk.color }}
                  />
                  <span className="text-xs text-fg/70 group-hover:text-fg transition-colors truncate">
                    {tk.name}
                  </span>
                </label>
              ))}
            </div>
          </Field>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 flex gap-2" style={{ borderTop: '1px solid rgb(var(--line) / 0.1)' }}>
        <button
          onClick={onClose}
          className="flex-1 py-2 rounded-md text-sm transition-colors text-fg/70 hover:text-fg hover:bg-fg/10"
        >
          {t.fermer}
        </button>
        <button
          onClick={() => { onDelete(task.id); onClose(); }}
          className="p-2 rounded-md bg-danger/10 hover:bg-danger/20 text-danger transition-colors"
          title={t.supprimerTacheBtn}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="space-y-1">
    <label className="text-xs font-medium text-fg/50">{label}</label>
    {children}
  </div>
);
