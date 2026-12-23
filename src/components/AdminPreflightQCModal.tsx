import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Upload,
  FileText,
  Volume2,
  Printer,
  Download,
  ExternalLink,
  Cloud
} from 'lucide-react';
import { CassetteOrder, ProjectAssetPackage, UploadedAssetFile } from '../types';
import { auth } from '../firebase';
import {
  ARTWORK_INPUT_ACCEPT,
  AUDIO_INPUT_ACCEPT,
  AssetCategory,
  formatFileSize,
  getAssetDownloadHref,
  getAssetViewHref,
  validateProjectFile
} from '../lib/googleDriveStorage';
import {
  MAX_FIREBASE_FILE_BYTES,
  triggerDirectAssetDownload,
  uploadFileToFirebaseStorage
} from '../lib/firebaseAssetStorage';

interface AdminPreflightQCModalProps {
  order: CassetteOrder;
  onClose: () => void;
  onApprovePreflight: (orderId: string, operatorNotes: string) => void;
  onRejectPreflight: (orderId: string, issues: string[], operatorNotes: string) => void;
  onReplaceFileByAdmin: (orderId: string, assetKey: string, file: UploadedAssetFile) => void;
  activeOperatorName: string;
}

export const AdminPreflightQCModal: React.FC<AdminPreflightQCModalProps> = ({
  order,
  onClose,
  onApprovePreflight,
  onRejectPreflight,
  onReplaceFileByAdmin,
  activeOperatorName
}) => {
  const [operatorNotes, setOperatorNotes] = useState(order.preflightReview?.operatorNotes || '');
  const [detectedIssues, setDetectedIssues] = useState<string[]>(order.preflightReview?.issues || []);
  const [newIssueInput, setNewIssueInput] = useState('');
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [downloadingHref, setDownloadingHref] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingAdminUpload, setPendingAdminUpload] = useState<{
    assetKey: keyof ProjectAssetPackage;
    slotPrefix: string;
    file: File;
  } | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const assets = order.assets || {};

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleAddIssue = () => {
    if (newIssueInput.trim() && !detectedIssues.includes(newIssueInput.trim())) {
      setDetectedIssues((prev) => [...prev, newIssueInput.trim()]);
      setNewIssueInput('');
    }
  };

  const handleRemoveIssue = (index: number) => {
    setDetectedIssues((prev) => prev.filter((_, i) => i !== index));
  };

  const runAdminUploadToStorage = async (
    assetKey: keyof ProjectAssetPackage,
    slotPrefix: string,
    file: File
  ) => {
    const ownerUid = order.userId || auth.currentUser?.uid || '';
    if (!ownerUid) {
      setUploadError('Inicia sesión como administrador para subir archivos corregidos.');
      return;
    }

    setUploadingSlot(String(assetKey));
    setUploadProgress(5);
    setUploadError(null);

    try {
      const existingAsset = assets[assetKey];
      const nextVersion = (existingAsset?.version || 1) + 1;
      const uploaded = await uploadFileToFirebaseStorage({
        file,
        ownerUid,
        slotPrefix: `${slotPrefix}-TALLER`,
        catalogNumber: order.catalogNumber,
        quoteSerial: order.quoteSerial || order.orderNumber,
        uploadedBy: 'OPERATOR',
        version: nextVersion,
        onProgress: (pct) => setUploadProgress(pct)
      });

      const enriched: UploadedAssetFile = {
        ...uploaded,
        operatorNotes: `Ajustado por operador ${activeOperatorName}`
      };

      setPendingAdminUpload(null);
      onReplaceFileByAdmin(order.id, String(assetKey), enriched);
    } catch (err) {
      setPendingAdminUpload({ assetKey, slotPrefix, file });
      setUploadError(err instanceof Error ? err.message : 'No se pudo subir la corrección.');
    } finally {
      setUploadingSlot(null);
      setUploadProgress(0);
    }
  };

  const handleAdminFilePicked = async (
    assetKey: keyof ProjectAssetPackage,
    slotPrefix: string,
    category: AssetCategory,
    file: File
  ) => {
    const check = validateProjectFile(file, category);
    if (!check.valid) {
      setUploadError(check.error || 'Archivo inválido.');
      return;
    }
    if (file.size > MAX_FIREBASE_FILE_BYTES) {
      setUploadError('El archivo supera el límite de 1 GB.');
      return;
    }

    setUploadError(null);
    await runAdminUploadToStorage(assetKey, slotPrefix, file);
  };

  const handleRetryPendingAdminUpload = async () => {
    if (!pendingAdminUpload) return;
    await runAdminUploadToStorage(
      pendingAdminUpload.assetKey,
      pendingAdminUpload.slotPrefix,
      pendingAdminUpload.file
    );
  };

  const artworkSlots: Array<{
    key: keyof ProjectAssetPackage;
    fallbackKey?: keyof ProjectAssetPackage;
    slotPrefix: string;
    label: string;
    emptyText: string;
    required: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'jCardFrontCover',
      fallbackKey: 'jCardArtwork',
      slotPrefix: 'JCard-Tiro',
      label: '01. Carátula J-Card (Tiro)',
      emptyText: 'El cliente aún no adjunta este archivo',
      required: true,
      icon: FileText
    },
    {
      key: 'jCardInsideCover',
      slotPrefix: 'JCard-Retiro',
      label: '02. Carátula J-Card (Retiro)',
      emptyText: 'Sin archivo de retiro adjunto',
      required: false,
      icon: FileText
    },
    {
      key: 'shellPrintSideA',
      slotPrefix: 'Arte-LadoA',
      label: '03. Vector Cassette (Lado A)',
      emptyText: 'Plantilla de estampación pendiente',
      required: true,
      icon: Printer
    },
    {
      key: 'shellPrintSideB',
      slotPrefix: 'Arte-LadoB',
      label: '04. Vector Cassette (Lado B)',
      emptyText: 'Plantilla de estampación pendiente',
      required: true,
      icon: Printer
    }
  ];

  const audioSideAAsset = assets.audioMasterSideA || assets.audioSideA;
  const audioSideBAsset = assets.audioMasterSideB || assets.audioSideB;

  const renderDownloadActions = (asset: UploadedAssetFile | undefined, fallbackFileName: string) => {
    const downloadHref = getAssetDownloadHref(asset);
    const viewHref = getAssetViewHref(asset);

    if (!asset) return null;

    if (!downloadHref && !viewHref) {
      return (
        <div className="text-[10px] font-mono text-[var(--status-warn-text)]">
          Solo referencia local (sin archivo en la nube)
        </div>
      );
    }

    const isDownloading = Boolean(downloadHref && downloadingHref === downloadHref);

    return (
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {downloadHref && (
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => {
              setDownloadingHref(downloadHref);
              void triggerDirectAssetDownload(asset, fallbackFileName).finally(() => {
                setDownloadingHref((prev) => (prev === downloadHref ? null : prev));
              });
            }}
            className="editorial-btn editorial-btn-primary px-2.5 py-1 text-[11px]"
          >
            <Download className="w-3 h-3" />
            <span>{isDownloading ? 'Descargando...' : 'Descargar'}</span>
          </button>
        )}
        {viewHref && (
          <a
            href={viewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
          >
            <ExternalLink className="w-3 h-3" />
            <span>{asset.storageProvider === 'GOOGLE_DRIVE' ? 'Abrir en Drive' : 'Abrir archivo'}</span>
          </a>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preflight-qc-modal-title"
        className="editorial-card w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header (siempre visible) */}
        <div className="shrink-0 px-6 py-4 bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="preflight-qc-modal-title"
                className="font-display font-bold text-base text-[var(--text-primary)] truncate"
              >
                Inspección Técnica de Archivos (Preflight QC)
              </h2>
              <p className="text-xs font-mono text-[var(--text-secondary)] truncate">
                Orden {order.orderNumber} · Ref {order.catalogNumber} · Operador: {activeOperatorName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar inspección técnica"
            className="editorial-btn editorial-btn-ghost p-2 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Ficha Resumen del Cliente */}
          <div className="editorial-panel-firm p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase text-[var(--text-muted)] block">Cliente / Sello</span>
              <span className="font-semibold text-[var(--text-primary)] truncate block mt-0.5">{order.customerName}</span>
            </div>
            <div>
              <span className="text-[11px] font-mono uppercase text-[var(--text-muted)] block">Correo</span>
              <span className="font-mono text-[var(--text-secondary)] truncate block mt-0.5">{order.customerEmail}</span>
            </div>
            <div>
              <span className="text-[11px] font-mono uppercase text-[var(--text-muted)] block">Tirada</span>
              <span className="font-mono tabular-nums font-bold text-[var(--text-primary)] mt-0.5 block">
                {order.config.quantity} uds · C-{order.quote.bracketedCLength}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-mono uppercase text-[var(--text-muted)] block">Estado Orden</span>
              <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)] mt-1">
                {order.status.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          {uploadError && (
            <div
              className="p-3 rounded-[var(--radius-control)] border flex items-start justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                borderColor: 'var(--status-danger-border)',
                color: 'var(--status-danger-text)'
              }}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
              {pendingAdminUpload && (
                <button
                  type="button"
                  onClick={() => void handleRetryPendingAdminUpload()}
                  className="editorial-btn editorial-btn-primary px-3 py-1 text-[11px] shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Reintentar subida</span>
                </button>
              )}
            </div>
          )}

          {/* Grilla de Archivos Subidos */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
              Archivos gráficos recibidos en la nube
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {artworkSlots.map((slot) => {
                const asset = assets[slot.key] || (slot.fallbackKey ? assets[slot.fallbackKey] : undefined);
                const Icon = slot.icon;
                const isUploadingThis = uploadingSlot === String(slot.key);

                return (
                  <div key={String(slot.key)} className="editorial-card-sm p-3.5 space-y-2.5">
                    <input
                      ref={(el) => {
                        fileInputRefs.current[String(slot.key)] = el;
                      }}
                      type="file"
                      accept={ARTWORK_INPUT_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        const selected = e.target.files?.[0];
                        e.target.value = '';
                        if (selected) {
                          void handleAdminFilePicked(slot.key, slot.slotPrefix, 'ARTWORK', selected);
                        }
                      }}
                    />

                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                        <Icon className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                        <span>{slot.label}</span>
                      </div>
                      <span
                        className="editorial-tag shrink-0"
                        style={{
                          backgroundColor: asset
                            ? 'var(--status-ok-bg)'
                            : slot.required
                              ? 'var(--status-danger-bg)'
                              : 'var(--bg-surface-alt)',
                          borderColor: asset
                            ? 'var(--status-ok-border)'
                            : slot.required
                              ? 'var(--status-danger-border)'
                              : 'var(--border-color)',
                          color: asset
                            ? 'var(--status-ok-text)'
                            : slot.required
                              ? 'var(--status-danger-text)'
                              : 'var(--text-muted)'
                        }}
                      >
                        {asset ? 'Recibido' : slot.required ? 'Falta' : 'Opcional'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                      <span className="truncate">{asset?.name || slot.emptyText}</span>
                      {asset && asset.size > 0 && (
                        <span className="shrink-0 tabular-nums text-[var(--text-muted)]">
                          {formatFileSize(asset.size)}
                        </span>
                      )}
                    </div>

                    {asset?.uploadedBy === 'OPERATOR' && (
                      <div
                        className="text-[11px] font-mono px-2 py-1 rounded-[var(--radius-badge)] border"
                        style={{
                          backgroundColor: 'var(--status-info-bg)',
                          borderColor: 'var(--status-info-border)',
                          color: 'var(--status-info-text)'
                        }}
                      >
                        Reemplazado por operador (v{asset.version || 2})
                      </div>
                    )}

                    {renderDownloadActions(asset, `${order.catalogNumber}_${slot.slotPrefix}.pdf`)}

                    {isUploadingThis ? (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-mono">
                          <span>Subiendo corrección a la nube...</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-badge)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-primary)] transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[String(slot.key)]?.click()}
                        className="editorial-btn editorial-btn-ghost w-full py-1.5 px-2.5 text-[11px]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Subir archivo corregido (Admin)</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Masters de Audio */}
          <div className="editorial-panel-firm p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-xs flex items-center gap-1.5 text-[var(--text-primary)]">
                <Volume2 className="w-4 h-4" />
                <span>Masters de audio consolidados (WAV / FLAC / MP3)</span>
              </span>
              <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                C-{order.quote.bracketedCLength}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              {(['A', 'B'] as const).map((side) => {
                const audioAsset = side === 'A' ? audioSideAAsset : audioSideBAsset;
                const audioInfo = side === 'A' ? order.audioSideA : order.audioSideB;
                const slotKey: keyof ProjectAssetPackage =
                  side === 'A' ? 'audioMasterSideA' : 'audioMasterSideB';
                const mins = side === 'A' ? order.config.sideAMinutes : order.config.sideBMinutes;
                const secs = side === 'A' ? order.config.sideASeconds : order.config.sideBSeconds;
                const isUploadingAudio = uploadingSlot === String(slotKey);

                return (
                  <div key={side} className="editorial-card-sm p-3 space-y-2">
                    <input
                      ref={(el) => {
                        fileInputRefs.current[String(slotKey)] = el;
                      }}
                      type="file"
                      accept={AUDIO_INPUT_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        const selected = e.target.files?.[0];
                        e.target.value = '';
                        if (selected) {
                          void handleAdminFilePicked(slotKey, `Master-Lado${side}`, 'AUDIO', selected);
                        }
                      }}
                    />

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)]">Master Lado {side}</span>
                      <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 font-mono text-[var(--text-muted)]">
                      <span className="truncate">
                        {audioAsset?.name || audioInfo?.fileName || `Master audio ${side} pendiente`}
                      </span>
                      {(audioAsset?.size || audioInfo?.fileSize) ? (
                        <span className="shrink-0 tabular-nums">
                          {formatFileSize(audioAsset?.size || audioInfo?.fileSize)}
                        </span>
                      ) : null}
                    </div>

                    {renderDownloadActions(audioAsset, `${order.catalogNumber}_Master_Lado${side}.wav`)}

                    {isUploadingAudio ? (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-mono">
                          <span>Subiendo audio corregido...</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-badge)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-primary)] transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[String(slotKey)]?.click()}
                        className="editorial-btn editorial-btn-ghost w-full py-1.5 px-2.5 text-[11px]"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Subir audio corregido (Admin)</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Registro de Observaciones / Incidencias */}
          <div className="space-y-2">
            <label className="block font-semibold text-xs text-[var(--text-primary)]">
              Observaciones técnicas o problemas detectados
            </label>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newIssueInput}
                onChange={(e) => setNewIssueInput(e.target.value)}
                placeholder="Ej. J-Card requiere sangrado de 3mm / Lado A con pico a +2dB"
                className="editorial-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddIssue}
                className="editorial-btn editorial-btn-ghost px-3.5 py-2 text-xs whitespace-nowrap"
              >
                Añadir observación
              </button>
            </div>

            {detectedIssues.length > 0 && (
              <div
                className="p-3 rounded-[var(--radius-control)] border space-y-1.5"
                style={{
                  backgroundColor: 'var(--status-warn-bg)',
                  borderColor: 'var(--status-warn-border)',
                  color: 'var(--status-warn-text)'
                }}
              >
                {detectedIssues.map((issue, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs gap-2">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{issue}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveIssue(idx)}
                      className="font-bold cursor-pointer px-1.5 hover:opacity-75"
                      aria-label={`Eliminar observación ${idx + 1}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notas Generales del Operador */}
          <div>
            <label className="block font-semibold text-xs text-[var(--text-primary)] mb-1.5">
              Bitácora interna de taller
            </label>
            <textarea
              rows={2}
              value={operatorNotes}
              onChange={(e) => setOperatorNotes(e.target.value)}
              placeholder="Notas para el técnico de corte, imprenta o instrucciones de contacto con el cliente..."
              className="editorial-input px-3 py-2 text-xs"
            />
          </div>

        </div>

        {/* Footer fijo: permite cerrar sin modificar la etapa */}
        <div className="shrink-0 px-6 py-4 bg-[var(--bg-surface-alt)] border-t border-[var(--border-color)] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn editorial-btn-ghost px-4 py-2.5 text-xs"
          >
            Cerrar
          </button>

          <button
            type="button"
            onClick={() => onRejectPreflight(order.id, detectedIssues, operatorNotes)}
            className="editorial-btn px-4 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--status-danger-bg)',
              borderColor: 'var(--status-danger-border)',
              color: 'var(--status-danger-text)'
            }}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Solicitar correcciones</span>
          </button>

          <button
            type="button"
            onClick={() => onApprovePreflight(order.id, operatorNotes)}
            className="editorial-btn editorial-btn-primary flex-1 py-2.5 px-4 text-xs"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Aprobar y avanzar a Etapa 04</span>
          </button>
        </div>
      </div>
    </div>
  );
};
