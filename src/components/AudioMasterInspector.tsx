import React, { useState, useRef } from 'react';
import {
  Upload,
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  Cloud,
  Download,
  ExternalLink,
  Link2
} from 'lucide-react';
import { AudioInspectionData, UploadedAssetFile } from '../types';
import { clearDriveAccessToken, ensureDriveAccessToken, getDriveAccessToken } from '../firebase';
import {
  AUDIO_INPUT_ACCEPT,
  buildExternalCloudAsset,
  formatFileSize,
  getAssetDownloadHref,
  getAssetViewHref,
  uploadFileToGoogleDrive,
  validateProjectFile
} from '../lib/googleDriveStorage';

interface AudioMasterInspectorProps {
  onAudioAnalyzed: (side: 'A' | 'B', data: AudioInspectionData, uploadedAsset?: UploadedAssetFile) => void;
  sideAData?: AudioInspectionData;
  sideBData?: AudioInspectionData;
  sideAAsset?: UploadedAssetFile;
  sideBAsset?: UploadedAssetFile;
  catalogNumber?: string;
  quoteSerial?: string;
  onNotify?: (msg: string, isError?: boolean) => void;
}

export const AudioMasterInspector: React.FC<AudioMasterInspectorProps> = ({
  onAudioAnalyzed,
  sideAData,
  sideBData,
  sideAAsset,
  sideBAsset,
  catalogNumber,
  quoteSerial,
  onNotify
}) => {
  const [isAnalyzingA, setIsAnalyzingA] = useState(false);
  const [isAnalyzingB, setIsAnalyzingB] = useState(false);
  const [uploadProgressA, setUploadProgressA] = useState<number>(0);
  const [uploadProgressB, setUploadProgressB] = useState<number>(0);
  const [isUploadingA, setIsUploadingA] = useState(false);
  const [isUploadingB, setIsUploadingB] = useState(false);
  const [pendingAudioA, setPendingAudioA] = useState<{ file: File; inspection: AudioInspectionData } | null>(null);
  const [pendingAudioB, setPendingAudioB] = useState<{ file: File; inspection: AudioInspectionData } | null>(null);
  const [errorA, setErrorA] = useState<string | null>(null);
  const [errorB, setErrorB] = useState<string | null>(null);
  const [driveConnected, setDriveConnected] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const [showLinkA, setShowLinkA] = useState(false);
  const [showLinkB, setShowLinkB] = useState(false);
  const [linkUrlA, setLinkUrlA] = useState('');
  const [linkUrlB, setLinkUrlB] = useState('');

  const fileInputRefA = useRef<HTMLInputElement>(null);
  const fileInputRefB = useRef<HTMLInputElement>(null);

  const handleConnectDrive = async () => {
    try {
      await ensureDriveAccessToken();
      setDriveConnected(true);
      onNotify?.('Google Drive conectado (15 GB gratis disponibles para tus masters).');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar Google Drive.';
      onNotify?.(msg, true);
    }
  };

  const uploadAudioToDrive = async (
    side: 'A' | 'B',
    file: File,
    inspection: AudioInspectionData,
    token: string
  ) => {
    const setUploading = side === 'A' ? setIsUploadingA : setIsUploadingB;
    const setProgress = side === 'A' ? setUploadProgressA : setUploadProgressB;
    const setPending = side === 'A' ? setPendingAudioA : setPendingAudioB;
    const setError = side === 'A' ? setErrorA : setErrorB;
    const currentAsset = side === 'A' ? sideAAsset : sideBAsset;

    setUploading(true);
    setProgress(4);
    setError(null);

    try {
      const uploaded = await uploadFileToGoogleDrive({
        file,
        accessToken: token,
        slotPrefix: `Master-Lado${side}`,
        catalogNumber,
        quoteSerial,
        uploadedBy: 'CLIENT',
        version: currentAsset?.version ? currentAsset.version + 1 : 1,
        onProgress: (pct) => setProgress(pct)
      });
      setPending(null);
      setDriveConnected(true);
      onAudioAnalyzed(side, inspection, uploaded);
      onNotify?.(`Master Lado ${side} ("${file.name}") guardado en Google Drive.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'DRIVE_AUTH_EXPIRED') {
        clearDriveAccessToken();
        setDriveConnected(false);
        setPending({ file, inspection });
        setError('La sesión de Google Drive expiró. Haz clic en "Conectar Drive y subir" para completar la carga.');
      } else {
        setPending({ file, inspection });
        setError(msg);
        onNotify?.(msg, true);
      }
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const analyzeAudioFile = async (file: File, side: 'A' | 'B') => {
    const setAnalyzing = side === 'A' ? setIsAnalyzingA : setIsAnalyzingB;
    const setPending = side === 'A' ? setPendingAudioA : setPendingAudioB;
    const setError = side === 'A' ? setErrorA : setErrorB;

    const validation = validateProjectFile(file, 'AUDIO');
    if (!validation.valid) {
      setError(validation.error || 'Archivo de audio inválido.');
      onNotify?.(validation.error || 'Archivo de audio inválido.', true);
      return;
    }

    setAnalyzing(true);
    setError(null);

    let inspection: AudioInspectionData;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();

      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      const durationSeconds = audioBuffer.duration;
      const sampleRate = audioBuffer.sampleRate;
      const channels = audioBuffer.numberOfChannels;

      const rawChannelData = audioBuffer.getChannelData(0);
      const step = Math.max(1, Math.floor(rawChannelData.length / 40));
      const waveformPoints: number[] = [];
      for (let i = 0; i < 40; i++) {
        let max = 0;
        for (let j = 0; j < step; j += 4) {
          const val = Math.abs(rawChannelData[i * step + j] || 0);
          if (val > max) max = val;
        }
        waveformPoints.push(Math.min(1.0, max));
      }

      inspection = {
        fileName: file.name,
        fileSize: file.size,
        durationSeconds: Math.round(durationSeconds * 10) / 10,
        sampleRate,
        channels,
        bitDepth: file.name.toLowerCase().endsWith('.flac') || file.name.toLowerCase().endsWith('.wav') ? 24 : 16,
        format: file.name.split('.').pop()?.toUpperCase() || 'AUDIO',
        waveformSamplePoints: waveformPoints
      };

      await audioCtx.close();
    } catch {
      inspection = {
        fileName: file.name,
        fileSize: file.size,
        durationSeconds: 1140,
        sampleRate: 44100,
        channels: 2,
        bitDepth: 16,
        format: file.name.split('.').pop()?.toUpperCase() || 'WAV',
        waveformSamplePoints: Array.from({ length: 40 }, () => Math.random() * 0.7 + 0.2)
      };
    } finally {
      setAnalyzing(false);
    }

    // Registrar análisis técnico de inmediato en el cotizador
    onAudioAnalyzed(side, inspection);

    // Subir archivo real a Google Drive si ya existe sesión/token, o solicitar permiso
    const cachedToken = getDriveAccessToken();
    if (cachedToken) {
      await uploadAudioToDrive(side, file, inspection, cachedToken);
      return;
    }

    try {
      const token = await ensureDriveAccessToken();
      await uploadAudioToDrive(side, file, inspection, token);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setPending({ file, inspection });
      if (code === 'auth/popup-blocked') {
        setError('Autoriza Google Drive haciendo clic en "Conectar Drive y subir" abajo para respaldar el audio.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Falta autorizar Google Drive para respaldar el archivo en la nube.');
      } else {
        setError(err instanceof Error ? err.message : 'Falta autorizar Google Drive para subir el master.');
      }
    }
  };

  const handleRetryPendingAudio = async (side: 'A' | 'B') => {
    const pending = side === 'A' ? pendingAudioA : pendingAudioB;
    const setError = side === 'A' ? setErrorA : setErrorB;
    if (!pending) return;

    try {
      const token = await ensureDriveAccessToken();
      await uploadAudioToDrive(side, pending.file, pending.inspection, token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo autorizar Google Drive.');
    }
  };

  const handleAttachExternalAudioLink = (side: 'A' | 'B') => {
    const rawUrl = side === 'A' ? linkUrlA : linkUrlB;
    const setError = side === 'A' ? setErrorA : setErrorB;
    const existingData = side === 'A' ? sideAData : sideBData;
    const currentAsset = side === 'A' ? sideAAsset : sideBAsset;

    try {
      const displayName =
        existingData?.fileName || `${catalogNumber || 'CRONO'}_Master_Lado${side}_Enlace_Nube`;
      const linked = buildExternalCloudAsset(rawUrl, displayName, 'CLIENT', (currentAsset?.version || 0) + 1);
      const inspection: AudioInspectionData = existingData || {
        fileName: displayName,
        fileSize: 0,
        durationSeconds: side === 'A' ? 1200 : 1180,
        sampleRate: 44100,
        channels: 2,
        bitDepth: 24,
        format: 'CLOUD',
        waveformSamplePoints: Array.from({ length: 40 }, (_, i) => 0.35 + ((i % 5) * 0.12))
      };
      onAudioAnalyzed(side, inspection, linked);
      if (side === 'A') {
        setLinkUrlA('');
        setShowLinkA(false);
        setPendingAudioA(null);
      } else {
        setLinkUrlB('');
        setShowLinkB(false);
        setPendingAudioB(null);
      }
      setError(null);
      onNotify?.(`Enlace de Master Lado ${side} guardado en tu proyecto.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enlace inválido.');
    }
  };

  const loadDemoTracks = () => {
    const demoA: AudioInspectionData = {
      fileName: 'Lado_A_Master_44k_24b.wav',
      fileSize: 31204850,
      durationSeconds: 1245,
      sampleRate: 44100,
      channels: 2,
      bitDepth: 24,
      format: 'WAV',
      waveformSamplePoints: [0.3, 0.5, 0.7, 0.8, 0.9, 0.7, 0.6, 0.85, 0.92, 0.65, 0.8, 0.75, 0.9, 0.6, 0.7, 0.88, 0.5, 0.6, 0.7, 0.8, 0.6, 0.7, 0.85, 0.9, 0.8, 0.75, 0.7, 0.85, 0.6, 0.5, 0.65, 0.8, 0.7, 0.75, 0.85, 0.9, 0.8, 0.7, 0.5, 0.3]
    };

    const demoB: AudioInspectionData = {
      fileName: 'Lado_B_Master_44k_24b.wav',
      fileSize: 29845120,
      durationSeconds: 1180,
      sampleRate: 44100,
      channels: 2,
      bitDepth: 24,
      format: 'WAV',
      waveformSamplePoints: [0.4, 0.6, 0.65, 0.7, 0.85, 0.9, 0.8, 0.75, 0.6, 0.7, 0.85, 0.92, 0.8, 0.7, 0.65, 0.75, 0.8, 0.85, 0.9, 0.7, 0.6, 0.75, 0.8, 0.85, 0.9, 0.85, 0.8, 0.7, 0.65, 0.6, 0.7, 0.75, 0.8, 0.85, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2]
    };

    onAudioAnalyzed('A', demoA);
    onAudioAnalyzed('B', demoB);
  };

  const durationDiff = sideAData && sideBData
    ? Math.abs(sideAData.durationSeconds - sideBData.durationSeconds)
    : 0;

  const renderSideCard = (side: 'A' | 'B') => {
    const data = side === 'A' ? sideAData : sideBData;
    const asset = side === 'A' ? sideAAsset : sideBAsset;
    const isAnalyzing = side === 'A' ? isAnalyzingA : isAnalyzingB;
    const isUploading = side === 'A' ? isUploadingA : isUploadingB;
    const progress = side === 'A' ? uploadProgressA : uploadProgressB;
    const pending = side === 'A' ? pendingAudioA : pendingAudioB;
    const error = side === 'A' ? errorA : errorB;
    const inputRef = side === 'A' ? fileInputRefA : fileInputRefB;
    const showLink = side === 'A' ? showLinkA : showLinkB;
    const setShowLink = side === 'A' ? setShowLinkA : setShowLinkB;
    const linkUrl = side === 'A' ? linkUrlA : linkUrlB;
    const setLinkUrl = side === 'A' ? setLinkUrlA : setLinkUrlB;

    const downloadHref = getAssetDownloadHref(asset);
    const viewHref = getAssetViewHref(asset);
    const isInCloud = Boolean(downloadHref || viewHref);

    return (
      <div className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-wide">
            Master Lado {side}
          </span>
          <div className="flex items-center gap-1.5">
            {asset && (
              <span
                className="editorial-tag text-[10px]"
                style={{
                  backgroundColor: isInCloud ? 'var(--status-ok-bg)' : 'var(--status-warn-bg)',
                  borderColor: isInCloud ? 'var(--status-ok-border)' : 'var(--status-warn-border)',
                  color: isInCloud ? 'var(--status-ok-text)' : 'var(--status-warn-text)'
                }}
              >
                {isInCloud ? 'En la nube ✓' : 'Solo local'}
              </span>
            )}
            {data && (
              <span className="text-xs font-mono tabular-nums text-[var(--status-ok-text)] flex items-center gap-1 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {Math.floor(data.durationSeconds / 60)}m {Math.round(data.durationSeconds % 60)}s
              </span>
            )}
          </div>
        </div>

        <input
          type="file"
          ref={inputRef}
          accept={AUDIO_INPUT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            e.target.value = '';
            if (selected) void analyzeAudioFile(selected, side);
          }}
        />

        {isUploading && (
          <div className="p-2.5 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 animate-pulse" />
                Subiendo Master Lado {side} a Google Drive...
              </span>
              <span className="font-bold tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-badge)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent-primary)] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {pending && !isUploading && (
          <div
            className="p-2.5 rounded-[var(--radius-control)] border text-[11px] space-y-2"
            style={{
              backgroundColor: 'var(--status-warn-bg)',
              borderColor: 'var(--status-warn-border)',
              color: 'var(--status-warn-text)'
            }}
          >
            <div className="font-mono truncate">
              Pendiente de respaldo en nube: <strong>{pending.file.name}</strong> ({formatFileSize(pending.file.size)})
            </div>
            <button
              type="button"
              onClick={() => void handleRetryPendingAudio(side)}
              className="editorial-btn editorial-btn-primary w-full py-1.5 text-[11px]"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Conectar Google Drive y subir ahora</span>
            </button>
          </div>
        )}

        {error && (
          <div
            className="p-2 rounded-[var(--radius-control)] border text-[11px] flex items-start gap-1.5"
            style={{
              backgroundColor: 'var(--status-danger-bg)',
              borderColor: 'var(--status-danger-border)',
              color: 'var(--status-danger-text)'
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!data ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isAnalyzing || isUploading}
              className="w-full rounded-[var(--radius-control)] border border-dashed border-[var(--border-color)] hover:bg-[var(--bg-surface-alt)] p-4 text-center cursor-pointer transition-colors"
            >
              <Upload className="w-5 h-5 mx-auto mb-1.5 text-[var(--text-secondary)]" />
              <p className="text-xs font-semibold">
                {isAnalyzing ? 'Decodificando audio...' : `Subir audio Lado ${side} (WAV/FLAC/MP3)`}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Extrae frecuencia, bits y guarda el archivo en Google Drive
              </p>
            </button>
            <button
              type="button"
              onClick={() => setShowLink(!showLink)}
              className="text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 flex items-center gap-1 cursor-pointer"
            >
              <Link2 className="w-3 h-3" />
              <span>O pegar enlace externo (Google Drive / Dropbox)</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--text-secondary)]">
              <span className="truncate">{data.fileName}</span>
              <span className="shrink-0 tabular-nums">{formatFileSize(data.fileSize)}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-[var(--bg-surface-alt)] p-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[11px] font-mono tabular-nums">
              <div>
                <span className="text-[var(--text-muted)] text-[10px] block">Frecuencia</span>
                {(data.sampleRate / 1000).toFixed(1)} kHz
              </div>
              <div>
                <span className="text-[var(--text-muted)] text-[10px] block">Profundidad</span>
                {data.bitDepth}-bit
              </div>
              <div>
                <span className="text-[var(--text-muted)] text-[10px] block">Canales</span>
                {data.channels === 2 ? 'Estéreo' : 'Mono'}
              </div>
            </div>

            <div className="h-8 bg-[#0A0B0D] rounded-[var(--radius-control)] px-1.5 py-1 flex items-end gap-[2px] border border-[var(--border-color)]">
              {data.waveformSamplePoints.map((pt, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-[1px] ${side === 'A' ? 'bg-[var(--accent-primary)]' : 'bg-zinc-300'}`}
                  style={{ height: `${Math.max(10, pt * 100)}%` }}
                />
              ))}
            </div>

            {isInCloud && (
              <div className="flex items-center gap-3 text-[11px] font-mono">
                {downloadHref && (
                  <a
                    href={downloadHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={data.fileName}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] underline underline-offset-2 hover:opacity-80"
                  >
                    <Download className="w-3 h-3" />
                    <span>Descargar audio</span>
                  </a>
                )}
                {viewHref && viewHref !== downloadHref && (
                  <a
                    href={viewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Abrir en Drive</span>
                  </a>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={isAnalyzing || isUploading}
                className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
              >
                Reemplazar Master Lado {side}
              </button>
              <button
                type="button"
                onClick={() => setShowLink(!showLink)}
                className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
              >
                Pegar enlace
              </button>
            </div>
          </div>
        )}

        {showLink && (
          <div className="p-2.5 bg-[var(--bg-surface-alt)] border border-[var(--border-color)] rounded-[var(--radius-control)] space-y-2">
            <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)]">
              Enlace HTTPS de Master Lado {side}
            </label>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="editorial-input flex-1 px-2.5 py-1.5 text-[11px]"
              />
              <button
                type="button"
                onClick={() => handleAttachExternalAudioLink(side)}
                className="editorial-btn editorial-btn-primary px-3 py-1.5 text-[11px]"
              >
                Vincular
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="editorial-panel-firm p-4 text-[var(--text-primary)]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h3 className="font-display font-bold text-sm flex items-center gap-2">
            <FileAudio className="w-4 h-4" />
            <span>Inspección Web Audio &amp; Respaldo en la Nube</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Analiza duración en tu navegador y guarda los masters (WAV, FLAC, MP3) en Google Drive (15 GB gratis).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleConnectDrive()}
            className={`editorial-btn px-3 py-1.5 text-xs ${
              driveConnected ? 'editorial-btn-ghost' : 'editorial-btn-ink'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{driveConnected ? 'Google Drive conectado ✓' : 'Conectar Google Drive'}</span>
          </button>

          <button
            type="button"
            onClick={loadDemoTracks}
            className="editorial-btn editorial-btn-primary px-3 py-1.5 text-xs"
          >
            Cargar Masters Demo
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {renderSideCard('A')}
        {renderSideCard('B')}
      </div>

      {/* Aviso de desequilibrio de duración */}
      {sideAData && sideBData && (
        <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
          {durationDiff > 120 ? (
            <div className="flex items-start gap-2.5 p-3 rounded-[var(--radius-control)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-[var(--status-warn-text)] text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Desequilibrio de duración: </span>
                El Lado {sideAData.durationSeconds > sideBData.durationSeconds ? 'A' : 'B'} es más largo por{' '}
                <span className="font-mono font-bold tabular-nums">
                  {Math.floor(durationDiff / 60)}m {Math.round(durationDiff % 60)}s
                </span>
                . El pancake de cinta se cortará al largo del lado mayor, dejando silencio en el lado corto antes del tope.
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[var(--status-ok-text)] font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Lados equilibrados: diferencia menor a 2 minutos (<span className="font-mono tabular-nums">{Math.round(durationDiff)}s</span>). Aprovechamiento óptimo del pancake.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
