import React, { useState } from 'react';
import { X, ChevronRight, ChevronLeft, BarChart2, MousePointer, GripVertical, Download, Keyboard, Save } from 'lucide-react';

interface Step {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
  color: string;
}

const STEPS: Step[] = [
  {
    icon: <BarChart2 className="w-8 h-8" />,
    color: '#6366f1',
    title: 'Bienvenue dans GanttEditor',
    body: (
      <div className="space-y-2 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <p>GanttEditor est un outil de planification de projet Gantt, entièrement local — vos données restent dans votre navigateur, aucune connexion requise.</p>
        <p>Ce tutoriel vous présente les fonctionnalités principales en quelques étapes.</p>
      </div>
    ),
  },
  {
    icon: <MousePointer className="w-8 h-8" />,
    color: '#22c55e',
    title: 'Ajouter et éditer des tâches',
    body: (
      <ul className="space-y-2 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#22c55e' }}>+</span> Cliquez sur <strong>« + Tâche »</strong> en bas de la liste pour créer une tâche racine.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#22c55e' }}>+</span> Le bouton <strong>+</strong> sur chaque ligne crée une sous-tâche.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#22c55e' }}>✎</span> Double-cliquez sur un nom pour le renommer directement.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#22c55e' }}>→</span> Cliquez sur une tâche pour ouvrir son panneau de détails (couleur, dates, avancement…).</li>
      </ul>
    ),
  },
  {
    icon: <GripVertical className="w-8 h-8" />,
    color: '#f59e0b',
    title: 'Réorganiser par glisser-déposer',
    body: (
      <ul className="space-y-2 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#f59e0b' }}>⠿</span> Attrapez la poignée (<strong>⠿</strong>) à gauche d'une tâche pour la déplacer.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#f59e0b' }}>—</span> Un trait bleu indique la position de dépôt.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#f59e0b' }}>↕</span> Déplacer un parent entraîne automatiquement ses sous-tâches.</li>
        <li className="flex gap-2"><span className="font-bold" style={{ color: '#f59e0b' }}>⟳</span> Le diagramme Gantt se met à jour en temps réel.</li>
      </ul>
    ),
  },
  {
    icon: <BarChart2 className="w-8 h-8" />,
    color: '#8b5cf6',
    title: 'Modes de vue et zoom',
    body: (
      <ul className="space-y-2 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <li><strong>Prévisionnel</strong> — affiche uniquement les dates planifiées.</li>
        <li><strong>Réel</strong> — affiche uniquement les dates réelles (si renseignées).</li>
        <li><strong>Comparaison</strong> — superpose les deux sur chaque ligne.</li>
        <li className="pt-1">Utilisez <kbd className="px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: 'rgb(var(--bg-elevated))' }}>Ctrl</kbd> + molette pour zoomer librement sur le diagramme. Cliquez sur le badge % pour revenir à 100%.</li>
      </ul>
    ),
  },
  {
    icon: <Keyboard className="w-8 h-8" />,
    color: '#ec4899',
    title: 'Raccourcis clavier',
    body: (
      <div className="grid grid-cols-2 gap-2 text-xs">
        {[
          ['Ctrl + Z', 'Annuler'],
          ['Ctrl + Y', 'Rétablir'],
          ['Suppr', 'Supprimer la tâche sélectionnée'],
          ['Échap', 'Désélectionner'],
          ['Ctrl + Molette', 'Zoom sur le diagramme'],
        ].map(([key, desc]) => (
          <div key={key} className="flex items-center gap-2 col-span-2">
            <kbd className="px-2 py-0.5 rounded font-mono text-xs flex-shrink-0 min-w-[90px] text-center"
              style={{ background: 'rgb(var(--bg-elevated))', color: 'rgb(var(--fg) / 0.8)', border: '1px solid rgb(var(--line) / 0.15)' }}>
              {key}
            </kbd>
            <span style={{ color: 'rgb(var(--fg) / 0.6)' }}>{desc}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: <Save className="w-8 h-8" />,
    color: '#14b8a6',
    title: 'Sauvegarde et export',
    body: (
      <ul className="space-y-2 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <li><strong>Auto-save</strong> — si un fichier est ouvert, toute modification est sauvegardée automatiquement.</li>
        <li><strong>Enregistrer sous</strong> — choisissez entre le stockage navigateur ou le téléchargement d'un fichier <code>.gantt</code>.</li>
        <li><strong>Export</strong> — exportez le diagramme en PDF, PNG ou JPEG en haute résolution.</li>
        <li><strong>Import</strong> — ouvrez n'importe quel fichier <code>.gantt</code> depuis votre ordinateur via « Ouvrir ».</li>
      </ul>
    ),
  },
  {
    icon: <Download className="w-8 h-8" />,
    color: '#6366f1',
    title: 'À propos & informations légales',
    body: (
      <div className="space-y-3 text-sm" style={{ color: 'rgb(var(--fg) / 0.7)' }}>
        <p>GanttEditor est un outil de planification et de gestion de projet sous forme de diagramme de Gantt, conçu pour fonctionner entièrement en local, sans compte ni serveur.</p>
        <div className="rounded-lg p-3 space-y-1.5 text-xs" style={{ background: 'rgb(var(--bg-elevated))' }}>
          <p><strong style={{ color: 'rgb(var(--fg))' }}>© Logan SIDAN 2025</strong> — Tous droits réservés.</p>
          <p>Vos données sont stockées exclusivement dans votre navigateur (localStorage). Aucune donnée n'est transmise à un tiers.</p>
          <p>Logiciel fourni « en l'état », sans garantie d'aucune sorte. L'auteur décline toute responsabilité en cas de perte de données.</p>
        </div>
      </div>
    ),
  },
];

interface Props {
  onClose: () => void;
}

export const Tutorial: React.FC<Props> = ({ onClose }) => {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }}>
      <div
        className="w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{ background: 'rgb(var(--bg-card))', border: '1px solid rgb(var(--line) / 0.1)', maxHeight: '90vh' }}
      >
        {/* Colored header */}
        <div className="relative px-8 pt-8 pb-6 flex flex-col items-center text-center" style={{ background: `${current.color}14` }}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg transition-colors hover:bg-fg/10"
          >
            <X className="w-4 h-4" style={{ color: 'rgb(var(--fg) / 0.5)' }} />
          </button>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: current.color + '22', color: current.color }}>
            {current.icon}
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'rgb(var(--fg))' }}>{current.title}</h2>

          {/* Step dots */}
          <div className="flex gap-1.5 mt-4">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className="rounded-full transition-all"
                style={{
                  width: i === step ? 20 : 6,
                  height: 6,
                  background: i === step ? current.color : 'rgb(var(--line) / 0.25)',
                }}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="px-8 py-6 flex-1 overflow-y-auto">
          {current.body}
        </div>

        {/* Footer */}
        <div className="px-8 pb-6 flex items-center justify-between" style={{ borderTop: '1px solid rgb(var(--line) / 0.08)', paddingTop: 16 }}>
          <button
            onClick={() => setStep(s => s - 1)}
            disabled={step === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-30"
            style={{ color: 'rgb(var(--fg) / 0.6)', background: 'rgb(var(--fg) / 0.06)' }}
          >
            <ChevronLeft className="w-4 h-4" />
            Précédent
          </button>

          {isLast ? (
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-6 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
              style={{ background: current.color }}
            >
              Commencer !
            </button>
          ) : (
            <button
              onClick={() => setStep(s => s + 1)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
              style={{ background: current.color }}
            >
              Suivant
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
