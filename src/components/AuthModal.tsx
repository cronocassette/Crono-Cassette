import React, { useState } from 'react';
import { X, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { signInWithGoogle } from '../firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess?: () => void;
  destinationActionDescription?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  destinationActionDescription = 'Inicia sesión con tu cuenta de Google para cotizar, guardar proyectos, subir masters y realizar pedidos en Crono Cassette.'
}) => {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setErrorMsg(null);

    try {
      await signInWithGoogle();
      setIsGoogleLoading(false);
      if (onLoginSuccess) onLoginSuccess();
      onClose();
    } catch (err: unknown) {
      setIsGoogleLoading(false);
      const code = (err as { code?: string })?.code || '';
      const rawMessage = err instanceof Error ? err.message : String(err);

      if (code === 'auth/popup-blocked') {
        setErrorMsg('Tu navegador bloqueó la ventana emergente de Google. Por favor habilita las ventanas emergentes (pop-ups) para este sitio e intenta nuevamente.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Se cerró la ventana de Google antes de completar el acceso.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(`El dominio "${window.location.hostname}" debe estar autorizado en Firebase Authentication (Settings → Authorized domains).`);
      } else {
        setErrorMsg(`No fue posible conectar con Google: ${rawMessage}`);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="editorial-card w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)]">
          <div className="flex items-center gap-2.5 text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            <img
              src="/assets/aistudio/Crono_d685853b.png"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 object-contain logo-mark"
            />
            <Lock className="w-3.5 h-3.5" />
            <span>Acceso Crono Cassette</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de acceso"
            className="editorial-btn editorial-btn-ghost w-8 h-8 p-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <h3 className="type-h2 font-bold text-[var(--text-primary)]">
              Conectar con Google
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {destinationActionDescription}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger-text)] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isGoogleLoading}
            className="editorial-btn editorial-btn-primary w-full py-3 px-4 text-sm"
          >
            {isGoogleLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Abriendo Google...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continuar con Google</span>
              </>
            )}
          </button>

          <div className="editorial-panel-firm p-3.5 text-xs text-[var(--text-secondary)] space-y-1">
            <div className="font-display font-bold text-[var(--text-primary)]">
              Acceso automático según perfil
            </div>
            <p className="text-[11px] leading-relaxed">
              Clientes y sellos acceden a sus cotizaciones guardadas, carga de masters y seguimiento. Las cuentas de operador autorizadas habilitan además el ERP, CRM y Matriz de Costos.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-ok-border)]" />
            <span>Autenticación protegida con Google OAuth 2.0 y Firebase</span>
          </div>
        </div>
      </div>
    </div>
  );
};
