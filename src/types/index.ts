import {
  CassetteQuoteInput,
  CassetteQuoteResult,
  TapeFormulationType,
  ShellCategoryType,
  ShellMechanismType,
  LeaderTapeColorType,
  ShellPrintMethodType,
  JCardStyleType,
  NorelcoCaseStyleType,
  DimensionadoModeType
} from '../lib/pricingEngine';

export {
  type CassetteQuoteInput,
  type CassetteQuoteResult,
  type TapeFormulationType,
  type ShellCategoryType,
  type ShellMechanismType,
  type LeaderTapeColorType,
  type ShellPrintMethodType,
  type JCardStyleType,
  type NorelcoCaseStyleType,
  type DimensionadoModeType
};

export type UserRole = 'GUEST' | 'CLIENT' | 'ADMIN';

export type TaxDocPreference = 'BOLETA' | 'FACTURA';

export type TaxDocumentKind = 'BOLETA_39' | 'FACTURA_33';

export type TaxDocumentStage = 'DEPOSIT_50' | 'BALANCE_50' | 'TOTAL';

export interface TaxDocumentRecord {
  id: string;
  kind: TaxDocumentKind;
  stage: TaxDocumentStage;
  folio: string;
  amountClp: number;
  issuedAt: string;
  pdfUrl?: string;
  notes?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatar?: string;
  companyOrLabel?: string;
  phone?: string;
  rut?: string;
  giro?: string;
  addressLine1?: string;
  city?: string;
  postalCode?: string;
  taxDocPreference?: TaxDocPreference;
}

export type OrderStatus =
  | 'DRAFT'
  | 'ORDER_PLACED_DEPOSIT_OK'       // [01] Depósito recibido, archivos en cola
  | 'PREFLIGHT_QC'                  // [02] Revisión técnica de audio y gráfica
  | 'PROOF_SENT_TO_CLIENT'          // [03] Prueba digital enviada (esperando firma)
  | 'MASTERING_AND_TAPE_CUT'        // [04] Corte de pancake a longitud C-xx exacta
  | 'DUPLICATION_IN_PROGRESS'       // [05] Duplicación en tiempo real o alta velocidad
  | 'PRINT_SHOP'                    // [06] Imprenta: UV directo, tampografía, carátulas J-Card
  | 'ASSEMBLY_AND_PACKAGING'        // [07] Ensamblaje en cajas Norelco y sellado celofán
  | 'QA_PASSED_AWAITING_BALANCE'    // [08] Control de calidad aprobado (saldo 50% pendiente)
  | 'BALANCE_SETTLED'               // [09] 100% Pagado, etiqueta de envío lista
  | 'DISPATCHED'                    // [10] Despachado con número de seguimiento
  | 'CANCELLED';

export interface ProductionLogEntry {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  notes: string;
  operatorName: string;
  timestamp: string;
}

export interface AudioInspectionData {
  fileName: string;
  fileSize: number;
  durationSeconds: number;
  sampleRate: number;
  channels: number;
  bitDepth: number;
  format: string;
  waveformSamplePoints: number[];
}

export interface DigitalProofData {
  approved: boolean;
  approvedAt?: string;
  approvalHash?: string;
  reviewerName?: string;
  artworkSideAValid: boolean;
  artworkSideBValid: boolean;
  jCardBleedValid: boolean;
  colorSpaceCmyk: boolean;
  dpiResolution: number;
}

export interface UploadedAssetFile {
  name: string;
  size: number;
  type: string;
  url?: string;
  viewUrl?: string;
  storagePath?: string;
  driveFileId?: string;
  storageProvider?: 'FIREBASE_STORAGE' | 'GOOGLE_DRIVE' | 'EXTERNAL_LINK';
  uploadedAt: string;
  uploadedBy?: 'CLIENT' | 'OPERATOR';
  version?: number;
  operatorNotes?: string;
}

