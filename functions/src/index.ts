import express, { Request, Response } from 'express';
import cors from 'cors';
import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import {
  buildBuyOrder,
  buildReturnRedirectUrl,
  buildSessionId,
  computeAuthoritativeStoreTotalClp,
  getWebpayBaseUrl,
  isAllowedOrigin,
  isValidDocId,
  isValidTbkRedirectUrl,
  isValidTbkToken,
  mapPaymentTypeCode,
  resolveSafeReturnOrigin,
  resolveWebpayEnv,
  WebpayStage
} from './webpayCore';
import {
  buildOrderEmailMessage,
  detectOrderEmailEvents,
  OrderSnapshotLike,
  sanitizeEmailAddress
} from './emailTemplates';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

// Credenciales y entorno de Transbank y Resend administrados en Firebase Secrets / Params
const TBK_COMMERCE_CODE = defineSecret('TBK_COMMERCE_CODE');
const TBK_API_KEY = defineSecret('TBK_API_KEY');
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const TBK_ENV = defineString('TBK_ENV', { default: 'integration' });
const PUBLIC_APP_URL = defineString('PUBLIC_APP_URL', { default: 'https://cronocassette.cl' });
const EMAIL_FROM = defineString('EMAIL_FROM', { default: 'Crono Cassette <hola@cronocassette.cl>' });
const ADMIN_NOTIFY_EMAIL = defineString('ADMIN_NOTIFY_EMAIL', { default: 'cronocassette@gmail.com' });

interface AuthenticatedUser {
  uid: string;
  email: string;
  isAdmin: boolean;
}

interface TbkCreateResponse {
  token: string;
  url: string;
}

interface TbkCommitResponse {
  vci?: string;
  amount: number;
  status: string;
  buy_order: string;
  session_id: string;
  card_detail?: { card_number?: string };
  accounting_date?: string;
  transaction_date?: string;
  authorization_code?: string;
  payment_type_code?: string;
  response_code: number;
  installments_amount?: number;
  installments_number?: number;
}

function getTbkCredentials() {
  const env = resolveWebpayEnv(TBK_ENV.value() || process.env.TBK_ENV);
  const commerceCode = (TBK_COMMERCE_CODE.value() || process.env.TBK_COMMERCE_CODE || '').trim();
  const apiKey = (TBK_API_KEY.value() || process.env.TBK_API_KEY || '').trim();
  const configured = Boolean(commerceCode && apiKey);
  return { env, commerceCode, apiKey, configured, baseUrl: getWebpayBaseUrl(env) };
}

async function verifyCaller(req: Request): Promise<AuthenticatedUser | null> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) return null;

  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    let isAdmin = email === 'cronocassette@gmail.com' && decoded.email_verified === true;
    if (!isAdmin) {
      const adminSnap = await db.collection('admins').doc(decoded.uid).get();
      if (adminSnap.exists) {
        isAdmin = true;
      } else if (email) {
        const emailSnap = await db.collection('adminEmails').doc(email).get();
        isAdmin = emailSnap.exists;
      }
    }
    return { uid: decoded.uid, email, isAdmin };
  } catch {
    return null;
  }
}

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// CORS estricto solo para dominios autorizados de Crono Cassette
const strictCors = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true); // Permite POST form-callback directo de Transbank
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error('Origen no autorizado por CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
});
app.use(strictCors);

/**
 * GET /api/webpay/health
 * Permite al frontend saber si el servidor real de Transbank está configurado (sin exponer claves).
 */
app.get('/api/webpay/health', (_req: Request, res: Response) => {
  const { env, configured } = getTbkCredentials();
  res.json({ ok: true, env, configured });
});

/**
 * POST /api/webpay/create
 * Crea una transacción real en Transbank Webpay Plus REST v1.2 con monto calculado desde Firestore.
 */
