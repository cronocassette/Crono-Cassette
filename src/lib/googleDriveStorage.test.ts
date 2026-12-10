import assert from 'node:assert/strict';
import test from 'node:test';
import {
  validateProjectFile,
  buildDriveFolderName,
  buildDriveTargetFileName,
  buildDirectDownloadUrl,
  buildExternalCloudAsset,
  validateExternalCloudUrl,
  formatFileSize
} from './googleDriveStorage';

test('validateProjectFile acepta formatos válidos de arte y audio y rechaza inválidos o vacíos', () => {
  assert.equal(validateProjectFile({ name: 'caratula.pdf', size: 102400 }, 'ARTWORK').valid, true);
  assert.equal(validateProjectFile({ name: 'vector_lado_a.ai', size: 540000 }, 'ARTWORK').valid, true);
  assert.equal(validateProjectFile({ name: 'master_a.wav', size: 48000000 }, 'AUDIO').valid, true);
  assert.equal(validateProjectFile({ name: 'master_b.flac', size: 32000000 }, 'AUDIO').valid, true);

  const empty = validateProjectFile({ name: 'vacio.wav', size: 0 }, 'AUDIO');
  assert.equal(empty.valid, false);

  const badExt = validateProjectFile({ name: 'script.exe', size: 2048 }, 'ARTWORK');
  assert.equal(badExt.valid, false);
});

test('buildDriveFolderName y buildDriveTargetFileName sanitizan caracteres inválidos', () => {
  assert.equal(buildDriveFolderName('CRONO / 088', 'COT-2026-1001'), 'CRONO_-_088_COT-2026-1001');
  assert.equal(
    buildDriveTargetFileName('JCard-Tiro', 'Portada Final:2026.pdf', 'CRONO-088'),
    'CRONO-088_JCard-Tiro_Portada Final_2026.pdf'
  );
});

test('buildDirectDownloadUrl genera URL directa de descarga para Google Drive', () => {
  const url = buildDirectDownloadUrl('1AbC_xyz987');
  assert.equal(url, 'https://drive.google.com/uc?export=download&id=1AbC_xyz987');
});

test('validateExternalCloudUrl exige HTTPS y buildExternalCloudAsset construye metadata válida', () => {
  assert.equal(validateExternalCloudUrl('javascript:alert(1)').valid, false);
  assert.equal(validateExternalCloudUrl('http://insecure.example.com/file.wav').valid, false);

  const asset = buildExternalCloudAsset(
    'https://drive.google.com/file/d/12345/view?usp=sharing',
    'Master_Lado_A.wav',
    'CLIENT'
  );
  assert.equal(asset.storageProvider, 'EXTERNAL_LINK');
  assert.equal(asset.name, 'Master_Lado_A.wav');
  assert.equal(asset.uploadedBy, 'CLIENT');
  assert.match(asset.url || '', /^https:\/\/drive\.google\.com/);
});

test('formatFileSize formatea bytes, KB, MB y GB legiblemente', () => {
  assert.equal(formatFileSize(0), '—');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 MB');
});
