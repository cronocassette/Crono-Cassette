import { UploadedAssetFile } from '../types';

export type AssetCategory = 'ARTWORK' | 'AUDIO';

export const ARTWORK_ACCEPTED_EXTENSIONS = ['psd', 'ai', 'pdf', 'eps', 'svg', 'png', 'tif', 'tiff'];
export const AUDIO_ACCEPTED_EXTENSIONS = ['wav', 'flac', 'mp3', 'aif', 'aiff', 'm4a', 'ogg'];

export const ARTWORK_INPUT_ACCEPT =
  '.psd,.ai,.pdf,.eps,.svg,.png,.tif,.tiff,image/png,image/svg+xml,image/tiff,application/pdf,application/postscript';
export const AUDIO_INPUT_ACCEPT = 'audio/*,.wav,.flac,.mp3,.aif,.aiff,.m4a,.ogg';

export const MAX_CLOUD_FILE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB por archivo
export const PLANT_ADMIN_EMAIL = 'cronocassette@gmail.com';
export const ROOT_DRIVE_FOLDER_NAME = 'Crono Cassette - Archivos';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension: string;
}

export function extractFileExtension(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() || '' : '';
}

export function validateProjectFile(
  file: { name: string; size: number },
  category: AssetCategory
): FileValidationResult {
  const ext = extractFileExtension(file.name);
  if (!file.name.trim()) {
    return { valid: false, error: 'El archivo no tiene un nombre válido.', extension: ext };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'El archivo está vacío (0 bytes).', extension: ext };
  }
  if (file.size > MAX_CLOUD_FILE_BYTES) {
    return {
      valid: false,
      error: 'El archivo supera el límite máximo permitido de 2 GB por pista o arte.',
      extension: ext
    };
  }

  const allowed = category === 'ARTWORK' ? ARTWORK_ACCEPTED_EXTENSIONS : AUDIO_ACCEPTED_EXTENSIONS;
  if (!allowed.includes(ext)) {
    const allowedText = allowed.map((e) => e.toUpperCase()).join(', ');
    return {
      valid: false,
      error: `Formato ".${ext || 'desconocido'}" no permitido. Formatos aceptados: ${allowedText}.`,
      extension: ext
    };
  }

  return { valid: true, extension: ext };
}

export function sanitizeDriveSegment(raw: string, fallback = 'PROYECTO'): string {
  const clean = raw
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 64);
  return clean || fallback;
}

export function buildDriveFolderName(catalogNumber?: string, quoteSerial?: string): string {
  const cat = sanitizeDriveSegment(catalogNumber || '', '');
  const serial = sanitizeDriveSegment(quoteSerial || '', '');
  if (cat && serial) return `${cat}_${serial}`;
  return cat || serial || 'CRONO_PROYECTO';
}

export function buildDriveTargetFileName(
  slotPrefix: string,
  originalName: string,
  catalogNumber?: string
): string {
  const safeOriginal = originalName.trim().replace(/[\\/:*?"<>|]/g, '_');
  const cat = sanitizeDriveSegment(catalogNumber || '', 'CRONO');
  const prefix = sanitizeDriveSegment(slotPrefix, 'ARCHIVO');
  if (safeOriginal.toUpperCase().startsWith(cat.toUpperCase())) {
    return safeOriginal;
  }
  return `${cat}_${prefix}_${safeOriginal}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function buildDirectDownloadUrl(driveFileId?: string, fallbackUrl?: string): string | undefined {
  if (driveFileId) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveFileId)}`;
  }
  return fallbackUrl;
}

export function getAssetDownloadHref(asset?: UploadedAssetFile): string | undefined {
  if (!asset) return undefined;
  return asset.url || buildDirectDownloadUrl(asset.driveFileId);
}

export function getAssetViewHref(asset?: UploadedAssetFile): string | undefined {
  if (!asset) return undefined;
  if (asset.viewUrl) return asset.viewUrl;
  if (asset.driveFileId) {
    return `https://drive.google.com/file/d/${encodeURIComponent(asset.driveFileId)}/view`;
  }
  return asset.url;
}

export function validateExternalCloudUrl(rawUrl: string): { valid: boolean; url?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Ingresa un enlace HTTPS válido de Google Drive, Dropbox o nube.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Por seguridad solo se aceptan enlaces HTTPS.' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'El enlace ingresado no tiene un formato de URL válido.' };
  }
}

