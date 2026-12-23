import type {
  CassetteOrder,
  CompensationConfig,
  FactoryOperator,
  IndexedPricingMatrix,
  OrderStageAssignment,
  ProductionStageKey
} from '../types';
import {
  OrderCostDistribution,
  PRODUCTION_STAGE_META,
  computeOrderCostDistribution,
  normalizeCompensationConfig
} from './compensationEngine';
import { escapeCsvCell } from './csvExport';

export interface MonthlyOperatorEntry {
  orderId: string;
  orderNumber: string;
  projectTitle: string;
  artistName: string;
  orderDate: string;
  stageKey: ProductionStageKey;
  stageLabel: string;
  hoursUsed: number;
  amountClp: number;
  completed: boolean;
  notes?: string;
  isDefaultFallback: boolean;
}

export interface MonthlyOperatorPayout {
  operatorId: string;
  operatorName: string;
  tasksCount: number;
  completedCount: number;
  totalHours: number;
  totalClp: number;
  entries: MonthlyOperatorEntry[];
}

export interface MonthlyOrderSummaryRow {
  orderId: string;
  orderNumber: string;
  projectTitle: string;
  artistName: string;
  orderDate: string;
  status: CassetteOrder['status'];
  quantity: number;
  netSaleClp: number;
  rawMaterialClp: number;
  printShopClp: number;
  laborTotalClp: number;
  machineFundClp: number;
  netProfitClp: number;
  hasCustomAssignments: boolean;
}

export interface MonthlyPayoutReport {
  monthKey: string;
  scope: 'ALL_ACTIVE' | 'SETTLED_OR_DISPATCHED';
  ordersCount: number;
  netSaleTotalClp: number;
  rawMaterialTotalClp: number;
  printShopTotalClp: number;
  laborTotalClp: number;
  machineFundTotalClp: number;
  netProfitTotalClp: number;
  unassignedStagesCount: number;
  operatorPayouts: MonthlyOperatorPayout[];
  partnerPayouts: Array<{ operatorId: string; name: string; pct: number; amountClp: number }>;
  partnerPctSum: number;
  companyRetainedProfitClp: number;
  orderRows: MonthlyOrderSummaryRow[];
}

export function getOrderMonthKey(order: Pick<CassetteOrder, 'createdAt'>): string {
  const raw = String(order.createdAt || '');
  const match = raw.match(/^(\d{4}-\d{2})/);
  if (match) return match[1];
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthKeyEs(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return monthKey;
  const labels = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre'
  ];
  return `${labels[m - 1]} ${y}`;
}

