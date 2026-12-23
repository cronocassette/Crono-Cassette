import { ref, uploadBytesResumable, getDownloadURL, updateMetadata } from 'firebase/storage';
import { storage } from '../firebase';
import { UploadedAssetFile } from '../types';
import { getAssetDownloadHref, sanitizeDriveSegment } from './googleDriveStorage';
import {
  buildAttachmentContentDisposition,
  buildStorageObjectPath,
  extractStoragePathFromDownloadUrl,
  mapStorageErrorToSpanish,
  MAX_FIREBASE_FILE_BYTES
} from './storagePaths';

export {
  buildAttachmentContentDisposition,
  buildStorageObjectPath,
  extractStoragePathFromDownloadUrl,
  mapStorageErrorToSpanish,
  MAX_FIREBASE_FILE_BYTES
};

export interface UploadToFirebaseStorageParams {
  file: File;
  ownerUid: string;
  slotPrefix: string;
  catalogNumber?: string;
  quoteSerial?: string;
  uploadedBy?: 'CLIENT' | 'OPERATOR';
  version?: number;
  onProgress?: (percent: number) => void;
}

export async function uploadFileToFirebaseStorage(
  params: UploadToFirebaseStorageParams
): Promise<UploadedAssetFile> {
  const {
    file,
    ownerUid,
    slotPrefix,
    catalogNumber,
    quoteSerial,
    uploadedBy = 'CLIENT',
    version = 1,
    onProgress
  } = params;

  if (!ownerUid.trim()) {
    throw new Error('Inicia sesión con tu cuenta para subir archivos.');
  }
  if (file.size <= 0) {
    throw new Error('El archivo está vacío (0 bytes).');
  }
  if (file.size > MAX_FIREBASE_FILE_BYTES) {
    throw new Error(
      'El archivo supera el límite de 1 GB. Sube el archivo a WeTransfer o Google Drive y pega el enlace HTTPS.'
    );
  }

  onProgress?.(3);

  const storagePath = buildStorageObjectPath(
    ownerUid,
    slotPrefix,
    file.name,
    catalogNumber,
    quoteSerial,
    version
  );

  const contentType = file.type || 'application/octet-stream';
  const fileRef = ref(storage, storagePath);

  const downloadUrl = await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType,
      contentDisposition: buildAttachmentContentDisposition(file.name),
      customMetadata: {
        slotPrefix: sanitizeDriveSegment(slotPrefix, 'ARCHIVO'),
        catalogNumber: sanitizeDriveSegment(catalogNumber || '', 'CRONO'),
        quoteSerial: sanitizeDriveSegment(quoteSerial || '', ''),
        uploadedBy,
        originalName: file.name.slice(0, 120)
      }
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(
            98,
            Math.max(4, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 94) + 4)
          );
          onProgress?.(pct);
        }
      },
      (err) => {
        reject(new Error(mapStorageErrorToSpanish(err)));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(new Error(mapStorageErrorToSpanish(err)));
        }
      }
    );
  });

  onProgress?.(100);

  return {
    name: file.name,
    size: file.size,
    type: contentType,
    url: downloadUrl,
    viewUrl: downloadUrl,
    storagePath,
    storageProvider: 'FIREBASE_STORAGE',
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    version
  };
}

/**
 * Fuerza descarga directa sin abrir reproductor/pestaña nueva en el navegador.
 * Para archivos existentes en Firebase Storage, actualiza su cabecera contentDisposition
 * a "attachment" antes de iniciar la descarga.
 */
export async function triggerDirectAssetDownload(
  asset: UploadedAssetFile,
  fallbackFileName = 'archivo'
): Promise<void> {
  const fileName = (asset.name || fallbackFileName).trim() || fallbackFileName;
  const href = getAssetDownloadHref(asset);
  if (!href) return;

  const storagePath =
    asset.storagePath ||
    extractStoragePathFromDownloadUrl(asset.url) ||
    extractStoragePathFromDownloadUrl(href);

  const isFirebaseFile =
    asset.storageProvider === 'FIREBASE_STORAGE' || Boolean(storagePath);

  if (isFirebaseFile && storagePath) {
    try {
      await updateMetadata(ref(storage, storagePath), {
        contentDisposition: buildAttachmentContentDisposition(fileName)
      });
    } catch {
      // Si el usuario no tiene permiso de update (ej. enlace público antiguo), continuar con la descarga
    }
  }

  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  if (!isFirebaseFile) {
    anchor.target = '_blank';
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
