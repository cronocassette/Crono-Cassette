import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeHttpsUrl,
  validateTaxDocumentDraft,
  sanitizeTaxDocuments,
  normalizeUserProfilePatch,
  isProfileBillingComplete,
  getSuggestedAmountForStage
} from './taxDocuments';

test('sanitizeHttpsUrl accepts only valid https URLs', () => {
  assert.equal(sanitizeHttpsUrl('https://drive.google.com/file/d/abc'), 'https://drive.google.com/file/d/abc');
  assert.equal(sanitizeHttpsUrl('http://example.com/doc.pdf'), undefined);
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHttpsUrl('data:text/html,hi'), undefined);
  assert.equal(sanitizeHttpsUrl('   '), undefined);
});

test('validateTaxDocumentDraft rejects missing folio, bad amount, and non-https links', () => {
  assert.ok(
    validateTaxDocumentDraft({
      kind: 'BOLETA_39',
      stage: 'DEPOSIT_50',
      folio: '',
      amountClp: 150000,
      issuedAt: '2026-12-22'
    })
  );
  assert.ok(
    validateTaxDocumentDraft({
      kind: 'BOLETA_39',
      stage: 'DEPOSIT_50',
      folio: '1234',
      amountClp: 0,
      issuedAt: '2026-12-22'
    })
  );
  assert.ok(
    validateTaxDocumentDraft({
      kind: 'FACTURA_33',
      stage: 'TOTAL',
      folio: '567',
      amountClp: 500000,
      issuedAt: '2026-12-22',
      pdfUrl: 'http://insecure.cl/f.pdf'
    })
  );
  assert.equal(
    validateTaxDocumentDraft({
      kind: 'BOLETA_39',
      stage: 'BALANCE_50',
      folio: '9981',
      amountClp: 250000,
      issuedAt: '2026-12-22',
      pdfUrl: 'https://sii.cl/boleta/9981.pdf'
    }),
    null
  );
});

test('sanitizeTaxDocuments caps at 10, strips invalid URLs, and rounds CLP', () => {
  const many = Array.from({ length: 12 }, (_, idx) => ({
    id: `doc-${idx}`,
    kind: 'BOLETA_39' as const,
    stage: 'DEPOSIT_50' as const,
    folio: `  F-${idx + 1} `,
    amountClp: 10000.6,
    issuedAt: '2026-12-22',
    pdfUrl: idx === 0 ? 'javascript:void(0)' : 'https://drive.google.com/ok',
    notes: '  Emitida en SII  '
  }));
  const cleaned = sanitizeTaxDocuments(many);
  assert.equal(cleaned.length, 10);
  assert.equal(cleaned[0].folio, 'F-1');
  assert.equal(cleaned[0].amountClp, 10001);
  assert.equal(cleaned[0].pdfUrl, undefined);
  assert.equal(cleaned[0].notes, 'Emitida en SII');
  assert.equal(cleaned[1].pdfUrl, 'https://drive.google.com/ok');
});

test('normalizeUserProfilePatch validates RUT and requires giro for Factura', () => {
  const badRut = normalizeUserProfilePatch({
    name: 'Sello Prueba',
    rut: '12.345.678-0',
    taxDocPreference: 'BOLETA'
  });
  assert.ok(badRut.error);

  const missingGiro = normalizeUserProfilePatch({
    name: 'Sello Prueba SpA',
    rut: '76.543.210-3',
    taxDocPreference: 'FACTURA'
  });
  assert.ok(missingGiro.error);

  const valid = normalizeUserProfilePatch({
    name: '  Sello Prueba SpA ',
    rut: '765432103',
    giro: ' Producción musical ',
    phone: ' +56 9 1111 2222 ',
    addressLine1: ' Los Leones 123 ',
    city: ' Providencia ',
    postalCode: ' 7510000 ',
    taxDocPreference: 'FACTURA'
  });
  assert.equal(valid.error, null);
  assert.equal(valid.patch.rut, '76.543.210-3');
  assert.equal(valid.patch.name, 'Sello Prueba SpA');
  assert.equal(valid.patch.giro, 'Producción musical');
});

test('isProfileBillingComplete and getSuggestedAmountForStage', () => {
  assert.equal(isProfileBillingComplete({ name: 'Ana', phone: '+56 9' }), false);
  assert.equal(
    isProfileBillingComplete({
      name: 'Ana',
      phone: '+56 9 1234 5678',
      addressLine1: 'Calle 1',
      city: 'Santiago',
      rut: '76.543.210-K'
    }),
    true
  );
  const q = { totalAmountClp: 500000, depositAmountClp: 250000, balanceDueAmountClp: 250000 };
  assert.equal(getSuggestedAmountForStage('DEPOSIT_50', q), 250000);
  assert.equal(getSuggestedAmountForStage('BALANCE_50', q), 250000);
  assert.equal(getSuggestedAmountForStage('TOTAL', q), 500000);
});
