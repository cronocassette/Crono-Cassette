import { resolveSafeReturnOrigin } from './webpayCore';

export type OrderEmailEventKind =
  | 'DEPOSIT_CONFIRMED'
  | 'QA_READY_BALANCE_DUE'
  | 'BALANCE_CONFIRMED'
  | 'ORDER_DISPATCHED'
  | 'TAX_DOCUMENT_ADDED';

export interface OrderEmailEvent {
  kind: OrderEmailEventKind;
  eventKey: string;
  taxDoc?: {
    id: string;
    kind: string;
    stage: string;
    folio: string;
    amountClp: number;
    issuedAt: string;
    pdfUrl?: string;
  };
}

export interface OrderSnapshotLike {
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
  artistName?: string;
  projectTitle?: string;
  status?: string;
  depositPaid?: boolean;
  balancePaid?: boolean;
  trackingNumber?: string;
  carrierName?: string;
  config?: { quantity?: number };
  quote?: {
    totalAmountClp?: number;
    depositAmountClp?: number;
    balanceDueAmountClp?: number;
  };
  shipping?: { carrierMethod?: string };
  taxDocuments?: Array<{
    id: string;
    kind: string;
    stage: string;
    folio: string;
    amountClp: number;
    issuedAt: string;
    pdfUrl?: string;
  }>;
}

