import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { TaskForm } from './components/TaskForm';
import { FileManagerModal } from './components/FileManagerModal';
import { GanttChart } from './components/GanttChart';
import { ExportModal } from './components/ExportModal';
import { SaveAsModal } from './components/SaveAsModal';
import { Tutorial } from './components/Tutorial';
import { NewProjectModal } from './components/NewProjectModal';
import { useGantt } from './hooks/useGantt';
import { useFiles, useToasts } from './hooks/useFiles';
import { ViewMode, ZoomLevel, Toast, Theme } from './types/gantt';
import { exportChart, ExportFormat } from './utils/export';
import { parseGanttFile } from './utils/parseGantt';
import { t } from './i18n';
import { CheckCircle, AlertCircle, Info, X, RotateCcw } from 'lucide-react';

type SaveStatus = 'idle' | 'saving' | 'saved';

const PREFS_KEY = 'gantt:prefs';
const TUTORIAL_KEY = 'gantt:tutorial_seen';
const DRAFT_KEY = 'gantt:draft';

interface Prefs {
  theme?: Theme;
  sidebarWidth?: number;
  taskFormWidth?: number;
}

function loadPrefs(): Prefs {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); } catch { return {}; }
}

function loadDraftOnStartup() {
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return null;
  const result = parseGanttFile(raw);
  return result.ok ? result.project : null;
}

