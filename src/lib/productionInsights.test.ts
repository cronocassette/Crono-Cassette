import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProductionInsights, formatMonthLabel, toMonthKey } from './productionInsights';
import { calculateCassetteQuote, DEFAULT_INDEXED_PRICING, CassetteQuoteInput } from './pricingEngine';
import { CassetteOrder } from '../types';

function makeOrder(
  id: string,
  createdAt: string,
  quantity: number,
  overrides: Partial<CassetteOrder> = {}
): CassetteOrder {
  const config: CassetteQuoteInput = {
    quantity,
    sideAMinutes: 22,
    sideASeconds: 0,
    sideBMinutes: 21,
    sideBSeconds: 0,
    tapeFormulation: 'TYPE_I_FERRIC',
    shellType: 'SOLID_COLOR',
    mechanism: 'WELDED_SONIC_SEAL',
    leaderTapeColor: 'STANDARD_CLEAR',
    printMethod: 'DIRECT_UV_LED_4COLOR',
    jCardType: 'J_1_EXTENDED',
    packagingCase: 'NORELCO_CLEAR_CLEAR',
    includeOCardSlipcase: false,
    polyShrinkwrapped: true,
    analogPreMastering: false,
    rushProduction: false,
    assemblyMode: 'AUTO',
    shippingCarrier: 'starken'
  };
  const quote = calculateCassetteQuote(config, DEFAULT_INDEXED_PRICING);

  return {
    id,
    orderNumber: `CR-${id}`,
    userId: 'u1',
    customerName: 'Sello Prueba',
    customerEmail: 'sello@prueba.cl',
    projectTitle: 'Álbum Demo',
    artistName: 'Banda Demo',
    catalogNumber: `CAT-${id}`,
    status: 'PRINT_SHOP',
    priority: 'NORMAL',
    config,
    quote,
    shellColorHex: '#18181B',
    shellColorName: 'Negro Onyx',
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
    createdAt,
    updatedAt: createdAt,
    productionLogs: [],
    ...overrides
  };
}

test('formatMonthLabel y toMonthKey formatean fechas UTC en español corto', () => {
  assert.equal(toMonthKey('2026-11-26T10:00:00.000Z'), '2026-11');
  assert.equal(formatMonthLabel('2026-11'), 'Nov 26');
  assert.equal(formatMonthLabel('2026-01'), 'Ene 26');
});

test('buildProductionInsights agrupa órdenes e ingresos por mes y excluye canceladas', () => {
  const o1 = makeOrder('1', '2026-09-15T12:00:00.000Z', 50, {
    depositPaid: true,
    balancePaid: true,
    priority: 'RUSH'
  });
  const o2 = makeOrder('2', '2026-11-03T12:00:00.000Z', 100, {
    depositPaid: true,
    balancePaid: false
  });
  const o3 = makeOrder('3', '2026-11-20T12:00:00.000Z', 100, {
    depositPaid: false,
    balancePaid: false,
    config: {
      ...o2.config,
      tapeFormulation: 'TYPE_II_CHROME_COBALT'
    }
  });
  const cancelled = makeOrder('4', '2026-11-25T12:00:00.000Z', 500, {
    status: 'CANCELLED'
  });

  const insights = buildProductionInsights(
    [o1, o2, o3, cancelled],
    6,
    new Date('2026-11-26T12:00:00.000Z')
  );

  assert.equal(insights.totalOrders, 3);
  assert.equal(insights.totalCassetteUnits, 250);
  assert.equal(insights.rushOrders, 1);
  assert.equal(insights.ferricUnits, 150);
  assert.equal(insights.chromeUnits, 100);
  assert.equal(insights.monthlySeries.length, 6);

  const sep = insights.monthlySeries.find((m) => m.monthKey === '2026-09');
  const oct = insights.monthlySeries.find((m) => m.monthKey === '2026-10');
  const nov = insights.monthlySeries.find((m) => m.monthKey === '2026-11');

  assert.equal(sep?.orderCount, 1);
  assert.equal(sep?.cassetteUnits, 50);
  assert.equal(sep?.rushOrderCount, 1);
  assert.equal(sep?.collectedClp, o1.quote.totalAmountClp);

  assert.equal(oct?.orderCount, 0);
  assert.equal(oct?.revenueClp, 0);

  assert.equal(nov?.orderCount, 2);
  assert.equal(nov?.cassetteUnits, 200);
  assert.equal(nov?.revenueClp, o2.quote.totalAmountClp + o3.quote.totalAmountClp);
  assert.equal(nov?.collectedClp, o2.quote.depositAmountClp);
});

test('buildProductionInsights genera serie vacía de 6 meses cuando no hay órdenes', () => {
  const empty = buildProductionInsights([], 6, new Date('2026-11-26T12:00:00.000Z'));
  assert.equal(empty.totalOrders, 0);
  assert.equal(empty.totalRevenueClp, 0);
  assert.equal(empty.monthlySeries.length, 6);
  assert.equal(empty.monthlySeries[5].monthKey, '2026-11');
});
