/**
 * Crono Cassette: Motor de Cotización & Estructura de Costos de Taller (Plantilla Excel CLP)
 * Modela el kit base Cassette CRONO ($4.100 CLP en C-60), horas de procesos internos
 * (Gestión Comercial, Dimensionado Auto vs Manual, Master, Test Sony CCP, Duplicación, Depreciación),
 * externalización en Imprenta (Cassette UV/Tampo/Adhesivos/Fajas/Cupones + Carátulas J-Card + arranques + traslado),
 * sellado unitario, utilidad por tramo (<50 vs >=50), IVA configurable y conversión USD.
 */

import type { IndexedPricingMatrix } from '../types';

export type TapeFormulationType = 'TYPE_I_FERRIC' | 'TYPE_II_CHROME_COBALT';

export type ShellCategoryType = 'SOLID_COLOR' | 'TINTED_TRANSPARENT' | 'FULL_CLEAR' | 'METALLIC';

export type ShellMechanismType = 'FIVE_SCREW_VINTAGE' | 'WELDED_SONIC_SEAL';

export type LeaderTapeColorType = 'STANDARD_CLEAR' | 'NEON_RED' | 'COBALT_BLUE';

export type ShellPrintMethodType =
  | 'DIRECT_UV_LED_4COLOR'
  | 'TAMPOGRAPHY_1COLOR'
  | 'TAMPOGRAPHY_2COLOR'
  | 'PAPER_LABEL_DIE_CUT'
  | 'NONE_BLANK';

export type JCardStyleType =
  | 'J_0_STANDARD'
  | 'J_1_EXTENDED'
  | 'J_2_EXTENDED'
  | 'J_3_EXTENDED'
  | 'J_4_EXTENDED'
  | 'J_5_EXTENDED'
  | 'NONE';

export type NorelcoCaseStyleType =
  | 'NORELCO_CLEAR_CLEAR'
  | 'NORELCO_CLEAR_BLACK'
  | 'NORELCO_ALL_BLACK'
  | 'NORELCO_FLUORESCENT'
  | 'CARDBOARD_O_CARD_ONLY'
  | 'NONE_BULK';

export type DimensionadoModeType = 'AUTO' | 'MANUAL';

export interface CassetteQuoteInput {
  quantity: number;
  numberOfTapes?: number;
  audioSourceType?: 'DUPLICATE_AUDIO' | 'BLANK_TAPE';
  assemblyMode?: DimensionadoModeType;
  sideAMinutes: number;
  sideASeconds: number;
  sideBMinutes: number;
  sideBSeconds: number;
  tapeFormulation: TapeFormulationType;
  shellType: ShellCategoryType;
  mechanism: ShellMechanismType;
  leaderTapeColor: LeaderTapeColorType;
  printMethod: ShellPrintMethodType;
  jCardType: JCardStyleType;
  packagingCase: NorelcoCaseStyleType;
  includeOCardSlipcase: boolean;
  polyShrinkwrapped: boolean;
  includeBarcodeStickers?: boolean;
  includeObiStrip?: boolean;
  includeDownloadCards?: boolean;
  analogPreMastering: boolean;
  rushProduction?: boolean;
  gapBetweenTracksSeconds?: number;
  shippingCarrier?: 'starken' | 'chilexpress' | 'pickup' | 'STARKEN_CHILE' | 'CHILEXPRESS_CHILE' | 'SANTIAGO_WORKSHOP_PICKUP' | string;
}

export interface QuoteBreakdownItem {
  id: string;
  category: 'BASE_CASSETTE' | 'TALLER_INTERNO' | 'IMPRENTA_CASSETTE' | 'IMPRENTA_CARATULAS' | 'SELLADO_EXTRAS' | 'UTILIDAD_IMPUESTOS';
  name: string;
  unitCostClp: number;
  totalCostClp: number;
  unitCostUsd: number;
  totalCostUsd: number;
  description: string;
}

export interface ExcelCostStructureSummary {
  assemblyMode: DimensionadoModeType;
  cassetteBaseUnitClp: number;
  cassetteBaseTotalClp: number;
  tallerInternalTotalClp: number;
  imprentaCassetteTotalClp: number;
  imprentaCaratulasTotalClp: number;
  selladoExtrasTotalClp: number;
  productionSubtotalClp: number;   // Fila 33 Excel: Valor Producción
  netProductionCostClp: number;    // Fila 35 Excel: Valor Final Cassette (sin utilidad)
  utilityPct: number;              // 10% (<50) ó 15% (>=50)
  utilityAmountClp: number;        // Fila 38 Excel: Utilidad CRONO
  preMasteringClp: number;
  manualModeWorkshopTotalClp: number; // Comparativa Proceso Manual
}

export interface CassetteQuoteResult {
  // Métricas técnicas del cassette
  sideATotalSeconds: number;
  sideBTotalSeconds: number;
  longestSideSeconds: number;
  calculatedCLength: number;
  bracketedCLength: number;
  durationDifferenceSeconds: number;
  deadAirSide: 'A' | 'B' | 'BALANCED';

  // Alertas y avisos técnicos de manufactura
  warnings: string[];
  advisories: string[];

  // Estructura de costos Excel CRONO
  costStructure: ExcelCostStructureSummary;

  // Precios en Pesos Chilenos (CLP) — Base oficial Crono
  quantity: number;
  unitPriceClp: number;
  subtotalClp: number;
  estimatedShippingClp: number;
  estimatedTaxClp: number;
  totalAmountClp: number;
  depositAmountClp: number;
  balanceDueAmountClp: number;

  // Precios equivalentes en USD
  unitPriceUsd: number;
  subtotalUsd: number;
  setupFeesUsd: number;
  estimatedShippingUsd: number;
  estimatedTaxUsd: number;
  totalAmountUsd: number;
  depositAmountUsd: number;
  balanceDueAmountUsd: number;
  usdToClpRate: number;

  // Desglose detallado por ítem
  items: QuoteBreakdownItem[];

  // Tiempos estimados de entrega
  turnaroundDays: number;
  estimatedCompletionWeeks: string;
}