export function getAvailableOrderMonths(orders: CassetteOrder[]): string[] {
  const set = new Set<string>([getCurrentMonthKey()]);
  for (const order of orders) {
    if (order.status === 'CANCELLED') continue;
    set.add(getOrderMonthKey(order));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function buildDefaultStageAssignments(
  compensation: CompensationConfig,
  operators: FactoryOperator[]
): OrderStageAssignment[] {
  const norm = normalizeCompensationConfig(compensation);
  return norm.stages.map((rule) => {
    const op = operators.find((o) => o.id === rule.defaultOperatorId);
    return {
      stageKey: rule.stageKey,
      operatorId: rule.defaultOperatorId || '',
      operatorName: op?.name || 'Sin asignar',
      completed: false
    };
  });
}

export function buildEffectiveStageAssignments(
  order: Pick<CassetteOrder, 'stageAssignments'>,
  compensation: CompensationConfig,
  operators: FactoryOperator[]
): OrderStageAssignment[] {
  const norm = normalizeCompensationConfig(compensation);
  const existing = Array.isArray(order.stageAssignments) ? order.stageAssignments : [];
  return norm.stages.map((rule) => {
    const saved = existing.find((a) => a.stageKey === rule.stageKey);
    if (saved) {
      const op = operators.find((o) => o.id === saved.operatorId);
      return {
        stageKey: rule.stageKey,
        operatorId: saved.operatorId || '',
        operatorName: op?.name || saved.operatorName || 'Sin asignar',
        ...(saved.actualHours !== undefined && Number.isFinite(saved.actualHours)
          ? { actualHours: Math.max(0, saved.actualHours) }
          : {}),
        completed: !!saved.completed,
        ...(saved.notes ? { notes: saved.notes } : {})
      };
    }
    const defaultOp = operators.find((o) => o.id === rule.defaultOperatorId);
    return {
      stageKey: rule.stageKey,
      operatorId: rule.defaultOperatorId || '',
      operatorName: defaultOp?.name || 'Sin asignar',
      completed: false
    };
  });
}

export function resolveOrderDistributionWithAssignments(
  order: CassetteOrder,
  pricingMatrix: IndexedPricingMatrix,
  compensationConfig: CompensationConfig,
  operators: FactoryOperator[],
  overrideAssignments?: OrderStageAssignment[]
): {
  distribution: OrderCostDistribution;
  savedCount: number;
  applicableCount: number;
} {
  const assignments = overrideAssignments ?? (order.stageAssignments || []);
  const overrideOperatorByStage: Partial<Record<ProductionStageKey, string>> = {};
  const overrideHoursByStage: Partial<Record<ProductionStageKey, number>> = {};

  for (const a of assignments) {
    if (a.operatorId) {
      overrideOperatorByStage[a.stageKey] = a.operatorId;
    }
    if (a.actualHours !== undefined && Number.isFinite(a.actualHours) && a.actualHours >= 0) {
      overrideHoursByStage[a.stageKey] = a.actualHours;
    }
  }

  // Combinar operadores actuales + snapshots históricos para no perder nombres si alguien fue eliminado
  const mergedOperators: FactoryOperator[] = [...operators];
  for (const a of assignments) {
    if (a.operatorId && a.operatorName && !mergedOperators.some((o) => o.id === a.operatorId)) {
      mergedOperators.push({
        id: a.operatorId,
        name: a.operatorName,
        roleTitle: 'Histórico',
        station: 'DUPLICATION',
        email: '',
        active: false
      });
    }
  }

  const includesAudioDuplication = order.config?.audioSourceType !== 'BLANK_TAPE';

  const distribution = computeOrderCostDistribution(
    order.quote,
    pricingMatrix,
    compensationConfig,
    mergedOperators,
    {
      includesAudioDuplication,
      overrideOperatorByStage,
      overrideHoursByStage
    }
  );

  const applicableStages = distribution.stagePayouts.filter((s) => s.applied);
  const savedCount = applicableStages.filter((s) =>
    assignments.some((a) => a.stageKey === s.stageKey && a.operatorId)
  ).length;

  return {
    distribution,
    savedCount,
    applicableCount: applicableStages.length
  };
}

export function sanitizeStageAssignments(
  assignments: OrderStageAssignment[],
  operators: FactoryOperator[]
): OrderStageAssignment[] {
  const nowIso = new Date().toISOString();
  return assignments.map((a) => {
    const op = operators.find((o) => o.id === a.operatorId);
    const clean: OrderStageAssignment = {
      stageKey: a.stageKey,
      operatorId: (a.operatorId || '').trim(),
      operatorName: op?.name || (a.operatorName || 'Sin asignar').trim(),
      completed: !!a.completed,
      updatedAt: nowIso
    };
    if (a.actualHours !== undefined && Number.isFinite(a.actualHours) && a.actualHours >= 0) {
      clean.actualHours = +a.actualHours.toFixed(2);
    }
    const cleanNotes = (a.notes || '').trim().slice(0, 200);
    if (cleanNotes) {
      clean.notes = cleanNotes;
    }
    return clean;
  });
}

export function getApplicableStageHint(stageKey: ProductionStageKey): string {
  return PRODUCTION_STAGE_META[stageKey]?.hint || '';
}

export function computeMonthlyPayoutReport(
  orders: CassetteOrder[],
  monthKey: string,
  pricingMatrix: IndexedPricingMatrix,
  compensationConfig: CompensationConfig,
  operators: FactoryOperator[],
  scope: 'ALL_ACTIVE' | 'SETTLED_OR_DISPATCHED' = 'ALL_ACTIVE'
): MonthlyPayoutReport {
  const norm = normalizeCompensationConfig(compensationConfig);
  const filteredOrders = orders.filter((order) => {
    if (order.status === 'CANCELLED' || order.status === 'DRAFT') return false;
    if (getOrderMonthKey(order) !== monthKey) return false;
    if (scope === 'SETTLED_OR_DISPATCHED') {
      return order.status === 'BALANCE_SETTLED' || order.status === 'DISPATCHED';
    }
    return true;
  });

  let netSaleTotalClp = 0;
  let rawMaterialTotalClp = 0;
  let printShopTotalClp = 0;
  let laborTotalClp = 0;
  let machineFundTotalClp = 0;
  let netProfitTotalClp = 0;
  let unassignedStagesCount = 0;

  const opMap = new Map<string, MonthlyOperatorPayout>();
  const orderRows: MonthlyOrderSummaryRow[] = [];

  for (const order of filteredOrders) {
    const assignments = Array.isArray(order.stageAssignments) ? order.stageAssignments : [];
    const { distribution } = resolveOrderDistributionWithAssignments(
      order,
      pricingMatrix,
      norm,
      operators
    );

    netSaleTotalClp += distribution.netSaleClp;
    rawMaterialTotalClp += distribution.rawMaterialClp;
    printShopTotalClp += distribution.printShopClp;
    laborTotalClp += distribution.laborTotalClp;
    machineFundTotalClp += distribution.machineFundClp;
    netProfitTotalClp += distribution.netProfitClp;

    const orderDate = String(order.createdAt || '').slice(0, 10);
    orderRows.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      projectTitle: order.projectTitle,
      artistName: order.artistName,
      orderDate,
      status: order.status,
      quantity: order.quote?.quantity ?? order.config?.quantity ?? 0,
      netSaleClp: distribution.netSaleClp,
      rawMaterialClp: distribution.rawMaterialClp,
      printShopClp: distribution.printShopClp,
      laborTotalClp: distribution.laborTotalClp,
      machineFundClp: distribution.machineFundClp,
      netProfitClp: distribution.netProfitClp,
      hasCustomAssignments: assignments.length > 0
    });

    for (const s of distribution.stagePayouts) {
      if (!s.applied) continue;
      const saved = assignments.find((a) => a.stageKey === s.stageKey);
      const isUnassigned = !s.operatorId;
      if (isUnassigned) {
        unassignedStagesCount += 1;
      }

      const key = s.operatorId || '__unassigned__';
      const displayName = s.operatorId ? s.operatorName : 'Sin asignar';

      if (!opMap.has(key)) {
        opMap.set(key, {
          operatorId: key,
          operatorName: displayName,
          tasksCount: 0,
          completedCount: 0,
          totalHours: 0,
          totalClp: 0,
          entries: []
        });
      }

      const bucket = opMap.get(key)!;
      bucket.tasksCount += 1;
      if (saved?.completed) bucket.completedCount += 1;
      bucket.totalHours = +(bucket.totalHours + s.hoursUsed).toFixed(2);
      bucket.totalClp += s.totalClp;
      bucket.entries.push({
        orderId: order.id,
        orderNumber: order.orderNumber,
        projectTitle: order.projectTitle,
        artistName: order.artistName,
        orderDate,
        stageKey: s.stageKey,
        stageLabel: s.label,
        hoursUsed: s.hoursUsed,
        amountClp: s.totalClp,
        completed: !!saved?.completed,
        ...(saved?.notes ? { notes: saved.notes } : {}),
        isDefaultFallback: !saved
      });
    }
  }

  const operatorPayouts = Array.from(opMap.values()).sort((a, b) => {
    if (a.operatorId === '__unassigned__') return 1;
    if (b.operatorId === '__unassigned__') return -1;
    if (b.totalClp !== a.totalClp) return b.totalClp - a.totalClp;
    return a.operatorName.localeCompare(b.operatorName, 'es');
  });

  const partnerPctSum = +norm.partnerShares
    .reduce((sum, p) => sum + (Number.isFinite(p.pct) && p.pct > 0 ? p.pct : 0), 0)
    .toFixed(2);

  // El porcentaje de socios aplica estrictamente sobre la ganancia neta final del mes (> 0)
  const distributableProfit = netProfitTotalClp > 0 ? netProfitTotalClp : 0;
  let distributedTotal = 0;
  const partnerPayouts = norm.partnerShares.map((share) => {
    const op = operators.find((o) => o.id === share.operatorId);
    const amountClp = Math.round(distributableProfit * (share.pct / 100));
    distributedTotal += amountClp;
    return {
      operatorId: share.operatorId,
      name: op?.name || 'Socio',
      pct: share.pct,
      amountClp
    };
  });

  const companyRetainedProfitClp =
    netProfitTotalClp > 0 ? netProfitTotalClp - distributedTotal : netProfitTotalClp;

  return {
    monthKey,
    scope,
    ordersCount: filteredOrders.length,
    netSaleTotalClp,
    rawMaterialTotalClp,
    printShopTotalClp,
    laborTotalClp,
    machineFundTotalClp,
    netProfitTotalClp,
    unassignedStagesCount,
    operatorPayouts,
    partnerPayouts,
    partnerPctSum,
    companyRetainedProfitClp,
    orderRows
  };
}