app.post('/api/webpay/create', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req);
  if (!caller) {
    res.status(401).json({ error: 'Debes iniciar sesión para iniciar el pago.' });
    return;
  }

  const creds = getTbkCredentials();
  if (!creds.configured) {
    res.status(503).json({
      error: 'Las credenciales de Transbank aún no están configuradas en Firebase Secrets.'
    });
    return;
  }

  const stage = req.body?.stage as WebpayStage | undefined;
  if (stage !== 'DEPOSIT_50' && stage !== 'BALANCE_50' && stage !== 'STORE_PURCHASE') {
    res.status(400).json({ error: 'Etapa de pago inválida.' });
    return;
  }

  const returnOrigin = resolveSafeReturnOrigin(
    req.body?.returnOrigin || req.headers.origin,
    PUBLIC_APP_URL.value() || 'https://cronocassette.cl'
  );
  const returnUrl = `${returnOrigin}/api/webpay/return`;

  try {
    let expectedAmountClp = 0;
    let orderId = '';
    let orderNumber = '';
    let projectTitle = '';
    let artistName = '';
    let storeCheckoutSnapshot: Record<string, unknown> | undefined;

    if (stage === 'DEPOSIT_50' || stage === 'BALANCE_50') {
      const requestedOrderId = req.body?.orderId;
      if (!isValidDocId(requestedOrderId)) {
        res.status(400).json({ error: 'ID de orden inválido.' });
        return;
      }

      const orderSnap = await db.collection('orders').doc(requestedOrderId).get();
      if (!orderSnap.exists) {
        res.status(404).json({ error: 'Orden no encontrada.' });
        return;
      }

      const order = orderSnap.data() || {};
      if (order.userId !== caller.uid && !caller.isAdmin) {
        res.status(403).json({ error: 'No tienes permiso para pagar esta orden.' });
        return;
      }

      if (stage === 'DEPOSIT_50' && order.depositPaid === true) {
        res.status(409).json({ error: 'El anticipo de esta orden ya fue pagado.' });
        return;
      }
      if (stage === 'BALANCE_50' && order.balancePaid === true) {
        res.status(409).json({ error: 'El saldo de esta orden ya fue pagado.' });
        return;
      }

      const quote = (order.quote || {}) as {
        depositAmountClp?: number;
        balanceDueAmountClp?: number;
      };
      expectedAmountClp = Math.round(
        stage === 'DEPOSIT_50' ? Number(quote.depositAmountClp) : Number(quote.balanceDueAmountClp)
      );
      if (!Number.isFinite(expectedAmountClp) || expectedAmountClp <= 0) {
        res.status(400).json({ error: 'Monto de orden inválido para pago.' });
        return;
      }

      orderId = requestedOrderId;
      orderNumber = String(order.orderNumber || requestedOrderId);
      projectTitle = String(order.projectTitle || 'Producción Crono Cassette');
      artistName = String(order.artistName || '');
    } else {
      const storeOrderId = isValidDocId(req.body?.orderId)
        ? String(req.body.orderId)
        : `sto-${Date.now()}`;
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const uniqueIds: string[] = Array.from(
        new Set(
          rawItems
            .map((i: { releaseId?: unknown }) => i?.releaseId)
            .filter((id: unknown): id is string => isValidDocId(id))
        )
      );

      if (uniqueIds.length === 0) {
        res.status(400).json({ error: 'El carrito está vacío.' });
        return;
      }

      const snaps = await Promise.all(
        uniqueIds.map((id) => db.collection('releases').doc(id).get())
      );
      const releaseMap = new Map<
        string,
        { priceClp: number; stockUnits: number; title: string; artist: string; catalogNumber: string }
      >();
      for (const s of snaps) {
        if (!s.exists) continue;
        const d = s.data() || {};
        releaseMap.set(s.id, {
          priceClp: Number(d.priceClp || 0),
          stockUnits: Number(d.stockUnits || 0),
          title: String(d.title || ''),
          artist: String(d.artist || ''),
          catalogNumber: String(d.catalogNumber || '')
        });
      }

      const calc = computeAuthoritativeStoreTotalClp(rawItems, releaseMap);
      if (calc.error) {
        res.status(400).json({ error: calc.error });
        return;
      }

      expectedAmountClp = calc.totalClp;
      orderId = storeOrderId;
      orderNumber = String(req.body?.orderNumber || `CR-TIENDA-${String(Date.now()).slice(-4)}`).slice(0, 40);
      projectTitle = 'Compra Tienda Crono Cassette';
      artistName = String(req.body?.buyerName || caller.email).slice(0, 120);

      const shippingMethodRaw = String(req.body?.shippingMethod || 'starken');
      const shippingMethod =
        shippingMethodRaw === 'chilexpress' || shippingMethodRaw === 'pickup'
          ? shippingMethodRaw
          : 'starken';

      storeCheckoutSnapshot = {
        buyerName: String(req.body?.buyerName || caller.email).slice(0, 120),
        buyerEmail: String(req.body?.buyerEmail || caller.email).slice(0, 160),
        shippingMethod,
        shippingAddress: String(req.body?.shippingAddress || '').slice(0, 240),
        items: rawItems.map((i: { releaseId: string; quantity: number }) => {
          const r = releaseMap.get(i.releaseId)!;
          return {
            releaseId: i.releaseId,
            title: r.title,
            artist: r.artist,
            catalogNumber: r.catalogNumber,
            quantity: Math.floor(Number(i.quantity)),
            unitPriceClp: Math.round(r.priceClp)
          };
        })
      };
    }

    const buyOrder = buildBuyOrder(stage, orderNumber);
    const sessionId = buildSessionId(caller.uid);

    const tbkRes = await fetch(`${creds.baseUrl}/rswebpaytransaction/api/webpay/v1.2/transactions`, {
      method: 'POST',
      headers: {
        'Tbk-Api-Key-Id': creds.commerceCode,
        'Tbk-Api-Key-Secret': creds.apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        buy_order: buyOrder,
        session_id: sessionId,
        amount: expectedAmountClp,
        return_url: returnUrl
      })
    });

    const tbkJson = (await tbkRes.json().catch(() => ({}))) as Partial<TbkCreateResponse> & {
      error_message?: string;
    };

    if (!tbkRes.ok || !tbkJson.token || !tbkJson.url || !isValidTbkRedirectUrl(tbkJson.url)) {
      res.status(502).json({
        error: tbkJson.error_message || 'No se pudo iniciar la transacción en Transbank.'
      });
      return;
    }

    await db.collection('webpayTransactions').doc(tbkJson.token).set({
      token: tbkJson.token,
      status: 'PENDING',
      env: creds.env,
      stage,
      orderId,
      orderNumber,
      projectTitle,
      artistName,
      uid: caller.uid,
      customerEmail: caller.email,
      buyOrder,
      sessionId,
      expectedAmountClp,
      returnOrigin,
      ...(storeCheckoutSnapshot ? { storeCheckoutSnapshot } : {}),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      token: tbkJson.token,
      url: tbkJson.url,
      buyOrder,
      amountClp: expectedAmountClp,
      env: creds.env
    });
  } catch (err) {
    console.error('Error iniciando transacción Webpay:', err);
    res.status(500).json({ error: 'Error interno al conectar con Transbank.' });
  }
});

