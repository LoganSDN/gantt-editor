import React, { useState, useRef, useEffect } from 'react';
import {
  BarChart2, FilePlus, FolderOpen, Download, ChevronDown, Palette, Sun, Moon, Sliders, Undo2, Redo2,
  CalendarCheck, Check, Loader2, Maximize2, HelpCircle,
} from 'lucide-react';
import { ViewMode, ZoomLevel, Theme, BarStyle } from '../types/gantt';
import { t } from '../i18n';
import { StylePanel } from './StylePanel';

type SaveStatus = 'idle' | 'saving' | 'saved';

interface Props {
  projectName: string;
  currentFile: string | null;
  viewMode: ViewMode;
  zoom: ZoomLevel;
  theme: Theme;
  barStyle: BarStyle;
  autoMilestone: boolean;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: SaveStatus;
  totalProgress: number;
  onNew: () => void;
  onOpen: () => void;
  onSaveAs: () => void;
  onExportOpen: () => void;
  onRename: (name: string) => void;
  onViewMode: (v: ViewMode) => void;
  onZoom: (z: ZoomLevel) => void;
  onTheme: (th: Theme) => void;
  onBarStyle: (s: BarStyle) => void;
  onAutoMilestone: (v: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onScrollToToday: () => void;
  onFullscreen: () => void;
  onTutorial: () => void;
}

export const Toolbar: React.FC<Props> = (props) => {
  const {
    projectName, currentFile, viewMode, zoom, theme, barStyle, autoMilestone,
    canUndo, canRedo, saveStatus, totalProgress,
    onNew, onOpen, onSaveAs, onExportOpen, onRename,
    onViewMode, onZoom, onTheme, onBarStyle, onAutoMilestone, onUndo, onRedo, onScrollToToday,
    onFullscreen, onTutorial,
  } = props;

  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState(projectName);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setNameVal(projectName); }, [projectName]);
  useEffect(() => { if (editingName) nameRef.current?.select(); }, [editingName]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (zoomRef.current  && !zoomRef.current.contains(e.target as Node))  setZoomOpen(false);
      if (themeRef.current && !themeRef.current.contains(e.target as Node))  setThemeOpen(false);
      if (styleRef.current && !styleRef.current.contains(e.target as Node))  setStyleOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleNameBlur = () => {
    setEditingName(false);
    if (nameVal.trim()) onRename(nameVal.trim());
    else setNameVal(projectName);
  };

  const zoomOptions: { value: ZoomLevel; label: string }[] = [
    { value: 'day', label: t.zoom1Jour },
    { value: 'week', label: t.zoomSemaine },
    { value: 'month', label: t.zoomMois },
    { value: 'quarter', label: t.zoomTrimestre },
  ];

  const viewModes: { value: ViewMode; label: string }[] = [
    { value: 'planned', label: t.previsionnel },
    { value: 'actual', label: t.reel },
    { value: 'comparison', label: t.comparaison },
  ];

  const themes: { value: Theme; label: string; icon: React.ReactNode }[] = [
    { value: 'dark', label: t.themeSombre, icon: <Moon className="w-3.5 h-3.5" /> },
    { value: 'light', label: t.themeBlanc, icon: <Sun className="w-3.5 h-3.5" /> },
    { value: 'solarized', label: t.themeSolarized, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#268bd2' }} /> },
    { value: 'owl', label: t.themeOwl, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#82aaff' }} /> },
    { value: 'nord', label: t.themeNord, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#88c0d0' }} /> },
    { value: 'dracula', label: t.themeDracula, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#bd93f9' }} /> },
    { value: 'monokai', label: t.themeMonokai, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#f92672' }} /> },
    { value: 'rosepine', label: t.themeRosepine, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#c4a7e7' }} /> },
    { value: 'catppuccin', label: t.themeCatppuccin, icon: <div className="w-3 h-3 rounded-full" style={{ background: '#cba6f7' }} /> },
  ];

  const currentZoomLabel = zoomOptions.find(z => z.value === zoom)?.label ?? zoom;

  const progressColor = totalProgress >= 80 ? '#22c55e' : totalProgress >= 50 ? '#f59e0b' : '#64748b';

  return (
    <div
      className="h-12 flex items-center px-3 gap-3 flex-shrink-0 z-30"
      style={{ background: 'rgb(var(--bg-card))', borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 mr-2">
        <BarChart2 className="w-5 h-5 text-primary" />
        <span className="font-bold text-sm bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent whitespace-nowrap">
          {t.appName}
        </span>
      </div>

      <div className="w-px h-6 bg-line/10" />

      {/* File actions */}
      <div className="flex items-center gap-1">
        <TBtn onClick={onNew} title={t.nouveau}><FilePlus className="w-4 h-4" /></TBtn>
        <TBtn onClick={onOpen} title={t.ouvrir}><FolderOpen className="w-4 h-4" /></TBtn>
        <button
          onClick={onSaveAs}
          className="px-2 py-1 text-xs rounded text-fg/70 hover:text-fg hover:bg-fg/10 transition-colors"
        >
          {t.enregistrerSous}
        </button>
        <TBtn onClick={onExportOpen} title={t.exporter}><Download className="w-4 h-4" /></TBtn>
      </div>

      <div className="w-px h-6 bg-line/10" />

      {/* Project name */}
      <div className="flex items-center gap-1.5 min-w-0">
        {editingName ? (
          <input
            ref={nameRef}
            className="rounded px-2 py-0.5 text-sm outline-none w-48"
            style={{
              background: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--primary) / 0.5)',
              color: 'rgb(var(--fg))',
            }}
            value={nameVal}
            onChange={e => setNameVal(e.target.value)}
            onBlur={handleNameBlur}
            onKeyDown={e => {
              if (e.key === 'Enter') handleNameBlur();
              if (e.key === 'Escape') { setNameVal(projectName); setEditingName(false); }
            }}
          />
        ) : (
          <button
            className="text-sm text-fg/80 hover:text-fg px-2 py-0.5 rounded hover:bg-fg/10 transition-colors truncate max-w-[180px]"
            onClick={() => setEditingName(true)}
            title={t.renommerProjet}
          >
            {projectName}
          </button>
        )}
        {currentFile && (
          <span className="text-xs text-fg/30 truncate">[{currentFile}]</span>
        )}

        {/* Auto-save status */}
        {saveStatus === 'saving' && (
          <span className="flex items-center gap-1 text-[10px] text-fg/40">
            <Loader2 className="w-3 h-3 animate-spin" />
            Enregistrement…
          </span>
        )}
        {saveStatus === 'saved' && (
          <span className="flex items-center gap-1 text-[10px] text-success/70">
            <Check className="w-3 h-3" />
            Enregistré
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* Project overall progress pill */}
      <div
        className="flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-medium"
        style={{ background: 'rgb(var(--bg-elevated))', border: '1px solid rgb(var(--line) / 0.1)' }}
        title="Avancement global du projet"
      >
        <div className="w-20 h-1.5 rounded-full" style={{ background: 'rgb(var(--line) / 0.15)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${totalProgress}%`, background: progressColor }}
          />
        </div>
        <span style={{ color: progressColor }}>{totalProgress}%</span>
      </div>

      <div className="w-px h-6 bg-line/10" />

      {/* Scroll to today */}
      <TBtn onClick={onScrollToToday} title="Aller à aujourd'hui">
        <CalendarCheck className="w-4 h-4" />
      </TBtn>

      {/* Undo / Redo */}
      <div className="flex items-center gap-1">
        <TBtn onClick={onUndo} disabled={!canUndo} title="Annuler (Ctrl+Z)"><Undo2 className="w-4 h-4" /></TBtn>
        <TBtn onClick={onRedo} disabled={!canRedo} title="Rétablir (Ctrl+Y)"><Redo2 className="w-4 h-4" /></TBtn>
      </div>

      <div className="w-px h-6 bg-line/10" />

      {/* View mode toggle */}
      <div
        className="flex items-center rounded-md p-0.5 gap-0.5"
        style={{ background: 'rgb(var(--bg-elevated))' }}
      >
        {viewModes.map(vm => (
          <button
            key={vm.value}
            onClick={() => onViewMode(vm.value)}
            className="px-3 py-1 text-xs font-medium rounded transition-colors"
            style={
              viewMode === vm.value
                ? { background: 'rgb(var(--primary))', color: '#fff' }
                : { color: 'rgb(var(--fg) / 0.5)' }
            }
          >
            {vm.label}
          </button>
        ))}
      </div>

      <div className="w-px h-6 bg-line/10" />

      {/* Zoom dropdown */}
      <div className="relative" ref={zoomRef}>
        <button
          onClick={() => setZoomOpen(o => !o)}
          className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md text-fg/80 hover:text-fg hover:bg-fg/10 transition-colors"
          style={{ background: 'rgb(var(--bg-elevated))' }}
        >
          {currentZoomLabel}
          <ChevronDown className="w-3 h-3" />
        </button>
        {zoomOpen && (
          <div
            className="absolute right-0 top-full mt-1 rounded-md shadow-xl z-50 min-w-[120px]"
            style={{ background: 'rgb(var(--bg-elevated))', border: '1px solid rgb(var(--line) / 0.1)' }}
          >
            {zoomOptions.map(z => (
              <button
                key={z.value}
                onClick={() => { onZoom(z.value); setZoomOpen(false); }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-fg/10 transition-colors"
                style={{ color: zoom === z.value ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.7)', fontWeight: zoom === z.value ? 600 : 400 }}
              >
                {z.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Style picker */}
      <div className="relative" ref={styleRef}>
        <button
          onClick={() => { setStyleOpen(o => !o); setThemeOpen(false); setZoomOpen(false); }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-fg/70 hover:text-fg hover:bg-fg/10 transition-colors"
          style={{
            background: styleOpen ? 'rgb(var(--primary) / 0.15)' : 'rgb(var(--bg-elevated))',
            color: styleOpen ? 'rgb(var(--primary))' : undefined,
          }}
          title={t.stylesTaches}
        >
          <Sliders className="w-3.5 h-3.5" />
          <ChevronDown className="w-3 h-3" />
        </button>
        {styleOpen && (
          <StylePanel
            barStyle={barStyle}
            autoMilestone={autoMilestone}
            onChange={(s) => { onBarStyle(s); }}
            onToggleMilestone={(v) => { onAutoMilestone(v); }}
            onClose={() => setStyleOpen(false)}
          />
        )}
      </div>

      {/* Fullscreen + Tutorial */}
      <TBtn onClick={onFullscreen} title="Plein écran (F11)"><Maximize2 className="w-4 h-4" /></TBtn>
      <TBtn onClick={onTutorial} title="Aide / À propos"><HelpCircle className="w-4 h-4" /></TBtn>

      {/* Theme picker */}
      <div className="relative" ref={themeRef}>
        <button
          onClick={() => setThemeOpen(o => !o)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-fg/70 hover:text-fg hover:bg-fg/10 transition-colors"
          style={{ background: 'rgb(var(--bg-elevated))' }}
          title={t.theme}
        >
          <Palette className="w-3.5 h-3.5" />
          <ChevronDown className="w-3 h-3" />
        </button>
        {themeOpen && (
          <div
            className="absolute right-0 top-full mt-1 rounded-md shadow-xl z-50 min-w-[150px]"
            style={{ background: 'rgb(var(--bg-elevated))', border: '1px solid rgb(var(--line) / 0.1)' }}
          >
            <div className="px-3 py-1.5 text-[10px] font-semibold text-fg/40 uppercase tracking-wider">
              {t.theme}
            </div>
            {themes.map(th => (
              <button
                key={th.value}
                onClick={() => { onTheme(th.value); setThemeOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-fg/10 transition-colors"
                style={{ color: theme === th.value ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.7)', fontWeight: theme === th.value ? 600 : 400 }}
              >
                {th.icon}
                {th.label}
                {theme === th.value && <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: 'rgb(var(--primary))' }} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const TBtn: React.FC<{ onClick: () => void; disabled?: boolean; title?: string; children: React.ReactNode }> = ({ onClick, disabled, title, children }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    className="p-1.5 rounded transition-colors"
    style={{ color: disabled ? 'rgb(var(--fg) / 0.2)' : 'rgb(var(--fg) / 0.6)', cursor: disabled ? 'not-allowed' : 'pointer' }}
    onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLElement).style.background = 'rgb(var(--fg) / 0.1)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
  >
    {children}
  </button>
);
