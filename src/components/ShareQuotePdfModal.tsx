import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Download,
  Share2,
  MessageCircle,
  Copy,
  Check,
  FileText
} from 'lucide-react';
import {
  buildWhatsAppShareText,
  buildWhatsAppShareUrl,
  generateQuotePdfFile,
  QuotePdfDocumentData
} from '../lib/quotePdf';

interface ShareQuotePdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  docData: QuotePdfDocumentData | null;
  logoDataUrl: string | null;
}

export const ShareQuotePdfModal: React.FC<ShareQuotePdfModalProps> = ({
  isOpen,
  onClose,
  docData,
  logoDataUrl
}) => {
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const generated = useMemo(() => {
    if (!isOpen || !docData) return null;
    try {
      const { file, blob } = generateQuotePdfFile(docData, logoDataUrl);
      const blobUrl = URL.createObjectURL(blob);
      return { file, blob, blobUrl };
    } catch {
      return null;
    }
  }, [isOpen, docData, logoDataUrl]);

  useEffect(() => {
    return () => {
      if (generated?.blobUrl) {
        URL.revokeObjectURL(generated.blobUrl);
      }
    };
  }, [generated]);

  useEffect(() => {
    if (isOpen) {
      setDownloaded(false);
      setCopied(false);
      setShareFeedback(null);
    }
  }, [isOpen, docData?.quoteSerial]);

  if (!isOpen || !docData) return null;

  const shareUrl = `${window.location.origin}/#quote-${docData.quoteSerial}`;
  const whatsAppText = buildWhatsAppShareText(docData, shareUrl);
  const whatsAppUrl = buildWhatsAppShareUrl(whatsAppText);
  const supportsWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const triggerDownload = () => {
    if (!generated) return;
    const link = document.createElement('a');
    link.href = generated.blobUrl;
    link.setAttribute('download', docData.filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloaded(true);
    setShareFeedback(`PDF guardado: ${docData.filename}`);
  };

  const handleNativeShare = async () => {
    if (!generated || !supportsWebShare) {
      triggerDownload();
      return;
    }

    const canShareFile =
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [generated.file] });

    try {
      if (canShareFile) {
        await navigator.share({
          files: [generated.file],
          title: `Cotización Crono Cassette ${docData.quoteSerial}`,
          text: `${docData.artistName} — ${docData.projectTitle} (${docData.totalClpFormatted})`
        });
        setShareFeedback('Archivo PDF enviado desde el selector de tu dispositivo.');
      } else {
        triggerDownload();
        await navigator.share({
          title: `Cotización Crono Cassette ${docData.quoteSerial}`,
          text: whatsAppText,
          url: shareUrl
        });
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      triggerDownload();
      setShareFeedback('Descargamos el PDF en tu equipo para que puedas adjuntarlo directamente.');
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard?.writeText(whatsAppText);
      setCopied(true);
      setShareFeedback('Resumen y enlace copiados al portapapeles.');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setShareFeedback('No se pudo copiar automáticamente al portapapeles.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-pdf-modal-title"
    >
      <div className="editorial-card w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-[#09090B] text-[#F8F5EE] px-5 py-3.5 flex items-center justify-between border-b-2 border-[#09090B]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-[#EAA81B] text-[#09090B] flex items-center justify-center border border-[#09090B]">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 id="share-pdf-modal-title" className="font-display font-bold text-sm">
                Compartir Cotización en PDF
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#EAA81B]">
                Serial {docData.quoteSerial} · CLP
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana compartir PDF"
            className="text-[#F8F5EE] hover:text-[#EAA81B] p-1 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-5 space-y-4">
          {/* Ficha resumen del documento */}
          <div className="editorial-panel-firm p-3.5 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                  Archivo generado
                </span>
                <div className="font-mono font-bold text-[var(--text-primary)] truncate">
                  {docData.filename}
                </div>
                <div className="text-[var(--text-secondary)] truncate mt-0.5">
                  {docData.artistName} — {docData.projectTitle}
                </div>
              </div>
              <span className="editorial-tag bg-[#EAA81B] text-[#09090B] border-[#09090B] shrink-0">
                PDF
              </span>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between font-mono tabular-nums">
              <span className="text-[var(--text-secondary)]">
                {docData.quantity} uds · C-{docData.bracketedCLength}
              </span>
              <span className="font-bold text-sm text-[var(--status-ok-text)]">
                {docData.totalClpFormatted}
              </span>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={triggerDownload}
              disabled={!generated}
              className="editorial-btn editorial-btn-primary w-full py-2.5 px-4 text-xs"
            >
              {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span>{downloaded ? 'PDF descargado — Volver a guardar' : 'Guardar / Descargar PDF'}</span>
            </button>

            {supportsWebShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                disabled={!generated}
                className="editorial-btn editorial-btn-ink w-full py-2.5 px-4 text-xs"
              >
                <Share2 className="w-4 h-4" />
                <span>Compartir PDF en WhatsApp / Apps</span>
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-btn editorial-btn-ghost py-2 px-3 text-xs"
                style={{
                  borderColor: '#15803D',
                  color: '#15803D'
                }}
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp (resumen)</span>
              </a>

              <button
                type="button"
                onClick={handleCopySummary}
                className="editorial-btn editorial-btn-ghost py-2 px-3 text-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                <span>{copied ? 'Copiado' : 'Copiar resumen'}</span>
              </button>
            </div>
          </div>

          {shareFeedback && (
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-[11px] font-medium">
              {shareFeedback}
            </div>
          )}

          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            Descarga el PDF en tu computador o teléfono para adjuntarlo en WhatsApp, correo o cualquier plataforma. En móvil, «Compartir PDF» abre el menú directo del dispositivo.
          </p>
        </div>
      </div>
    </div>
  );
};
