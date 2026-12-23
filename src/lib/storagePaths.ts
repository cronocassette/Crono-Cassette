import { buildDriveFolderName, buildDriveTargetFileName, sanitizeDriveSegment } from './googleDriveStorage';

export const MAX_FIREBASE_FILE_BYTES = 1024 * 1024 * 1024; // 1 GB por archivo

/**
 * Construye una ruta segura y aislada en Firebase Storage:
 * projects/{ownerUid}/{folderName}/{fileName}
 */
export function buildStorageObjectPath(
  ownerUid: string,
  slotPrefix: string,
  originalName: string,
  catalogNumber?: string,
  quoteSerial?: string,
  version = 1
): string {
  const safeUid = sanitizeDriveSegment(ownerUid.replace(/\./g, '_'), 'usuario').replace(/\.\./g, '_');
  const folderName = buildDriveFolderName(catalogNumber, quoteSerial);
  const rawTarget = buildDriveTargetFileName(slotPrefix, originalName, catalogNumber);
  const cleanFileName = rawTarget
    .replace(/\.\./g, '_')
    .replace(/[\\/:*?"<>|#\[\]]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 140);
  const safeVersion = Math.max(1, Math.floor(version));
  const versionPrefix = safeVersion > 1 ? `v${safeVersion}_` : '';
  return `projects/${safeUid}/${folderName}/${versionPrefix}${cleanFileName}`;
}

export function mapStorageErrorToSpanish(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'storage/unauthenticated':
      return 'Inicia sesión con tu cuenta para subir archivos de forma segura (storage/unauthenticated).';
    case 'storage/unauthorized':
      return 'No tienes permiso para subir archivos. Publica las reglas de Storage en Firebase Console → Storage → Reglas (storage/unauthorized).';
    case 'storage/bucket-not-found':
      return 'El bucket de Firebase Storage no está activo o no coincide con el configurado en el proyecto (storage/bucket-not-found).';
    case 'storage/canceled':
      return 'La subida del archivo fue cancelada.';
    case 'storage/quota-exceeded':
      return 'Se alcanzó temporalmente el límite de almacenamiento del proyecto. Usa un enlace externo o avísanos.';
    case 'storage/retry-limit-exceeded':
      return 'La conexión se interrumpió varias veces. Reintenta subir el archivo.';
    case 'storage/invalid-argument':
      return 'El archivo seleccionado no es válido para subir.';
    default:
      if (error instanceof Error && error.message) {
        return code ? `${error.message} (${code})` : error.message;
      }
      return code
        ? `No se pudo subir el archivo al almacenamiento en la nube (${code}).`
        : 'No se pudo subir el archivo al almacenamiento en la nube.';
  }
}
