import React, { useEffect, useState, useRef } from 'react';
import { X, Search, Trash2, FolderOpen, Upload, Download } from 'lucide-react';
import { FileInfo, GanttProject } from '../types/gantt';
import { parseGanttFile } from '../utils/parseGantt';
import { t } from '../i18n';

interface Props {
  onClose: () => void;
  onLoad: (project: GanttProject) => void;
  onImportLocal: (project: GanttProject) => void;
  currentProject: GanttProject;
  listFiles: () => Promise<FileInfo[]>;
  loadFile: (filename: string) => Promise<GanttProject | null>;
  deleteFile: (filename: string) => Promise<boolean>;
  saveFile: (filename: string, data: GanttProject) => Promise<boolean>;
}

export const FileManagerModal: React.FC<Props> = ({
  onClose,
  onLoad,
  onImportLocal,
  currentProject,
  listFiles,
  loadFile,
  deleteFile,
  saveFile,
}) => {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoading(true);
    listFiles().then(f => {
      setFiles(f);
      setLoading(false);
    });
  }, []);

  const handleOpen = async (filename: string) => {
    const data = await loadFile(filename);
    if (data) {
      onLoad(data);
      onClose();
    }
  };

  const handleDelete = async (filename: string) => {
    const ok = await deleteFile(filename);
    if (ok) setFiles(f => f.filter(x => x.filename !== filename));
    setDeleting(null);
  };

  const [importError, setImportError] = useState<string | null>(null);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = ev => {
      const raw = ev.target?.result as string;
      const result = parseGanttFile(raw);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      if (result.warnings.length > 0) {
        console.warn('[GanttEditor] Import warnings:', result.warnings);
      }
      onImportLocal(result.project);
      onClose();
    };
    reader.readAsText(file);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(currentProject, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentProject.name.replace(/\s+/g, '_')}.gantt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = files.filter(f =>
    f.filename.toLowerCase().includes(search.toLowerCase())
  );

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('fr-FR');
    } catch { return iso; }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div
        className="relative w-full max-w-2xl backdrop-blur-xl rounded-xl shadow-2xl flex flex-col max-h-[80vh]"
        style={{ background: 'rgb(var(--bg-card) / 0.95)', border: '1px solid rgb(var(--line) / 0.1)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
        >
          <h2 className="text-base font-semibold text-fg">{t.gestionnaireFichiers}</h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-fg/40 hover:text-fg hover:bg-fg/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + actions */}
        <div
          className="px-6 py-3 flex items-center gap-3"
          style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}
        >
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fg/30" />
            <input
              className="w-full rounded-lg pl-9 pr-3 py-2 text-sm outline-none transition-colors"
              style={{
                background: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--line) / 0.1)',
                color: 'rgb(var(--fg))',
              }}
              placeholder={t.rechercherFichier}
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-fg/70 hover:text-fg transition-colors"
            style={{ background: 'rgb(var(--fg) / 0.1)' }}
          >
            <Upload className="w-4 h-4" />
            Importer
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-accent transition-colors"
            style={{ background: 'rgb(var(--accent) / 0.1)' }}
          >
            <Download className="w-4 h-4" />
            Exporter
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gantt,.json"
            className="hidden"
            onChange={handleImport}
          />
        </div>

        {/* Import error */}
        {importError && (
          <div
            className="mx-6 mt-3 flex items-start gap-2.5 px-3 py-2.5 rounded-lg text-xs"
            style={{
              background: 'rgb(var(--danger) / 0.1)',
              border: '1px solid rgb(var(--danger) / 0.25)',
              color: 'rgb(var(--danger))',
            }}
          >
            <span className="flex-1">⚠ {importError}</span>
            <button onClick={() => setImportError(null)} className="opacity-60 hover:opacity-100">✕</button>
          </div>
        )}

        {/* File list */}
        <div className="flex-1 overflow-y-auto px-6 py-3">
          {loading && (
            <div className="flex items-center justify-center h-32 text-fg/30 text-sm">
              Chargement…
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 gap-2 text-fg/30">
              <span className="text-sm">{t.aucunFichier}</span>
              <span className="text-xs">Sauvegardez votre projet ou importez un fichier .gantt</span>
            </div>
          )}
          {!loading && filtered.map(f => (
            <div
              key={f.filename}
              className="flex items-center gap-3 py-3 rounded-lg px-2 transition-colors group"
              style={{ borderBottom: '1px solid rgb(var(--line) / 0.05)' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'rgb(var(--fg) / 0.05)'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-fg truncate">{f.filename}</div>
                <div className="text-xs text-fg/30">
                  {formatDate(f.modified)} · {formatSize(f.size)}
                </div>
              </div>

              {deleting === f.filename ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-danger">{t.confirmerSuppression}</span>
                  <button
                    onClick={() => handleDelete(f.filename)}
                    className="px-2 py-1 text-xs bg-danger/20 hover:bg-danger/30 text-danger rounded transition-colors"
                  >
                    Oui
                  </button>
                  <button
                    onClick={() => setDeleting(null)}
                    className="px-2 py-1 text-xs text-fg/60 rounded transition-colors"
                    style={{ background: 'rgb(var(--fg) / 0.1)' }}
                  >
                    Non
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setDeleting(f.filename)}
                    className="p-1.5 rounded text-fg/40 hover:text-danger hover:bg-danger/10 transition-colors"
                    title={t.supprimer}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleOpen(f.filename)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary/20 hover:bg-primary/30 text-primary text-xs font-medium transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {t.charger}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div
          className="px-6 py-3 flex items-center justify-between"
          style={{ borderTop: '1px solid rgb(var(--line) / 0.1)' }}
        >
          <span className="text-xs text-fg/30">{files.length} projet{files.length !== 1 ? 's' : ''} sauvegardé{files.length !== 1 ? 's' : ''}</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm transition-colors text-fg/70 hover:text-fg hover:bg-fg/10"
          >
            {t.fermer}
          </button>
        </div>
      </div>
    </div>
  );
};
