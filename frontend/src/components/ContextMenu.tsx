import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface ContextMenuItem {
  label: string;
  icon?: React.ReactNode;
  action: () => void;
  danger?: boolean;
  divider?: boolean;
}

interface Props {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<Props> = ({ x, y, items, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      onClose();
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [onClose]);

  // Clamp position so menu stays inside viewport
  const menuW = 200;
  const menuH = items.length * 34 + 16;
  const left = Math.min(x, window.innerWidth - menuW - 8);
  const top = Math.min(y, window.innerHeight - menuH - 8);

  return createPortal(
    <div
      ref={ref}
      className="fixed z-[500] py-1 rounded-xl shadow-2xl overflow-hidden"
      style={{
        left,
        top,
        minWidth: menuW,
        background: 'rgb(var(--bg-card))',
        border: '1px solid rgb(var(--line) / 0.12)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
      }}
      onMouseDown={e => e.stopPropagation()}
    >
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {item.divider && i > 0 && (
            <div className="my-1 mx-2" style={{ height: 1, background: 'rgb(var(--line) / 0.08)' }} />
          )}
          <button
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors"
            style={{ color: item.danger ? 'rgb(var(--danger))' : 'rgb(var(--fg) / 0.85)' }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = item.danger
                ? 'rgb(var(--danger) / 0.08)'
                : 'rgb(var(--fg) / 0.06)';
            }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
            onClick={() => { item.action(); onClose(); }}
          >
            {item.icon && (
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                {item.icon}
              </span>
            )}
            <span className="font-medium">{item.label}</span>
          </button>
        </React.Fragment>
      ))}
    </div>,
    document.body,
  );
};
