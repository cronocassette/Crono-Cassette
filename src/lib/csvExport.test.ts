import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, generateOrdersCsv, ORDER_CSV_HEADERS } from './csvExport';
import { calculateCassetteQuote, DEFAULT_INDEXED_PRICING, CassetteQuoteInput } from './pricingEngine';
import { CassetteOrder } from '../types';

function makeSampleOrder(overrides: Partial<CassetteOrder> = {}): CassetteOrder {
  const config: CassetteQuoteInput = {
    quantity: 100,
    sideAMinutes: 28,
    sideASeconds: 20,
    sideBMinutes: 27,
    sideBSeconds: 30,
    tapeFormulation: 'TYPE_I_FERRIC',
    shellType: 'SOLID_COLOR',
    mechanism: 'WELDED_SONIC_SEAL',
    leaderTapeColor: 'STANDARD_CLEAR',
    printMethod: 'DIRECT_UV_LED_4COLOR',
    jCardType: 'J_1_EXTENDED',
    packagingCase: 'NORELCO_CLEAR_CLEAR',
    includeOCardSlipcase: false,
    polyShrinkwrapped: true,
    includeBarcodeStickers: false,
    includeDownloadCards: false,
    includeObiStrip: false,
    analogPreMastering: false,
    rushProduction: false,
    assemblyMode: 'AUTO',
    shippingCarrier: 'starken'
  };
  const quote = calculateCassetteQuote(config, DEFAULT_INDEXED_PRICING);

  return {
    id: 'ord-1',
    orderNumber: 'CR-88-101',
    quoteSerial: 'COT-2026-0001',
    userId: 'user-1',
    customerName: 'Sello Sur, Ltda.',
    customerEmail: 'contacto@sellosur.cl',
    projectTitle: 'Ecos "Del Sur"',
    artistName: 'Los Cóndores',
    catalogNumber: 'SUR-012',
    status: 'PRINT_SHOP',
    priority: 'RUSH',
    config,
    quote,
    shellColorHex: '#FFD000',
    shellColorName: 'Amarillo Ámbar',
    assets: {},
    digitalProof: {
      approved: true,
      artworkSideAValid: true,
      artworkSideBValid: true,
      jCardBleedValid: true,
      colorSpaceCmyk: true,
      dpiResolution: 300
    },
    preflightReview: {
      status: 'APPROVED',
      audioValid: true,
      artworkValid: true,
      issues: []
    },
    depositPaid: true,
    balancePaid: false,
    factoryNotes: '',
    qaPhotos: [],
    trackingNumber: 'STARKEN-9988',
    createdAt: '2026-11-26T12:00:00.000Z',
    updatedAt: '2026-11-26T12:00:00.000Z',
    productionLogs: [],
    ...overrides
  };
}

test('escapeCsvCell cita comas, comillas dobles y neutraliza fórmulas', () => {
  assert.equal(escapeCsvCell('Sello Sur, Ltda.'), '"Sello Sur, Ltda."');
  assert.equal(escapeCsvCell('Ecos "Del Sur"'), '"Ecos ""Del Sur"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell(125000), '125000');
  assert.equal(escapeCsvCell(null), '');
});

test('generateOrdersCsv genera encabezados completos, BOM UTF-8 y filas filtradas', () => {
  const order1 = makeSampleOrder();
  const order2 = makeSampleOrder({
    id: 'ord-2',
    orderNumber: 'CR-88-202',
    priority: 'NORMAL',
    depositPaid: false,
    balancePaid: false,
    status: 'ORDER_PLACED_DEPOSIT_OK'
  });

  const csv = generateOrdersCsv([order1, order2], true);
  assert.ok(csv.startsWith('\uFEFF'), 'Debe incluir BOM UTF-8 para Excel');

  const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0].split(',').length, ORDER_CSV_HEADERS.length);
  assert.equal(ORDER_CSV_HEADERS.some((h) => h.includes('USD')), false);
  assert.ok(lines[1].includes('CR-88-101'));
  assert.ok(lines[1].includes('"Sello Sur, Ltda."'));
  assert.ok(lines[1].includes('"Ecos ""Del Sur"""'));
  assert.ok(lines[1].includes('URGENTE'));
  assert.ok(lines[1].includes('SI,'));
  assert.ok(lines[2].includes('CR-88-202'));
  assert.ok(lines[2].includes('ESTÁNDAR'));
});
