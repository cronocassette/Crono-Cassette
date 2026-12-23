import type {
  CassetteQuoteResult,
  CompensationConfig,
  FactoryOperator,
  IndexedPricingMatrix,
  PartnerShare,
  ProductionStageKey,
  StageCompensationRule
} from '../types';

export const PRODUCTION_STAGE_ORDER: ProductionStageKey[] = [
  'GESTION_COMERCIAL',
  'PREFLIGHT_QC',
  'MASTERING_PANCAKE',
  'DIMENSIONADO_CORTE',
  'DUPLICACION_ENSAMBLE',
  'SUPERVISION_IMPRENTA',
  'SELLADO_EMPAQUE',
  'DESPACHO'
];

export const PRODUCTION_STAGE_META: Record<
  ProductionStageKey,
  { label: string; hint: string; requiresAudio?: boolean; requiresPrint?: boolean; requiresSeal?: boolean }
> = {
  GESTION_COMERCIAL: {
    label: 'Gestión comercial',
    hint: 'Atención técnica, apertura de orden y seguimiento con el cliente.'
  },
  PREFLIGHT_QC: {
    label: 'Preflight & Control de calidad (QC)',
    hint: 'Revisión de audio, arte CMYK/300 DPI y aprobación técnica.'
  },
  MASTERING_PANCAKE: {
    label: 'Mastering / Grabación pancake 1/8" y test',
    hint: 'Tiempo variable según duración; usa tarifa/hora × horas reales si aplica.',
    requiresAudio: true
  },
  DIMENSIONADO_CORTE: {
    label: 'Dimensionado y corte de cinta',
    hint: 'Carga de pancake en carcasas C-0 (máquina o manual).'
  },
  DUPLICACION_ENSAMBLE: {
    label: 'Duplicación y ensamble',
    hint: 'Copiado de cinta en bancos y cerrado final de cassettes.',
    requiresAudio: true
  },
  SUPERVISION_IMPRENTA: {
    label: 'Supervisión de imprenta',
    hint: 'Envío de archivos, retiro y revisión de UV/carátulas.',
    requiresPrint: true
  },
  SELLADO_EMPAQUE: {
    label: 'Sellado y empaque final',
    hint: 'Inserción de carátula en Norelco y sellado en celofán.',
    requiresSeal: true
  },
  DESPACHO: {
    label: 'Despacho y entrega',
    hint: 'Embalaje, etiquetado y entrega a courier o retiro en taller.'
  }
};

export const DEFAULT_COMPENSATION_CONFIG: CompensationConfig = {
  stages: [
    {
      stageKey: 'GESTION_COMERCIAL',
      label: PRODUCTION_STAGE_META.GESTION_COMERCIAL.label,
      defaultOperatorId: 'op-4',
      fixedClp: 10000,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 1,
      enabled: true
    },
    {
      stageKey: 'PREFLIGHT_QC',
      label: PRODUCTION_STAGE_META.PREFLIGHT_QC.label,
      defaultOperatorId: 'op-2',
      fixedClp: 0,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 0.5,
      enabled: true
    },
    {
      stageKey: 'MASTERING_PANCAKE',
      label: PRODUCTION_STAGE_META.MASTERING_PANCAKE.label,
      defaultOperatorId: 'op-3',
      fixedClp: 10000,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 1,
      enabled: true
    },
    {
      stageKey: 'DIMENSIONADO_CORTE',
      label: PRODUCTION_STAGE_META.DIMENSIONADO_CORTE.label,
      defaultOperatorId: 'op-3',
      fixedClp: 15000,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 1,
      enabled: true
    },
    {
      stageKey: 'DUPLICACION_ENSAMBLE',
      label: PRODUCTION_STAGE_META.DUPLICACION_ENSAMBLE.label,
      defaultOperatorId: 'op-1',
      fixedClp: 15000,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 1,
      enabled: true
    },
    {
      stageKey: 'SUPERVISION_IMPRENTA',
      label: PRODUCTION_STAGE_META.SUPERVISION_IMPRENTA.label,
      defaultOperatorId: 'op-1',
      fixedClp: 0,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 0.5,
      enabled: true
    },
    {
      stageKey: 'SELLADO_EMPAQUE',
      label: PRODUCTION_STAGE_META.SELLADO_EMPAQUE.label,
      defaultOperatorId: 'op-1',
      fixedClp: 0,
      perUnitClp: 200,
      hourlyRateClp: 0,
      estimatedHours: 0.5,
      enabled: true
    },
    {
      stageKey: 'DESPACHO',
      label: PRODUCTION_STAGE_META.DESPACHO.label,
      defaultOperatorId: 'op-4',
      fixedClp: 0,
      perUnitClp: 0,
      hourlyRateClp: 0,
      estimatedHours: 0.5,
      enabled: true
    }
  ],
  usePricingDepreciationForMachineFund: true,
  machineFundFixedClp: 10000,
  partnerShares: []
};

