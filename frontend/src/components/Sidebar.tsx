import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Plus, Trash2, ChevronRight, ChevronDown, GripVertical, Copy, ArrowUp, ArrowDown, Pencil } from 'lucide-react';
import { GanttTask } from '../types/gantt';
import { ContextMenu, ContextMenuItem } from './ContextMenu';
import { t } from '../i18n';

const ROW_HEIGHT = 48;

interface Props {
  tasks: GanttTask[];
  selectedTaskId: string | null;
  collapsedIds: Set<string>;
  width: number;
  pendingEditId: string | null;
  onPendingEditClear: () => void;
  onSelectTask: (id: string | null) => void;
  onAddTask: (parentId?: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateTask: (id: string, partial: Partial<GanttTask>) => void;
  onDuplicate: (id: string) => void;
  onMoveTask: (id: string, dir: 'up' | 'down') => void;
  onToggleCollapse: (id: string) => void;
  onReorderTasks: (tasks: GanttTask[]) => void;
}

function getSubtree(tasks: GanttTask[], taskId: string): GanttTask[] {
  const result: GanttTask[] = [];
  function walk(id: string) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    result.push(task);
    tasks.filter(t => t.parentId === id).forEach(t => walk(t.id));
  }
  walk(taskId);
  return result;
}

function reorder(
  tasks: GanttTask[],
  dragId: string,
  targetId: string,
  position: 'before' | 'after',
): GanttTask[] {
  const subtree = getSubtree(tasks, dragId);
  const subtreeIds = new Set(subtree.map(t => t.id));
  const rest = tasks.filter(t => !subtreeIds.has(t.id));
  const targetIdx = rest.findIndex(t => t.id === targetId);
  if (targetIdx === -1) return tasks;
  const insertAt = position === 'before' ? targetIdx : targetIdx + 1;
  return [...rest.slice(0, insertAt), ...subtree, ...rest.slice(insertAt)];
}

