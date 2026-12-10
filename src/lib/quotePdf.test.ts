import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuotePdfDocumentData,
  buildQuotePdfFilename,
  buildWhatsAppShareText,
  buildWhatsAppShareUrl,
  formatDurationMmSs,
  generateQuotePdfBlob
} from './quotePdf';
import { calculateCassetteQuote, CassetteQuoteInput, DEFAULT_INDEXED_PRICING } from './pricingEngine';

const sampleInput: CassetteQuoteInput = {
  quantity: 100,
  numberOfTapes: 1,
  audioSourceType: 'DUPLICATE_AUDIO',
  assemblyMode: 'AUTO',
  sideAMinutes: 20,
  sideASeconds: 45,
  sideBMinutes: 19,
  sideBSeconds: 40,
  tapeFormulation: 'TYPE_I_FERRIC',
  shellType: 'SOLID_COLOR',
  mechanism: 'FIVE_SCREW_VINTAGE',
  leaderTapeColor: 'NEON_RED',
  printMethod: 'DIRECT_UV_LED_4COLOR',
  jCardType: 'J_2_EXTENDED',
  packagingCase: 'NORELCO_CLEAR_CLEAR',
  includeOCardSlipcase: false,
  polyShrinkwrapped: true,
  analogPreMastering: false,
  rushProduction: false,
  shippingCarrier: 'starken'
};

test('buildQuotePdfFilename sanitiza el serial y agrega extensión .pdf', () => {
  assert.equal(buildQuotePdfFilename('COT-2026-6274'), 'Crono-Cotizacion-COT-2026-6274.pdf');
  assert.equal(buildQuotePdfFilename('  COT / 2026 * 01 '), 'Crono-Cotizacion-COT-2026-01.pdf');
});

test('formatDurationMmSs formatea segundos en mm:ss', () => {
  assert.equal(formatDurationMmSs(1245), '20:45');
  assert.equal(formatDurationMmSs(65), '01:05');
  assert.equal(formatDurationMmSs(0), '00:00');
});

test('buildQuotePdfDocumentData construye especificaciones y montos únicamente en CLP', () => {
  const quote = calculateCassetteQuote(sampleInput, DEFAULT_INDEXED_PRICING);
  const docData = buildQuotePdfDocumentData({
    quoteSerial: 'COT-2026-6274',
    artistName: 'Crono Sound Lab',
    projectTitle: 'Santiago Analog Master',
    catalogNumber: 'CRONO-088',
    customerName: 'Camila Soto',
    shellColorName: 'Negro Onyx Sólido',
    config: sampleInput,
    quote,
    createdAt: '2026-11-27T12:00:00.000Z'
  });

  assert.equal(docData.filename, 'Crono-Cotizacion-COT-2026-6274.pdf');
  assert.equal(docData.bracketedCLength, 45);
  assert.equal(docData.sideADuration, '20:45');
  assert.equal(docData.sideBDuration, '19:40');
  assert.ok(docData.totalClpFormatted.includes('CLP'));
  assert.equal(docData.totalClpFormatted.includes('USD'), false);
  assert.ok(docData.items.length >= 5);

  const waText = buildWhatsAppShareText(docData, 'https://cronocassette.cl/#quote-COT-2026-6274');
  assert.ok(waText.includes('COT-2026-6274'));
  assert.ok(waText.includes('CLP'));
  assert.equal(waText.includes('USD'), false);

  const waUrl = buildWhatsAppShareUrl(waText);
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
});

test('generateQuotePdfBlob genera un archivo PDF binario válido (%PDF-)', async () => {
  const quote = calculateCassetteQuote(sampleInput, DEFAULT_INDEXED_PRICING);
  const docData = buildQuotePdfDocumentData({
    quoteSerial: 'COT-2026-6274',
    artistName: 'Crono Sound Lab',
    projectTitle: 'Santiago Analog Master',
    catalogNumber: 'CRONO-088',
    shellColorName: 'Negro Onyx Sólido',
    config: sampleInput,
    quote
  });

  const blob = generateQuotePdfBlob(docData, null);
  assert.equal(blob.type, 'application/pdf');
  assert.ok(blob.size > 1500, 'El PDF debe contener contenido binario real');

  const headerBytes = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  const headerText = String.fromCharCode(...headerBytes);
  assert.equal(headerText, '%PDF-');
});