export const STANDARD_C_BRACKETS = [10, 20, 30, 45, 60, 74, 90, 100, 110];

export const VOLUME_TIERS = [30, 40, 50, 75, 100, 150, 200, 250, 500] as const;

export function getAdjacentVolumeTier(current: number, direction: 'prev' | 'next'): number {
  const safe = Math.max(0, Math.floor(Number(current) || 0));
  if (direction === 'next') {
    const higher = VOLUME_TIERS.find((t) => t > safe);
    return higher ?? VOLUME_TIERS[VOLUME_TIERS.length - 1];
  }
  const lower = [...VOLUME_TIERS].reverse().find((t) => t < safe);
  return lower ?? 0;
}

/**
 * Matriz por defecto calibrada exactamente con "Crono Plantilla Marzo 2024 C60.xlsx"
 */
export const DEFAULT_INDEXED_PRICING: IndexedPricingMatrix = {
  // 01. Cassette CRONO Base (C-60) & Diferenciales
  cassetteBaseClp: 4100,
  tapeMinuteCostClp: 15,
  chromeSurchargeClp: 650,
  shellSolidDeltaClp: 0,
  shellTintedDeltaClp: 280,
  shellClearDeltaClp: 180,
  shellMetallicDeltaClp: 520,
  fiveScrewDeltaClp: 150,

  // 02. Procesos Internos Taller CRONO
  gestionComercialClp: 10000,
  dimensionadoModoDefault: 'AUTO',
  dimensionadoAutoClp: 15000,
  dimensionadoManualClp: 60000,
  procesoMasterClp: 10000,
  cassetteTestSonyClp: 8200,
  duplicacionEnsambleClp: 15000,
  depreciacionMaquinasClp: 10000,
  otroTallerClp: 0,

  // 03. Proveedor Imprenta (Cassette UV/Tampo & Complementos)
  imprentaUvCassetteUnitClp: 700,
  imprentaTampo1UnitClp: 450,
  imprentaTampo2UnitClp: 600,
  adhesivoCassetteUnitClp: 380,
  fajaCajaCartonUnitClp: 650,
  cuponDescargaUnitClp: 250,
  barcodeStickerUnitClp: 100,
  otroImprenta1LotClp: 0,

  // Carátulas J-Card & Traslado (mismo proveedor Imprenta)
  caratulaPanel1UnitClp: 450,
  caratulaPanel2UnitClp: 700,
  caratulaPanel3UnitClp: 850,
  caratulaPanel4PlusUnitClp: 1050,
  caratulaSetup50a75Clp: 20000,
  caratulaSetup75a100Clp: 20000,
  trasladoImprentaClp: 0,

  // 05. Terminación, Utilidad, Pre-Mastering, IVA & Tipo de Cambio
  norelcoBlackDeltaClp: 100,
  norelcoFluoDeltaClp: 200,
  selladoUnitClp: 400,
  otroFinalClp: 0,
  utilidadMenor50Pct: 10,
  utilidadMayorIgual50Pct: 10,
  analogPreMasteringClp: 80000,
  ivaPct: 0,
  usdToClpRate: 960
};

export const SHELL_COLOR_PRESETS = [
  { id: 'onyx-black', name: 'Negro Onyx', hex: '#18181B', type: 'SOLID_COLOR' as const, bgHex: '#18181B', textColor: '#FFFFFF' },
  { id: 'pure-white', name: 'Blanco Señal', hex: '#F9FAFB', type: 'SOLID_COLOR' as const, bgHex: '#F3F4F6', textColor: '#111827' },
  { id: 'ferro-red', name: 'Rojo Férrico', hex: '#DC2626', type: 'SOLID_COLOR' as const, bgHex: '#DC2626', textColor: '#FFFFFF' },
  { id: 'retro-yellow', name: 'Amarillo Ámbar Hi-Fi', hex: '#FFD000', type: 'SOLID_COLOR' as const, bgHex: '#FFD000', textColor: '#000000' },
  { id: 't-tint-smoke', name: 'Ahumado Transparente', hex: '#27272A', type: 'TINTED_TRANSPARENT' as const, bgHex: 'rgba(39, 39, 42, 0.72)', textColor: '#E4E4E7' },
  { id: 't-tint-cobalt', name: 'Azul Cobalto Tintado', hex: '#1D4ED8', type: 'TINTED_TRANSPARENT' as const, bgHex: 'rgba(29, 78, 216, 0.75)', textColor: '#DBEAFE' },
  { id: 't-tint-emerald', name: 'Verde Cassette Tintado', hex: '#059669', type: 'TINTED_TRANSPARENT' as const, bgHex: 'rgba(5, 150, 105, 0.75)', textColor: '#D1FAE5' },
  { id: 'full-clear', name: 'Cristalino Puro (Clear)', hex: '#E2E8F0', type: 'FULL_CLEAR' as const, bgHex: 'rgba(241, 245, 249, 0.55)', textColor: '#0F172A' },
  { id: 'metallic-chrome', name: 'Cromo Plateado Metal', hex: '#94A3B8', type: 'METALLIC' as const, bgHex: '#94A3B8', textColor: '#0F172A' },
  { id: 'metallic-gold', name: 'Dorado Master', hex: '#D97706', type: 'METALLIC' as const, bgHex: '#B45309', textColor: '#FEF3C7' },
];

