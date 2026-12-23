import type {
  TaxDocumentKind,
  TaxDocumentRecord,
  TaxDocumentStage,
  UserProfile
} from '../types';
import { formatRutChileno, validateRutChileno } from '../services/transbankWebpay';

export const MAX_TAX_DOCUMENTS_PER_ORDER = 10;

export function sanitizeHttpsUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function formatTaxDocKindLabel(kind: TaxDocumentKind): string {
  return kind === 'FACTURA_33' ? 'Factura DTE 33' : 'Boleta DTE 39';
}

export function formatTaxDocStageLabel(stage: TaxDocumentStage): string {
  if (stage === 'DEPOSIT_50') return 'Anticipo 50%';
  if (stage === 'BALANCE_50') return 'Saldo 50%';
  return 'Total 100%';
}

export function getSuggestedAmountForStage(
  stage: TaxDocumentStage,
  quote: { totalAmountClp?: number; depositAmountClp?: number; balanceDueAmountClp?: number }
): number {
  if (stage === 'DEPOSIT_50') return Math.round(quote.depositAmountClp || 0);
  if (stage === 'BALANCE_50') return Math.round(quote.balanceDueAmountClp || 0);
  return Math.round(quote.totalAmountClp || 0);
}

export interface TaxDocumentDraft {
  kind: TaxDocumentKind;
  stage: TaxDocumentStage;
  folio: string;
  amountClp: string | number;
  issuedAt: string;
  pdfUrl?: string;
  notes?: string;
}

export function validateTaxDocumentDraft(draft: TaxDocumentDraft): string | null {
  const folio = (draft.folio || '').trim();
  if (!folio) return 'Ingresa el número de folio SII.';
  if (folio.length > 40) return 'El folio no puede superar 40 caracteres.';

  const amountNum = typeof draft.amountClp === 'number' ? draft.amountClp : Number(draft.amountClp);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    return 'Ingresa un monto válido en CLP mayor a $0.';
  }

  if (!draft.issuedAt || Number.isNaN(Date.parse(draft.issuedAt))) {
    return 'Selecciona una fecha de emisión válida.';
  }

  if (draft.pdfUrl && draft.pdfUrl.trim() !== '' && !sanitizeHttpsUrl(draft.pdfUrl)) {
    return 'El enlace del PDF debe comenzar con https:// (ej. Google Drive o SII).';
  }

  if (draft.notes && draft.notes.trim().length > 240) {
    return 'La nota no puede superar 240 caracteres.';
  }

  return null;
}

export function sanitizeTaxDocuments(docs: TaxDocumentRecord[]): TaxDocumentRecord[] {
  return docs
    .slice(0, MAX_TAX_DOCUMENTS_PER_ORDER)
    .map((doc): TaxDocumentRecord => {
      const safeUrl = sanitizeHttpsUrl(doc.pdfUrl);
      const cleanNotes = doc.notes?.trim().slice(0, 240);
      const kind: TaxDocumentKind = doc.kind === 'FACTURA_33' ? 'FACTURA_33' : 'BOLETA_39';
      const stage: TaxDocumentStage =
        doc.stage === 'BALANCE_50' || doc.stage === 'TOTAL' ? doc.stage : 'DEPOSIT_50';
      return {
        id: (doc.id || `tax-${Date.now()}`).slice(0, 80),
        kind,
        stage,
        folio: (doc.folio || '').trim().slice(0, 40),
        amountClp: Math.max(0, Math.round(Number(doc.amountClp) || 0)),
        issuedAt: doc.issuedAt || new Date().toISOString().slice(0, 10),
        ...(safeUrl ? { pdfUrl: safeUrl } : {}),
        ...(cleanNotes ? { notes: cleanNotes } : {})
      };
    })
    .filter((doc) => doc.folio.length > 0 && doc.amountClp > 0);
}

export function isProfileBillingComplete(user?: Partial<UserProfile> | null): boolean {
  if (!user) return false;
  return Boolean(
    user.name?.trim() &&
      user.phone?.trim() &&
      user.addressLine1?.trim() &&
      user.city?.trim() &&
      user.rut?.trim()
  );
}

export function normalizeUserProfilePatch(raw: {
  name: string;
  companyOrLabel?: string;
  phone?: string;
  rut?: string;
  giro?: string;
  addressLine1?: string;
  city?: string;
  postalCode?: string;
  taxDocPreference?: 'BOLETA' | 'FACTURA';
}): { patch: Partial<UserProfile>; error: string | null } {
  const name = raw.name.trim();
  if (!name) return { patch: {}, error: 'El nombre o razón social es obligatorio.' };
  if (name.length > 120) return { patch: {}, error: 'El nombre no puede superar 120 caracteres.' };

  const rawRut = (raw.rut || '').trim();
  let formattedRut = '';
  if (rawRut) {
    if (!validateRutChileno(rawRut)) {
      return { patch: {}, error: 'El RUT ingresado no es válido (revisa el dígito verificador).' };
    }
    formattedRut = formatRutChileno(rawRut);
  }

  const taxDocPreference = raw.taxDocPreference === 'FACTURA' ? 'FACTURA' : 'BOLETA';
  const giro = (raw.giro || '').trim().slice(0, 140);
  if (taxDocPreference === 'FACTURA' && (!formattedRut || !giro)) {
    return {
      patch: {},
      error: 'Para Factura (DTE 33) indica un RUT válido y el giro comercial.'
    };
  }

  return {
    error: null,
    patch: {
      name,
      companyOrLabel: (raw.companyOrLabel || '').trim().slice(0, 140),
      phone: (raw.phone || '').trim().slice(0, 40),
      rut: formattedRut,
      giro,
      addressLine1: (raw.addressLine1 || '').trim().slice(0, 200),
      city: (raw.city || '').trim().slice(0, 80),
      postalCode: (raw.postalCode || '').trim().slice(0, 20),
      taxDocPreference
    }
  };
}
