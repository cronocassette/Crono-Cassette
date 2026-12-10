import React, { useRef, useState } from 'react';
import {
  Upload,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  AlertTriangle,
  Cloud
} from 'lucide-react';
import { UploadedAssetFile } from '../types';
import { clearDriveAccessToken, ensureDriveAccessToken, getDriveAccessToken } from '../firebase';
import {
  ARTWORK_INPUT_ACCEPT,
  AUDIO_INPUT_ACCEPT,
  AssetCategory,
  buildExternalCloudAsset,
  formatFileSize,
  getAssetDownloadHref,
  getAssetViewHref,
  uploadFileToGoogleDrive,
  validateProjectFile
} from '../lib/googleDriveStorage';

interface CloudFileSlotCardProps {
  slotPrefix: string;
  title: string;
  description: string;
  category: AssetCategory;
  asset?: UploadedAssetFile;
  catalogNumber?: string;
  quoteSerial?: string;
  buttonLabel: string;
  replaceLabel: string;
  uploadedBy?: 'CLIENT' | 'OPERATOR';
  onUploaded: (file: UploadedAssetFile) => void;
  onNotify?: (msg: string, isError?: boolean) => void;
}

export const CloudFileSlotCard: React.FC<CloudFileSlotCardProps> = ({
  slotPrefix,
  title,
  description,
  category,
  asset,
  catalogNumber,
  quoteSerial,
  buttonLabel,
  replaceLabel,
  uploadedBy = 'CLIENT',
  onUploaded,
  onNotify
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [externalUrlInput, setExternalUrlInput] = useState('');

  const downloadHref = getAssetDownloadHref(asset);
  const viewHref = getAssetViewHref(asset);
  const hasCloudUrl = Boolean(downloadHref || viewHref);

  const performUpload = async (file: File, token: string) => {
    setIsUploading(true);
    setProgressPct(4);
    setErrorMsg(null);
    try {
      const nextVersion = asset?.version ? asset.version + 1 : 1;
      const uploaded = await uploadFileToGoogleDrive({
        file,
        accessToken: token,
        slotPrefix,
        catalogNumber,
        quoteSerial,
        uploadedBy,
        version: nextVersion,
        onProgress: (pct) => setProgressPct(pct)
      });
      setPendingFile(null);
      onUploaded(uploaded);
      onNotify?.(`Archivo "${file.name}" subido correctamente a Google Drive.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'DRIVE_AUTH_EXPIRED') {
        clearDriveAccessToken();
        setPendingFile(file);
        setErrorMsg('La sesión de Google Drive expiró. Haz clic en "Autorizar y subir" para continuar.');
      } else {
        setErrorMsg(msg);
        onNotify?.(msg, true);
      }
    } finally {
      setIsUploading(false);
      setProgressPct(0);
    }
  };

  const handleFileSelected = async (file: File) => {
    const check = validateProjectFile(file, category);
    if (!check.valid) {
      setErrorMsg(check.error || 'Archivo inválido.');
      onNotify?.(check.error || 'Archivo inválido.', true);
      return;
    }

    setErrorMsg(null);
    const cachedToken = getDriveAccessToken();
    if (cachedToken) {
      await performUpload(file, cachedToken);
      return;
    }

    // Intentar autorizar de inmediato; si el navegador bloquea popup tras file picker, conservar archivo pendiente
    try {
      const token = await ensureDriveAccessToken();
      await performUpload(file, token);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setPendingFile(file);
      if (code === 'auth/popup-blocked') {
        setErrorMsg('Tu navegador bloqueó la ventana de Google. Presiona "Conectar Drive y subir" abajo.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Se cerró la ventana de autorización. Puedes reintentar con un clic abajo.');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Conecta tu cuenta de Google Drive para guardar el archivo en la nube.'
        );
      }
    }
  };

  const handleRetryPendingUpload = async () => {
    if (!pendingFile) return;
    setErrorMsg(null);
    try {
      const token = await ensureDriveAccessToken();
      await performUpload(pendingFile, token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo autorizar Google Drive.';
      setErrorMsg(msg);
    }
  };

  const handleSaveExternalLink = () => {
    try {
      const displayName = `${catalogNumber || 'CRONO'}_${slotPrefix}_Enlace_Nube`;
      const linked = buildExternalCloudAsset(externalUrlInput, displayName, uploadedBy, (asset?.version || 0) + 1);
      onUploaded(linked);
      setExternalUrlInput('');
      setShowLinkInput(false);
      setErrorMsg(null);
      onNotify?.('Enlace en la nube vinculado correctamente.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Enlace inválido.');
    }
  };

  return (
    <div className="editorial-panel-firm p-4 space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept={category === 'ARTWORK' ? ARTWORK_INPUT_ACCEPT : AUDIO_INPUT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          e.target.value = '';
          if (selected) {
            void handleFileSelected(selected);
          }
        }}
      />

      <div className="flex justify-between items-center gap-2">
        <span className="font-bold text-[var(--text-primary)]">{title}</span>
        {asset && (
          <span
            className="editorial-tag shrink-0"
            style={{
              backgroundColor: hasCloudUrl ? 'var(--status-ok-bg)' : 'var(--status-warn-bg)',
              borderColor: hasCloudUrl ? 'var(--status-ok-border)' : 'var(--status-warn-border)',
              color: hasCloudUrl ? 'var(--status-ok-text)' : 'var(--status-warn-text)'
            }}
          >
            {hasCloudUrl ? 'En la nube ✓' : 'Sin archivo real'}
          </span>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)]">{description}</p>

      {isUploading && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-primary)]">
            <span className="flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 animate-pulse" />
              Subiendo a Google Drive...
            </span>
            <span className="tabular-nums font-bold">{progressPct}%</span>
          </div>
          <div className="w-full h-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-badge)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent-primary)] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {pendingFile && !isUploading && (
        <div
          className="p-2.5 rounded-[var(--radius-control)] border text-[11px] space-y-2"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)'
          }}
        >
          <div className="font-mono truncate">
            Listo para subir: <strong>{pendingFile.name}</strong> ({formatFileSize(pendingFile.size)})
          </div>
          <button
            type="button"
            onClick={handleRetryPendingUpload}
            className="editorial-btn editorial-btn-primary w-full py-1.5 text-[11px]"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Conectar Google Drive y subir ahora</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          className="p-2 rounded-[var(--radius-control)] border text-[11px] flex items-start gap-1.5"
          style={{
            backgroundColor: 'var(--status-danger-bg)',
            borderColor: 'var(--status-danger-border)',
            color: 'var(--status-danger-text)'
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!isUploading && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="editorial-btn editorial-btn-ghost flex-1 py-2 text-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{asset ? replaceLabel : buttonLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput((prev) => !prev)}
            title="Pegar enlace compartido de Google Drive o Dropbox"
            aria-label={`Pegar enlace externo para ${title}`}
            className="editorial-btn editorial-btn-ghost px-2.5 py-2 text-xs"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showLinkInput && (
        <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] space-y-2">
          <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)]">
            Pegar enlace HTTPS de nube (Drive / Dropbox)
          </label>
          <div className="flex gap-1.5">
            <input
              type="url"
              value={externalUrlInput}
              onChange={(e) => setExternalUrlInput(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="editorial-input flex-1 px-2.5 py-1.5 text-[11px]"
            />
            <button
              type="button"
              onClick={handleSaveExternalLink}
              className="editorial-btn editorial-btn-primary px-3 py-1.5 text-[11px]"
            >
              Vincular
            </button>
          </div>
        </div>
      )}

      {asset && (
        <div className="pt-1 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
            <span className="truncate flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 shrink-0 text-[var(--status-ok-border)]" />
              {asset.name}
            </span>
            <span className="shrink-0 tabular-nums">{formatFileSize(asset.size)}</span>
          </div>

          {hasCloudUrl && (
            <div className="flex items-center gap-2 text-[11px]">
              {downloadHref && (
                <a
                  href={downloadHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={asset.name}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-primary)] underline underline-offset-2 hover:opacity-80"
                >
                  <Download className="w-3 h-3" />
                  <span>Descargar</span>
                </a>
              )}
              {viewHref && viewHref !== downloadHref && (
                <a
                  href={viewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Ver en Drive</span>
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