export const DEFAULT_C0_SHELLS = [
  {
    id: 'c0-onyx-black',
    sku: 'C0-BLK-01',
    name: 'Negro Onyx Sólido',
    type: 'SOLID_COLOR' as const,
    bgHex: '#18181B',
    textColor: '#FFFFFF',
    imageUrl: 'https://images.unsplash.com/photo-1541689592655-f5f52825a3b8?auto=format&fit=crop&w=600&q=80',
    stockUnits: 12400,
    unitCostClp: 4100,
    inStock: true,
    description: 'Carcasa sólida clásica de poliestireno negro azabache de alta densidad, con rodillos y espaciadores de precisión.',
    finishLabel: 'Sólido Opaco Mate'
  },
  {
    id: 'c0-full-clear',
    sku: 'C0-CLR-02',
    name: 'Studio Crystal Clear',
    type: 'FULL_CLEAR' as const,
    bgHex: '#F1F5F9',
    textColor: '#0F172A',
    imageUrl: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
    stockUnits: 8300,
    unitCostClp: 4280,
    inStock: true,
    description: 'Carcasa 100% cristalina transparente con láminas de grafito para mínima fricción de cinta.',
    finishLabel: 'Cristalino Translúcido'
  },
  {
    id: 'c0-tint-smoke',
    sku: 'C0-SMK-03',
    name: 'Ahumado Transparente (Smoke)',
    type: 'TINTED_TRANSPARENT' as const,
    bgHex: '#27272A',
    textColor: '#E4E4E7',
    imageUrl: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?auto=format&fit=crop&w=600&q=80',
    stockUnits: 5400,
    unitCostClp: 4380,
    inStock: true,
    description: 'Tinte gris ahumado translúcido estilo cinta de cromo japonesa de los años 80.',
    finishLabel: 'Translúcido Tintado'
  },
  {
    id: 'c0-retro-yellow',
    sku: 'C0-YEL-04',
    name: 'Amarillo Ámbar Hi-Fi',
    type: 'SOLID_COLOR' as const,
    bgHex: '#FFD000',
    textColor: '#000000',
    imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
    stockUnits: 3200,
    unitCostClp: 4100,
    inStock: true,
    description: 'Color insignia Crono Cassette. Pigmento amarillo fluorescente saturado de alto impacto visual.',
    finishLabel: 'Sólido Amarillo Brillante'
  },
  {
    id: 'c0-ferro-red',
    sku: 'C0-RED-05',
    name: 'Rojo Férrico Industrial',
    type: 'SOLID_COLOR' as const,
    bgHex: '#DC2626',
    textColor: '#FFFFFF',
    imageUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    stockUnits: 4100,
    unitCostClp: 4100,
    inStock: true,
    description: 'Rojo intenso mate inspirado en los envases de cinta Type I de laboratorio analógico.',
    finishLabel: 'Sólido Carmesí'
  },
  {
    id: 'c0-tint-cobalt',
    sku: 'C0-BLU-06',
    name: 'Azul Cobalto Neón',
    type: 'TINTED_TRANSPARENT' as const,
    bgHex: '#1D4ED8',
    textColor: '#DBEAFE',
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    stockUnits: 2900,
    unitCostClp: 4380,
    inStock: true,
    description: 'Carcasa translúcida azul eléctrica profunda con reflejo cobalto a contra-luz.',
    finishLabel: 'Translúcido Neón'
  },
  {
    id: 'c0-pure-white',
    sku: 'C0-WHT-07',
    name: 'Blanco Puro Estudio',
    type: 'SOLID_COLOR' as const,
    bgHex: '#F9FAFB',
    textColor: '#111827',
    imageUrl: 'https://images.unsplash.com/photo-1487180144351-b8472da7d491?auto=format&fit=crop&w=600&q=80',
    stockUnits: 3800,
    unitCostClp: 4100,
    inStock: true,
    description: 'Blanco mate inmaculado de alta opacidad, ideal como base neutra para serigrafía UV directa 4 colores.',
    finishLabel: 'Sólido Blanco Mate'
  },
  {
    id: 'c0-metallic-chrome',
    sku: 'C0-CRM-08',
    name: 'Cromo Plateado Galvanizado',
    type: 'METALLIC' as const,
    bgHex: '#94A3B8',
    textColor: '#0F172A',
    imageUrl: 'https://images.unsplash.com/photo-1520523839898-5071282543e2?auto=format&fit=crop&w=600&q=80',
    stockUnits: 1950,
    unitCostClp: 4620,
    inStock: true,
    description: 'Acabado metalizado electroplateado espejo reflectante grado audiófilo de edición de lujo.',
    finishLabel: 'Galvanizado Metal Espejo'
  },
  {
    id: 'c0-metallic-gold',
    sku: 'C0-GLD-09',
    name: 'Oro Master Vintage',
    type: 'METALLIC' as const,
    bgHex: '#D97706',
    textColor: '#FEF3C7',
    imageUrl: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=600&q=80',
    stockUnits: 1400,
    unitCostClp: 4620,
    inStock: true,
    description: 'Bañado dorado reflectante para lanzamientos conmemorativos, box sets y aniversarios.',
    finishLabel: 'Galvanizado Oro 24K'
  }
];

export function formatJCardLabel(jCardType: JCardStyleType): string {
  switch (jCardType) {
    case 'J_0_STANDARD':
      return '1 Panel (J-0)';
    case 'J_1_EXTENDED':
      return '2 Paneles (J+1)';
    case 'J_2_EXTENDED':
      return '3 Paneles (J+2)';
    case 'J_3_EXTENDED':
      return '4 Paneles (J+3)';
    case 'J_4_EXTENDED':
      return 'Folleto 5 Paneles (J+4)';
    case 'J_5_EXTENDED':
      return 'Acordeón 6 Paneles (J+5)';
    case 'NONE':
    default:
      return 'Sin Carátula';
  }
}

export function formatPrintMethodLabel(method: ShellPrintMethodType): string {
  switch (method) {
    case 'DIRECT_UV_LED_4COLOR':
      return 'Impresión UV Directa 4/4';
    case 'TAMPOGRAPHY_1COLOR':
      return 'Tampografía 1 Color';
    case 'TAMPOGRAPHY_2COLOR':
      return 'Tampografía 2 Colores';
    case 'PAPER_LABEL_DIE_CUT':
      return 'Etiqueta Adhesiva Papel';
    case 'NONE_BLANK':
    default:
      return 'Carcasa Lisa Sin Impresión';
  }
}