export default function App() {
  const prefs = loadPrefs();

  const [viewMode, setViewMode] = useState<ViewMode>('comparison');
  const [zoom, setZoom] = useState<ZoomLevel>('week');
  const [theme, setTheme] = useState<Theme>(prefs.theme ?? 'light');
  const [currentFile, setCurrentFile] = useState<string | null>(null);
  const [fileManagerOpen, setFileManagerOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [scrollToTodayTrigger, setScrollToTodayTrigger] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(() => !localStorage.getItem(TUTORIAL_KEY));
  // draft banner: true when a draft was auto-loaded at startup
  const [draftBanner, setDraftBanner] = useState(false);
  // new project modal
  const [newProjectModal, setNewProjectModal] = useState(false);

  const [sidebarWidth, setSidebarWidth] = useState(prefs.sidebarWidth ?? 280);
  const [taskFormWidth, setTaskFormWidth] = useState(prefs.taskFormWidth ?? 320);
  const resizeState = useRef<{ which: 'sidebar' | 'taskform'; startX: number; startW: number } | null>(null);

  // pending rename after task creation
  const [pendingEditId, setPendingEditId] = useState<string | null>(null);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);
  const ganttRef = useRef<HTMLDivElement>(null);

  const { toasts, addToast, removeToast } = useToasts();
  const { listFiles, loadFile, saveFile, deleteFile } = useFiles(addToast);

  const {
    project, selectedTaskId, setSelectedTaskId,
    canUndo, canRedo, addTask, updateTask, deleteTask, duplicateTask, moveTask, reorderTasks,
    undo, redo, importProject, exportProject, updateProjectMeta, updateProjectStyle, newProject,
  } = useGantt();

  const selectedTask = project.tasks.find(tk => tk.id === selectedTaskId) ?? null;

  // On mount: auto-load draft if available
  useEffect(() => {
    const draft = loadDraftOnStartup();
    if (!draft) return;
    importProject(draft);
    setDraftBanner(true);
  }, []);

  // Persist prefs (theme + panel widths)
  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme, sidebarWidth, taskFormWidth }));
  }, [theme, sidebarWidth, taskFormWidth]);

  // Save draft on every project change (debounced 1s)
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(exportProject()));
      } catch { /* storage full */ }
    }, 1000);

    // Auto-save to open file
    if (currentFile) {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      setSaveStatus('saving');
      autoSaveTimer.current = setTimeout(async () => {
        const ok = await saveFile(currentFile, exportProject());
        setSaveStatus(ok ? 'saved' : 'idle');
        if (ok) setTimeout(() => setSaveStatus('idle'), 2000);
      }, 800);
    }
  }, [project]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_KEY);
    setDraftBanner(false);
  }, []);

  // Resize panel mouse handlers
  const handleResizeMouseDown = useCallback((which: 'sidebar' | 'taskform', e: React.MouseEvent) => {
    e.preventDefault();
    const startW = which === 'sidebar' ? sidebarWidth : taskFormWidth;
    resizeState.current = { which, startX: e.clientX, startW };
  }, [sidebarWidth, taskFormWidth]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizeState.current) return;
      const { which, startX, startW } = resizeState.current;
      const delta = which === 'sidebar' ? e.clientX - startX : startX - e.clientX;
      const newW = Math.max(180, Math.min(520, startW + delta));
      if (which === 'sidebar') setSidebarWidth(newW);
      else setTaskFormWidth(newW);
    };
    const onUp = () => { resizeState.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Wrapped addTask: returns id and triggers inline rename
  const handleAddTask = useCallback((parentId?: string) => {
    const id = addTask(parentId);
    setPendingEditId(id);
    return id;
  }, [addTask]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
      else if (e.key === 'Escape' && !isInput) {
        if (fullscreen) setFullscreen(false);
        else setSelectedTaskId(null);
      }
      else if (e.key === 'Delete' && !isInput && selectedTaskId) { deleteTask(selectedTaskId); }
      else if (e.key === 'F11') { e.preventDefault(); setFullscreen(f => !f); }
      // N = new root task (when not typing in an input)
      else if (e.key === 'n' && !isInput && !e.metaKey && !e.ctrlKey && !e.altKey && !fullscreen) {
        e.preventDefault();
        handleAddTask();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo, selectedTaskId, deleteTask, setSelectedTaskId, fullscreen, handleAddTask]);

  // Browser fullscreen API sync
  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!fullscreen) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
    setFullscreen(f => !f);
  }, [fullscreen]);

  const handleSaveAs = useCallback(async (filename: string): Promise<boolean> => {
    const ok = await saveFile(filename, exportProject());
    if (ok) {
      setCurrentFile(filename);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
      clearDraft();
    }
    return ok;
  }, [exportProject, saveFile, clearDraft]);

  const handleExportChart = useCallback(async (format: ExportFormat, quality: number) => {
    try {
      await exportChart(project, theme, viewMode, zoom, format, project.name.replace(/\s+/g, '_'), quality);
      addToast(t.exportReussi, 'success');
    } catch { addToast(t.exportErreur, 'error'); }
  }, [project, theme, viewMode, zoom, addToast]);

  // "Nouveau projet" button → open the modal
  const handleNew = useCallback(() => {
    setNewProjectModal(true);
  }, []);

  const handleNewProjectConfirm = useCallback((name: string) => {
    newProject(name);
    setCurrentFile(null);
    setSaveStatus('idle');
    clearDraft();
    setNewProjectModal(false);
    setDraftBanner(false);
  }, [newProject, clearDraft]);

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsedIds(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }, []);

  const handleCloseTutorial = useCallback(() => {
    localStorage.setItem(TUTORIAL_KEY, '1');
    setTutorialOpen(false);
  }, []);

  const totalProgress = project.tasks.length > 0
    ? Math.round(project.tasks.reduce((sum, t) => sum + t.progress, 0) / project.tasks.length)
    : 0;

  // ── Fullscreen mode ─────────────────────────────────────────────────────────
  if (fullscreen) {
    return (
      <div className={`theme-${theme} h-screen overflow-hidden`} style={{ background: 'rgb(var(--bg-base))' }}>
        <GanttChart
          project={project}
          selectedTaskId={null}
          viewMode={viewMode}
          zoom={zoom}
          onSelectTask={() => {}}
          onUpdateTask={updateTask}
          onDeleteTask={deleteTask}
          onDuplicateTask={duplicateTask}
          onMoveTask={moveTask}
          onAddSubtask={addTask}
          collapsedIds={collapsedIds}
          ganttRef={ganttRef}
          projectBarStyle={project.barStyle}
          autoMilestone={project.autoMilestone}
          scrollToTodayTrigger={scrollToTodayTrigger}
        />
        <button
          onClick={toggleFullscreen}
          className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold shadow-xl transition-all hover:scale-105"
          style={{ background: 'rgb(var(--bg-card))', color: 'rgb(var(--fg) / 0.7)', border: '1px solid rgb(var(--line) / 0.15)' }}
          title="Quitter le plein écran (Échap)"
        >
          <X className="w-4 h-4" />
          Quitter le plein écran
        </button>
      </div>
    );
  }

  // ── Normal mode ─────────────────────────────────────────────────────────────
  return (
    <div className={`theme-${theme} h-screen flex flex-col overflow-hidden`} style={{ background: 'rgb(var(--bg-base))', color: 'rgb(var(--fg))' }}>
      <Toolbar
        projectName={project.name}
        currentFile={currentFile}
        viewMode={viewMode}
        zoom={zoom}
        theme={theme}
        barStyle={project.barStyle}
        autoMilestone={project.autoMilestone}
        canUndo={canUndo}
        canRedo={canRedo}
        saveStatus={saveStatus}
        totalProgress={totalProgress}
        onNew={handleNew}
        onOpen={() => setFileManagerOpen(true)}
        onSaveAs={() => setSaveAsOpen(true)}
        onExportOpen={() => setExportOpen(true)}
        onRename={name => updateProjectMeta({ name })}
        onViewMode={setViewMode}
        onZoom={setZoom}
        onTheme={setTheme}
        onBarStyle={s => updateProjectStyle({ barStyle: s })}
        onAutoMilestone={v => updateProjectStyle({ autoMilestone: v })}
        onUndo={undo}
        onRedo={redo}
        onScrollToToday={() => setScrollToTodayTrigger(n => n + 1)}
        onFullscreen={toggleFullscreen}
        onTutorial={() => setTutorialOpen(true)}
      />

      {/* Draft auto-loaded banner */}
      {draftBanner && (
        <div
          className="flex items-center gap-3 px-4 py-2 text-xs"
          style={{
            background: 'rgb(var(--primary) / 0.1)',
            borderBottom: '1px solid rgb(var(--primary) / 0.18)',
            color: 'rgb(var(--fg) / 0.8)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgb(var(--primary))' }} />
          <span className="flex-1">Votre brouillon non sauvegardé a été restauré automatiquement.</span>
          <button
            onClick={() => setNewProjectModal(true)}
            className="px-3 py-1 rounded text-xs font-semibold transition-colors"
            style={{ background: 'rgb(var(--primary))', color: '#fff' }}
          >
            Nouveau projet
          </button>
          <button
            onClick={() => setDraftBanner(false)}
            className="p-1 rounded text-fg/40 hover:text-fg transition-colors"
            title="Fermer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          tasks={project.tasks}
          selectedTaskId={selectedTaskId}
          collapsedIds={collapsedIds}
          width={sidebarWidth}
          pendingEditId={pendingEditId}
          onPendingEditClear={() => setPendingEditId(null)}
          onSelectTask={setSelectedTaskId}
          onAddTask={handleAddTask}
          onDeleteTask={deleteTask}
          onUpdateTask={updateTask}
          onDuplicate={duplicateTask}
          onMoveTask={moveTask}
          onToggleCollapse={handleToggleCollapse}
          onReorderTasks={reorderTasks}
        />

        {/* Sidebar resize handle */}
        <div
          className="flex-shrink-0 w-1 cursor-col-resize hover:bg-primary/40 transition-colors active:bg-primary/60"
          style={{ background: 'rgb(var(--line) / 0.1)' }}
          onMouseDown={e => handleResizeMouseDown('sidebar', e)}
        />

        <GanttChart
          project={project}
          selectedTaskId={selectedTaskId}
          viewMode={viewMode}
          zoom={zoom}
          onSelectTask={setSelectedTaskId}
          onUpdateTask={updateTask}
          onDeleteTask={deleteTask}
          onDuplicateTask={duplicateTask}
          onMoveTask={moveTask}
          onAddSubtask={addTask}
          collapsedIds={collapsedIds}
          ganttRef={ganttRef}
          projectBarStyle={project.barStyle}
          autoMilestone={project.autoMilestone}
          scrollToTodayTrigger={scrollToTodayTrigger}
        />

        {selectedTask && (
          <>
            {/* TaskForm resize handle */}
            <div
              className="flex-shrink-0 w-1 cursor-col-resize hover:bg-primary/40 transition-colors active:bg-primary/60"
              style={{ background: 'rgb(var(--line) / 0.1)' }}
              onMouseDown={e => handleResizeMouseDown('taskform', e)}
            />
            <TaskForm
              task={selectedTask}
              allTasks={project.tasks}
              width={taskFormWidth}
              onUpdate={updateTask}
              onDelete={deleteTask}
              onClose={() => setSelectedTaskId(null)}
            />
          </>
        )}
      </div>

      {fileManagerOpen && (
        <FileManagerModal
          onClose={() => setFileManagerOpen(false)}
          onLoad={p => { importProject(p); clearDraft(); }}
          onImportLocal={p => { importProject(p); clearDraft(); }}
          currentProject={exportProject()}
          listFiles={listFiles}
          loadFile={loadFile}
          deleteFile={deleteFile}
          saveFile={saveFile}
        />
      )}

      {exportOpen && <ExportModal onExport={handleExportChart} onClose={() => setExportOpen(false)} />}

      {saveAsOpen && (
        <SaveAsModal
          projectName={project.name}
          project={exportProject()}
          onSaveLocal={handleSaveAs}
          onClose={() => setSaveAsOpen(false)}
        />
      )}

      {newProjectModal && (
        <NewProjectModal
          warning={draftBanner ? 'Le brouillon en cours sera perdu.' : undefined}
          onConfirm={handleNewProjectConfirm}
          onCancel={() => setNewProjectModal(false)}
        />
      )}

      {tutorialOpen && <Tutorial onClose={handleCloseTutorial} />}

      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />)}
      </div>
    </div>
  );
}

const ToastItem: React.FC<{ toast: Toast; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
  const icons = {
    success: <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-danger flex-shrink-0" />,
    info: <Info className="w-4 h-4 text-accent flex-shrink-0" />,
  };
  const borders = { success: 'border-success/30', error: 'border-danger/30', info: 'border-accent/30' };
  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 px-4 py-3 border ${borders[toast.type]} rounded-lg shadow-xl backdrop-blur-sm text-sm text-fg animate-in slide-in-from-right-4 duration-300`}
      style={{ minWidth: 240, maxWidth: 360, background: 'rgb(var(--bg-elevated))' }}
    >
      {icons[toast.type]}
      <span className="flex-1">{toast.message}</span>
      <button onClick={() => onRemove(toast.id)} className="text-fg/40 hover:text-fg transition-colors">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