export const Sidebar: React.FC<Props> = ({
  tasks,
  selectedTaskId,
  collapsedIds,
  width,
  pendingEditId,
  onPendingEditClear,
  onSelectTask,
  onAddTask,
  onDeleteTask,
  onUpdateTask,
  onDuplicate,
  onMoveTask,
  onToggleCollapse,
  onReorderTasks,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; taskId: string | null } | null>(null);

  // Auto-enter rename mode when a new task is created externally (via keyboard shortcut, etc.)
  useEffect(() => {
    if (!pendingEditId) return;
    const task = tasks.find(t => t.id === pendingEditId);
    if (task) {
      setEditingId(task.id);
      setEditVal(task.name);
      onPendingEditClear();
    }
  }, [pendingEditId, tasks, onPendingEditClear]);

  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: 'before' | 'after' } | null>(null);

  const handleStartEdit = (task: GanttTask) => {
    setEditingId(task.id);
    setEditVal(task.name);
  };

  const handleFinishEdit = (id: string) => {
    if (editVal.trim()) onUpdateTask(id, { name: editVal.trim() });
    setEditingId(null);
  };

  const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    requestAnimationFrame(() => setDragId(id));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDropTarget(prev =>
      prev?.id === id && prev?.position === position ? prev : { id, position }
    );
  }, []);

  const handleDragLeave = useCallback(() => {
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetId: string, position: 'before' | 'after') => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) { resetDrag(); return; }
    const subtreeIds = new Set(getSubtree(tasks, sourceId).map(t => t.id));
    if (subtreeIds.has(targetId)) { resetDrag(); return; }
    onReorderTasks(reorder(tasks, sourceId, targetId, position));
    resetDrag();
  }, [tasks, onReorderTasks]);

  const resetDrag = () => {
    setDragId(null);
    setDropTarget(null);
  };

  const openContextMenu = (e: React.MouseEvent, taskId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({ x: e.clientX, y: e.clientY, taskId });
  };

  const emptyAreaMenuItems: ContextMenuItem[] = [
    {
      label: 'Nouvelle tâche  [N]',
      icon: <Plus className="w-3.5 h-3.5" />,
      action: () => onAddTask(),
    },
  ];

  const buildMenuItems = (task: GanttTask): ContextMenuItem[] => [
    {
      label: 'Renommer',
      icon: <Pencil className="w-3.5 h-3.5" />,
      action: () => { onSelectTask(task.id); handleStartEdit(task); },
    },
    {
      label: 'Dupliquer',
      icon: <Copy className="w-3.5 h-3.5" />,
      action: () => onDuplicate(task.id),
    },
    {
      label: 'Ajouter une sous-tâche',
      icon: <Plus className="w-3.5 h-3.5" />,
      action: () => onAddTask(task.id),
    },
    {
      label: 'Monter',
      icon: <ArrowUp className="w-3.5 h-3.5" />,
      action: () => onMoveTask(task.id, 'up'),
      divider: true,
    },
    {
      label: 'Descendre',
      icon: <ArrowDown className="w-3.5 h-3.5" />,
      action: () => onMoveTask(task.id, 'down'),
    },
    {
      label: 'Supprimer',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      action: () => onDeleteTask(task.id),
      danger: true,
      divider: true,
    },
  ];

  const renderTask = (task: GanttTask, depth = 0) => {
    const children = tasks.filter(tk => tk.parentId === task.id);
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedIds.has(task.id);
    const isSelected = task.id === selectedTaskId;
    const isEditing = editingId === task.id;
    const isDragging = dragId === task.id;
    const dropPos = dropTarget?.id === task.id ? dropTarget.position : null;

    return (
      <div key={task.id}>
        {dropPos === 'before' && dragId !== task.id && (
          <div className="h-0.5 mx-2 rounded-full" style={{ background: 'rgb(var(--primary))' }} />
        )}

        <div
          draggable
          onDragStart={e => handleDragStart(e, task.id)}
          onDragEnd={resetDrag}
          onDragOver={e => handleDragOver(e, task.id)}
          onDragLeave={handleDragLeave}
          onDrop={e => {
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const pos: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
            handleDrop(e, task.id, pos);
          }}
          onContextMenu={e => openContextMenu(e, task.id)}
          className={`relative flex items-center gap-1 px-2 cursor-pointer transition-all group ${
            isSelected
              ? 'bg-primary/15 border-r-2 border-primary'
              : 'hover:bg-fg/5'
          }`}
          style={{
            height: ROW_HEIGHT,
            paddingLeft: 8 + depth * 16,
            opacity: isDragging ? 0.4 : 1,
          }}
          onMouseEnter={() => setHoveredId(task.id)}
          onMouseLeave={() => setHoveredId(null)}
          onClick={() => onSelectTask(task.id === selectedTaskId ? null : task.id)}
        >
          <GripVertical
            className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-40 transition-opacity cursor-grab active:cursor-grabbing"
            style={{ color: 'rgb(var(--fg))' }}
          />

          <button
            className={`flex-shrink-0 w-4 h-4 flex items-center justify-center rounded text-fg/40 hover:text-fg/80 transition-colors ${
              hasChildren ? 'visible' : 'invisible'
            }`}
            onClick={e => {
              e.stopPropagation();
              onToggleCollapse(task.id);
            }}
          >
            {isCollapsed ? (
              <ChevronRight className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>

          <div
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: task.color }}
          />

          <div className="flex-1 min-w-0">
            {isEditing ? (
              <input
                autoFocus
                className="w-full rounded px-1 py-0.5 text-xs outline-none"
                style={{
                  background: 'rgb(var(--bg-elevated))',
                  border: '1px solid rgb(var(--primary) / 0.5)',
                  color: 'rgb(var(--fg))',
                }}
                value={editVal}
                onChange={e => setEditVal(e.target.value)}
                onBlur={() => handleFinishEdit(task.id)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleFinishEdit(task.id);
                  if (e.key === 'Escape') setEditingId(null);
                }}
                onClick={e => e.stopPropagation()}
              />
            ) : (
              <div
                className="text-xs truncate text-fg/80"
                onDoubleClick={e => {
                  e.stopPropagation();
                  handleStartEdit(task);
                }}
              >
                {task.name}
              </div>
            )}
            <div className="text-[10px] text-fg/30 truncate">
              {task.progress}% · {task.planned.start}
            </div>
          </div>

          <div
            className={`flex items-center gap-0.5 flex-shrink-0 transition-opacity ${
              hoveredId === task.id || isSelected ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <button
              title={t.ajouterSousTache}
              className="p-1 rounded text-fg/40 hover:text-accent hover:bg-accent/10 transition-colors"
              onClick={e => {
                e.stopPropagation();
                onAddTask(task.id);
              }}
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              title={t.supprimerTache}
              className="p-1 rounded text-fg/40 hover:text-danger hover:bg-danger/10 transition-colors"
              onClick={e => {
                e.stopPropagation();
                onDeleteTask(task.id);
              }}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {dropPos === 'after' && dragId !== task.id && (
          <div className="h-0.5 mx-2 rounded-full" style={{ background: 'rgb(var(--primary))' }} />
        )}

        {hasChildren && !isCollapsed && children.map(child => renderTask(child, depth + 1))}
      </div>
    );
  };

  const rootTasks = tasks.filter(tk => !tk.parentId);

  return (
    <div
      className="flex-shrink-0 flex flex-col overflow-hidden"
      style={{ width, background: 'rgb(var(--bg-card))', borderRight: '1px solid rgb(var(--line) / 0.1)' }}
    >
      <div
        className="px-3 py-2 flex items-center justify-between"
        style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
      >
        <span className="text-xs font-semibold text-fg/50 uppercase tracking-wider">Tâches</span>
        <span className="text-xs text-fg/30">{tasks.length}</span>
      </div>

      <div
        className="flex-1 overflow-y-auto"
        onDragOver={e => e.preventDefault()}
        onContextMenu={e => openContextMenu(e, null)}
      >
        {tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-fg/30">
            <span className="text-sm text-center px-4">{t.aucuneTache}</span>
          </div>
        )}
        {rootTasks.map(tk => renderTask(tk))}
      </div>

      <div className="p-2" style={{ borderTop: '1px solid rgb(var(--line) / 0.1)' }}>
        <button
          onClick={() => onAddTask()}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-md text-xs font-medium transition-all"
          style={{
            color: 'rgb(var(--fg) / 0.6)',
            background: 'rgb(var(--fg) / 0.05)',
            border: '1px solid rgb(var(--line) / 0.1)',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.color = 'rgb(var(--fg))';
            (e.currentTarget as HTMLElement).style.background = 'rgb(var(--fg) / 0.1)';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgb(var(--primary) / 0.5)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.color = 'rgb(var(--fg) / 0.6)';
            (e.currentTarget as HTMLElement).style.background = 'rgb(var(--fg) / 0.05)';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgb(var(--line) / 0.1)';
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          {t.ajouterTache}
        </button>
      </div>

      {ctxMenu && (() => {
        if (ctxMenu.taskId === null) {
          return (
            <ContextMenu
              x={ctxMenu.x}
              y={ctxMenu.y}
              items={emptyAreaMenuItems}
              onClose={() => setCtxMenu(null)}
            />
          );
        }
        const task = tasks.find(tk => tk.id === ctxMenu.taskId);
        if (!task) return null;
        return (
          <ContextMenu
            x={ctxMenu.x}
            y={ctxMenu.y}
            items={buildMenuItems(task)}
            onClose={() => setCtxMenu(null)}
          />
        );
      })()}
    </div>
  );
};