export function buildExternalCloudAsset(
  rawUrl: string,
  displayName: string,
  uploadedBy: 'CLIENT' | 'OPERATOR' = 'CLIENT',
  version = 1
): UploadedAssetFile {
  const checked = validateExternalCloudUrl(rawUrl);
  if (!checked.valid || !checked.url) {
    throw new Error(checked.error || 'URL externa inválida');
  }
  return {
    name: displayName.trim() || 'Archivo_Nube_Externo',
    size: 0,
    type: 'application/octet-stream',
    url: checked.url,
    viewUrl: checked.url,
    storageProvider: 'EXTERNAL_LINK',
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    version
  };
}

interface DriveApiFileResponse {
  id: string;
  name?: string;
  size?: string | number;
  mimeType?: string;
  webViewLink?: string;
  webContentLink?: string;
}

async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const escapedName = folderName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : '';
  const query = encodeURIComponent(
    `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=1`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );

  if (searchRes.status === 401) {
    throw new Error('DRIVE_AUTH_EXPIRED');
  }

  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (searchJson.files && searchJson.files.length > 0) {
      return searchJson.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {})
    })
  });

  if (createRes.status === 401) {
    throw new Error('DRIVE_AUTH_EXPIRED');
  }

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`No se pudo crear carpeta en Google Drive (${createRes.status}): ${errText}`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function shareDriveFileForErpDownload(accessToken: string, fileId: string): Promise<void> {
  // 1. Intentar permiso de lectura mediante enlace privado para descarga directa en el ERP
  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone'
      })
    });
  } catch {
    // Continuar con permiso explícito al administrador de planta
  }

  // 2. Compartir también con el correo del operador administrador de Crono Cassette
  try {
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?sendNotificationEmail=false`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'user',
          emailAddress: PLANT_ADMIN_EMAIL
        })
      }
    );
  } catch {
    // No bloquear la subida si la política de dominio restringe compartición adicional
  }
}

export interface UploadToDriveParams {
  file: File;
  accessToken: string;
  slotPrefix: string;
  catalogNumber?: string;
  quoteSerial?: string;
  uploadedBy?: 'CLIENT' | 'OPERATOR';
  version?: number;
  onProgress?: (percent: number) => void;
}

export async function uploadFileToGoogleDrive(
  params: UploadToDriveParams
): Promise<UploadedAssetFile> {
  const {
    file,
    accessToken,
    slotPrefix,
    catalogNumber,
    quoteSerial,
    uploadedBy = 'CLIENT',
    version = 1,
    onProgress
  } = params;

  onProgress?.(2);

  let targetFolderId: string | undefined;
  try {
    const rootId = await findOrCreateDriveFolder(accessToken, ROOT_DRIVE_FOLDER_NAME);
    const projectFolderName = buildDriveFolderName(catalogNumber, quoteSerial);
    targetFolderId = await findOrCreateDriveFolder(accessToken, projectFolderName, rootId);
  } catch (err) {
    if (err instanceof Error && err.message === 'DRIVE_AUTH_EXPIRED') {
      throw err;
    }
    // Si falla la creación de carpeta, subir a la raíz de Drive
    targetFolderId = undefined;
  }

  onProgress?.(8);

  const targetName = buildDriveTargetFileName(slotPrefix, file.name, catalogNumber);
  const contentType = file.type || 'application/octet-stream';

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType,webViewLink,webContentLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': contentType,
        'X-Upload-Content-Length': String(file.size)
      },
      body: JSON.stringify({
        name: targetName,
        ...(targetFolderId ? { parents: [targetFolderId] } : {})
      })
    }
  );

  if (initRes.status === 401) {
    throw new Error('DRIVE_AUTH_EXPIRED');
  }

  if (!initRes.ok) {
    const detail = await initRes.text();
    throw new Error(`No se pudo iniciar la subida a Google Drive (${initRes.status}): ${detail}`);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive no entregó la URL de sesión resumible.');
  }

  const uploadedData = await new Promise<DriveApiFileResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(96, Math.max(10, Math.round((event.loaded / event.total) * 90) + 8));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as DriveApiFileResponse);
        } catch {
          reject(new Error('Respuesta inválida de Google Drive tras la subida.'));
        }
      } else if (xhr.status === 401) {
        reject(new Error('DRIVE_AUTH_EXPIRED'));
      } else {
        reject(new Error(`Error al subir el archivo a Google Drive (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Error de red durante la carga del archivo hacia Google Drive.'));
    };

    xhr.send(file);
  });

  await shareDriveFileForErpDownload(accessToken, uploadedData.id);
  onProgress?.(100);

  const directUrl = uploadedData.webContentLink || buildDirectDownloadUrl(uploadedData.id);
  const viewUrl =
    uploadedData.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(uploadedData.id)}/view`;

  return {
    name: file.name,
    size: file.size,
    type: contentType,
    url: directUrl,
    viewUrl,
    driveFileId: uploadedData.id,
    storageProvider: 'GOOGLE_DRIVE',
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    version
  };
}
