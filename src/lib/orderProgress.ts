import { CassetteOrder, OrderStatus } from '../types';

export interface ActiveOrderProgress {
  orderId: string;
  orderNumber: string;
  projectTitle: string;
  artistName: string;
  quantity: number;
  status: OrderStatus;
  stageIndex: number;   // 1..10
  totalStages: number;  // 10
  stageCode: string;    // '[01]'..'[10]'
  stageLabel: string;
  progressPercent: number; // 0..100
  accentHex: string;
}

export const ORDERED_PROGRESS_STAGES: Array<{ id: OrderStatus; code: string; label: string }> = [
  { id: 'ORDER_PLACED_DEPOSIT_OK', code: '[01]', label: 'Anticipo 50% Pagado' },
  { id: 'PREFLIGHT_QC', code: '[02]', label: 'Preflight QC' },
  { id: 'PROOF_SENT_TO_CLIENT', code: '[03]', label: 'Prueba Digital' },
  { id: 'MASTERING_AND_TAPE_CUT', code: '[04]', label: 'Mastering y Corte' },
  { id: 'DUPLICATION_IN_PROGRESS', code: '[05]', label: 'Duplicación' },
  { id: 'PRINT_SHOP', code: '[06]', label: 'Imprenta UV/Arte' },
  { id: 'ASSEMBLY_AND_PACKAGING', code: '[07]', label: 'Ensamble y Sellado' },
  { id: 'QA_PASSED_AWAITING_BALANCE', code: '[08]', label: 'QC Aprobado' },
  { id: 'BALANCE_SETTLED', code: '[09]', label: '100% Pagado' },
  { id: 'DISPATCHED', code: '[10]', label: 'Despachado' }
];

export function getAdjacentOrderStage(
  currentStatus: OrderStatus,
  direction: 'prev' | 'next'
): { id: OrderStatus; code: string; label: string } | null {
  const idx = ORDERED_PROGRESS_STAGES.findIndex((s) => s.id === currentStatus);
  if (idx < 0) return null;
  const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ORDERED_PROGRESS_STAGES.length) return null;
  return ORDERED_PROGRESS_STAGES[targetIdx];
}

export function computeOrderProgress(order: CassetteOrder): ActiveOrderProgress {
  const idx = ORDERED_PROGRESS_STAGES.findIndex((s) => s.id === order.status);
  const totalStages = ORDERED_PROGRESS_STAGES.length;
  const stageNumber = idx >= 0 ? idx + 1 : 0;
  const progressPercent = stageNumber > 0 ? Math.round((stageNumber / totalStages) * 100) : 0;
  const stageMeta = idx >= 0 ? ORDERED_PROGRESS_STAGES[idx] : null;

  let accentHex = '#FFD000'; // Etapas iniciales [01]-[03]
  if (stageNumber >= 8) {
    accentHex = '#10B981'; // Cierre QA / Saldo / Despacho [08]-[10]
  } else if (stageNumber >= 4) {
    accentHex = '#06B6D4'; // Producción física activa [04]-[07]
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    projectTitle: order.projectTitle,
    artistName: order.artistName,
    quantity: Math.max(0, Math.round(order.config?.quantity ?? order.quote?.quantity ?? 0)),
    status: order.status,
    stageIndex: stageNumber,
    totalStages,
    stageCode: stageMeta?.code || '[00]',
    stageLabel: stageMeta?.label || 'Borrador',
    progressPercent,
    accentHex
  };
}

export function buildClientProductionMetrics(orders: CassetteOrder[]): {
  activeOrders: ActiveOrderProgress[];
  averageProgressPercent: number;
  totalActiveUnits: number;
} {
  const active = orders
    .filter((o) => o.status !== 'CANCELLED' && o.status !== 'DRAFT')
    .map(computeOrderProgress);

  const totalActiveUnits = active.reduce((sum, item) => sum + item.quantity, 0);
  const averageProgressPercent =
    active.length > 0
      ? Math.round(active.reduce((sum, item) => sum + item.progressPercent, 0) / active.length)
      : 0;

  return {
    activeOrders: active,
    averageProgressPercent,
    totalActiveUnits
  };
}