export interface ProjectAssetPackage {
  jCardFrontCover?: UploadedAssetFile;
  jCardInsideCover?: UploadedAssetFile;
  jCardArtwork?: UploadedAssetFile;
  shellPrintSideA?: UploadedAssetFile;
  shellPrintSideB?: UploadedAssetFile;
  otherNotesFile?: UploadedAssetFile;
  audioMasterSideA?: UploadedAssetFile;
  audioMasterSideB?: UploadedAssetFile;
  audioSideA?: UploadedAssetFile;
  audioSideB?: UploadedAssetFile;
  downloadCardsFile?: UploadedAssetFile;
  obiStripFile?: UploadedAssetFile;
  [key: string]: UploadedAssetFile | undefined;
}

export interface ShippingDetails {
  fullName: string;
  recipientName?: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  regionOrState?: string;
  postalCode: string;
  country: string;
  carrierMethod?: 'starken' | 'chilexpress' | 'pickup';
  courier?: string;
  pickupBranch?: string;
  rutOrTaxId?: string;
  [key: string]: string | undefined;
}

export interface BillingDetails {
  fullName: string;
  taxIdRUT: string;
  phone: string;
  addressLine1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface SavedQuote {
  id: string;
  quoteSerial: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  projectTitle: string;
  artistName: string;
  catalogNumber: string;
  config: CassetteQuoteInput;
  quote: CassetteQuoteResult;
  shellColorHex: string;
  shellColorName: string;
  assets: ProjectAssetPackage;
  audioSideA?: AudioInspectionData;
  audioSideB?: AudioInspectionData;
  shipping?: ShippingDetails;
  billing?: BillingDetails;
  productionNotes?: string;
  createdAt: string;
  updatedAt: string;
  status: 'DRAFT' | 'SAVED' | 'CONVERTED_TO_ORDER';
  convertedOrderId?: string;
}

export interface PreflightReviewData {
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED_NEEDS_CHANGES';
  reviewedBy?: string;
  reviewedAt?: string;
  audioValid: boolean;
  artworkValid: boolean;
  issues: string[];
  operatorNotes?: string;
  adminReplacedFiles?: boolean;
}

export interface CassetteOrder {
  id: string;
  orderNumber: string;
  quoteSerial?: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  projectTitle: string;
  artistName: string;
  catalogNumber: string;
  status: OrderStatus;
  priority: 'NORMAL' | 'HIGH' | 'RUSH';

  config: CassetteQuoteInput;
  quote: CassetteQuoteResult;
  shellColorHex: string;
  shellColorName: string;

  assets: ProjectAssetPackage;
  audioSideA?: AudioInspectionData;
  audioSideB?: AudioInspectionData;
  digitalProof: DigitalProofData;
  preflightReview: PreflightReviewData;

  shipping?: ShippingDetails;
  billing?: BillingDetails;

  depositPaid: boolean;
  depositPaidAt?: string;
  depositIntentId?: string;
  balancePaid: boolean;
  balancePaidAt?: string;
  balanceIntentId?: string;

  factoryNotes: string;
  qaPhotos: string[];
  trackingNumber?: string;
  carrierName?: string;
  createdAt: string;
  updatedAt: string;
  productionLogs: ProductionLogEntry[];
  stageAssignments?: OrderStageAssignment[];
  taxDocuments?: TaxDocumentRecord[];
}

/**
 * Matriz Completa de Costos Indexados — Plantilla Crono Cassette (CLP)
 * Modela exactamente las horas de taller interno, proveedor único Imprenta (UV/Cassette/Extras + Carátulas J-Card + traslados),
 * sellado y márgenes por volumen (<50 / >=50).
 */
export interface IndexedPricingMatrix {
  // 01. Cassette CRONO Base (C-60 estándar = $4.100 CLP) & Diferenciales
  cassetteBaseClp: number;
  tapeMinuteCostClp: number;
  chromeSurchargeClp: number;
  shellSolidDeltaClp: number;
  shellTintedDeltaClp: number;
  shellClearDeltaClp: number;
  shellMetallicDeltaClp: number;
  fiveScrewDeltaClp: number;

  // 02. Procesos Internos Taller CRONO (Horas Hombre & Maquinaria)
  gestionComercialClp: number;
  dimensionadoModoDefault: DimensionadoModeType;
  dimensionadoAutoClp: number;
  dimensionadoManualClp: number;
  procesoMasterClp: number;
  cassetteTestSonyClp: number;
  duplicacionEnsambleClp: number;
  depreciacionMaquinasClp: number;
  otroTallerClp: number;

