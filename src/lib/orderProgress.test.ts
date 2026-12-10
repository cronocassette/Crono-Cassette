import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientProductionMetrics,
  computeOrderProgress,
  getAdjacentOrderStage
} from './orderProgress';
import { calculateCassetteQuote, DEFAULT_INDEXED_PRICING, CassetteQuoteInput } from './pricingEngine';
import { CassetteOrder, OrderStatus } from '../types';

function makeOrder(id: string, status: OrderStatus, quantity = 100): CassetteOrder {
  const config: CassetteQuoteInput = {
    quantity,
    sideAMinutes: 20,
    sideASeconds: 0,
    sideBMinutes: 20,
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
    customerName: 'Artista Prueba',
    customerEmail: 'artista@prueba.cl',
    projectTitle: `Proyecto ${id}`,
    artistName: `Banda ${id}`,
    catalogNumber: `CAT-${id}`,
    status,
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
    balancePaid: status === 'DISPATCHED' || status === 'BALANCE_SETTLED',
    factoryNotes: '',
    qaPhotos: [],
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    productionLogs: []
  };
}

test('computeOrderProgress mapea correctamente etapas 1..10 a porcentajes y colores', () => {
  const step1 = computeOrderProgress(makeOrder('1', 'ORDER_PLACED_DEPOSIT_OK', 50));
  assert.equal(step1.progressPercent, 10);
  assert.equal(step1.stageIndex, 1);
  assert.equal(step1.accentHex, '#FFD000');

  const step5 = computeOrderProgress(makeOrder('5', 'DUPLICATION_IN_PROGRESS', 100));
  assert.equal(step5.progressPercent, 50);
  assert.equal(step5.stageIndex, 5);
  assert.equal(step5.accentHex, '#06B6D4');

  const step10 = computeOrderProgress(makeOrder('10', 'DISPATCHED', 200));
  assert.equal(step10.progressPercent, 100);
  assert.equal(step10.stageIndex, 10);
  assert.equal(step10.accentHex, '#10B981');
});

test('buildClientProductionMetrics excluye canceladas/borradores y promedia progreso', () => {
  const orders = [
    makeOrder('1', 'ORDER_PLACED_DEPOSIT_OK', 50), // 10%
    makeOrder('2', 'DUPLICATION_IN_PROGRESS', 100), // 50%
    makeOrder('3', 'BALANCE_SETTLED', 150), // 90%
    makeOrder('4', 'CANCELLED', 500)
  ];

  const metrics = buildClientProductionMetrics(orders);
  assert.equal(metrics.activeOrders.length, 3);
  assert.equal(metrics.totalActiveUnits, 300);
  assert.equal(metrics.averageProgressPercent, 50); // (10 + 50 + 90) / 3 = 50
});

test('getAdjacentOrderStage permite avanzar y retroceder entre etapas respetando límites', () => {
  assert.equal(getAdjacentOrderStage('ORDER_PLACED_DEPOSIT_OK', 'prev'), null);
  assert.equal(getAdjacentOrderStage('ORDER_PLACED_DEPOSIT_OK', 'next')?.id, 'PREFLIGHT_QC');

  assert.equal(getAdjacentOrderStage('PREFLIGHT_QC', 'prev')?.id, 'ORDER_PLACED_DEPOSIT_OK');
  assert.equal(getAdjacentOrderStage('PREFLIGHT_QC', 'next')?.id, 'PROOF_SENT_TO_CLIENT');

  assert.equal(getAdjacentOrderStage('DISPATCHED', 'prev')?.id, 'BALANCE_SETTLED');
  assert.equal(getAdjacentOrderStage('DISPATCHED', 'next'), null);

  assert.equal(getAdjacentOrderStage('CANCELLED', 'prev'), null);
  assert.equal(getAdjacentOrderStage('DRAFT', 'next'), null);
});
