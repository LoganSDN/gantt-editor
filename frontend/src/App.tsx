import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { TaskForm } from './components/TaskForm';
import { FileManagerModal } from './components/FileManagerModal';
import { GanttChart } from './components/GanttChart';
import { ExportModal } from './components/ExportModal';
import { useGantt } from './hooks/useGantt';
import { useFiles, useToasts } from './hooks/useFiles';
import { ViewMode, ZoomLevel, Toast, Theme } from './types/gantt';
import { exportChart, ExportFormat } from './utils/export';
import { t } from './i18n';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

type SaveStatus = 'idle' | 'saving' | 'saved';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('comparison');
  const [zoom, setZoom] = useState<ZoomLevel>('week');
  const [theme, setTheme] = useState<Theme>('dark');
  const [currentFile, setCurrentFile] = useState<string | null>(null);
  const [fileManagerOpen, setFileManagerOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [scrollToTodayTrigger, setScrollToTodayTrigger] = useState(0);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);

  const ganttRef = useRef<HTMLDivElement>(null);

  const { toasts, addToast, removeToast } = useToasts();
  const { files, loading, listFiles, loadFile, saveFile, deleteFile } = useFiles(addToast);

  const {
    project,
    selectedTaskId,
    setSelectedTaskId,
    canUndo,
    canRedo,
    addTask,
    updateTask,
    deleteTask,
    reorderTasks,
    undo,
    redo,
    importProject,
    exportProject,
    updateProjectMeta,
    updateProjectStyle,
    newProject,
  } = useGantt();

  const selectedTask = project.tasks.find(tk => tk.id === selectedTaskId) ?? null;

  // Auto-save whenever project changes (debounced 800ms), skip first render
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    if (!currentFile) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    setSaveStatus('saving');
    autoSaveTimer.current = setTimeout(async () => {
      const ok = await saveFile(currentFile, exportProject());
      setSaveStatus(ok ? 'saved' : 'idle');
      if (ok) setTimeout(() => setSaveStatus('idle'), 2000);
    }, 800);
  }, [project]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Escape' && !isInput) {
        setSelectedTaskId(null);
      } else if (e.key === 'Delete' && !isInput && selectedTaskId) {
        deleteTask(selectedTaskId);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo, selectedTaskId, deleteTask, setSelectedTaskId]);

  const handleSaveAs = useCallback(async () => {
    const name = window.prompt(t.nomFichier, project.name.replace(/\s+/g, '_') + '.gantt');
    if (!name) return;
    const filename = name.endsWith('.gantt') ? name : name + '.gantt';
    const ok = await saveFile(filename, exportProject());
    if (ok) { setCurrentFile(filename); setSaveStatus('saved'); setTimeout(() => setSaveStatus('idle'), 2000); }
  }, [project.name, exportProject, saveFile]);

  const handleExportChart = useCallback(async (format: ExportFormat, quality: number) => {
    try {
      await exportChart(project, theme, viewMode, zoom, format, project.name.replace(/\s+/g, '_'), quality);
      addToast(t.exportReussi, 'success');
    } catch {
      addToast(t.exportErreur, 'error');
    }
  }, [project, theme, viewMode, zoom, addToast]);

  const handleNew = useCallback(() => {
    if (window.confirm(t.confirmerNouveauProjet)) {
      newProject();
      setCurrentFile(null);
      setSaveStatus('idle');
    }
  }, [newProject]);

  const handleRename = useCallback((name: string) => {
    updateProjectMeta({ name });
  }, [updateProjectMeta]);

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleLoadFile = useCallback(async (proj: typeof project) => {
    importProject(proj);
  }, [importProject]);

  const handleScrollToToday = useCallback(() => {
    setScrollToTodayTrigger(n => n + 1);
  }, []);

  const totalProgress = project.tasks.length > 0
    ? Math.round(project.tasks.reduce((sum, t) => sum + t.progress, 0) / project.tasks.length)
    : 0;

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
        onSaveAs={handleSaveAs}
        onExportOpen={() => setExportOpen(true)}
        onRename={handleRename}
        onViewMode={setViewMode}
        onZoom={setZoom}
        onTheme={setTheme}
        onBarStyle={(s) => updateProjectStyle({ barStyle: s })}
        onAutoMilestone={(v) => updateProjectStyle({ autoMilestone: v })}
        onUndo={undo}
        onRedo={redo}
        onScrollToToday={handleScrollToToday}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          tasks={project.tasks}
          selectedTaskId={selectedTaskId}
          collapsedIds={collapsedIds}
          onSelectTask={setSelectedTaskId}
          onAddTask={addTask}
          onDeleteTask={deleteTask}
          onUpdateTask={updateTask}
          onToggleCollapse={handleToggleCollapse}
          onReorderTasks={reorderTasks}
        />

        <GanttChart
          project={project}
          selectedTaskId={selectedTaskId}
          viewMode={viewMode}
          zoom={zoom}
          onSelectTask={setSelectedTaskId}
          onUpdateTask={updateTask}
          collapsedIds={collapsedIds}
          ganttRef={ganttRef}
          projectBarStyle={project.barStyle}
          autoMilestone={project.autoMilestone}
          scrollToTodayTrigger={scrollToTodayTrigger}
        />

        {selectedTask && (
          <TaskForm
            task={selectedTask}
            allTasks={project.tasks}
            onUpdate={updateTask}
            onDelete={deleteTask}
            onClose={() => setSelectedTaskId(null)}
          />
        )}
      </div>

      {fileManagerOpen && (
        <FileManagerModal
          onClose={() => setFileManagerOpen(false)}
          onLoad={handleLoadFile}
          onImportLocal={importProject}
          currentProject={exportProject()}
          listFiles={listFiles}
          loadFile={loadFile}
          deleteFile={deleteFile}
          saveFile={saveFile}
        />
      )}

      {exportOpen && (
        <ExportModal
          onExport={handleExportChart}
          onClose={() => setExportOpen(false)}
        />
      )}

      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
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

  const borders = {
    success: 'border-success/30',
    error: 'border-danger/30',
    info: 'border-accent/30',
  };

  return (
    <div
      className={`pointer-events-auto flex items-center gap-3 px-4 py-3 border ${borders[toast.type]} rounded-lg shadow-xl backdrop-blur-sm text-sm text-fg animate-in slide-in-from-right-4 duration-300`}
      style={{ minWidth: 240, maxWidth: 360, background: 'rgb(var(--bg-elevated))' }}
    >
      {icons[toast.type]}
      <span className="flex-1">{toast.message}</span>
      <button
        onClick={() => onRemove(toast.id)}
        className="text-fg/40 hover:text-fg transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
