import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: ''
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMsg = 'Se produjo un error inesperado en la aplicación.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.operationType && parsed.error) {
        if (String(parsed.error).includes('permission-denied') || String(parsed.error).includes('Missing or insufficient permissions')) {
          displayMsg = `No cuentas con permisos suficientes para esta operación (${parsed.operationType} en ${parsed.path || 'base de datos'}). Verifica tu sesión e intenta nuevamente.`;
        } else {
          displayMsg = `Error de sincronización en planta (${parsed.operationType}): ${parsed.error}`;
        }
      }
    } catch {
      if (error.message) {
        displayMsg = error.message;
      }
    }
    return { hasError: true, errorMessage: displayMsg };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturó un fallo:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-archival-canvas text-[var(--text-primary)] flex items-center justify-center p-6">
          <div className="editorial-card max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-4">
              <div className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border border-[var(--status-danger-border)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display font-bold text-base">
                  Crono Cassette · Recuperación de Sistema
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Módulo de protección ante fallos de datos
                </p>
              </div>
            </div>

            <p className="editorial-panel-firm font-mono text-xs p-3.5 text-[var(--text-primary)]">
              {this.state.errorMessage}
            </p>

            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="editorial-btn editorial-btn-primary w-full py-2.5 text-xs"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recargar Crono Cassette</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
