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
import { auth, signInWithGoogle } from '../firebase';
import {
  ARTWORK_INPUT_ACCEPT,
  AUDIO_INPUT_ACCEPT,
  AssetCategory,
  buildExternalCloudAsset,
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

interface CloudFileSlotCardProps {
  slotPrefix: string;
  title: string;
  description: string;
  category: AssetCategory;
  asset?: UploadedAssetFile;
  catalogNumber?: string;
  quoteSerial?: string;
  ownerUid?: string;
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
  ownerUid,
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

  const resolveUploadOwnerUid = () => ownerUid || auth.currentUser?.uid || '';

  const performUpload = async (file: File, targetUid: string) => {
    setIsUploading(true);
    setProgressPct(4);
    setErrorMsg(null);
    try {
      const nextVersion = asset?.version ? asset.version + 1 : 1;
      const uploaded = await uploadFileToFirebaseStorage({
        file,
        ownerUid: targetUid,
        slotPrefix,
        catalogNumber,
        quoteSerial,
        uploadedBy,
        version: nextVersion,
        onProgress: (pct) => setProgressPct(pct)
      });
      setPendingFile(null);
      onUploaded(uploaded);
      onNotify?.(`Archivo "${file.name}" guardado de forma segura en la nube.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onNotify?.(msg, true);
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
    if (file.size > MAX_FIREBASE_FILE_BYTES) {
      const msg = 'El archivo supera 1 GB. Súbelo a WeTransfer o Drive y pega el enlace HTTPS.';
      setErrorMsg(msg);
      onNotify?.(msg, true);
      return;
    }

    setErrorMsg(null);
    const targetUid = resolveUploadOwnerUid();
    if (!targetUid) {
      setPendingFile(file);
      setErrorMsg('Inicia sesión para subir el archivo directo (o pega un enlace HTTPS externo).');
      return;
    }

    await performUpload(file, targetUid);
  };

  const handleSignInAndUpload = async () => {
    if (!pendingFile) return;
    setErrorMsg(null);
    try {
      const user = await signInWithGoogle();
      const targetUid = ownerUid || user.uid;
      await performUpload(pendingFile, targetUid);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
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
      setPendingFile(null);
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
              Subiendo archivo seguro...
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
            onClick={() => void handleSignInAndUpload()}
            className="editorial-btn editorial-btn-primary w-full py-1.5 text-[11px]"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Iniciar sesión y subir ahora</span>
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
            title="Pegar enlace compartido de Google Drive, Dropbox o WeTransfer"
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
            Pegar enlace HTTPS externo (Drive / Dropbox / WeTransfer)
          </label>
          <div className="flex gap-1.5">
            <input
              type="url"
              value={externalUrlInput}
              onChange={(e) => setExternalUrlInput(e.target.value)}
              placeholder="https://..."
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
                <button
                  type="button"
                  onClick={() => void triggerDirectAssetDownload(asset, asset.name)}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-primary)] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Descargar</span>
                </button>
              )}
              {viewHref && viewHref !== downloadHref && (
                <a
                  href={viewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{asset.storageProvider === 'GOOGLE_DRIVE' ? 'Ver en Drive' : 'Abrir archivo'}</span>
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
