export type WebpayEnv = 'integration' | 'production';
export type WebpayStage = 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';

export const ALLOWED_ORIGINS = [
  'https://cronocassette.cl',
  'https://www.cronocassette.cl',
  'https://crono-web-2423c.web.app',
  'https://crono-web-2423c.firebaseapp.com',
  'http://localhost:3000',
  'http://localhost:5173'
] as const;

export const ALLOWED_TBK_HOSTS = new Set([
  'webpay3gint.transbank.cl',
  'webpay3g.transbank.cl'
]);

export function resolveWebpayEnv(rawEnv?: string): WebpayEnv {
  return rawEnv?.trim().toLowerCase() === 'production' ? 'production' : 'integration';
}

export function getWebpayBaseUrl(env: WebpayEnv): string {
  return env === 'production'
    ? 'https://webpay3g.transbank.cl'
    : 'https://webpay3gint.transbank.cl';
}

export function isAllowedOrigin(origin?: string | null): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return (ALLOWED_ORIGINS as readonly string[]).includes(parsed.origin);
  } catch {
    return false;
  }
}

export function resolveSafeReturnOrigin(
  candidateOrigin?: string | null,
  fallbackOrigin = 'https://cronocassette.cl'
): string {
  if (candidateOrigin && isAllowedOrigin(candidateOrigin)) {
    return new URL(candidateOrigin).origin;
  }
  return isAllowedOrigin(fallbackOrigin) ? new URL(fallbackOrigin).origin : 'https://cronocassette.cl';
}

export function isValidTbkRedirectUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_TBK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidDocId(id?: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function isValidTbkToken(token?: unknown): token is string {
  return typeof token === 'string' && /^[a-zA-Z0-9_-]{10,128}$/.test(token);
}

/**
 * Transbank exige buy_order de máximo 26 caracteres alfanuméricos / guiones.
 */
export function buildBuyOrder(stage: WebpayStage, refCode: string, timestampMs = Date.now()): string {
  const prefix = stage === 'DEPOSIT_50' ? 'ANT' : stage === 'BALANCE_50' ? 'SAL' : 'TND';
  const cleanRef = refCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-8) || 'CRONO';
  const suffix = String(timestampMs).slice(-6);
  return `${prefix}-${cleanRef}-${suffix}`.slice(0, 26);
}

/**
 * Transbank exige session_id de máximo 61 caracteres.
 */
export function buildSessionId(uid: string, timestampMs = Date.now()): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'anon';
  return `ses-${cleanUid}-${timestampMs}`.slice(0, 61);
}

export function mapPaymentTypeCode(code?: string): string {
  switch (code) {
    case 'VD':
      return 'Redcompra Débito';
    case 'VN':
      return 'Tarjeta de Crédito (Contado)';
    case 'VC':
      return 'Tarjeta de Crédito (Cuotas)';
    case 'SI':
      return 'Crédito 3 cuotas sin interés';
    case 'S2':
      return 'Crédito 2 cuotas sin interés';
    case 'NC':
      return 'Crédito N cuotas sin interés';
    case 'VP':
      return 'Venta Prepago';
    default:
      return 'Webpay Plus';
  }
}

export function computeAuthoritativeStoreTotalClp(
  requestedItems: Array<{ releaseId: string; quantity: number }>,
  releasePricesById: Map<string, { priceClp: number; stockUnits: number; title: string }>
): { totalClp: number; error: string | null } {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { totalClp: 0, error: 'El carrito está vacío.' };
  }
  if (requestedItems.length > 50) {
    return { totalClp: 0, error: 'Demasiados ítems en una sola compra.' };
  }

  let total = 0;
  const seen = new Set<string>();
  for (const item of requestedItems) {
    if (!isValidDocId(item.releaseId)) {
      return { totalClp: 0, error: 'Identificador de producto inválido.' };
    }
    if (seen.has(item.releaseId)) {
      return { totalClp: 0, error: 'Hay un producto duplicado en la solicitud.' };
    }
    seen.add(item.releaseId);
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 100) {
      return { totalClp: 0, error: 'Cantidad inválida en el carrito.' };
    }
    const release = releasePricesById.get(item.releaseId);
    if (!release) {
      return { totalClp: 0, error: 'Uno de los productos ya no está disponible.' };
    }
    if (release.stockUnits < qty) {
      return { totalClp: 0, error: `Stock insuficiente para "${release.title}".` };
    }
    total += Math.round(release.priceClp) * qty;
  }

  if (total <= 0) {
    return { totalClp: 0, error: 'El monto total calculado debe ser mayor a $0 CLP.' };
  }
  return { totalClp: total, error: null };
}

export function buildReturnRedirectUrl(
  returnOrigin: string,
  params: Record<string, string | undefined>
): string {
  const safeBase = resolveSafeReturnOrigin(returnOrigin);
  const url = new URL('/', safeBase);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}
