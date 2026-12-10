import React from 'react';
import { X, Cloud, ShieldCheck } from 'lucide-react';
import { ProjectAssetPackage, UploadedAssetFile } from '../types';
import { CloudFileSlotCard } from './CloudFileSlotCard';
import { ensureDriveAccessToken, getDriveAccessToken } from '../firebase';

interface ProjectFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  catalogNumber?: string;
  quoteSerial?: string;
  assets: ProjectAssetPackage;
  onUpdateAsset: (assetKey: keyof ProjectAssetPackage, file: UploadedAssetFile) => Promise<void> | void;
  onNotify?: (msg: string) => void;
}

export const ProjectFilesModal: React.FC<ProjectFilesModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  catalogNumber,
  quoteSerial,
  assets,
  onUpdateAsset,
  onNotify
}) => {
  if (!isOpen) return null;

  const handleConnectDrive = async () => {
    try {
      await ensureDriveAccessToken();
      onNotify?.('Google Drive conectado (15 GB gratis disponibles).');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'No se pudo conectar Google Drive.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-files-modal-title"
        className="editorial-card w-full max-w-3xl my-8 overflow-hidden"
      >
        <div className="px-6 py-4 bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)] block">
              Repositorio en la Nube · Google Drive
            </span>
            <h2 id="project-files-modal-title" className="font-display font-bold text-base text-[var(--text-primary)] truncate">
              {title}
            </h2>
            <p className="text-xs font-mono text-[var(--text-muted)] truncate">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar archivos en la nube"
            className="editorial-btn editorial-btn-ghost p-2 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
          <div className="editorial-panel-firm p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--status-ok-border)]" />
              <span>
                Sube tus gráficas y masters de audio a Google Drive (15 GB gratis) para que el taller pueda descargarlos en el ERP.
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleConnectDrive()}
              className={`editorial-btn px-3 py-1.5 text-xs shrink-0 ${
                getDriveAccessToken() ? 'editorial-btn-ghost' : 'editorial-btn-ink'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{getDriveAccessToken() ? 'Google Drive conectado ✓' : 'Conectar Google Drive'}</span>
            </button>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
              Gráficas y Carátulas
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CloudFileSlotCard
                slotPrefix="JCard-Tiro"
                title="01. Carátula J-Card (Tiro) *"
                description="Arte exterior frontal, lomo y solapa (PSD, AI, PDF, PNG, TIFF)."
                category="ARTWORK"
                asset={assets.jCardFrontCover || assets.jCardArtwork}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir J-Card Tiro"
                replaceLabel="Reemplazar J-Card"
                onUploaded={(file) => void onUpdateAsset('jCardFrontCover', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />

              <CloudFileSlotCard
                slotPrefix="JCard-Retiro"
                title="02. Carátula J-Card (Retiro)"
                description="Interior con letras, fotos y créditos adicionales."
                category="ARTWORK"
                asset={assets.jCardInsideCover}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir retiro opcional"
                replaceLabel="Reemplazar retiro"
                onUploaded={(file) => void onUpdateAsset('jCardInsideCover', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />

              <CloudFileSlotCard
                slotPrefix="Arte-LadoA"
                title="03. Arte Impresión Lado A *"
                description="Vector UV / Tampografía cara frontal del cassette."
                category="ARTWORK"
                asset={assets.shellPrintSideA}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir arte Lado A"
                replaceLabel="Reemplazar Lado A"
                onUploaded={(file) => void onUpdateAsset('shellPrintSideA', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />

              <CloudFileSlotCard
                slotPrefix="Arte-LadoB"
                title="04. Arte Impresión Lado B *"
                description="Vector UV / Tampografía cara posterior con tracklist."
                category="ARTWORK"
                asset={assets.shellPrintSideB}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir arte Lado B"
                replaceLabel="Reemplazar Lado B"
                onUploaded={(file) => void onUpdateAsset('shellPrintSideB', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
              Masters de Audio (WAV, FLAC, MP3, AIFF)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CloudFileSlotCard
                slotPrefix="Master-LadoA"
                title="Master Audio Lado A *"
                description="Archivo maestro consolidado en WAV / FLAC 24-bit."
                category="AUDIO"
                asset={assets.audioMasterSideA || assets.audioSideA}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir Master Lado A"
                replaceLabel="Reemplazar Master A"
                onUploaded={(file) => void onUpdateAsset('audioMasterSideA', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />

              <CloudFileSlotCard
                slotPrefix="Master-LadoB"
                title="Master Audio Lado B *"
                description="Archivo maestro consolidado en WAV / FLAC 24-bit."
                category="AUDIO"
                asset={assets.audioMasterSideB || assets.audioSideB}
                catalogNumber={catalogNumber}
                quoteSerial={quoteSerial}
                buttonLabel="Subir Master Lado B"
                replaceLabel="Reemplazar Master B"
                onUploaded={(file) => void onUpdateAsset('audioMasterSideB', file)}
                onNotify={(msg) => onNotify?.(msg)}
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-[var(--bg-surface-alt)] border-t border-[var(--border-color)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn editorial-btn-primary px-5 py-2 text-xs"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
