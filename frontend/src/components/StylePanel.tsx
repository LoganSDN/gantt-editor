import React from 'react';
import { BarStyle } from '../types/gantt';
import { t } from '../i18n';

interface StyleDef {
  value: BarStyle;
  label: string;
  preview: React.ReactNode;
}

const PREVIEW_COLOR = '#6366f1';
const PREVIEW_LIGHT = '#818cf8';

function makeStyles(active: boolean): React.CSSProperties {
  return {
    width: 64, height: 14, borderRadius: 3,
    background: PREVIEW_COLOR,
    ...(active ? { boxShadow: `0 0 0 2px ${PREVIEW_COLOR}` } : {}),
  };
}

const STYLES: StyleDef[] = [
  {
    value: 'rounded',
    label: t.styleArrondi,
    preview: <div style={{ width: 64, height: 14, borderRadius: 5, background: PREVIEW_COLOR }} />,
  },
  {
    value: 'flat',
    label: t.stylePlat,
    preview: <div style={{ width: 64, height: 14, borderRadius: 0, background: PREVIEW_COLOR }} />,
  },
  {
    value: 'pill',
    label: t.styleCapsule,
    preview: <div style={{ width: 64, height: 14, borderRadius: 999, background: PREVIEW_COLOR }} />,
  },
  {
    value: 'gradient',
    label: t.styleDegrade,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 4,
        background: `linear-gradient(90deg, ${PREVIEW_LIGHT} 0%, ${PREVIEW_COLOR} 100%)` }} />
    ),
  },
  {
    value: 'outline',
    label: t.styleContour,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 4,
        background: 'transparent', border: `2px solid ${PREVIEW_COLOR}` }} />
    ),
  },
  {
    value: 'striped',
    label: t.styleZebre,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 4,
        background: `repeating-linear-gradient(45deg,
          ${PREVIEW_COLOR} 0px, ${PREVIEW_COLOR} 5px,
          rgba(99,102,241,0.4) 5px, rgba(99,102,241,0.4) 10px)` }} />
    ),
  },
  {
    value: 'glossy',
    label: t.styleBrillant,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 4, background: PREVIEW_COLOR,
        position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.35) 0%, transparent 100%)' }} />
      </div>
    ),
  },
  {
    value: 'neon',
    label: t.styleNeon,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 4, background: PREVIEW_COLOR,
        boxShadow: `0 0 7px rgba(99,102,241,0.8), 0 0 16px rgba(99,102,241,0.4)` }} />
    ),
  },
  {
    value: 'sketchy',
    label: t.styleSketchy,
    preview: (
      <div style={{ width: 64, height: 14, background: PREVIEW_COLOR,
        borderRadius: '4px 3px 5px 3px / 3px 5px 3px 4px',
        border: `2px solid #4338ca`,
        boxShadow: '2px 2px 0 #3730a3' }} />
    ),
  },
  {
    value: 'shadow3d',
    label: t.styleShadow3d,
    preview: (
      <div style={{ width: 64, height: 14, borderRadius: 3,
        background: `linear-gradient(to bottom, #818cf8 0%, ${PREVIEW_COLOR} 45%, #4338ca 100%)`,
        border: '1px solid #3730a3',
        boxShadow: '3px 3px 0 #312e81' }} />
    ),
  },
];

interface Props {
  barStyle: BarStyle;
  autoMilestone: boolean;
  onChange: (style: BarStyle) => void;
  onToggleMilestone: (v: boolean) => void;
  onClose: () => void;
}

export const StylePanel: React.FC<Props> = ({ barStyle, autoMilestone, onChange, onToggleMilestone, onClose }) => {
  return (
    <div
      className="absolute right-0 top-full mt-1 rounded-xl shadow-2xl z-50 w-72"
      style={{
        background: 'rgb(var(--bg-elevated))',
        border: '1px solid rgb(var(--line) / 0.15)',
      }}
    >
      {/* Header */}
      <div className="px-4 py-3" style={{ borderBottom: '1px solid rgb(var(--line) / 0.1)' }}>
        <p className="text-xs font-semibold text-fg/50 uppercase tracking-widest">{t.stylesTaches}</p>
      </div>

      {/* Style grid */}
      <div className="p-3">
        <p className="text-[10px] font-semibold text-fg/40 uppercase tracking-wider mb-2">{t.styleGlobal}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {STYLES.map(s => {
            const active = barStyle === s.value;
            return (
              <button
                key={s.value}
                onClick={() => onChange(s.value)}
                className="flex flex-col items-start gap-2 p-2.5 rounded-lg text-left transition-all"
                style={{
                  background: active ? 'rgb(var(--primary) / 0.12)' : 'rgb(var(--bg-card))',
                  border: active
                    ? '1px solid rgb(var(--primary) / 0.5)'
                    : '1px solid rgb(var(--line) / 0.08)',
                }}
              >
                {/* Mini preview */}
                <div className="w-full flex items-center justify-center py-1">
                  {s.preview}
                </div>
                <span
                  className="text-[10px] font-semibold w-full text-center"
                  style={{ color: active ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.6)' }}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto milestone toggle */}
      <div className="px-3 pb-3" style={{ borderTop: '1px solid rgb(var(--line) / 0.08)' }}>
        <div className="pt-3">
          <button
            onClick={() => onToggleMilestone(!autoMilestone)}
            className="w-full flex items-center gap-3 p-2.5 rounded-lg transition-all"
            style={{
              background: autoMilestone ? 'rgb(var(--primary) / 0.1)' : 'rgb(var(--bg-card))',
              border: autoMilestone
                ? '1px solid rgb(var(--primary) / 0.4)'
                : '1px solid rgb(var(--line) / 0.08)',
            }}
          >
            {/* Diamond icon */}
            <div className="flex-shrink-0 w-7 h-7 flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 18 18">
                <rect
                  x={9} y={9} width={8} height={8}
                  transform="rotate(45 9 9)"
                  rx={1.5}
                  fill={autoMilestone ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.3)'}
                />
              </svg>
            </div>
            <div className="flex-1 text-left">
              <div
                className="text-xs font-semibold"
                style={{ color: autoMilestone ? 'rgb(var(--primary))' : 'rgb(var(--fg) / 0.7)' }}
              >
                {t.jalonsAuto}
              </div>
              <div className="text-[10px] text-fg/40 mt-0.5">{t.jalonsAutoHint}</div>
            </div>
            {/* Toggle pill */}
            <div
              className="flex-shrink-0 w-9 h-5 rounded-full relative transition-colors"
              style={{ background: autoMilestone ? 'rgb(var(--primary))' : 'rgb(var(--line) / 0.2)' }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all"
                style={{ left: autoMilestone ? '18px' : '2px' }}
              />
            </div>
          </button>
        </div>
        <p className="text-[10px] text-fg/30 mt-2 px-1">{t.styleParTacheHint}</p>
      </div>
    </div>
  );
};
