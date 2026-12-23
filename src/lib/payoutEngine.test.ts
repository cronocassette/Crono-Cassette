import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMonthlyPayoutReport,
  generateMonthlyPayoutCsv,
  resolveOrderDistributionWithAssignments
} from './payoutEngine';
import { DEFAULT_COMPENSATION_CONFIG } from './compensationEngine';
import { DEFAULT_INDEXED_PRICING, calculateCassetteQuote } from './pricingEngine';
import type { CassetteOrder, CompensationConfig, FactoryOperator } from '../types';

const TEST_OPS: FactoryOperator[] = [
  { id: 'op-1', name: 'Rodrigo Morales', roleTitle: 'Taller', station: 'DUPLICATION', email: 'r@crono.cl', active: true },
  { id: 'op-2', name: 'Camila Soto', roleTitle: 'QC', station: 'PREFLIGHT_QC', email: 'c@crono.cl', active: true },
  { id: 'op-3', name: 'Matías Valdés', roleTitle: 'Mastering', station: 'MASTERING', email: 'm@crono.cl', active: true }
];

function makeOrder(overrides: Partial<CassetteOrder> = {}): CassetteOrder {
  const config = {
    quantity: 100,
    numberOfTapes: 1,
    audioSourceType: 'DUPLICATE_AUDIO' as const,
    sideAMinutes: 30,
    sideASeconds: 0,
    sideBMinutes: 30,
    sideBSeconds: 0,
    tapeFormulation: 'TYPE_I_FERRIC' as const,
    shellType: 'SOLID_COLOR' as const,
    mechanism: 'WELDED_SONIC_SEAL' as const,
    leaderTapeColor: 'STANDARD_CLEAR' as const,
    printMethod: 'DIRECT_UV_LED_4COLOR' as const,
    jCardType: 'J_1_EXTENDED' as const,
    packagingCase: 'NORELCO_CLEAR_CLEAR' as const,
    includeOCardSlipcase: false,
    polyShrinkwrapped: true,
    analogPreMastering: false,
    assemblyMode: 'AUTO' as const,
    shippingCarrier: 'pickup' as const
  };
  const quote = calculateCassetteQuote(config, DEFAULT_INDEXED_PRICING);
  return {
    id: 'ord-1',
    orderNumber: 'ORD-2026-001',
    userId: 'u-1',
    customerName: 'Sello Sur',
    customerEmail: 'sello@sur.cl',
    projectTitle: 'Disco Demo',
    artistName: 'Banda Sur',
    catalogNumber: 'SUR-01',
    status: 'DUPLICATION_IN_PROGRESS',
    priority: 'NORMAL',
    config,
    quote,
    shellColorHex: '#111111',
    shellColorName: 'Negro Onyx',
    assets: {},
    digitalProof: {
      approved: false,
      artworkSideAValid: false,
      artworkSideBValid: false,
      jCardBleedValid: false,
      colorSpaceCmyk: false,
      dpiResolution: 300
    },
    preflightReview: { status: 'PENDING_REVIEW', issues: [], audioValid: false, artworkValid: false },
    depositPaid: true,
    balancePaid: false,
    factoryNotes: '',
    qaPhotos: [],
    createdAt: '2026-12-10T12:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
    productionLogs: [],
    ...overrides
  };
}

test('Asignaciones y horas reales por orden actualizan el pago exacto de cada operador', () => {
  const comp: CompensationConfig = {
    ...DEFAULT_COMPENSATION_CONFIG,
    stages: DEFAULT_COMPENSATION_CONFIG.stages.map((s) =>
      s.stageKey === 'MASTERING_PANCAKE'
        ? { ...s, fixedClp: 5000, hourlyRateClp: 10000, estimatedHours: 1 }
        : s
    ),
    partnerShares: [{ operatorId: 'op-1', pct: 50 }]
  };

  const order = makeOrder({
    stageAssignments: [
      {
        stageKey: 'MASTERING_PANCAKE',
        operatorId: 'op-2',
        operatorName: 'Camila Soto',
        actualHours: 2.5,
        completed: true
      }
    ]
  });

  const { distribution, savedCount } = resolveOrderDistributionWithAssignments(
    order,
    DEFAULT_INDEXED_PRICING,
    comp,
    TEST_OPS
  );

  const master = distribution.stagePayouts.find((s) => s.stageKey === 'MASTERING_PANCAKE')!;
  assert.equal(savedCount, 1);
  assert.equal(master.operatorId, 'op-2');
  assert.equal(master.operatorName, 'Camila Soto');
  assert.equal(master.hoursUsed, 2.5);
  assert.equal(master.totalClp, 30000); // 5.000 fijo + 2.5 * 10.000
});

