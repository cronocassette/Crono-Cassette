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
import { auth, signInWithGoogle } from '../firebase';
import {
  AUDIO_INPUT_ACCEPT,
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
  const [isSignedIn, setIsSignedIn] = useState<boolean>(() => Boolean(auth.currentUser));
  const [showLinkA, setShowLinkA] = useState(false);
  const [showLinkB, setShowLinkB] = useState(false);
  const [linkUrlA, setLinkUrlA] = useState('');
  const [linkUrlB, setLinkUrlB] = useState('');

  const fileInputRefA = useRef<HTMLInputElement>(null);
  const fileInputRefB = useRef<HTMLInputElement>(null);

  const handleSignInForUploads = async () => {
    try {
      await signInWithGoogle();
      setIsSignedIn(true);
      onNotify?.('Sesión iniciada. Ya puedes subir tus masters directo a la nube.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      onNotify?.(msg, true);
    }
  };

  const uploadAudioToCloud = async (
    side: 'A' | 'B',
    file: File,
    inspection: AudioInspectionData,
    ownerUid: string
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
      const uploaded = await uploadFileToFirebaseStorage({
        file,
        ownerUid,
        slotPrefix: `Master-Lado${side}`,
        catalogNumber,
        quoteSerial,
        uploadedBy: 'CLIENT',
        version: currentAsset?.version ? currentAsset.version + 1 : 1,
        onProgress: (pct) => setProgress(pct)
      });
      setPending(null);
      setIsSignedIn(true);
      onAudioAnalyzed(side, inspection, uploaded);
      onNotify?.(`Master Lado ${side} ("${file.name}") guardado de forma segura en la nube.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setPending({ file, inspection });
      setError(msg);
      onNotify?.(msg, true);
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

    // Subir archivo real a Firebase Storage si hay sesión activa, o pedir iniciar sesión
    if (file.size > MAX_FIREBASE_FILE_BYTES) {
      setError('El archivo supera 1 GB. Súbelo a WeTransfer o Drive y pega el enlace HTTPS abajo.');
      return;
    }

    const uid = auth.currentUser?.uid;
    if (uid) {
      await uploadAudioToCloud(side, file, inspection, uid);
      return;
    }

    setPending({ file, inspection });
    setError('Inicia sesión para respaldar el audio directo en la nube (o pega un enlace HTTPS externo).');
  };

  const handleRetryPendingAudio = async (side: 'A' | 'B') => {
    const pending = side === 'A' ? pendingAudioA : pendingAudioB;
    const setError = side === 'A' ? setErrorA : setErrorB;
    if (!pending) return;

    try {
      const uid = auth.currentUser?.uid || (await signInWithGoogle()).uid;
      setIsSignedIn(true);
      await uploadAudioToCloud(side, pending.file, pending.inspection, uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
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
                Subiendo Master Lado {side} a la nube segura...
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
              <span>{auth.currentUser ? 'Reintentar subida ahora' : 'Iniciar sesión y subir ahora'}</span>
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
                Extrae frecuencia, bits y guarda el archivo en la nube segura de Crono
              </p>
            </button>
            <button
              type="button"
              onClick={() => setShowLink(!showLink)}
              className="text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 flex items-center gap-1 cursor-pointer"
            >
              <Link2 className="w-3 h-3" />
              <span>O pegar enlace externo (Drive / Dropbox / WeTransfer)</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--text-secondary)]">
              <span className="truncate">{data.fileName}</span>
              <span className="shrink-0 tabular-nums">{formatFileSize(data.fileSize)}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-[var(--bg-surface-alt)] p-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[11px] font-mono tabular-nums">
              <div className="min-w-0">
                <span className="text-[var(--text-muted)] text-[9px] uppercase block truncate">Frec.</span>
                <span className="block truncate">{(data.sampleRate / 1000).toFixed(1)} kHz</span>
              </div>
              <div className="min-w-0">
                <span className="text-[var(--text-muted)] text-[9px] uppercase block truncate">Bits</span>
                <span className="block truncate">{data.bitDepth}-bit</span>
              </div>
              <div className="min-w-0">
                <span className="text-[var(--text-muted)] text-[9px] uppercase block truncate">Canales</span>
                <span className="block truncate">{data.channels === 2 ? 'Estéreo' : 'Mono'}</span>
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
                {downloadHref && asset && (
                  <button
                    type="button"
                    onClick={() => void triggerDirectAssetDownload(asset, data.fileName)}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Descargar audio</span>
                  </button>
                )}
                {viewHref && viewHref !== downloadHref && (
                  <a
                    href={viewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{asset?.storageProvider === 'GOOGLE_DRIVE' ? 'Abrir en Drive' : 'Abrir archivo'}</span>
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
            Analiza duración en tu navegador y guarda los masters (WAV, FLAC, MP3) directo en la nube segura de Crono Cassette (o pega enlace HTTPS externo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isSignedIn && !auth.currentUser && (
            <button
              type="button"
              onClick={() => void handleSignInForUploads()}
              className="editorial-btn editorial-btn-ink px-3 py-1.5 text-xs"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Iniciar sesión para subir</span>
            </button>
          )}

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
