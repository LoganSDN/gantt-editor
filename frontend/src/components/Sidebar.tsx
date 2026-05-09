import React, { useState, useRef, useCallback } from 'react';
import { Plus, Trash2, ChevronRight, ChevronDown, GripVertical } from 'lucide-react';
import { GanttTask } from '../types/gantt';
import { t } from '../i18n';

const ROW_HEIGHT = 48;

interface Props {
  tasks: GanttTask[];
  selectedTaskId: string | null;
  collapsedIds: Set<string>;
  onSelectTask: (id: string | null) => void;
  onAddTask: (parentId?: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateTask: (id: string, partial: Partial<GanttTask>) => void;
  onToggleCollapse: (id: string) => void;
  onReorderTasks: (tasks: GanttTask[]) => void;
}

// Returns the full subtree rooted at taskId (inclusive), in DFS order,
// preserving original array ordering for children.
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

// Builds the visible ordered list (depth-first, respecting collapsed state)
function buildVisibleList(tasks: GanttTask[], collapsedIds: Set<string>): GanttTask[] {
  const result: GanttTask[] = [];
  function walk(parentId?: string) {
    tasks.filter(t => t.parentId === parentId).forEach(t => {
      result.push(t);
      if (!collapsedIds.has(t.id)) walk(t.id);
    });
  }
  walk(undefined);
  return result;
}

// Move dragId's subtree before/after targetId in the flat tasks array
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
  onSelectTask,
  onAddTask,
  onDeleteTask,
  onUpdateTask,
  onToggleCollapse,
  onReorderTasks,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  // Drag state — using state so indicator re-renders
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; position: 'before' | 'after' } | null>(null);
  const dragCounter = useRef(0); // tracks nested dragenter/dragleave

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
    // Delay so the ghost image is captured before opacity changes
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
    // Only clear when fully leaving the list area; individual row leave is noisy
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetId: string, position: 'before' | 'after') => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) { resetDrag(); return; }
    // Prevent dropping a parent onto one of its own descendants
    const subtreeIds = new Set(getSubtree(tasks, sourceId).map(t => t.id));
    if (subtreeIds.has(targetId)) { resetDrag(); return; }
    onReorderTasks(reorder(tasks, sourceId, targetId, position));
    resetDrag();
  }, [tasks, onReorderTasks]);

  const resetDrag = () => {
    setDragId(null);
    setDropTarget(null);
  };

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
        {/* Drop indicator — above */}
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
          {/* Drag handle */}
          <GripVertical
            className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-40 transition-opacity cursor-grab active:cursor-grabbing"
            style={{ color: 'rgb(var(--fg))' }}
          />

          {/* Collapse toggle */}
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

          {/* Color dot */}
          <div
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: task.color }}
          />

          {/* Name */}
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

          {/* Actions on hover */}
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

        {/* Drop indicator — below */}
        {dropPos === 'after' && dragId !== task.id && (
          <div className="h-0.5 mx-2 rounded-full" style={{ background: 'rgb(var(--primary))' }} />
        )}

        {/* Children */}
        {hasChildren && !isCollapsed && children.map(child => renderTask(child, depth + 1))}
      </div>
    );
  };

  const rootTasks = tasks.filter(tk => !tk.parentId);

  return (
    <div
      className="w-[300px] flex-shrink-0 flex flex-col overflow-hidden"
      style={{ background: 'rgb(var(--bg-card))', borderRight: '1px solid rgb(var(--line) / 0.1)' }}
    >
      {/* Header */}
      <div
        className="px-3 py-2 flex items-center justify-between"
        style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
      >
        <span className="text-xs font-semibold text-fg/50 uppercase tracking-wider">Tâches</span>
        <span className="text-xs text-fg/30">{tasks.length}</span>
      </div>

      {/* Task list */}
      <div
        className="flex-1 overflow-y-auto"
        onDragOver={e => e.preventDefault()}
      >
        {tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-fg/30">
            <span className="text-sm text-center px-4">{t.aucuneTache}</span>
          </div>
        )}
        {rootTasks.map(tk => renderTask(tk))}
      </div>

      {/* Add task button */}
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
    </div>
  );
};
