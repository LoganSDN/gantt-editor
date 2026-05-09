import React, { useState, useRef, useEffect } from 'react';
import { FilePlus, X } from 'lucide-react';

interface Props {
  /** If provided, shown as a warning above the input (e.g. "draft will be discarded") */
  warning?: string;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

export const NewProjectModal: React.FC<Props> = ({ warning, onConfirm, onCancel }) => {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const handleConfirm = () => onConfirm(name.trim() || 'Nouveau projet');

  return (
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
        style={{ background: 'rgb(var(--bg-card))', border: '1px solid rgb(var(--line) / 0.1)' }}
      >
        {/* Header */}
        <div
          className="relative px-6 pt-6 pb-4 flex flex-col items-center text-center"
          style={{ background: 'rgb(var(--primary) / 0.08)' }}
        >
          <button
            onClick={onCancel}
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-fg/10 transition-colors"
          >
            <X className="w-4 h-4" style={{ color: 'rgb(var(--fg) / 0.45)' }} />
          </button>
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: 'rgb(var(--primary) / 0.15)', color: 'rgb(var(--primary))' }}
          >
            <FilePlus className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold" style={{ color: 'rgb(var(--fg))' }}>Nouveau projet</h2>
          <p className="text-xs mt-1" style={{ color: 'rgb(var(--fg) / 0.5)' }}>
            Donnez un nom à votre projet pour commencer.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {warning && (
            <div
              className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg text-xs"
              style={{
                background: 'rgb(var(--warning) / 0.1)',
                border: '1px solid rgb(var(--warning) / 0.25)',
                color: 'rgb(var(--warning))',
              }}
            >
              <span className="mt-0.5">⚠️</span>
              <span>{warning}</span>
            </div>
          )}
          <div>
            <label className="text-xs font-medium block mb-1.5" style={{ color: 'rgb(var(--fg) / 0.5)' }}>
              Nom du projet
            </label>
            <input
              ref={inputRef}
              className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-colors"
              style={{
                background: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--primary) / 0.4)',
                color: 'rgb(var(--fg))',
              }}
              placeholder="Ex : Refonte site web"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleConfirm();
                if (e.key === 'Escape') onCancel();
              }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-2.5">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors"
            style={{ color: 'rgb(var(--fg) / 0.6)', background: 'rgb(var(--fg) / 0.07)' }}
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors"
            style={{ background: 'rgb(var(--primary))' }}
          >
            Créer
          </button>
        </div>
      </div>
    </div>
  );
};
