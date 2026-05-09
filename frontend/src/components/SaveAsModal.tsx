import React, { useState } from 'react';
import { X, HardDrive, Download, FolderOpen } from 'lucide-react';
import { GanttProject } from '../types/gantt';

interface Props {
  projectName: string;
  project: GanttProject;
  onSaveLocal: (filename: string) => Promise<boolean>;
  onClose: () => void;
}

export const SaveAsModal: React.FC<Props> = ({ projectName, project, onSaveLocal, onClose }) => {
  const [name, setName] = useState(projectName.replace(/\s+/g, '_'));
  const [saving, setSaving] = useState(false);

  const filename = name.trim().endsWith('.gantt') ? name.trim() : name.trim() + '.gantt';

  const handleSaveLocal = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const ok = await onSaveLocal(filename);
    setSaving(false);
    if (ok) onClose();
  };

  const handleDownload = () => {
    if (!name.trim()) return;
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
      <div
        className="w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: 'rgb(var(--bg-card))', border: '1px solid rgb(var(--line) / 0.12)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid rgb(var(--line) / 0.08)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgb(var(--primary) / 0.12)' }}>
              <FolderOpen className="w-4 h-4" style={{ color: 'rgb(var(--primary))' }} />
            </div>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'rgb(var(--fg))' }}>Enregistrer le projet</h2>
              <p className="text-xs" style={{ color: 'rgb(var(--fg) / 0.4)' }}>Choisissez un nom et une destination</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg transition-colors hover:bg-fg/10">
            <X className="w-4 h-4" style={{ color: 'rgb(var(--fg) / 0.5)' }} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {/* Filename input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: 'rgb(var(--fg) / 0.5)' }}>NOM DU FICHIER</label>
            <div className="flex items-center rounded-lg overflow-hidden" style={{ border: '1px solid rgb(var(--line) / 0.15)', background: 'rgb(var(--bg-elevated))' }}>
              <input
                autoFocus
                className="flex-1 px-3 py-2.5 text-sm bg-transparent outline-none"
                style={{ color: 'rgb(var(--fg))' }}
                value={name}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSaveLocal()}
                placeholder="nom_du_projet"
              />
              <span className="px-3 text-xs font-medium" style={{ color: 'rgb(var(--fg) / 0.3)' }}>.gantt</span>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2">
            <label className="text-xs font-medium" style={{ color: 'rgb(var(--fg) / 0.5)' }}>ENREGISTRER DANS</label>

            <button
              onClick={handleSaveLocal}
              disabled={!name.trim() || saving}
              className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all group"
              style={{
                background: 'rgb(var(--primary) / 0.06)',
                border: '1px solid rgb(var(--primary) / 0.2)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgb(var(--primary) / 0.12)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgb(var(--primary) / 0.06)')}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgb(var(--primary) / 0.15)' }}>
                <HardDrive className="w-5 h-5" style={{ color: 'rgb(var(--primary))' }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold" style={{ color: 'rgb(var(--fg))' }}>
                  {saving ? 'Enregistrement…' : 'Navigateur (localStorage)'}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'rgb(var(--fg) / 0.5)' }}>
                  Accessible à tout moment dans l'onglet "Ouvrir"
                </div>
              </div>
              <div className="w-2 h-2 rounded-full" style={{ background: 'rgb(var(--primary))' }} />
            </button>

            <button
              onClick={handleDownload}
              disabled={!name.trim()}
              className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all"
              style={{
                background: 'rgb(var(--fg) / 0.03)',
                border: '1px solid rgb(var(--line) / 0.12)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgb(var(--fg) / 0.07)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgb(var(--fg) / 0.03)')}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgb(var(--fg) / 0.06)' }}>
                <Download className="w-5 h-5" style={{ color: 'rgb(var(--fg) / 0.6)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold" style={{ color: 'rgb(var(--fg))' }}>Télécharger le fichier .gantt</div>
                <div className="text-xs mt-0.5" style={{ color: 'rgb(var(--fg) / 0.5)' }}>
                  Sauvegarde locale sur votre ordinateur
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
