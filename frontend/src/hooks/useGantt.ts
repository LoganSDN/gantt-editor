import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { GanttProject, GanttTask, BarStyle } from '../types/gantt';
import { TASK_COLORS } from '../utils/colors';
import { toDateString, addDays } from '../utils/dates';

const MAX_HISTORY = 50;

function today(): string {
  return toDateString(new Date());
}
function inDays(n: number): string {
  return toDateString(addDays(new Date(), n));
}

const SAMPLE_PROJECT: GanttProject = {
  id: uuidv4(),
  name: 'Mon Premier Projet',
  description: '',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  barStyle: 'rounded',
  autoMilestone: true,
  tasks: [
    {
      id: 'task-1',
      name: 'Cadrage & Planification',
      color: TASK_COLORS[0],
      planned: { start: toDateString(addDays(new Date(), -14)), end: toDateString(addDays(new Date(), -7)) },
      actual: { start: toDateString(addDays(new Date(), -14)), end: toDateString(addDays(new Date(), -6)) },
      progress: 100,
      dependencies: [],
      level: 0,
    },
    {
      id: 'task-2',
      name: 'Conception',
      color: TASK_COLORS[1],
      planned: { start: toDateString(addDays(new Date(), -7)), end: today() },
      actual: { start: toDateString(addDays(new Date(), -6)), end: inDays(2) },
      progress: 70,
      dependencies: ['task-1'],
      level: 0,
    },
    {
      id: 'task-3',
      name: 'Développement',
      color: TASK_COLORS[2],
      planned: { start: today(), end: inDays(14) },
      progress: 10,
      dependencies: ['task-2'],
      level: 0,
    },
    {
      id: 'task-4',
      name: 'Tests & Recette',
      color: TASK_COLORS[3],
      planned: { start: inDays(14), end: inDays(21) },
      progress: 0,
      dependencies: ['task-3'],
      level: 0,
    },
    {
      id: 'task-fin',
      name: 'Livraison',
      color: TASK_COLORS[4],
      planned: { start: inDays(21), end: inDays(21) },
      progress: 0,
      dependencies: ['task-4'],
      level: 0,
      isMilestone: true,
      notes: 'Jalon de livraison finale',
    },
  ],
};

export function useGantt() {
  const [project, setProject] = useState<GanttProject>(SAMPLE_PROJECT);
  const [history, setHistory] = useState<GanttProject[]>([]);
  const [future, setFuture] = useState<GanttProject[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const pushHistory = useCallback((prev: GanttProject) => {
    setHistory(h => [...h.slice(-MAX_HISTORY + 1), prev]);
    setFuture([]);
  }, []);

  const mutate = useCallback((updater: (p: GanttProject) => GanttProject) => {
    setProject(prev => {
      pushHistory(prev);
      const next = updater(prev);
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, [pushHistory]);

  const undo = useCallback(() => {
    setHistory(h => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setFuture(f => [project, ...f]);
      setProject(prev);
      return h.slice(0, -1);
    });
  }, [project]);

  const redo = useCallback(() => {
    setFuture(f => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory(h => [...h, project]);
      setProject(next);
      return f.slice(1);
    });
  }, [project]);

  const addTask = useCallback((parentId?: string) => {
    const newTask: GanttTask = {
      id: uuidv4(),
      name: 'Nouvelle tâche',
      color: TASK_COLORS[Math.floor(Math.random() * TASK_COLORS.length)],
      planned: { start: today(), end: inDays(7) },
      progress: 0,
      dependencies: [],
      parentId,
      level: parentId ? 1 : 0,
    };
    mutate(p => {
      const tasks = [...p.tasks];
      if (parentId) {
        // Insert after the last descendant of parentId (BFS)
        let insertIdx = tasks.findIndex(t => t.id === parentId);
        const queue = [parentId];
        while (queue.length > 0) {
          const pid = queue.shift()!;
          tasks.forEach((t, i) => {
            if (t.parentId === pid) {
              if (i > insertIdx) insertIdx = i;
              queue.push(t.id);
            }
          });
        }
        tasks.splice(insertIdx + 1, 0, newTask);
      } else {
        tasks.push(newTask);
      }
      return { ...p, tasks };
    });
    setSelectedTaskId(newTask.id);
    return newTask.id;
  }, [mutate]);

  const duplicateTask = useCallback((id: string) => {
    mutate(p => {
      const idx = p.tasks.findIndex(t => t.id === id);
      if (idx === -1) return p;
      const src = p.tasks[idx];
      const clone: GanttTask = { ...src, id: uuidv4(), name: src.name + ' (copie)', dependencies: [] };
      const tasks = [...p.tasks];
      tasks.splice(idx + 1, 0, clone);
      return { ...p, tasks };
    });
  }, [mutate]);

  const reorderTasks = useCallback((newTasks: GanttTask[]) => {
    mutate(p => ({ ...p, tasks: newTasks }));
  }, [mutate]);

  const updateTask = useCallback((id: string, partial: Partial<GanttTask>) => {
    mutate(p => ({
      ...p,
      tasks: p.tasks.map(t => t.id === id ? { ...t, ...partial } : t),
    }));
  }, [mutate]);

  const deleteTask = useCallback((id: string) => {
    mutate(p => ({
      ...p,
      tasks: p.tasks.filter(t => t.id !== id && t.parentId !== id),
    }));
    setSelectedTaskId(sel => sel === id ? null : sel);
  }, [mutate]);

  const moveTask = useCallback((id: string, direction: 'up' | 'down') => {
    mutate(p => {
      const tasks = [...p.tasks];
      const idx = tasks.findIndex(t => t.id === id);
      if (idx === -1) return p;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= tasks.length) return p;
      [tasks[idx], tasks[swapIdx]] = [tasks[swapIdx], tasks[idx]];
      return { ...p, tasks };
    });
  }, [mutate]);

  const importProject = useCallback((data: GanttProject) => {
    pushHistory(project);
    setProject({ ...data, updatedAt: new Date().toISOString() });
    setSelectedTaskId(null);
  }, [project, pushHistory]);

  const exportProject = useCallback((): GanttProject => {
    return { ...project, updatedAt: new Date().toISOString() };
  }, [project]);

  const updateProjectMeta = useCallback((partial: Partial<Pick<GanttProject, 'name' | 'description'>>) => {
    mutate(p => ({ ...p, ...partial }));
  }, [mutate]);

  const updateProjectStyle = useCallback((partial: Partial<Pick<GanttProject, 'barStyle' | 'autoMilestone'>>) => {
    mutate(p => ({ ...p, ...partial }));
  }, [mutate]);

  const newProject = useCallback((name = 'Nouveau projet') => {
    const p: GanttProject = {
      id: uuidv4(),
      name,
      description: '',
      tasks: [],
      barStyle: 'rounded',
      autoMilestone: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    pushHistory(project);
    setProject(p);
    setSelectedTaskId(null);
  }, [project, pushHistory]);

  return {
    project,
    selectedTaskId,
    setSelectedTaskId,
    canUndo: history.length > 0,
    canRedo: future.length > 0,
    addTask,
    updateTask,
    deleteTask,
    duplicateTask,
    moveTask,
    reorderTasks,
    undo,
    redo,
    importProject,
    exportProject,
    updateProjectMeta,
    updateProjectStyle,
    newProject: newProject as (name?: string) => void,
  };
}