export function normalizePricingMatrix(raw?: Partial<IndexedPricingMatrix> | null): IndexedPricingMatrix {
  return {
    ...DEFAULT_INDEXED_PRICING,
    ...(raw || {}),
    usdToClpRate: raw?.usdToClpRate && raw.usdToClpRate > 0 ? raw.usdToClpRate : DEFAULT_INDEXED_PRICING.usdToClpRate,
    dimensionadoModoDefault:
      raw?.dimensionadoModoDefault === 'MANUAL' || raw?.dimensionadoModoDefault === 'AUTO'
        ? raw.dimensionadoModoDefault
        : DEFAULT_INDEXED_PRICING.dimensionadoModoDefault
  };
}

/**
 * Función principal que calcula la cotización exacta del pedido en CLP (y su equivalente USD)
 * siguiendo la estructura oficial de la Plantilla de Costos Crono Cassette.
 */
export function calculateCassetteQuote(
  input: CassetteQuoteInput,
  rawPricingMatrix: IndexedPricingMatrix = DEFAULT_INDEXED_PRICING
): CassetteQuoteResult {
  const pricing = normalizePricingMatrix(rawPricingMatrix);
  const warnings: string[] = [];
  const advisories: string[] = [];
  const items: QuoteBreakdownItem[] = [];

  const rateClp = pricing.usdToClpRate || 960;
  const toUsd = (clp: number) => +(clp / rateClp).toFixed(2);

  // 1. Cantidad y Número de Cintas
  // Si la cantidad es 0 (inicio limpio del cotizador), devolver cotización en $0 CLP
  if (!input.quantity || input.quantity <= 0) {
    const sideAMinZ = Math.max(0, input.sideAMinutes || 0);
    const sideASecZ = Math.max(0, Math.min(59, input.sideASeconds || 0));
    const sideBMinZ = Math.max(0, input.sideBMinutes || 0);
    const sideBSecZ = Math.max(0, Math.min(59, input.sideBSeconds || 0));
    const sideATotZ = sideAMinZ * 60 + sideASecZ;
    const sideBTotZ = sideBMinZ * 60 + sideBSecZ;
    const longestZ = Math.max(sideATotZ, sideBTotZ);
    const rawCZ = Math.max(2, Math.ceil((longestZ / 60) * 2));
    const bracketZ =
      STANDARD_C_BRACKETS.find((b) => b >= rawCZ) || Math.min(110, Math.ceil(rawCZ / 5) * 5);
    return {
      sideATotalSeconds: sideATotZ,
      sideBTotalSeconds: sideBTotZ,
      longestSideSeconds: longestZ,
      calculatedCLength: rawCZ,
      bracketedCLength: bracketZ,
      durationDifferenceSeconds: Math.abs(sideATotZ - sideBTotZ),
      deadAirSide: 'BALANCED',
      warnings: [],
      advisories: ['Selecciona una cantidad desde 30 copias para calcular tu cotización.'],
      costStructure: {
        assemblyMode: input.assemblyMode || pricing.dimensionadoModoDefault || 'AUTO',
        cassetteBaseUnitClp: 0,
        cassetteBaseTotalClp: 0,
        tallerInternalTotalClp: 0,
        imprentaCassetteTotalClp: 0,
        imprentaCaratulasTotalClp: 0,
        selladoExtrasTotalClp: 0,
        productionSubtotalClp: 0,
        netProductionCostClp: 0,
        utilityPct: pricing.utilidadMayorIgual50Pct,
        utilityAmountClp: 0,
        preMasteringClp: 0,
        manualModeWorkshopTotalClp: 0
      },
      quantity: 0,
      unitPriceClp: 0,
      subtotalClp: 0,
      estimatedShippingClp: 0,
      estimatedTaxClp: 0,
      totalAmountClp: 0,
      depositAmountClp: 0,
      balanceDueAmountClp: 0,
      unitPriceUsd: 0,
      subtotalUsd: 0,
      setupFeesUsd: 0,
      estimatedShippingUsd: 0,
      estimatedTaxUsd: 0,
      totalAmountUsd: 0,
      depositAmountUsd: 0,
      balanceDueAmountUsd: 0,
      usdToClpRate: rateClp,
      items: [],
      turnaroundDays: 0,
      estimatedCompletionWeeks: 'Selecciona desde 30 copias'
    };
  }

  const minQty = 30;
  const quantity = Math.max(minQty, Math.floor(input.quantity));
  const tapeMultiplier = Math.max(1, input.numberOfTapes || 1);
  if (quantity < 50) {
    warnings.push(
      `Tirada corta (${quantity} uds): los costos fijos de Tapematic e imprenta se reparten entre menos copias.`
    );
  }

  // 2. Duración y Longitud de Cinta C-Length
  const sideAMin = Math.max(0, input.sideAMinutes || 0);
  const sideASec = Math.max(0, Math.min(59, input.sideASeconds || 0));
  const sideBMin = Math.max(0, input.sideBMinutes || 0);
  const sideBSec = Math.max(0, Math.min(59, input.sideBSeconds || 0));

  const sideATotalSeconds = sideAMin * 60 + sideASec;
  const sideBTotalSeconds = sideBMin * 60 + sideBSec;
  const longestSideSeconds = Math.max(sideATotalSeconds, sideBTotalSeconds);
  const longestSideMinutes = longestSideSeconds / 60;

  const rawCLength = Math.ceil(longestSideMinutes * 2);
  const calculatedCLength = Math.max(2, rawCLength);
  const bracketedCLength =
    STANDARD_C_BRACKETS.find(b => b >= calculatedCLength) ||
    Math.min(110, Math.ceil(calculatedCLength / 5) * 5);

  const durationDiff = Math.abs(sideATotalSeconds - sideBTotalSeconds);
  let deadAirSide: 'A' | 'B' | 'BALANCED' = 'BALANCED';

  if (sideATotalSeconds > sideBTotalSeconds && durationDiff > 15) {
    deadAirSide = 'B';
  } else if (sideBTotalSeconds > sideATotalSeconds && durationDiff > 15) {
    deadAirSide = 'A';
  }

  if (durationDiff >= 180) {
    warnings.push(
      `Diferencia notable de duración: El Lado ${deadAirSide} tendrá ${Math.floor(durationDiff / 60)}m ${durationDiff % 60}s de cinta en silencio al final. Te sugerimos reordenar los temas.`
    );
  } else if (durationDiff >= 60) {
    advisories.push(
      `Aviso de tiempo: El Lado ${deadAirSide} tendrá ${Math.floor(durationDiff / 60)}m ${durationDiff % 60}s de cola de silencio.`
    );
  }

  // =========================================================================
  // BLOQUE 1: CASSETTE CRONO BASE (C-zero + Norelco + Cinta base C-60) + DELTAS
  // =========================================================================
  const tapeDeltaClp = Math.round(
    Math.max(-pricing.cassetteBaseClp * 0.4, (bracketedCLength - 60) * pricing.tapeMinuteCostClp)
  );
  const chromeDeltaClp = input.tapeFormulation === 'TYPE_II_CHROME_COBALT' ? pricing.chromeSurchargeClp : 0;

  let shellDeltaClp = pricing.shellSolidDeltaClp;
  let shellLabel = 'Color Sólido';
  switch (input.shellType) {
    case 'TINTED_TRANSPARENT':
      shellDeltaClp = pricing.shellTintedDeltaClp;
      shellLabel = 'Tintada Translúcida';
      break;
    case 'FULL_CLEAR':
      shellDeltaClp = pricing.shellClearDeltaClp;
      shellLabel = 'Cristalina Clear';
      break;
    case 'METALLIC':
      shellDeltaClp = pricing.shellMetallicDeltaClp;
      shellLabel = 'Metalizada Galvanizada';
      break;
  }

  const screwDeltaClp = input.mechanism === 'FIVE_SCREW_VINTAGE' ? pricing.fiveScrewDeltaClp : 0;
  if (input.mechanism === 'FIVE_SCREW_VINTAGE') {
    advisories.push('Mecanismo vintage de 5 tornillos metálicos seleccionado.');
  }
  if (input.tapeFormulation === 'TYPE_II_CHROME_COBALT') {
    advisories.push('Cinta Tipo II Cromo/Cobalto: calibración a 70μs para mínimo ruido de fondo.');
  }

  let norelcoDeltaClp = 0;
  let caseDesc = 'Caja Norelco Cristalina';
  switch (input.packagingCase) {
    case 'NORELCO_CLEAR_BLACK':
      norelcoDeltaClp = pricing.norelcoBlackDeltaClp;
      caseDesc = 'Caja Norelco Cristal/Negro';
      break;
    case 'NORELCO_ALL_BLACK':
      norelcoDeltaClp = pricing.norelcoBlackDeltaClp;
      caseDesc = 'Caja Norelco Negro Sólido';
      break;
    case 'NORELCO_FLUORESCENT':
      norelcoDeltaClp = pricing.norelcoFluoDeltaClp;
      caseDesc = 'Caja Norelco Neón Fluorescente';
      break;
    case 'CARDBOARD_O_CARD_ONLY':
      caseDesc = 'Sin caja plástica (O-Card cartón)';
      break;
    case 'NONE_BULK':
      caseDesc = 'Entrega a granel sin caja';
      break;
  }

  const cassetteBaseUnitClp = Math.max(
    1000,
    Math.round(
      (pricing.cassetteBaseClp + tapeDeltaClp + chromeDeltaClp + shellDeltaClp + screwDeltaClp + norelcoDeltaClp) *
        tapeMultiplier
    )
  );
  const cassetteBaseTotalClp = cassetteBaseUnitClp * quantity;

  items.push({
    id: 'cassette-base',
    category: 'BASE_CASSETTE',
    name: `Cassette CRONO (C-${bracketedCLength} · ${shellLabel} · ${caseDesc})${tapeMultiplier > 1 ? ` × ${tapeMultiplier} cintas` : ''}`,
    unitCostClp: cassetteBaseUnitClp,
    totalCostClp: cassetteBaseTotalClp,
    unitCostUsd: toUsd(cassetteBaseUnitClp),
    totalCostUsd: toUsd(cassetteBaseTotalClp),
    description: `Kit base C-0 + cinta magnética C-${bracketedCLength} + estuche exterior.`
  });

  // =========================================================================
  // BLOQUE 2: PROCESOS INTERNOS TALLER CRONO (Horas Hombre & Maquinaria)
  // =========================================================================
  const assemblyMode: DimensionadoModeType = input.assemblyMode || pricing.dimensionadoModoDefault || 'AUTO';
  const assemblyCostClp = assemblyMode === 'MANUAL' ? pricing.dimensionadoManualClp : pricing.dimensionadoAutoClp;
  const isAudioDuplication = input.audioSourceType !== 'BLANK_TAPE';

  const gestionClp = pricing.gestionComercialClp;
  const masterClp = isAudioDuplication ? pricing.procesoMasterClp : 0;
  const testSonyClp = isAudioDuplication ? pricing.cassetteTestSonyClp : 0;
  const dupEnsambleClp = isAudioDuplication ? pricing.duplicacionEnsambleClp : 0;
  const depreciacionClp = pricing.depreciacionMaquinasClp;
  const otroTallerClp = pricing.otroTallerClp;

  const tallerInternalTotalClp =
    gestionClp +
    assemblyCostClp +
    masterClp +
    testSonyClp +
    dupEnsambleClp +
    depreciacionClp +
    otroTallerClp;

  const manualModeWorkshopTotalClp =
    gestionClp +
    pricing.dimensionadoManualClp +
    masterClp +
    testSonyClp +
    dupEnsambleClp +
    depreciacionClp +
    otroTallerClp;

  items.push({
    id: 'taller-gestion',
    category: 'TALLER_INTERNO',
    name: 'Proceso Gestión Comercial (1 hr)',
    unitCostClp: Math.round(gestionClp / quantity),
    totalCostClp: gestionClp,
    unitCostUsd: toUsd(gestionClp / quantity),
    totalCostUsd: toUsd(gestionClp),
    description: 'Atención técnica, apertura de orden de producción y trazabilidad.'
  });

  items.push({
    id: 'taller-dimensionado',
    category: 'TALLER_INTERNO',
    name:
      assemblyMode === 'MANUAL'
        ? 'Dimensionado y Ensamble C-0 (1 hr — Proceso Manual)'
        : 'Dimensionado y Ensamble Máquina CRONO (1 hr — Automático)',
    unitCostClp: Math.round(assemblyCostClp / quantity),
    totalCostClp: assemblyCostClp,
    unitCostUsd: toUsd(assemblyCostClp / quantity),
    totalCostUsd: toUsd(assemblyCostClp),
    description: 'Corte exacto de pancake y ensamblado de bobina en carcasa C-0.'
  });

  if (isAudioDuplication) {
    items.push({
      id: 'taller-master-test',
      category: 'TALLER_INTERNO',
      name: 'Proceso Master (1 hr) + Cassette Test Pressing',
      unitCostClp: Math.round(masterClp / quantity),
      totalCostClp: masterClp,
      unitCostUsd: toUsd(masterClp / quantity),
      totalCostUsd: toUsd(masterClp),
      description: 'Ajuste de niveles analógicos y verificación inicial en pletina de referencia.'
    });
    items.push({
      id: 'taller-sony-ccp',
      category: 'TALLER_INTERNO',
      name: 'Cassette Test — Master y Copia (Sony CCP)',
      unitCostClp: Math.round(testSonyClp / quantity),
      totalCostClp: testSonyClp,
      unitCostUsd: toUsd(testSonyClp / quantity),
      totalCostUsd: toUsd(testSonyClp),
      description: 'Copia testigo de comprobación física de fase y acimut en unidad Sony CCP.'
    });
    items.push({
      id: 'taller-duplicacion',
      category: 'TALLER_INTERNO',
      name: 'Proceso Duplicación y Ensamble (1 hr)',
      unitCostClp: Math.round(dupEnsambleClp / quantity),
      totalCostClp: dupEnsambleClp,
      unitCostUsd: toUsd(dupEnsambleClp / quantity),
      totalCostUsd: toUsd(dupEnsambleClp),
      description: 'Copiado de cinta en bancos de duplicación y cerrado final de cuerpos.'
    });
  }

  items.push({
    id: 'taller-depreciacion',
    category: 'TALLER_INTERNO',
    name: 'Depreciación Máquinas de Planta',
    unitCostClp: Math.round((depreciacionClp + otroTallerClp) / quantity),
    totalCostClp: depreciacionClp + otroTallerClp,
    unitCostUsd: toUsd((depreciacionClp + otroTallerClp) / quantity),
    totalCostUsd: toUsd(depreciacionClp + otroTallerClp),
    description: 'Reserva operativa para mantención de cabezales, rodillos y motores de duplicación.'
  });

  // =========================================================================
  // BLOQUE 3: PROVEEDOR IMPRENTA (Cassette UV/Tampo, Extras & Carátulas)
  // =========================================================================
  let imprentaCassetteTotalClp = 0;

  let printUnitClp = 0;
  if (input.printMethod === 'DIRECT_UV_LED_4COLOR') printUnitClp = pricing.imprentaUvCassetteUnitClp;
  else if (input.printMethod === 'TAMPOGRAPHY_1COLOR') printUnitClp = pricing.imprentaTampo1UnitClp;
  else if (input.printMethod === 'TAMPOGRAPHY_2COLOR') printUnitClp = pricing.imprentaTampo2UnitClp;
  else if (input.printMethod === 'PAPER_LABEL_DIE_CUT') printUnitClp = pricing.adhesivoCassetteUnitClp;

  if (input.printMethod !== 'NONE_BLANK' && printUnitClp > 0) {
    const printTotal = Math.round(printUnitClp * quantity * tapeMultiplier);
    imprentaCassetteTotalClp += printTotal;
    items.push({
      id: 'imprenta1-cassette',
      category: 'IMPRENTA_CASSETTE',
      name: `Imprenta: ${formatPrintMethodLabel(input.printMethod)}`,
      unitCostClp: Math.round(printUnitClp * tapeMultiplier),
      totalCostClp: printTotal,
      unitCostUsd: toUsd(printUnitClp * tapeMultiplier),
      totalCostUsd: toUsd(printTotal),
      description: 'Servicio externalizado de impresión directa o etiquetado sobre carcasa (Lados A y B).'
    });
  }

  if (input.includeOCardSlipcase || input.packagingCase === 'CARDBOARD_O_CARD_ONLY') {
    const oCardTotal = pricing.fajaCajaCartonUnitClp * quantity;
    imprentaCassetteTotalClp += oCardTotal;
    items.push({
      id: 'imprenta1-faja-ocard',
      category: 'IMPRENTA_CASSETTE',
      name: 'Imprenta: Faja / Caja Cartón O-Card 350g',
      unitCostClp: pricing.fajaCajaCartonUnitClp,
      totalCostClp: oCardTotal,
      unitCostUsd: toUsd(pricing.fajaCajaCartonUnitClp),
      totalCostUsd: toUsd(oCardTotal),
      description: 'Funda o estuche troquelado en cartulina couché/maule 350g.'
    });
  }

  if (input.includeObiStrip) {
    const obiUnit = Math.round(pricing.fajaCajaCartonUnitClp * 0.6);
    const obiTotal = obiUnit * quantity;
    imprentaCassetteTotalClp += obiTotal;
    items.push({
      id: 'imprenta1-obi',
      category: 'IMPRENTA_CASSETTE',
      name: 'Imprenta: Faja Obi Vertical Estilo Japonés',
      unitCostClp: obiUnit,
      totalCostClp: obiTotal,
      unitCostUsd: toUsd(obiUnit),
      totalCostUsd: toUsd(obiTotal),
      description: 'Tira envolvente lateral impresa en papel couché 200g.'
    });
  }

  if (input.includeDownloadCards) {
    const cuponTotal = pricing.cuponDescargaUnitClp * quantity;
    imprentaCassetteTotalClp += cuponTotal;
    items.push({
      id: 'imprenta1-cupon',
      category: 'IMPRENTA_CASSETTE',
      name: 'Imprenta: Cupón / Tarjeta de Descarga Digital',
      unitCostClp: pricing.cuponDescargaUnitClp,
      totalCostClp: cuponTotal,
      unitCostUsd: toUsd(pricing.cuponDescargaUnitClp),
      totalCostUsd: toUsd(cuponTotal),
      description: 'Tarjetas individuales numeradas para descarga digital Bandcamp / Streaming.'
    });
  }

  if (input.includeBarcodeStickers) {
    const bcTotal = pricing.barcodeStickerUnitClp * quantity;
    imprentaCassetteTotalClp += bcTotal;
    items.push({
      id: 'imprenta1-barcode',
      category: 'IMPRENTA_CASSETTE',
      name: 'Imprenta: Stickers Código de Barras EAN-13',
      unitCostClp: pricing.barcodeStickerUnitClp,
      totalCostClp: bcTotal,
      unitCostUsd: toUsd(pricing.barcodeStickerUnitClp),
      totalCostUsd: toUsd(bcTotal),
      description: 'Autoadhesivos de código de barras aplicados sobre el retractilado.'
    });
  }

  if (pricing.otroImprenta1LotClp > 0) {
    imprentaCassetteTotalClp += pricing.otroImprenta1LotClp;
    items.push({
      id: 'imprenta1-otro',
      category: 'IMPRENTA_CASSETTE',
      name: 'Imprenta: Adicional Impresión Lote',
      unitCostClp: Math.round(pricing.otroImprenta1LotClp / quantity),
      totalCostClp: pricing.otroImprenta1LotClp,
      unitCostUsd: toUsd(pricing.otroImprenta1LotClp / quantity),
      totalCostUsd: toUsd(pricing.otroImprenta1LotClp),
      description: 'Cargo fijo adicional configurado para proveedor Imprenta.'
    });
  }

  // =========================================================================
  // BLOQUE 3B: CARÁTULAS J-CARD & TRASLADO (MISMO PROVEEDOR IMPRENTA)
  // =========================================================================
  let imprentaCaratulasTotalClp = 0;

  let caratulaUnitClp = 0;
  switch (input.jCardType) {
    case 'J_0_STANDARD':
      caratulaUnitClp = pricing.caratulaPanel1UnitClp;
      break;
    case 'J_1_EXTENDED':
      caratulaUnitClp = pricing.caratulaPanel2UnitClp;
      break;
    case 'J_2_EXTENDED':
      caratulaUnitClp = pricing.caratulaPanel3UnitClp;
      break;
    case 'J_3_EXTENDED':
    case 'J_4_EXTENDED':
    case 'J_5_EXTENDED':
      caratulaUnitClp = pricing.caratulaPanel4PlusUnitClp;
      break;
    default:
      caratulaUnitClp = 0;
  }

  if (input.jCardType !== 'NONE' && caratulaUnitClp > 0) {
    // Opción A: arranque fijo único de imprenta por orden (sin saltos artificiales entre tramos)
    const caratulaSetupClp = Math.max(0, Math.round(pricing.caratulaSetup50a75Clp || 0));

    const caratulaPrintTotal = caratulaUnitClp * quantity + caratulaSetupClp;
    imprentaCaratulasTotalClp += caratulaPrintTotal;

    items.push({
      id: 'imprenta2-caratulas',
      category: 'IMPRENTA_CARATULAS',
      name: `Imprenta: Carátula J-Card (${formatJCardLabel(input.jCardType)})`,
      unitCostClp: Math.round(caratulaPrintTotal / quantity),
      totalCostClp: caratulaPrintTotal,
      unitCostUsd: toUsd(caratulaPrintTotal / quantity),
      totalCostUsd: toUsd(caratulaPrintTotal),
      description:
        caratulaSetupClp > 0
          ? `Impresión 4/4 con trazado (${quantity} uds × $${caratulaUnitClp.toLocaleString('es-CL')}) + arranque fijo imprenta ($${caratulaSetupClp.toLocaleString('es-CL')} CLP).`
          : `Impresión 4/4 doble faz con trazado y plegado profesional (${quantity} uds × $${caratulaUnitClp.toLocaleString('es-CL')} CLP).`
    });
  }

  const usesExternalPrint = input.jCardType !== 'NONE' || input.printMethod !== 'NONE_BLANK';
  if (usesExternalPrint && pricing.trasladoImprentaClp > 0) {
    imprentaCaratulasTotalClp += pricing.trasladoImprentaClp;
    items.push({
      id: 'imprenta2-traslado',
      category: 'IMPRENTA_CARATULAS',
      name: 'Traslado Imprenta (Retiro / Despacho de Insumos)',
      unitCostClp: Math.round(pricing.trasladoImprentaClp / quantity),
      totalCostClp: pricing.trasladoImprentaClp,
      unitCostUsd: toUsd(pricing.trasladoImprentaClp / quantity),
      totalCostUsd: toUsd(pricing.trasladoImprentaClp),
      description: 'Movilización de piezas impresas entre proveedores externos y taller Crono.'
    });
  }

  // =========================================================================
  // BLOQUE 5: SELLADO & TERMINACIÓN
  // =========================================================================
  let selladoExtrasTotalClp = 0;

  if (input.polyShrinkwrapped && input.packagingCase !== 'NONE_BULK') {
    const selladoTotal = Math.round(pricing.selladoUnitClp * quantity * tapeMultiplier);
    selladoExtrasTotalClp += selladoTotal;
    items.push({
      id: 'terminacion-sellado',
      category: 'SELLADO_EXTRAS',
      name: 'Sellado Celofán de Fábrica (Retractilado Retail)',
      unitCostClp: Math.round(pricing.selladoUnitClp * tapeMultiplier),
      totalCostClp: selladoTotal,
      unitCostUsd: toUsd(pricing.selladoUnitClp * tapeMultiplier),
      totalCostUsd: toUsd(selladoTotal),
      description: 'Sellado térmico en celofán con tira abre-fácil.'
    });
  }

  if (pricing.otroFinalClp > 0) {
    selladoExtrasTotalClp += pricing.otroFinalClp;
    items.push({
      id: 'terminacion-otro',
      category: 'SELLADO_EXTRAS',
      name: 'Adicional de Terminación / Empaque',
      unitCostClp: Math.round(pricing.otroFinalClp / quantity),
      totalCostClp: pricing.otroFinalClp,
      unitCostUsd: toUsd(pricing.otroFinalClp / quantity),
      totalCostUsd: toUsd(pricing.otroFinalClp),
      description: 'Cargo adicional configurado de cierre y empaque.'
    });
  }

  // =========================================================================
  // BLOQUE 6: SUBTOTAL PRODUCCIÓN + UTILIDAD CRONO + PRE-MASTERING + IVA + ENVÍO
  // =========================================================================
  const productionSubtotalClp =
    tallerInternalTotalClp +
    imprentaCassetteTotalClp +
    imprentaCaratulasTotalClp +
    selladoExtrasTotalClp;

  const netProductionCostClp = cassetteBaseTotalClp + productionSubtotalClp;
  const utilityPct = quantity < 50 ? pricing.utilidadMenor50Pct : pricing.utilidadMayorIgual50Pct;
  const utilityAmountClp = Math.round(netProductionCostClp * (utilityPct / 100));

  items.push({
    id: 'utilidad-crono',
    category: 'UTILIDAD_IMPUESTOS',
    name: `Utilidad CRONO (${utilityPct}% · ${quantity < 50 ? 'Tirada < 50 uds' : 'Tirada ≥ 50 uds'})`,
    unitCostClp: Math.round(utilityAmountClp / quantity),
    totalCostClp: utilityAmountClp,
    unitCostUsd: toUsd(utilityAmountClp / quantity),
    totalCostUsd: toUsd(utilityAmountClp),
    description: 'Margen operativo Crono Cassette aplicado sobre costo neto de producción.'
  });

  const preMasteringClp = input.analogPreMastering ? pricing.analogPreMasteringClp : 0;
  if (input.analogPreMastering && preMasteringClp > 0) {
    items.push({
      id: 'analog-pre-mastering',
      category: 'UTILIDAD_IMPUESTOS',
      name: 'Pre-Mastering Analógico de Audio & Calibración de Sesgo',
      unitCostClp: Math.round(preMasteringClp / quantity),
      totalCostClp: preMasteringClp,
      unitCostUsd: toUsd(preMasteringClp / quantity),
      totalCostUsd: toUsd(preMasteringClp),
      description: 'Optimización dinámica, compensación de alta frecuencia y alineación azimutal para cinta.'
    });
  }

  items.push({
    id: 'pdf-preflight',
    category: 'UTILIDAD_IMPUESTOS',
    name: 'Revisión Técnica de Arte (300 DPI / CMYK / Sangrado 3mm)',
    unitCostClp: 0,
    totalCostClp: 0,
    unitCostUsd: 0,
    totalCostUsd: 0,
    description: 'Comprobación de geometrías de corte y perfil de color incluida sin costo.'
  });

  const subtotalClp = netProductionCostClp + utilityAmountClp + preMasteringClp;
  const estimatedTaxClp = Math.round(subtotalClp * ((pricing.ivaPct || 0) / 100));

  let estimatedShippingClp = 0;
  if (input.shippingCarrier === 'pickup' || input.shippingCarrier === 'SANTIAGO_WORKSHOP_PICKUP') {
    estimatedShippingClp = 0;
  } else if (input.shippingCarrier === 'chilexpress' || input.shippingCarrier === 'CHILEXPRESS_CHILE') {
    estimatedShippingClp = Math.round(5200 + quantity * 45);
  } else {
    estimatedShippingClp = Math.round(3900 + quantity * 35);
  }

  const totalAmountClp = subtotalClp + estimatedTaxClp + estimatedShippingClp;
  const unitPriceClp = Math.round(totalAmountClp / quantity);
  const depositAmountClp = Math.round(totalAmountClp / 2);
  const balanceDueAmountClp = totalAmountClp - depositAmountClp;

  const subtotalUsd = toUsd(subtotalClp);
  const setupFeesUsd = toUsd(preMasteringClp);
  const estimatedShippingUsd = toUsd(estimatedShippingClp);
  const estimatedTaxUsd = toUsd(estimatedTaxClp);
  const totalAmountUsd = toUsd(totalAmountClp);
  const unitPriceUsd = toUsd(unitPriceClp);
  const depositAmountUsd = toUsd(depositAmountClp);
  const balanceDueAmountUsd = +(totalAmountUsd - depositAmountUsd).toFixed(2);

  let turnaroundDays = 15;
  if (quantity > 500) turnaroundDays += 4;
  if (input.analogPreMastering) turnaroundDays += 2;
  if (input.rushProduction) turnaroundDays = 8;
  const estimatedCompletionWeeks = `${Math.ceil(turnaroundDays / 5)} a ${Math.ceil(turnaroundDays / 5) + 1} semanas hábiles`;

  return {
    sideATotalSeconds,
    sideBTotalSeconds,
    longestSideSeconds,
    calculatedCLength,
    bracketedCLength,
    durationDifferenceSeconds: durationDiff,
    deadAirSide,
    warnings,
    advisories,
    costStructure: {
      assemblyMode,
      cassetteBaseUnitClp,
      cassetteBaseTotalClp,
      tallerInternalTotalClp,
      imprentaCassetteTotalClp,
      imprentaCaratulasTotalClp,
      selladoExtrasTotalClp,
      productionSubtotalClp,
      netProductionCostClp,
      utilityPct,
      utilityAmountClp,
      preMasteringClp,
      manualModeWorkshopTotalClp
    },
    quantity,
    unitPriceClp,
    subtotalClp,
    estimatedShippingClp,
    estimatedTaxClp,
    totalAmountClp,
    depositAmountClp,
    balanceDueAmountClp,
    unitPriceUsd,
    subtotalUsd,
    setupFeesUsd,
    estimatedShippingUsd,
    estimatedTaxUsd,
    totalAmountUsd,
    depositAmountUsd,
    balanceDueAmountUsd,
    usdToClpRate: rateClp,
    items,
    turnaroundDays,
    estimatedCompletionWeeks
  };
}
