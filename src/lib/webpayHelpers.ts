import type { WebpayVoucherData } from '../services/transbankWebpay';

export type WebpayReturnOutcome = 'ok' | 'rejected' | 'aborted' | 'timeout' | 'error';

export interface WebpayHealthStatus {
  ok: boolean;
  env: 'integration' | 'production';
  configured: boolean;
}

export interface WebpayReturnParams {
  outcome: WebpayReturnOutcome;
  token?: string;
  orderNumber?: string;
  stage?: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';
}

export interface WebpayStatusResponse {
  token: string;
  status: 'PENDING' | 'AUTHORIZED' | 'REJECTED' | 'ABORTED';
  env: 'integration' | 'production';
  stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';
  orderId: string;
  orderNumber: string;
  projectTitle: string;
  artistName: string;
  voucher: {
    responseCode: number;
    authorizationCode: string;
    buyOrder: string;
    amountClp: number;
    sharesNumber: number;
    sharesAmount?: number;
    paymentTypeCode: string;
    paymentMethodName: string;
    cardLast4Digits: string;
    transactionDate: string;
    commerceCode: string;
    env: 'integration' | 'production';
    vci: string;
  } | null;
}

const ALLOWED_TBK_HOSTS = new Set([
  'webpay3gint.transbank.cl',
  'webpay3g.transbank.cl'
]);

export function getWebpayApiBase(): string {
  const configured = (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_WEBPAY_API_BASE;
  if (!configured) return '';
  return configured.trim().replace(/\/+$/, '');
}

export function isValidWebpayRedirectUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_TBK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function parseWebpayReturnParams(search: string): WebpayReturnParams | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const rawOutcome = params.get('webpay');
  if (
    rawOutcome !== 'ok' &&
    rawOutcome !== 'rejected' &&
    rawOutcome !== 'aborted' &&
    rawOutcome !== 'timeout' &&
    rawOutcome !== 'error'
  ) {
    return null;
  }

  const rawStage = params.get('stage');
  const stage =
    rawStage === 'DEPOSIT_50' || rawStage === 'BALANCE_50' || rawStage === 'STORE_PURCHASE'
      ? rawStage
      : undefined;
  const token = params.get('token')?.trim() || undefined;
  const orderNumber = params.get('order')?.trim() || undefined;

  return {
    outcome: rawOutcome,
    token,
    orderNumber,
    stage
  };
}

export function stripWebpayReturnParamsFromUrl(href: string): string {
  try {
    const url = new URL(href);
    url.searchParams.delete('webpay');
    url.searchParams.delete('token');
    url.searchParams.delete('order');
    url.searchParams.delete('stage');
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}

export function mapStatusResponseToVoucher(resp: WebpayStatusResponse): WebpayVoucherData | null {
  if (!resp.voucher) return null;
  const v = resp.voucher;
  const code: WebpayVoucherData['paymentTypeCode'] =
    v.paymentTypeCode === 'VD' ||
    v.paymentTypeCode === 'VN' ||
    v.paymentTypeCode === 'VC' ||
    v.paymentTypeCode === 'VP'
      ? v.paymentTypeCode
      : 'VN';
  return {
    responseCode: v.responseCode,
    authorizationCode: v.authorizationCode,
    buyOrder: v.buyOrder,
    amountClp: v.amountClp,
    sharesNumber: v.sharesNumber,
    sharesAmount: v.sharesAmount,
    paymentTypeCode: code,
    paymentMethodName: v.paymentMethodName,
    cardLast4Digits: v.cardLast4Digits,
    transactionDate: v.transactionDate,
    commerceCode: v.commerceCode,
    rutComercio: 'Crono Cassette',
    vci: v.vci === 'TSY' ? 'TSY' : 'TSN',
    checksumHash: resp.token
  };
}

export async function checkWebpayHealth(): Promise<WebpayHealthStatus | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${getWebpayApiBase()}/api/webpay/health`, {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as Partial<WebpayHealthStatus>;
    if (!data.ok) return null;
    return {
      ok: true,
      env: data.env === 'production' ? 'production' : 'integration',
      configured: Boolean(data.configured)
    };
  } catch {
    return null;
  }
}

export interface CreateRealWebpayPayload {
  stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';
  orderId: string;
  orderNumber?: string;
  buyerName?: string;
  buyerEmail?: string;
  shippingMethod?: 'starken' | 'chilexpress' | 'pickup';
  shippingAddress?: string;
  items?: Array<{ releaseId: string; quantity: number }>;
}

export async function createRealWebpayTransaction(
  idToken: string,
  payload: CreateRealWebpayPayload
): Promise<{ token: string; url: string; buyOrder: string; amountClp: number; env: 'integration' | 'production' }> {
  const res = await fetch(`${getWebpayApiBase()}/api/webpay/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({
      ...payload,
      returnOrigin: window.location.origin
    })
  });

  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    url?: string;
    buyOrder?: string;
    amountClp?: number;
    env?: 'integration' | 'production';
    error?: string;
  };

  if (!res.ok || !data.token || !data.url) {
    throw new Error(data.error || 'No se pudo iniciar el pago con Transbank Webpay Plus.');
  }
  if (!isValidWebpayRedirectUrl(data.url)) {
    throw new Error('URL de redirección de Transbank no autorizada.');
  }

  return {
    token: data.token,
    url: data.url,
    buyOrder: data.buyOrder || '',
    amountClp: Number(data.amountClp || 0),
    env: data.env === 'production' ? 'production' : 'integration'
  };
}

export async function fetchWebpayStatus(
  idToken: string,
  token: string
): Promise<WebpayStatusResponse> {
  const res = await fetch(
    `${getWebpayApiBase()}/api/webpay/status?token=${encodeURIComponent(token)}`,
    {
      headers: {
        Authorization: `Bearer ${idToken}`
      }
    }
  );
  const data = (await res.json().catch(() => ({}))) as Partial<WebpayStatusResponse> & {
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'No se pudo verificar el estado del pago.');
  }
  return data as WebpayStatusResponse;
}

/**
 * Envía el formulario POST estándar exigido por Transbank Webpay Plus (`token_ws`).
 * Valida estrictamente el host oficial antes de crear o enviar el formulario.
 */
export function submitWebpayPostForm(url: string, token: string): void {
  if (!isValidWebpayRedirectUrl(url)) {
    throw new Error('Destino de pago inválido.');
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = url;
  form.style.display = 'none';

  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'token_ws';
  input.value = token;
  form.appendChild(input);

  document.body.appendChild(form);
  form.submit();
}
