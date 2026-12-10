import { CassetteOrder, OrderStatus } from '../types';

export interface MonthlyProductionPoint {
  monthKey: string;      // 'YYYY-MM'
  monthLabel: string;    // 'Nov 26'
  orderCount: number;
  cassetteUnits: number;
  rushOrderCount: number;
  revenueClp: number;
  revenueUsd: number;
  collectedClp: number;
  utilityClp: number;
}

export interface StageCountItem {
  status: OrderStatus;
  label: string;
  count: number;
  units: number;
}

export interface ProductionInsightsSummary {
  totalOrders: number;
  totalCassetteUnits: number;
  rushOrders: number;
  totalRevenueClp: number;
  totalRevenueUsd: number;
  totalCollectedClp: number;
  totalUtilityClp: number;
  averageOrderValueClp: number;
  averageUnitsPerOrder: number;
  ferricUnits: number;
  chromeUnits: number;
  monthlySeries: MonthlyProductionPoint[];
  stageBreakdown: StageCountItem[];
}

const SPANISH_MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
];

const STAGE_SHORT_LABELS: Partial<Record<OrderStatus, string>> = {
  ORDER_PLACED_DEPOSIT_OK: '[01] En Cola',
  PREFLIGHT_QC: '[02] Preflight',
  PROOF_SENT_TO_CLIENT: '[03] Prueba Digital',
  MASTERING_AND_TAPE_CUT: '[04] Mastering',
  DUPLICATION_IN_PROGRESS: '[05] Duplicación',
  PRINT_SHOP: '[06] Imprenta',
  ASSEMBLY_AND_PACKAGING: '[07] Ensamble',
  QA_PASSED_AWAITING_BALANCE: '[08] Saldo Pend.',
  BALANCE_SETTLED: '[09] Pagado 100%',
  DISPATCHED: '[10] Despachado'
};

export function toMonthKey(dateInput: string | Date): string | null {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  if (Number.isNaN(year) || monthIndex < 0 || monthIndex > 11) return monthKey;
  return `${SPANISH_MONTHS_SHORT[monthIndex]} ${String(year).slice(-2)}`;
}

function addMonths(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const baseDate = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  return `${baseDate.getUTCFullYear()}-${String(baseDate.getUTCMonth() + 1).padStart(2, '0')}`;
}

function listMonthRange(startKey: string, endKey: string): string[] {
  const keys: string[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 120) {
    keys.push(cursor);
    cursor = addMonths(cursor, 1);
    guard += 1;
  }
  return keys;
}

/**
 * Calcula métricas agregadas y series mensuales continuas para el panel Insights de Producción.
 */