test('Liquidación mensual filtra por mes, excluye canceladas y conserva snapshot de operador eliminado', () => {
  const comp: CompensationConfig = {
    ...DEFAULT_COMPENSATION_CONFIG,
    partnerShares: [{ operatorId: 'op-1', pct: 40 }]
  };

  const decOrder = makeOrder({
    id: 'ord-dec',
    orderNumber: 'ORD-DEC',
    createdAt: '2026-12-05T10:00:00.000Z',
    stageAssignments: [
      {
        stageKey: 'DUPLICACION_ENSAMBLE',
        operatorId: 'op-legacy',
        operatorName: 'Ex Técnico Histórico',
        completed: true
      }
    ]
  });
  const novOrder = makeOrder({
    id: 'ord-nov',
    orderNumber: 'ORD-NOV',
    createdAt: '2026-11-20T10:00:00.000Z'
  });
  const cancelledOrder = makeOrder({
    id: 'ord-can',
    orderNumber: 'ORD-CAN',
    status: 'CANCELLED',
    createdAt: '2026-12-15T10:00:00.000Z'
  });

  const report = computeMonthlyPayoutReport(
    [decOrder, novOrder, cancelledOrder],
    '2026-12',
    DEFAULT_INDEXED_PRICING,
    comp,
    TEST_OPS
  );

  assert.equal(report.ordersCount, 1);
  const legacy = report.operatorPayouts.find((o) => o.operatorId === 'op-legacy');
  assert.ok(legacy);
  assert.equal(legacy.operatorName, 'Ex Técnico Histórico');
  assert.equal(legacy.totalClp, 15000);
  assert.equal(
    report.rawMaterialTotalClp +
      report.printShopTotalClp +
      report.laborTotalClp +
      report.machineFundTotalClp +
      report.netProfitTotalClp,
    report.netSaleTotalClp
  );
});

test('Si la ganancia neta mensual es negativa, el reparto a socios es $0', () => {
  const highLaborComp: CompensationConfig = {
    ...DEFAULT_COMPENSATION_CONFIG,
    stages: DEFAULT_COMPENSATION_CONFIG.stages.map((s) =>
      s.stageKey === 'DUPLICACION_ENSAMBLE' ? { ...s, fixedClp: 950000 } : s
    ),
    partnerShares: [{ operatorId: 'op-1', pct: 50 }]
  };

  const order = makeOrder();
  const report = computeMonthlyPayoutReport(
    [order],
    '2026-12',
    DEFAULT_INDEXED_PRICING,
    highLaborComp,
    TEST_OPS
  );

  assert.ok(report.netProfitTotalClp < 0);
  assert.equal(report.partnerPayouts[0].amountClp, 0);
});

test('CSV de liquidación mensual incluye BOM UTF-8 y neutraliza fórmulas', () => {
  const order = makeOrder({
    projectTitle: '=SUM(A1:A2)',
    stageAssignments: [
      {
        stageKey: 'GESTION_COMERCIAL',
        operatorId: 'op-1',
        operatorName: 'Rodrigo Morales',
        completed: true,
        notes: '+nota peligrosa, con coma'
      }
    ]
  });

  const report = computeMonthlyPayoutReport(
    [order],
    '2026-12',
    DEFAULT_INDEXED_PRICING,
    DEFAULT_COMPENSATION_CONFIG,
    TEST_OPS
  );

  const csv = generateMonthlyPayoutCsv(report, true);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes("'=SUM(A1:A2)"));
  assert.ok(csv.includes(`"'+nota peligrosa, con coma"`));
});
