import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCassetteQuote, DEFAULT_INDEXED_PRICING, CassetteQuoteInput } from './pricingEngine';
import {
  computeOrderCostDistribution,
  DEFAULT_COMPENSATION_CONFIG,
  normalizeCompensationConfig
} from './compensationEngine';
import type { FactoryOperator } from '../types';

const OPERATORS: FactoryOperator[] = [
  { id: 'op-1', name: 'Ana', roleTitle: 'Duplicación', station: 'DUPLICATION', email: '', active: true },
  { id: 'op-2', name: 'Luis', roleTitle: 'QC', station: 'PREFLIGHT_QC', email: '', active: true },
  { id: 'op-3', name: 'Sofia', roleTitle: 'Mastering', station: 'MASTERING', email: '', active: true },
  { id: 'op-4', name: 'Diego', roleTitle: 'Admin', station: 'ADMIN_GENERAL', email: '', active: true }
];

const SAMPLE_INPUT: CassetteQuoteInput = {
  quantity: 100,
  sideAMinutes: 30,
  sideASeconds: 0,
  sideBMinutes: 30,
  sideBSeconds: 0,
  tapeFormulation: 'TYPE_I_FERRIC',
  shellType: 'SOLID_COLOR',
  mechanism: 'WELDED_SONIC_SEAL',
  leaderTapeColor: 'STANDARD_CLEAR',
  printMethod: 'DIRECT_UV_LED_4COLOR',
  jCardType: 'J_2_EXTENDED',
  packagingCase: 'NORELCO_CLEAR_CLEAR',
  includeOCardSlipcase: false,
  polyShrinkwrapped: true,
  analogPreMastering: false,
  assemblyMode: 'AUTO',
  shippingCarrier: 'starken'
};

test('La torta del 100% cuadra al peso exacto sin incluir IVA ni envío', () => {
  const quote = calculateCassetteQuote(SAMPLE_INPUT, DEFAULT_INDEXED_PRICING);
  const comp = normalizeCompensationConfig({
    ...DEFAULT_COMPENSATION_CONFIG,
    partnerShares: [
      { operatorId: 'op-1', pct: 40 },
      { operatorId: 'op-4', pct: 35 }
    ]
  });

  const dist = computeOrderCostDistribution(quote, DEFAULT_INDEXED_PRICING, comp, OPERATORS);

  assert.equal(dist.netSaleClp, quote.subtotalClp);
  assert.equal(dist.rawMaterialClp, quote.costStructure.cassetteBaseTotalClp);
  assert.equal(
    dist.printShopClp,
    quote.costStructure.imprentaCassetteTotalClp + quote.costStructure.imprentaCaratulasTotalClp
  );
  assert.equal(dist.machineFundClp, DEFAULT_INDEXED_PRICING.depreciacionMaquinasClp);

  // Suma exacta de los 4 bolsillos = 100% de la venta neta
  assert.equal(
    dist.rawMaterialClp + dist.printShopClp + dist.laborTotalClp + dist.machineFundClp + dist.netProfitClp,
    dist.netSaleClp
  );

  // Reparto de socios + retenido = ganancia neta final
  const partnersSum = dist.partnerPayouts.reduce((s, p) => s + p.amountClp, 0);
  assert.equal(partnersSum + dist.companyRetainedProfitClp, dist.netProfitClp);
  assert.equal(dist.partnerPctSum, 75);
});

test('Tarifa por hora real escala correctamente el pago de la etapa y el subtotal del operador', () => {
  const quote = calculateCassetteQuote(SAMPLE_INPUT, DEFAULT_INDEXED_PRICING);
  const comp = normalizeCompensationConfig({
    ...DEFAULT_COMPENSATION_CONFIG,
    stages: DEFAULT_COMPENSATION_CONFIG.stages.map((s) =>
      s.stageKey === 'MASTERING_PANCAKE'
        ? { ...s, fixedClp: 5000, hourlyRateClp: 8000, estimatedHours: 1 }
        : s
    )
  });

  const dist = computeOrderCostDistribution(quote, DEFAULT_INDEXED_PRICING, comp, OPERATORS, {
    overrideHoursByStage: { MASTERING_PANCAKE: 2.5 }
  });

  const mastering = dist.stagePayouts.find((s) => s.stageKey === 'MASTERING_PANCAKE');
  assert.ok(mastering);
  assert.equal(mastering.hoursUsed, 2.5);
  assert.equal(mastering.fixedAmountClp, 5000);
  assert.equal(mastering.hourlyAmountClp, 20000);
  assert.equal(mastering.totalClp, 25000);
});

test('Cuando la ganancia neta es negativa, los socios reciben $0 y se conserva el déficit', () => {
  const quote = calculateCassetteQuote(SAMPLE_INPUT, DEFAULT_INDEXED_PRICING);
  const comp = normalizeCompensationConfig({
    ...DEFAULT_COMPENSATION_CONFIG,
    stages: DEFAULT_COMPENSATION_CONFIG.stages.map((s) =>
      s.stageKey === 'GESTION_COMERCIAL' ? { ...s, fixedClp: 500000 } : s
    ),
    partnerShares: [{ operatorId: 'op-1', pct: 50 }]
  });

  const dist = computeOrderCostDistribution(quote, DEFAULT_INDEXED_PRICING, comp, OPERATORS);
  assert.ok(dist.netProfitClp < 0);
  assert.equal(dist.partnerPayouts[0].amountClp, 0);
  assert.equal(dist.companyRetainedProfitClp, dist.netProfitClp);
});

test('Etapas opcionales (sin audio / sin imprenta / sin sellado) no se pagan cuando no aplican', () => {
  const blankQuote = calculateCassetteQuote(
    {
      ...SAMPLE_INPUT,
      audioSourceType: 'BLANK_TAPE',
      printMethod: 'NONE_BLANK',
      jCardType: 'NONE',
      polyShrinkwrapped: false
    },
    DEFAULT_INDEXED_PRICING
  );

  const dist = computeOrderCostDistribution(
    blankQuote,
    DEFAULT_INDEXED_PRICING,
    DEFAULT_COMPENSATION_CONFIG,
    OPERATORS,
    { includesAudioDuplication: false }
  );

  assert.equal(dist.stagePayouts.find((s) => s.stageKey === 'MASTERING_PANCAKE')?.applied, false);
  assert.equal(dist.stagePayouts.find((s) => s.stageKey === 'DUPLICACION_ENSAMBLE')?.applied, false);
  assert.equal(dist.stagePayouts.find((s) => s.stageKey === 'SUPERVISION_IMPRENTA')?.applied, false);
  assert.equal(dist.stagePayouts.find((s) => s.stageKey === 'SELLADO_EMPAQUE')?.applied, false);
  assert.equal(dist.stagePayouts.find((s) => s.stageKey === 'GESTION_COMERCIAL')?.applied, true);
});
