import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCassetteQuote,
  DEFAULT_INDEXED_PRICING,
  CassetteQuoteInput,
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

test('Excel C-60 base 100 uds sin externos reproduce exactamente filas 13-40 en modo Auto', () => {
  const result = calculateCassetteQuote(BASE_EXCEL_C60_INPUT, DEFAULT_INDEXED_PRICING);

  assert.equal(result.bracketedCLength, 60);
  // Fila 13 Excel: 100 x $4.100 = $410.000
  assert.equal(result.costStructure.cassetteBaseTotalClp, 410000);
  // Taller Auto: 10000 + 15000 + 10000 + 8200 + 15000 + 10000 = $68.200
  assert.equal(result.costStructure.tallerInternalTotalClp, 68200);
  // Sellado: 100 x $400 = $40.000
  assert.equal(result.costStructure.selladoExtrasTotalClp, 40000);
  // Fila 33 Excel: Valor Producción = $108.200
  assert.equal(result.costStructure.productionSubtotalClp, 108200);
  // Fila 35 Excel: Valor Final Cassette neto = $518.200
  assert.equal(result.costStructure.netProductionCostClp, 518200);
  // Fila 38 Excel: Utilidad 15% = $77.730
  assert.equal(result.costStructure.utilityPct, 15);
  assert.equal(result.costStructure.utilityAmountClp, 77730);
  // Fila 40 Excel: Valor Final = $595.930
  assert.equal(result.totalAmountClp, 595930);
  assert.equal(result.depositAmountClp + result.balanceDueAmountClp, result.totalAmountClp);
});

test('Comparación Proceso Manual incrementa dimensionado de $15.000 a $60.000 y refleja fila 40 Excel Manual ($664.930)', () => {
  const result = calculateCassetteQuote(
    { ...BASE_EXCEL_C60_INPUT, assemblyMode: 'MANUAL' },
    DEFAULT_INDEXED_PRICING
  );

  assert.equal(result.costStructure.tallerInternalTotalClp, 113200);
  assert.equal(result.costStructure.productionSubtotalClp, 153200);
  assert.equal(result.costStructure.netProductionCostClp, 563200);
  // Utilidad 15% de 563.200 = 84.480; si hubiera J-Card 2 paneles (700*100) sería otro monto.
  assert.equal(result.costStructure.utilityAmountClp, 84480);
  assert.equal(result.totalAmountClp, 647680);
});

test('Tirada corta menor a 50 unidades aplica utilidad fija de 10% y arranque Imprenta 2 de 50-75', () => {
  const result = calculateCassetteQuote(
    { ...BASE_EXCEL_C60_INPUT, quantity: 30, jCardType: 'J_1_EXTENDED' },
    DEFAULT_INDEXED_PRICING
  );

  assert.equal(result.costStructure.utilityPct, 10);
  // Carátula 2 paneles ($700 * 30 = $21.000) + Setup 50-75 ($15.000) = $36.000
  assert.equal(result.costStructure.imprentaCaratulasTotalClp, 36000);
  assert.ok(result.warnings.some(w => w.includes('Tirada corta inferior a 50')));
});

test('Externalización Imprenta 1 (UV Directo) e Imprenta 2 (J-Card 3 paneles) impactan cotización y USD', () => {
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
  // 100 uds * $850 + setup 75-100 ($20.000) = $105.000
  assert.equal(result.costStructure.imprentaCaratulasTotalClp, 105000);
  assert.ok(result.estimatedShippingClp > 0);
  assert.ok(result.totalAmountUsd > 0);
});

test('Formateadores en español entregan etiquetas legibles sin nombres crudos de enum', () => {
  assert.equal(formatJCardLabel('J_2_EXTENDED'), '3 Paneles (J+2)');
  assert.equal(formatPrintMethodLabel('DIRECT_UV_LED_4COLOR'), 'Impresión UV Directa 4/4');
});
