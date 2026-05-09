import React from 'react';

interface State { hasError: boolean; error: Error | null }

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[GanttEditor] Unhandled error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  handleClearAndReset = () => {
    try {
      // Remove only project files; preserve prefs and tutorial flag
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith('gantt:') && k.endsWith('.gantt')) toRemove.push(k);
      }
      localStorage.removeItem('gantt:draft');
      toRemove.forEach(k => localStorage.removeItem(k));
    } catch { /* ignore */ }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 24,
          background: '#0f172a',
          color: '#e2e8f0',
          fontFamily: 'system-ui, sans-serif',
          padding: 32,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 48 }}>⚠️</div>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Une erreur inattendue s'est produite</h1>
          <p style={{ fontSize: 13, color: '#94a3b8', maxWidth: 480 }}>
            GanttEditor a rencontré un problème et ne peut pas continuer. Vos données restent dans le navigateur.
          </p>
          {this.state.error && (
            <pre
              style={{
                marginTop: 16,
                padding: '10px 14px',
                borderRadius: 8,
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.2)',
                color: '#fca5a5',
                fontSize: 11,
                textAlign: 'left',
                maxWidth: 520,
                overflow: 'auto',
              }}
            >
              {this.state.error.message}
            </pre>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={this.handleReset}
            style={{
              padding: '10px 24px',
              borderRadius: 8,
              border: 'none',
              background: '#6366f1',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Réessayer
          </button>
          <button
            onClick={this.handleClearAndReset}
            style={{
              padding: '10px 24px',
              borderRadius: 8,
              border: '1px solid rgba(239,68,68,0.3)',
              background: 'transparent',
              color: '#f87171',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Réinitialiser les données
          </button>
        </div>
        <p style={{ fontSize: 11, color: '#475569' }}>
          Si le problème persiste après réinitialisation, videz le localStorage manuellement via les DevTools.
        </p>
      </div>
    );
  }
}
