import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCassetteQuote,
  DEFAULT_INDEXED_PRICING,
  CassetteQuoteInput,
  VOLUME_TIERS,
  getAdjacentVolumeTier,
  formatJCardLabel,
  formatPrintMethodLabel
} from './pricingEngine';

const BASE_EXCEL_C60_INPUT: CassetteQuoteInput = {
  quantity: 100,
  numberOfTapes: 1,
  audioSourceType: 'DUPLICATE_AUDIO',
  assemblyMode: 'AUTO',
  sideAMinutes: 30,
  sideASeconds: 0,
  sideBMinutes: 30,
  sideBSeconds: 0,
  tapeFormulation: 'TYPE_I_FERRIC',
  shellType: 'SOLID_COLOR',
  mechanism: 'WELDED_SONIC_SEAL',
  leaderTapeColor: 'STANDARD_CLEAR',
  printMethod: 'NONE_BLANK',
  jCardType: 'NONE',
  packagingCase: 'NORELCO_CLEAR_CLEAR',
  includeOCardSlipcase: false,
  polyShrinkwrapped: true,
  includeBarcodeStickers: false,
  includeObiStrip: false,
  includeDownloadCards: false,
  analogPreMastering: false,
  rushProduction: false,
  shippingCarrier: 'pickup'
};

test('Inicio limpio en cantidad 0 devuelve total, unitario y anticipo en $0 CLP', () => {
  const result = calculateCassetteQuote(
    { ...BASE_EXCEL_C60_INPUT, quantity: 0 },
    DEFAULT_INDEXED_PRICING
  );

  assert.equal(result.quantity, 0);
  assert.equal(result.totalAmountClp, 0);
  assert.equal(result.unitPriceClp, 0);
  assert.equal(result.depositAmountClp, 0);
  assert.equal(result.balanceDueAmountClp, 0);
  assert.equal(result.items.length, 0);
});

test('Opción A: C-60 base 100 uds aplica utilidad pareja de 10% sobre costo neto de producción', () => {
  const result = calculateCassetteQuote(BASE_EXCEL_C60_INPUT, DEFAULT_INDEXED_PRICING);

  assert.equal(result.bracketedCLength, 60);
  assert.equal(result.costStructure.cassetteBaseTotalClp, 410000);
  assert.equal(result.costStructure.tallerInternalTotalClp, 68200);
  assert.equal(result.costStructure.selladoExtrasTotalClp, 40000);
  assert.equal(result.costStructure.netProductionCostClp, 518200);
  assert.equal(result.costStructure.utilityPct, 10);
  assert.equal(result.costStructure.utilityAmountClp, 51820);
  assert.equal(result.totalAmountClp, 570020);
  assert.equal(result.depositAmountClp + result.balanceDueAmountClp, result.totalAmountClp);
});

test('Comparación Proceso Manual incrementa dimensionado de $15.000 a $60.000 (utilidad 10%)', () => {
  const result = calculateCassetteQuote(
    { ...BASE_EXCEL_C60_INPUT, assemblyMode: 'MANUAL' },
    DEFAULT_INDEXED_PRICING
  );

  assert.equal(result.costStructure.tallerInternalTotalClp, 113200);
  assert.equal(result.costStructure.netProductionCostClp, 563200);
  assert.equal(result.costStructure.utilityAmountClp, 56320);
  assert.equal(result.totalAmountClp, 619520);
});

test('Opción A: 30, 40, 50, 75, 100, 150, 200, 250 y 500 bajan siempre de precio unitario sin saltos', () => {
  let prevUnit = Infinity;
  let prevTotal = 0;

  for (const qty of VOLUME_TIERS) {
    const r = calculateCassetteQuote(
      {
        ...BASE_EXCEL_C60_INPUT,
        quantity: qty,
        printMethod: 'DIRECT_UV_LED_4COLOR',
        jCardType: 'J_1_EXTENDED'
      },
      DEFAULT_INDEXED_PRICING
    );

    assert.equal(r.costStructure.utilityPct, 10);
    assert.ok(r.unitPriceClp < prevUnit, `Unitario de ${qty} (${r.unitPriceClp}) debe bajar vs anterior (${prevUnit})`);
    assert.ok(r.totalAmountClp > prevTotal, `Total de ${qty} debe subir vs anterior`);
    prevUnit = r.unitPriceClp;
    prevTotal = r.totalAmountClp;
  }

  assert.equal(getAdjacentVolumeTier(0, 'next'), 30);
  assert.equal(getAdjacentVolumeTier(30, 'next'), 40);
  assert.equal(getAdjacentVolumeTier(100, 'prev'), 75);
  assert.equal(getAdjacentVolumeTier(30, 'prev'), 0);
});

test('Externalización Imprenta (UV Directo + J-Card 3 paneles con setup fijo $20k)', () => {
  const result = calculateCassetteQuote(
    {
      ...BASE_EXCEL_C60_INPUT,
      printMethod: 'DIRECT_UV_LED_4COLOR',
      jCardType: 'J_2_EXTENDED',
      shippingCarrier: 'starken'
    },
    DEFAULT_INDEXED_PRICING
  );

  assert.equal(result.costStructure.imprentaCassetteTotalClp, 70000);
  assert.equal(result.costStructure.imprentaCaratulasTotalClp, 105000); // 100 * 850 + 20.000
  assert.ok(result.estimatedShippingClp > 0);
  assert.ok(result.totalAmountUsd > 0);
});

test('Formateadores en español entregan etiquetas legibles sin nombres crudos de enum', () => {
  assert.equal(formatJCardLabel('J_2_EXTENDED'), '3 Paneles (J+2)');
  assert.equal(formatPrintMethodLabel('DIRECT_UV_LED_4COLOR'), 'Impresión UV Directa 4/4');
});