/**
 * Handler compartido para retorno POST/GET desde Transbank Webpay Plus.
 */
async function handleWebpayReturn(req: Request, res: Response) {
  const defaultOrigin = PUBLIC_APP_URL.value() || 'https://cronocassette.cl';
  const source = req.method === 'POST' ? req.body || {} : req.query || {};
  const tokenWs = typeof source.token_ws === 'string' ? source.token_ws.trim() : '';
  const tbkToken = typeof source.TBK_TOKEN === 'string' ? source.TBK_TOKEN.trim() : '';

  // Caso 1: usuario anuló o volvió desde Transbank
  if (tbkToken && !tokenWs) {
    let returnOrigin = defaultOrigin;
    let orderNumber = '';
    if (isValidTbkToken(tbkToken)) {
      const txRef = db.collection('webpayTransactions').doc(tbkToken);
      const txSnap = await txRef.get();
      if (txSnap.exists) {
        const tx = txSnap.data() || {};
        returnOrigin = resolveSafeReturnOrigin(tx.returnOrigin, defaultOrigin);
        orderNumber = String(tx.orderNumber || '');
        if (tx.status === 'PENDING') {
          await txRef.update({
            status: 'ABORTED',
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      }
    }
    res.redirect(303, buildReturnRedirectUrl(returnOrigin, { webpay: 'aborted', order: orderNumber }));
    return;
  }

  // Caso 2: timeout de sesión en formulario Transbank
  if (!tokenWs) {
    res.redirect(303, buildReturnRedirectUrl(defaultOrigin, { webpay: 'timeout' }));
    return;
  }

  if (!isValidTbkToken(tokenWs)) {
    res.redirect(303, buildReturnRedirectUrl(defaultOrigin, { webpay: 'error' }));
    return;
  }

  const txRef = db.collection('webpayTransactions').doc(tokenWs);
  const txSnap = await txRef.get();
  if (!txSnap.exists) {
    res.redirect(303, buildReturnRedirectUrl(defaultOrigin, { webpay: 'error' }));
    return;
  }

  const tx = txSnap.data() || {};
  const returnOrigin = resolveSafeReturnOrigin(tx.returnOrigin, defaultOrigin);
  const orderNumber = String(tx.orderNumber || '');
  const stage = String(tx.stage || '');

  // Idempotencia: si ya fue procesada, solo redirigimos al resultado guardado
  if (tx.status === 'AUTHORIZED') {
    res.redirect(
      303,
      buildReturnRedirectUrl(returnOrigin, {
        webpay: 'ok',
        token: tokenWs,
        order: orderNumber,
        stage
      })
    );
    return;
  }
  if (tx.status === 'REJECTED') {
    res.redirect(
      303,
      buildReturnRedirectUrl(returnOrigin, {
        webpay: 'rejected',
        token: tokenWs,
        order: orderNumber,
        stage
      })
    );
    return;
  }

  const creds = getTbkCredentials();
  if (!creds.configured) {
    res.redirect(303, buildReturnRedirectUrl(returnOrigin, { webpay: 'error', order: orderNumber }));
    return;
  }

  try {
    const commitRes = await fetch(
      `${creds.baseUrl}/rswebpaytransaction/api/webpay/v1.2/transactions/${encodeURIComponent(tokenWs)}`,
      {
        method: 'PUT',
        headers: {
          'Tbk-Api-Key-Id': creds.commerceCode,
          'Tbk-Api-Key-Secret': creds.apiKey,
          'Content-Type': 'application/json'
        }
      }
    );

    const commit = (await commitRes.json().catch(() => ({}))) as Partial<TbkCommitResponse>;
    const expectedAmount = Math.round(Number(tx.expectedAmountClp || 0));
    const authorized =
      commitRes.ok &&
      commit.response_code === 0 &&
      commit.status === 'AUTHORIZED' &&
      Math.round(Number(commit.amount || 0)) === expectedAmount;

    const authCode = String(commit.authorization_code || '');
    const cardLast4 = String(commit.card_detail?.card_number || '').slice(-4);
    const paymentTypeCode = String(commit.payment_type_code || '');
    const txDate = String(commit.transaction_date || new Date().toISOString());

    const voucher = {
      responseCode: Number(commit.response_code ?? -1),
      authorizationCode: authCode,
      buyOrder: String(commit.buy_order || tx.buyOrder || ''),
      amountClp: Math.round(Number(commit.amount || expectedAmount)),
      sharesNumber: Number(commit.installments_number || 1),
      ...(commit.installments_amount ? { sharesAmount: Math.round(commit.installments_amount) } : {}),
      paymentTypeCode,
      paymentMethodName: mapPaymentTypeCode(paymentTypeCode),
      cardLast4Digits: cardLast4 || '0000',
      transactionDate: txDate,
      commerceCode: creds.commerceCode,
      env: creds.env,
      vci: String(commit.vci || '')
    };

    await db.runTransaction(async (t) => {
      // 1. Todas las lecturas primero (requisito estricto de transacciones Firestore)
      const freshTx = await t.get(txRef);
      if (!freshTx.exists) return;
      const freshStatus = freshTx.data()?.status;
      if (freshStatus === 'AUTHORIZED' || freshStatus === 'REJECTED') return;

      const isOrderPayment =
        authorized && (tx.stage === 'DEPOSIT_50' || tx.stage === 'BALANCE_50');
      const isStorePayment =
        authorized && tx.stage === 'STORE_PURCHASE' && Boolean(tx.storeCheckoutSnapshot);

      const orderRef = isOrderPayment ? db.collection('orders').doc(String(tx.orderId)) : null;
      const orderSnap = orderRef ? await t.get(orderRef) : null;

      type StoreSnapshot = {
        buyerName: string;
        buyerEmail: string;
        shippingMethod: string;
        shippingAddress: string;
        items: Array<{
          releaseId: string;
          title: string;
          artist: string;
          catalogNumber: string;
          quantity: number;
          unitPriceClp: number;
        }>;
      };
      const storeSnap = isStorePayment ? (tx.storeCheckoutSnapshot as StoreSnapshot) : null;
      const releaseSnaps = storeSnap
        ? await Promise.all(
            storeSnap.items.map((item) => t.get(db.collection('releases').doc(item.releaseId)))
          )
        : [];

      // 2. Todas las escrituras después
      t.update(txRef, {
        status: authorized ? 'AUTHORIZED' : 'REJECTED',
        voucher,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      if (!authorized) return;

      if (orderRef && orderSnap?.exists) {
        const orderData = orderSnap.data() || {};
        const prevLogs = Array.isArray(orderData.productionLogs) ? orderData.productionLogs : [];

        if (tx.stage === 'DEPOSIT_50') {
          t.update(orderRef, {
            depositPaid: true,
            depositPaidAt: txDate,
            depositIntentId: authCode,
            status: 'ORDER_PLACED_DEPOSIT_OK',
            productionLogs: [
              ...prevLogs,
              {
                id: `log-tbk-${Date.now()}`,
                orderId: String(tx.orderId),
                fromStatus: orderData.status || 'DRAFT',
                toStatus: 'ORDER_PLACED_DEPOSIT_OK',
                notes: `Anticipo 50% confirmado por Transbank Webpay Plus (${authCode}).`,
                operatorName: 'Transbank Webpay Plus',
                timestamp: txDate
              }
            ],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        } else {
          t.update(orderRef, {
            balancePaid: true,
            balancePaidAt: txDate,
            balanceIntentId: authCode,
            status: 'BALANCE_SETTLED',
            productionLogs: [
              ...prevLogs,
              {
                id: `log-tbk-${Date.now()}`,
                orderId: String(tx.orderId),
                fromStatus: orderData.status || 'QA_PASSED_AWAITING_BALANCE',
                toStatus: 'BALANCE_SETTLED',
                notes: `Saldo 50% confirmado por Transbank Webpay Plus (${authCode}).`,
                operatorName: 'Transbank Webpay Plus',
                timestamp: txDate
              }
            ],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      } else if (storeSnap) {
        const storeRef = db.collection('storeOrders').doc(String(tx.orderId));
        t.set(storeRef, {
          id: String(tx.orderId),
          orderNumber,
          userId: String(tx.uid),
          buyerName: storeSnap.buyerName,
          buyerEmail: storeSnap.buyerEmail,
          shippingMethod: storeSnap.shippingMethod,
          shippingAddress: storeSnap.shippingAddress,
          totalClp: expectedAmount,
          authCode,
          items: storeSnap.items,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        storeSnap.items.forEach((item, idx) => {
          const relSnap = releaseSnaps[idx];
          if (relSnap?.exists) {
            const currentStock = Number(relSnap.data()?.stockUnits || 0);
            const nextStock = Math.max(0, currentStock - item.quantity);
            t.update(relSnap.ref, {
              stockUnits: nextStock,
              isSoldOut: nextStock <= 0,
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
          }
        });
      }
    });

    res.redirect(
      303,
      buildReturnRedirectUrl(returnOrigin, {
        webpay: authorized ? 'ok' : 'rejected',
        token: tokenWs,
        order: orderNumber,
        stage
      })
    );
  } catch (err) {
    console.error('Error confirmando transacción Webpay:', err);
    res.redirect(303, buildReturnRedirectUrl(returnOrigin, { webpay: 'error', order: orderNumber }));
  }
}

app.post('/api/webpay/return', handleWebpayReturn);
app.get('/api/webpay/return', handleWebpayReturn);

/**
 * GET /api/webpay/status?token=...
 * Devuelve el comprobante verificado al cliente dueño o administrador.
 */
app.get('/api/webpay/status', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req);
  if (!caller) {
    res.status(401).json({ error: 'Sesión requerida.' });
    return;
  }

  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!isValidTbkToken(token)) {
    res.status(400).json({ error: 'Token inválido.' });
    return;
  }

  const txSnap = await db.collection('webpayTransactions').doc(token).get();
  if (!txSnap.exists) {
    res.status(404).json({ error: 'Transacción no encontrada.' });
    return;
  }

  const tx = txSnap.data() || {};
  if (tx.uid !== caller.uid && !caller.isAdmin) {
    res.status(403).json({ error: 'No tienes permiso para ver este comprobante.' });
    return;
  }

  res.json({
    token: tx.token,
    status: tx.status,
    env: tx.env,
    stage: tx.stage,
    orderId: tx.orderId,
    orderNumber: tx.orderNumber,
    projectTitle: tx.projectTitle,
    artistName: tx.artistName,
    voucher: tx.voucher || null
  });
});

export const webpayApi = onRequest(
  {
    region: 'southamerica-west1',
    secrets: [TBK_COMMERCE_CODE, TBK_API_KEY],
    timeoutSeconds: 60,
    memory: '256MiB'
  },
  app
);

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: params.from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text
    })
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) {
    return { ok: false, error: body.message || `HTTP ${res.status}` };
  }
  return { ok: true, id: body.id };
}

/**
 * Trigger automático Firestore: envía correos transaccionales vía Resend
 * cuando una orden cambia a anticipo pagado, QA terminado (saldo 50% pendiente),
 * saldo pagado, despachado o se adjunta una nueva boleta/factura.
 */
export const onOrderUpdatedSendEmail = onDocumentUpdated(
  {
    document: 'orders/{orderId}',
    region: 'southamerica-west1',
    secrets: [RESEND_API_KEY],
    timeoutSeconds: 60,
    memory: '256MiB'
  },
  async (event) => {
    const before = (event.data?.before.data() || {}) as OrderSnapshotLike;
    const after = (event.data?.after.data() || {}) as OrderSnapshotLike;
    const orderId = event.params.orderId;
    if (!isValidDocId(orderId)) return;

    const events = detectOrderEmailEvents(before, after, orderId);
    if (events.length === 0) return;

    const apiKey = (RESEND_API_KEY.value() || process.env.RESEND_API_KEY || '').trim();
    const fromAddr = (EMAIL_FROM.value() || 'Crono Cassette <hola@cronocassette.cl>').trim();
    const appOrigin = resolveSafeReturnOrigin(PUBLIC_APP_URL.value() || 'https://cronocassette.cl');
    const customerEmail = sanitizeEmailAddress(after.customerEmail);
    const adminEmail = sanitizeEmailAddress(ADMIN_NOTIFY_EMAIL.value() || 'cronocassette@gmail.com');

    for (const ev of events) {
      const logRef = db.collection('emailLogs').doc(ev.eventKey);
      // Idempotencia: evita enviar el mismo aviso dos veces ante reintentos de Firestore
      try {
        await logRef.create({
          eventKey: ev.eventKey,
          orderId,
          orderNumber: String(after.orderNumber || orderId),
          eventKind: ev.kind,
          to: customerEmail || '',
          status: apiKey ? 'PENDING' : 'SKIPPED_NOT_CONFIGURED',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      } catch {
        // Ya existe registro de este evento para esta orden
        continue;
      }

      if (!apiKey || !customerEmail) {
        await logRef.update({
          status: !apiKey ? 'SKIPPED_NOT_CONFIGURED' : 'SKIPPED_INVALID_EMAIL',
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        continue;
      }

      const message = buildOrderEmailMessage(ev, after, orderId, appOrigin);
      const recipients = [customerEmail];
      if (
        adminEmail &&
        adminEmail !== customerEmail &&
        (ev.kind === 'DEPOSIT_CONFIRMED' || ev.kind === 'BALANCE_CONFIRMED')
      ) {
        recipients.push(adminEmail);
      }

      const result = await sendViaResend({
        apiKey,
        from: fromAddr,
        to: recipients,
        subject: message.subject,
        html: message.html,
        text: message.text
      });

      await logRef.update({
        status: result.ok ? 'SENT' : 'ERROR',
        providerId: result.id || null,
        error: result.error || null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }
  }
);
