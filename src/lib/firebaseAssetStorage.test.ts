import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAttachmentContentDisposition,
  buildStorageObjectPath,
  extractStoragePathFromDownloadUrl,
  mapStorageErrorToSpanish
} from './storagePaths';

test('buildStorageObjectPath construye ruta segura aislada por UID y evita traversal', () => {
  const path = buildStorageObjectPath(
    'uid-cliente-123',
    'JCard-Tiro',
    '../../Portada Final?.pdf',
    'CRONO 088',
    'COT-2026-1001',
    1
  );
  assert.equal(path.startsWith('projects/uid-cliente-123/'), true);
  assert.equal(path.includes('..'), false);
  assert.equal(path.includes('?'), false);
  assert.match(path, /^projects\/uid-cliente-123\/CRONO_088_COT-2026-1001\/CRONO_088_JCard-Tiro_.*Portada_Final_\.pdf$/);
});

test('buildStorageObjectPath agrega prefijo de versión cuando es reemplazo (v>=2)', () => {
  const path = buildStorageObjectPath(
    'uid-cliente-123',
    'Master-LadoA',
    'master_final.wav',
    'CRONO-099',
    'COT-2026-1002',
    2
  );
  assert.equal(
    path,
    'projects/uid-cliente-123/CRONO-099_COT-2026-1002/v2_CRONO-099_Master-LadoA_master_final.wav'
  );
});

test('mapStorageErrorToSpanish traduce errores conocidos de Firebase Storage', () => {
  assert.match(
    mapStorageErrorToSpanish({ code: 'storage/unauthorized' }),
    /permiso/i
  );
  assert.match(
    mapStorageErrorToSpanish({ code: 'storage/unauthenticated' }),
    /Inicia sesión/i
  );
  assert.match(
    mapStorageErrorToSpanish({ code: 'storage/quota-exceeded' }),
    /enlace externo/i
  );
  assert.match(
    mapStorageErrorToSpanish({ code: 'storage/bucket-not-found' }),
    /bucket-not-found/i
  );
});

test('buildAttachmentContentDisposition fuerza descarga segura y limpia caracteres peligrosos', () => {
  const header = buildAttachmentContentDisposition('Canción "Final"\r\nLado A.wav');
  assert.equal(header.startsWith('attachment; filename="'), true);
  assert.equal(header.includes('\r'), false);
  assert.equal(header.includes('\n'), false);
  assert.match(header, /filename\*=UTF-8''/);
  assert.match(header, /Cancion/);
});

test('extractStoragePathFromDownloadUrl extrae la ruta interna solo de Firebase Storage', () => {
  const url =
    'https://firebasestorage.googleapis.com/v0/b/crono-web-2423c.firebasestorage.app/o/projects%2Fuid123%2FCRONO-088%2Fmaster.wav?alt=media&token=abc';
  assert.equal(extractStoragePathFromDownloadUrl(url), 'projects/uid123/CRONO-088/master.wav');
  assert.equal(extractStoragePathFromDownloadUrl('https://evil.example.com/file.wav'), null);
});