export interface StagePayoutDetail {
  stageKey: ProductionStageKey;
  label: string;
  operatorId: string;
  operatorName: string;
  hoursUsed: number;
  fixedAmountClp: number;
  variableAmountClp: number;
  hourlyAmountClp: number;
  totalClp: number;
  applied: boolean;
}

export interface PartnerPayoutDetail {
  operatorId: string;
  name: string;
  pct: number;
  amountClp: number;
}

export interface OrderCostDistribution {
  netSaleClp: number;
  rawMaterialClp: number;
  printShopClp: number;
  laborTotalClp: number;
  machineFundClp: number;
  netProfitClp: number;
  netProfitPctOfSale: number;
  rawMaterialPct: number;
  printShopPct: number;
  laborPct: number;
  machineFundPct: number;
  stagePayouts: StagePayoutDetail[];
  operatorSubtotals: Array<{ operatorId: string; operatorName: string; amountClp: number }>;
  partnerPayouts: PartnerPayoutDetail[];
  partnerPctSum: number;
  companyRetainedProfitClp: number;
}

function clampNonNegative(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function normalizeCompensationConfig(
  raw?: Partial<CompensationConfig> | null
): CompensationConfig {
  const rawStages = Array.isArray(raw?.stages) ? raw.stages : [];
  const stages: StageCompensationRule[] = DEFAULT_COMPENSATION_CONFIG.stages.map((def) => {
    const match = rawStages.find((s) => s?.stageKey === def.stageKey);
    if (!match) return { ...def };
    return {
      stageKey: def.stageKey,
      label: PRODUCTION_STAGE_META[def.stageKey].label,
      defaultOperatorId:
        typeof match.defaultOperatorId === 'string' && match.defaultOperatorId.trim()
          ? match.defaultOperatorId.trim()
          : def.defaultOperatorId,
      fixedClp: Math.round(clampNonNegative(match.fixedClp, def.fixedClp)),
      perUnitClp: Math.round(clampNonNegative(match.perUnitClp, def.perUnitClp)),
      hourlyRateClp: Math.round(clampNonNegative(match.hourlyRateClp, def.hourlyRateClp)),
      estimatedHours: clampNonNegative(match.estimatedHours, def.estimatedHours),
      enabled: typeof match.enabled === 'boolean' ? match.enabled : def.enabled
    };
  });

  const partnerShares: PartnerShare[] = Array.isArray(raw?.partnerShares)
    ? raw.partnerShares
        .filter((p) => p && typeof p.operatorId === 'string' && p.operatorId.trim().length > 0)
        .map((p) => ({
          operatorId: p.operatorId.trim(),
          pct: Math.min(100, clampNonNegative(p.pct, 0))
        }))
    : [];

  return {
    stages,
    usePricingDepreciationForMachineFund:
      typeof raw?.usePricingDepreciationForMachineFund === 'boolean'
        ? raw.usePricingDepreciationForMachineFund
        : true,
    machineFundFixedClp: Math.round(
      clampNonNegative(raw?.machineFundFixedClp, DEFAULT_COMPENSATION_CONFIG.machineFundFixedClp)
    ),
    partnerShares
  };
}

export function calculateStageAmountClp(
  rule: StageCompensationRule,
  quantity: number,
  overrideHours?: number
): {
  hoursUsed: number;
  fixedAmountClp: number;
  variableAmountClp: number;
  hourlyAmountClp: number;
  totalClp: number;
} {
  const safeQty = Math.max(0, Math.round(Number(quantity) || 0));
  const hoursUsed = Math.max(
    0,
    overrideHours !== undefined && Number.isFinite(overrideHours) ? overrideHours : rule.estimatedHours
  );
  const fixedAmountClp = Math.round(clampNonNegative(rule.fixedClp));
  const variableAmountClp = Math.round(clampNonNegative(rule.perUnitClp) * safeQty);
  const hourlyAmountClp = Math.round(clampNonNegative(rule.hourlyRateClp) * hoursUsed);
  return {
    hoursUsed,
    fixedAmountClp,
    variableAmountClp,
    hourlyAmountClp,
    totalClp: fixedAmountClp + variableAmountClp + hourlyAmountClp
  };
}

export interface DistributionOptions {
  includesAudioDuplication?: boolean;
  includesPrintShop?: boolean;
  includesSealing?: boolean;
  overrideHoursByStage?: Partial<Record<ProductionStageKey, number>>;
  overrideOperatorByStage?: Partial<Record<ProductionStageKey, string>>;
}

/**
 * Calcula la "Torta del 100%" sobre la venta neta (subtotalClp, sin IVA ni envío):
 *   rawMaterialClp + printShopClp + laborTotalClp + machineFundClp + netProfitClp === netSaleClp
 * El porcentaje acordado entre socios se aplica estrictamente sobre la Ganancia Neta Final.
 */
export function computeOrderCostDistribution(
  quote: CassetteQuoteResult,
  pricing: IndexedPricingMatrix,
  compensation: CompensationConfig,
  operators: FactoryOperator[],
  options: DistributionOptions = {}
): OrderCostDistribution {
  const norm = normalizeCompensationConfig(compensation);
  const cs = quote.costStructure;
  const netSaleClp = Math.round(quote.subtotalClp || 0);
  const rawMaterialClp = Math.round(cs.cassetteBaseTotalClp || 0);
  const printShopClp = Math.round(
    (cs.imprentaCassetteTotalClp || 0) + (cs.imprentaCaratulasTotalClp || 0)
  );
  const machineFundClp = Math.round(
    norm.usePricingDepreciationForMachineFund
      ? pricing.depreciacionMaquinasClp || 0
      : norm.machineFundFixedClp || 0
  );

  const hasAudio = options.includesAudioDuplication ?? true;
  const hasPrint = options.includesPrintShop ?? printShopClp > 0;
  const hasSeal = options.includesSealing ?? (cs.selladoExtrasTotalClp || 0) > 0;

  const findOpName = (opId: string) =>
    operators.find((o) => o.id === opId)?.name || 'Sin asignar';

  const stagePayouts: StagePayoutDetail[] = norm.stages.map((rule) => {
    const meta = PRODUCTION_STAGE_META[rule.stageKey];
    const conditionMet =
      (!meta.requiresAudio || hasAudio) &&
      (!meta.requiresPrint || hasPrint) &&
      (!meta.requiresSeal || hasSeal);
    const applied = rule.enabled && conditionMet;
    const assignedOpId = options.overrideOperatorByStage?.[rule.stageKey] || rule.defaultOperatorId;
    const overrideHours = options.overrideHoursByStage?.[rule.stageKey];

    if (!applied) {
      return {
        stageKey: rule.stageKey,
        label: rule.label,
        operatorId: assignedOpId,
        operatorName: findOpName(assignedOpId),
        hoursUsed: 0,
        fixedAmountClp: 0,
        variableAmountClp: 0,
        hourlyAmountClp: 0,
        totalClp: 0,
        applied: false
      };
    }

    const amounts = calculateStageAmountClp(rule, quote.quantity, overrideHours);
    return {
      stageKey: rule.stageKey,
      label: rule.label,
      operatorId: assignedOpId,
      operatorName: findOpName(assignedOpId),
      ...amounts,
      applied: true
    };
  });

  const laborTotalClp = stagePayouts.reduce((sum, s) => sum + s.totalClp, 0);

  const opTotalsMap = new Map<string, { operatorId: string; operatorName: string; amountClp: number }>();
  for (const s of stagePayouts) {
    if (!s.applied || s.totalClp <= 0) continue;
    const existing = opTotalsMap.get(s.operatorId);
    if (existing) {
      existing.amountClp += s.totalClp;
    } else {
      opTotalsMap.set(s.operatorId, {
        operatorId: s.operatorId,
        operatorName: s.operatorName,
        amountClp: s.totalClp
      });
    }
  }
  const operatorSubtotals = Array.from(opTotalsMap.values()).sort(
    (a, b) => b.amountClp - a.amountClp
  );

  // Ganancia Neta Final: único saldo disponible para socios/empresa
  const netProfitClp =
    netSaleClp - rawMaterialClp - printShopClp - laborTotalClp - machineFundClp;

  const partnerPctSum = +(
    norm.partnerShares.reduce((sum, p) => sum + clampNonNegative(p.pct), 0)
  ).toFixed(2);

  // Si la ganancia neta es <= 0, no se reparte dinero inexistente entre socios
  const distributableProfit = netProfitClp > 0 ? netProfitClp : 0;
  let distributedTotal = 0;
  const partnerPayouts: PartnerPayoutDetail[] = norm.partnerShares.map((share) => {
    const amountClp = Math.round(distributableProfit * (share.pct / 100));
    distributedTotal += amountClp;
    return {
      operatorId: share.operatorId,
      name: findOpName(share.operatorId),
      pct: share.pct,
      amountClp
    };
  });

  const companyRetainedProfitClp =
    netProfitClp > 0 ? netProfitClp - distributedTotal : netProfitClp;

  const pct = (amount: number) =>
    netSaleClp > 0 ? +((amount / netSaleClp) * 100).toFixed(1) : 0;

  return {
    netSaleClp,
    rawMaterialClp,
    printShopClp,
    laborTotalClp,
    machineFundClp,
    netProfitClp,
    netProfitPctOfSale: pct(netProfitClp),
    rawMaterialPct: pct(rawMaterialClp),
    printShopPct: pct(printShopClp),
    laborPct: pct(laborTotalClp),
    machineFundPct: pct(machineFundClp),
    stagePayouts,
    operatorSubtotals,
    partnerPayouts,
    partnerPctSum,
    companyRetainedProfitClp
  };
}
