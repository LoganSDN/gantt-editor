import React, { useState } from 'react';
import { Download, X, FileImage, FileText } from 'lucide-react';
import { ExportFormat } from '../utils/export';
import { t } from '../i18n';

interface Props {
  onExport: (format: ExportFormat, quality: number) => Promise<void>;
  onClose: () => void;
}

export const ExportModal: React.FC<Props> = ({ onExport, onClose }) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(92);
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);
    try {
      await onExport(format, quality / 100);
    } finally {
      setLoading(false);
      onClose();
    }
  };

  const formats: { value: ExportFormat; label: string; icon: React.ReactNode; desc: string }[] = [
    { value: 'pdf', label: 'PDF', icon: <FileText className="w-5 h-5" />, desc: "Document vectoriel, idéal pour l'impression" },
    { value: 'png', label: 'PNG', icon: <FileImage className="w-5 h-5" />, desc: 'Image sans perte, fond transparent' },
    { value: 'jpeg', label: 'JPEG', icon: <FileImage className="w-5 h-5" />, desc: 'Image compressée, fichier léger' },
  ];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative rounded-xl shadow-2xl w-full max-w-md"
        style={{ background: 'rgb(var(--bg-card))', border: '1px solid rgb(var(--line) / 0.15)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}>
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-fg">{t.exporter}</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded text-fg/40 hover:text-fg hover:bg-fg/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Format selection */}
          <div>
            <label className="block text-xs font-semibold text-fg/50 uppercase tracking-wider mb-2">
              {t.exportFormat}
            </label>
            <div className="space-y-2">
              {formats.map(f => (
                <button
                  key={f.value}
                  onClick={() => setFormat(f.value)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-all ${
                    format === f.value
                      ? 'bg-primary/15 border border-primary/40 text-fg'
                      : 'border border-line/10 text-fg/70 hover:bg-fg/5'
                  }`}
                >
                  <span className={format === f.value ? 'text-primary' : 'text-fg/40'}>{f.icon}</span>
                  <div>
                    <div className="text-sm font-semibold">{f.label}</div>
                    <div className="text-xs text-fg/50">{f.desc}</div>
                  </div>
                  {format === f.value && (
                    <div className="ml-auto w-2 h-2 rounded-full bg-primary" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Quality slider (JPEG/PDF only) */}
          {(format === 'jpeg' || format === 'pdf') && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-fg/50 uppercase tracking-wider">
                  {t.exportQualite}
                </label>
                <span className="text-sm font-mono text-fg">{quality}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={100}
                value={quality}
                onChange={e => setQuality(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex justify-end gap-2 px-5 py-4"
          style={{ borderTop: '1px solid rgb(var(--line) / 0.1)' }}
        >
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg text-fg/60 hover:text-fg hover:bg-fg/10 transition-colors"
          >
            {t.annuler}
          </button>
          <button
            onClick={handleExport}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium rounded-lg text-white transition-colors flex items-center gap-2"
            style={{ background: loading ? 'rgb(var(--primary) / 0.5)' : 'rgb(var(--primary))' }}
          >
            {loading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                {t.exportEnCours}
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                {t.exporterBtn}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