export function generateMonthlyPayoutCsv(
  report: MonthlyPayoutReport,
  includeBom = true
): string {
  const lines: string[] = [];

  lines.push(
    ['LIQUIDACIÓN MENSUAL CRONO CASSETTE', formatMonthKeyEs(report.monthKey)]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'Alcance',
      report.scope === 'SETTLED_OR_DISPATCHED'
        ? 'Solo 100% pagadas o despachadas'
        : 'Todas las órdenes activas (sin canceladas)'
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push('');

  lines.push(['RESUMEN GENERAL (CLP)', 'MONTO'].map(escapeCsvCell).join(','));
  lines.push(['Órdenes incluidas', report.ordersCount].map(escapeCsvCell).join(','));
  lines.push(['Venta Neta Total (sin IVA ni envío)', report.netSaleTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Materia Prima', report.rawMaterialTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Proveedor Imprenta Único', report.printShopTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Mano de Obra (Nómina)', report.laborTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Fondo de Máquinas', report.machineFundTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Ganancia Neta Final', report.netProfitTotalClp].map(escapeCsvCell).join(','));
  lines.push(['Utilidad Retenida Empresa', report.companyRetainedProfitClp].map(escapeCsvCell).join(','));
  lines.push('');

  lines.push(
    ['RESUMEN POR OPERADOR', 'Etapas', 'Completadas', 'Horas', 'Total a Pagar (CLP)']
      .map(escapeCsvCell)
      .join(',')
  );
  for (const op of report.operatorPayouts) {
    lines.push(
      [op.operatorName, op.tasksCount, op.completedCount, op.totalHours, op.totalClp]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');

  if (report.partnerPayouts.length > 0) {
    lines.push(
      ['REPARTO SOCIOS (% SOBRE GANANCIA NETA FINAL)', '% Acordado', 'Monto (CLP)']
        .map(escapeCsvCell)
        .join(',')
    );
    for (const p of report.partnerPayouts) {
      lines.push([p.name, `${p.pct}%`, p.amountClp].map(escapeCsvCell).join(','));
    }
    lines.push('');
  }

  lines.push(
    [
      'DETALLE POR ORDEN Y ETAPA',
      'Fecha',
      'Operador',
      'Etapa',
      'Proyecto',
      'Artista',
      'Horas',
      'Pago (CLP)',
      'Completada',
      'Origen',
      'Notas'
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  for (const op of report.operatorPayouts) {
    for (const entry of op.entries) {
      lines.push(
        [
          entry.orderNumber,
          entry.orderDate,
          op.operatorName,
          entry.stageLabel,
          entry.projectTitle,
          entry.artistName,
          entry.hoursUsed,
          entry.amountClp,
          entry.completed ? 'SI' : 'NO',
          entry.isDefaultFallback ? 'Por defecto' : 'Asignado',
          entry.notes || ''
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  const body = lines.join('\r\n');
  return includeBom ? `\uFEFF${body}` : body;
}

export function downloadMonthlyPayoutCsv(report: MonthlyPayoutReport): string {
  const filename = `crono-liquidacion-${report.monthKey}.csv`;
  const csvContent = generateMonthlyPayoutCsv(report, true);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}