export interface BuiltEmailMessage {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeEmailAddress(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 160) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeHttpsLink(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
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

export function formatClp(amount: unknown): string {
  const num = Math.round(Number(amount) || 0);
  return `$${num.toLocaleString('es-CL')} CLP`;
}

export function buildDashboardUrl(appOrigin: string): string {
  const safeBase = resolveSafeReturnOrigin(appOrigin);
  return `${safeBase}/?view=dashboard`;
}

export function buildPayBalanceUrl(appOrigin: string, orderId: string): string {
  const safeBase = resolveSafeReturnOrigin(appOrigin);
  const url = new URL('/', safeBase);
  url.searchParams.set('view', 'dashboard');
  url.searchParams.set('payOrder', orderId);
  return url.toString();
}

export function detectOrderEmailEvents(
  before: OrderSnapshotLike,
  after: OrderSnapshotLike,
  orderId: string
): OrderEmailEvent[] {
  const events: OrderEmailEvent[] = [];

  if (before.depositPaid !== true && after.depositPaid === true) {
    events.push({
      kind: 'DEPOSIT_CONFIRMED',
      eventKey: `${orderId}_DEPOSIT_CONFIRMED`
    });
  }

  if (
    before.status !== 'QA_PASSED_AWAITING_BALANCE' &&
    after.status === 'QA_PASSED_AWAITING_BALANCE' &&
    after.balancePaid !== true
  ) {
    events.push({
      kind: 'QA_READY_BALANCE_DUE',
      eventKey: `${orderId}_QA_READY_BALANCE_DUE`
    });
  }

  if (before.balancePaid !== true && after.balancePaid === true) {
    events.push({
      kind: 'BALANCE_CONFIRMED',
      eventKey: `${orderId}_BALANCE_CONFIRMED`
    });
  }

  if (before.status !== 'DISPATCHED' && after.status === 'DISPATCHED') {
    events.push({
      kind: 'ORDER_DISPATCHED',
      eventKey: `${orderId}_ORDER_DISPATCHED`
    });
  }

  const prevIds = new Set((before.taxDocuments || []).map((d) => d.id));
  const newDocs = (after.taxDocuments || []).filter((d) => d && d.id && !prevIds.has(d.id));
  for (const docItem of newDocs) {
    const safeDocId = docItem.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'doc';
    events.push({
      kind: 'TAX_DOCUMENT_ADDED',
      eventKey: `${orderId}_TAX_DOC_${safeDocId}`,
      taxDoc: docItem
    });
  }

  return events;
}

function renderEmailShell(params: {
  eyebrow: string;
  title: string;
  greeting: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  ctaBg?: string;
}): string {
  const safeCta = sanitizeHttpsLink(params.ctaUrl) || 'https://cronocassette.cl/';
  const btnBg = params.ctaBg || '#18181b';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(params.title)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f4f1ea;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border:2px solid #18181b;">
      <tr>
        <td style="padding:18px 24px;background-color:#18181b;color:#ffffff;">
          <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f59e0b;font-weight:700;">
            ${escapeHtml(params.eyebrow)}
          </div>
          <div style="font-size:18px;font-weight:800;margin-top:4px;letter-spacing:0.01em;">
            CRONO CASSETTE
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 24px;">
          <h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.25;color:#18181b;">
            ${escapeHtml(params.title)}
          </h1>
          <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#3f3f46;">
            ${escapeHtml(params.greeting)}
          </p>
          ${params.bodyHtml}
          <div style="margin:26px 0 6px 0;">
            <a href="${escapeHtml(safeCta)}" style="display:inline-block;padding:12px 22px;background-color:${escapeHtml(btnBg)};color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;border:2px solid #18181b;">
              ${escapeHtml(params.ctaLabel)}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px;background-color:#f4f1ea;border-top:1px solid #d4d4d8;font-size:12px;color:#52525b;line-height:1.5;">
          Este es un aviso automático de seguimiento de tu orden en <strong>Crono Cassette</strong>.<br/>
          Si tienes dudas, responde a este correo o entra a tu Portal del Cliente.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildOrderEmailMessage(
  event: OrderEmailEvent,
  order: OrderSnapshotLike,
  orderId: string,
  appOrigin: string
): BuiltEmailMessage {
  const orderNumber = order.orderNumber || orderId;
  const customerName = order.customerName || order.artistName || 'Hola';
  const projectLabel = [order.artistName, order.projectTitle].filter(Boolean).join(' — ') || 'Tu edición';
  const quantity = Number(order.config?.quantity || 0);
  const depositClp = formatClp(order.quote?.depositAmountClp || 0);
  const balanceClp = formatClp(order.quote?.balanceDueAmountClp || 0);
  const dashboardUrl = buildDashboardUrl(appOrigin);
  const payUrl = buildPayBalanceUrl(appOrigin, orderId);

  switch (event.kind) {
    case 'DEPOSIT_CONFIRMED': {
      const subject = `Anticipo 50% confirmado — Orden ${orderNumber} | Crono Cassette`;
      const greeting = `Hola ${customerName}, recibimos correctamente tu anticipo para iniciar la producción de "${projectLabel}".`;
      const bodyHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d4d4d8;background-color:#fafaf9;font-size:13px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Orden:</strong> ${escapeHtml(orderNumber)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Cantidad:</strong> ${escapeHtml(quantity)} cassettes</td></tr>
          <tr><td style="padding:10px 14px;"><strong>Anticipo 50% pagado:</strong> ${escapeHtml(depositClp)}</td></tr>
        </table>
        <p style="margin:14px 0 0 0;font-size:13px;line-height:1.6;color:#3f3f46;">
          Tu proyecto ya está en cola de revisión técnica en nuestro taller. Podrás seguir cada etapa en vivo desde tu Portal del Cliente.
        </p>`;
      return {
        subject,
        html: renderEmailShell({
          eyebrow: 'Anticipo recibido',
          title: '¡Tu edición entró a producción!',
          greeting,
          bodyHtml,
          ctaLabel: 'Ver seguimiento en mi portal →',
          ctaUrl: dashboardUrl
        }),
        text: `${greeting}\n\nOrden: ${orderNumber}\nCantidad: ${quantity} cassettes\nAnticipo pagado: ${depositClp}\n\nVer seguimiento: ${dashboardUrl}`
      };
    }

    case 'QA_READY_BALANCE_DUE': {
      const subject = `¡Tu edición está terminada! Saldo 50% pendiente — ${orderNumber}`;
      const greeting = `Hola ${customerName}, ¡buenas noticias! "${projectLabel}" terminó fabricación y aprobó el control de calidad en nuestro taller.`;
      const bodyHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:2px solid #d97706;background-color:#fffbeb;font-size:13px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #fde68a;"><strong>Orden:</strong> ${escapeHtml(orderNumber)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #fde68a;"><strong>Proyecto:</strong> ${escapeHtml(projectLabel)} (${escapeHtml(quantity)} cassettes)</td></tr>
          <tr><td style="padding:10px 14px;font-size:15px;"><strong>Saldo final 50% a pagar:</strong> ${escapeHtml(balanceClp)}</td></tr>
        </table>
        <p style="margin:14px 0 0 0;font-size:13px;line-height:1.6;color:#3f3f46;">
          Paga el saldo final en Webpay Plus para liberar tu despacho inmediato. También encontrarás este botón destacado al entrar a tu Portal del Cliente.
        </p>`;
      return {
        subject,
        html: renderEmailShell({
          eyebrow: 'Control de calidad aprobado',
          title: '¡Tu edición está lista para despacho!',
          greeting,
          bodyHtml,
          ctaLabel: `Pagar saldo 50% (${balanceClp}) →`,
          ctaUrl: payUrl,
          ctaBg: '#ed1c24'
        }),
        text: `${greeting}\n\nOrden: ${orderNumber}\nSaldo final 50% a pagar: ${balanceClp}\n\nPaga aquí: ${payUrl}`
      };
    }

    case 'BALANCE_CONFIRMED': {
      const subject = `Pago final confirmado — Orden ${orderNumber} | Crono Cassette`;
      const greeting = `Hola ${customerName}, confirmamos el pago total (100%) de "${projectLabel}".`;
      const bodyHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #16a34a;background-color:#f0fdf4;font-size:13px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #bbf7d0;"><strong>Orden:</strong> ${escapeHtml(orderNumber)}</td></tr>
          <tr><td style="padding:10px 14px;"><strong>Saldo 50% liquidado:</strong> ${escapeHtml(balanceClp)}</td></tr>
        </table>
        <p style="margin:14px 0 0 0;font-size:13px;line-height:1.6;color:#3f3f46;">
          Estamos preparando tu embalaje y etiqueta de envío. Te avisaremos apenas despachemos con el número de seguimiento.
        </p>`;
      return {
        subject,
        html: renderEmailShell({
          eyebrow: '100% pagado',
          title: 'Despacho en preparación',
          greeting,
          bodyHtml,
          ctaLabel: 'Ir a mi portal →',
          ctaUrl: dashboardUrl
        }),
        text: `${greeting}\n\nOrden: ${orderNumber}\nSaldo pagado: ${balanceClp}\n\nVer estado: ${dashboardUrl}`
      };
    }

    case 'ORDER_DISPATCHED': {
      const tracking = order.trackingNumber || 'Disponible en tu portal';
      const carrier = (order.carrierName || order.shipping?.carrierMethod || 'Starken').toUpperCase();
      const subject = `¡Tu pedido fue despachado! Orden ${orderNumber} | Crono Cassette`;
      const greeting = `Hola ${customerName}, ya despachamos "${projectLabel}".`;
      const bodyHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d4d4d8;background-color:#fafaf9;font-size:13px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Orden:</strong> ${escapeHtml(orderNumber)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Transportista:</strong> ${escapeHtml(carrier)}</td></tr>
          <tr><td style="padding:10px 14px;"><strong>N° de seguimiento:</strong> ${escapeHtml(tracking)}</td></tr>
        </table>`;
      return {
        subject,
        html: renderEmailShell({
          eyebrow: 'Pedido despachado',
          title: 'Tus cassettes ya van en camino',
          greeting,
          bodyHtml,
          ctaLabel: 'Ver detalle en mi portal →',
          ctaUrl: dashboardUrl
        }),
        text: `${greeting}\n\nOrden: ${orderNumber}\nTransportista: ${carrier}\nSeguimiento: ${tracking}\n\nPortal: ${dashboardUrl}`
      };
    }

    case 'TAX_DOCUMENT_ADDED': {
      const doc = event.taxDoc!;
      const docLabel = doc.kind === 'FACTURA_33' ? 'Factura DTE 33' : 'Boleta DTE 39';
      const stageLabel =
        doc.stage === 'DEPOSIT_50'
          ? 'Anticipo 50%'
          : doc.stage === 'BALANCE_50'
            ? 'Saldo 50%'
            : 'Total 100%';
      const safePdfUrl = sanitizeHttpsLink(doc.pdfUrl);
      const subject = `${docLabel} Folio #${doc.folio} disponible — Orden ${orderNumber}`;
      const greeting = `Hola ${customerName}, adjuntamos el documento tributario correspondiente a "${projectLabel}".`;
      const bodyHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d4d4d8;background-color:#fafaf9;font-size:13px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Documento:</strong> ${escapeHtml(docLabel)} (${escapeHtml(stageLabel)})</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Folio SII:</strong> #${escapeHtml(doc.folio)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #e4e4e7;"><strong>Monto:</strong> ${escapeHtml(formatClp(doc.amountClp))}</td></tr>
          <tr><td style="padding:10px 14px;"><strong>Fecha de emisión:</strong> ${escapeHtml(doc.issuedAt)}</td></tr>
        </table>`;
      return {
        subject,
        html: renderEmailShell({
          eyebrow: 'Documento tributario',
          title: `${docLabel} disponible para descarga`,
          greeting,
          bodyHtml,
          ctaLabel: safePdfUrl ? 'Ver / Descargar PDF →' : 'Ver en mi portal →',
          ctaUrl: safePdfUrl || dashboardUrl
        }),
        text: `${greeting}\n\n${docLabel} Folio #${doc.folio} (${stageLabel})\nMonto: ${formatClp(doc.amountClp)}\nFecha: ${doc.issuedAt}\n\n${safePdfUrl || dashboardUrl}`
      };
    }
  }
}