export function buildProductionInsights(
  orders: CassetteOrder[],
  monthsWindow: 6 | 12 | 'ALL' = 6,
  referenceDate: Date = new Date()
): ProductionInsightsSummary {
  const activeOrders = orders.filter(
    (o) => o.status !== 'CANCELLED' && o.status !== 'DRAFT'
  );

  const monthBuckets = new Map<string, MonthlyProductionPoint>();
  const stageMap = new Map<OrderStatus, { count: number; units: number }>();

  let totalCassetteUnits = 0;
  let rushOrders = 0;
  let totalRevenueClp = 0;
  let totalRevenueUsd = 0;
  let totalCollectedClp = 0;
  let totalUtilityClp = 0;
  let ferricUnits = 0;
  let chromeUnits = 0;

  let earliestMonth: string | null = null;
  let latestMonth: string | null = null;

  for (const order of activeOrders) {
    const units = Math.max(0, Math.round(order.config?.quantity ?? order.quote?.quantity ?? 0));
    const revenueClp = Math.round(order.quote?.totalAmountClp ?? 0);
    const revenueUsd = Number(order.quote?.totalAmountUsd ?? 0);
    const depositClp = Math.round(order.quote?.depositAmountClp ?? Math.round(revenueClp / 2));
    const balanceClp = Math.round(order.quote?.balanceDueAmountClp ?? revenueClp - depositClp);
    const collectedClp =
      (order.depositPaid ? depositClp : 0) + (order.balancePaid ? balanceClp : 0);
    const utilityClp = Math.round(order.quote?.costStructure?.utilityAmountClp ?? 0);

    totalCassetteUnits += units;
    if (order.priority === 'RUSH') rushOrders += 1;
    totalRevenueClp += revenueClp;
    totalRevenueUsd += revenueUsd;
    totalCollectedClp += collectedClp;
    totalUtilityClp += utilityClp;

    if (order.config?.tapeFormulation === 'TYPE_II_CHROME_COBALT') {
      chromeUnits += units;
    } else {
      ferricUnits += units;
    }

    const prevStage = stageMap.get(order.status) || { count: 0, units: 0 };
    stageMap.set(order.status, {
      count: prevStage.count + 1,
      units: prevStage.units + units
    });

    const mKey = toMonthKey(order.createdAt) || toMonthKey(referenceDate) || '2026-11';
    if (!earliestMonth || mKey < earliestMonth) earliestMonth = mKey;
    if (!latestMonth || mKey > latestMonth) latestMonth = mKey;

    const existing = monthBuckets.get(mKey) || {
      monthKey: mKey,
      monthLabel: formatMonthLabel(mKey),
      orderCount: 0,
      cassetteUnits: 0,
      rushOrderCount: 0,
      revenueClp: 0,
      revenueUsd: 0,
      collectedClp: 0,
      utilityClp: 0
    };

    existing.orderCount += 1;
    existing.cassetteUnits += units;
    if (order.priority === 'RUSH') existing.rushOrderCount += 1;
    existing.revenueClp += revenueClp;
    existing.revenueUsd = +(existing.revenueUsd + revenueUsd).toFixed(2);
    existing.collectedClp += collectedClp;
    existing.utilityClp += utilityClp;

    monthBuckets.set(mKey, existing);
  }

  const refKey = toMonthKey(referenceDate) || '2026-11';
  const endMonth = latestMonth && latestMonth > refKey ? latestMonth : refKey;

  let startMonth: string;
  if (monthsWindow === 'ALL' && earliestMonth) {
    const minWindowStart = addMonths(endMonth, -5);
    startMonth = earliestMonth < minWindowStart ? earliestMonth : minWindowStart;
  } else {
    const span = monthsWindow === 12 ? 11 : 5;
    startMonth = addMonths(endMonth, -span);
  }

  const keys = listMonthRange(startMonth, endMonth);
  const monthlySeries: MonthlyProductionPoint[] = keys.map((key) => {
    return (
      monthBuckets.get(key) || {
        monthKey: key,
        monthLabel: formatMonthLabel(key),
        orderCount: 0,
        cassetteUnits: 0,
        rushOrderCount: 0,
        revenueClp: 0,
        revenueUsd: 0,
        collectedClp: 0,
        utilityClp: 0
      }
    );
  });

  const orderedStatuses = Object.keys(STAGE_SHORT_LABELS) as OrderStatus[];
  const stageBreakdown: StageCountItem[] = orderedStatuses
    .map((status) => {
      const stats = stageMap.get(status) || { count: 0, units: 0 };
      return {
        status,
        label: STAGE_SHORT_LABELS[status] || status,
        count: stats.count,
        units: stats.units
      };
    })
    .filter((item) => item.count > 0);

  const totalOrders = activeOrders.length;

  return {
    totalOrders,
    totalCassetteUnits,
    rushOrders,
    totalRevenueClp,
    totalRevenueUsd: +totalRevenueUsd.toFixed(2),
    totalCollectedClp,
    totalUtilityClp,
    averageOrderValueClp: totalOrders > 0 ? Math.round(totalRevenueClp / totalOrders) : 0,
    averageUnitsPerOrder: totalOrders > 0 ? Math.round(totalCassetteUnits / totalOrders) : 0,
    ferricUnits,
    chromeUnits,
    monthlySeries,
    stageBreakdown
  };
}