  // 03. Proveedor Imprenta (Cassette UV/Tampo, Extras & Carátulas J-Card)
  imprentaUvCassetteUnitClp: number;
  imprentaTampo1UnitClp: number;
  imprentaTampo2UnitClp: number;
  adhesivoCassetteUnitClp: number;
  fajaCajaCartonUnitClp: number;
  cuponDescargaUnitClp: number;
  barcodeStickerUnitClp: number;
  otroImprenta1LotClp: number;

  // Carátulas J-Card & Traslado (misma imprenta)
  caratulaPanel1UnitClp: number;
  caratulaPanel2UnitClp: number;
  caratulaPanel3UnitClp: number;
  caratulaPanel4PlusUnitClp: number;
  caratulaSetup50a75Clp: number;
  caratulaSetup75a100Clp: number;
  trasladoImprentaClp: number;

  // 05. Estuches, Sellado, Utilidad CRONO (<50 / >=50), IVA & Tipo de Cambio
  norelcoBlackDeltaClp: number;
  norelcoFluoDeltaClp: number;
  selladoUnitClp: number;
  otroFinalClp: number;
  utilidadMenor50Pct: number;
  utilidadMayorIgual50Pct: number;
  analogPreMasteringClp: number;
  ivaPct: number;
  usdToClpRate: number;
}

export interface StoreRelease {
  id: string;
  title: string;
  artist: string;
  label: string;
  catalogNumber: string;
  year: number;
  genre: string;
  priceClp: number;
  priceUsd: number;
  stockUnits: number;
  isSoldOut: boolean;
  shellColorHex: string;
  shellColorName: string;
  tapeFormulation: TapeFormulationType;
  cLength: number;
  packagingDesc: string;
  description: string;
  coverImage?: string;
  tracksSideA: string[];
  tracksSideB: string[];
  isFeatured?: boolean;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  userId: string;
  buyerName: string;
  buyerEmail: string;
  shippingMethod: 'starken' | 'chilexpress' | 'pickup';
  shippingAddress?: string;
  totalClp: number;
  authCode?: string;
  items: Array<{
    releaseId: string;
    title: string;
    artist: string;
    catalogNumber: string;
    quantity: number;
    unitPriceClp: number;
  }>;
  createdAt: string;
}

export interface CartItem {
  release: StoreRelease;
  quantity: number;
}

export interface C0ShellItem {
  id: string;
  sku: string;
  name: string;
  type: ShellCategoryType;
  bgHex: string;
  textColor: string;
  imageUrl: string;
  stockUnits: number;
  unitCostClp: number;
  inStock: boolean;
  description: string;
  finishLabel: string;
}

export interface FactoryOperator {
  id: string;
  name: string;
  roleTitle: string;
  station: 'MASTERING' | 'PREFLIGHT_QC' | 'DUPLICATION' | 'PRINT_SHOP' | 'DISPATCH' | 'ADMIN_GENERAL';
  email: string;
  active?: boolean;
  avatar?: string;
}

export type ProductionStageKey =
  | 'GESTION_COMERCIAL'
  | 'PREFLIGHT_QC'
  | 'MASTERING_PANCAKE'
  | 'DIMENSIONADO_CORTE'
  | 'DUPLICACION_ENSAMBLE'
  | 'SUPERVISION_IMPRENTA'
  | 'SELLADO_EMPAQUE'
  | 'DESPACHO';

export interface StageCompensationRule {
  stageKey: ProductionStageKey;
  label: string;
  defaultOperatorId: string;
  fixedClp: number;
  perUnitClp: number;
  hourlyRateClp: number;
  estimatedHours: number;
  enabled: boolean;
}

export interface PartnerShare {
  operatorId: string;
  pct: number;
}

export interface CompensationConfig {
  stages: StageCompensationRule[];
  usePricingDepreciationForMachineFund: boolean;
  machineFundFixedClp: number;
  partnerShares: PartnerShare[];
}

export interface OrderStageAssignment {
  stageKey: ProductionStageKey;
  operatorId: string;
  operatorName: string;
  actualHours?: number;
  completed: boolean;
  notes?: string;
  updatedAt?: string;
}

