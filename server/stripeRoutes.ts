import { Request, Response, Router } from 'express';
import { 
  createDepositPaymentIntent, 
  createBalancePaymentIntent, 
  handleStripeWebhook,
  SplitPaymentSessionRequest 
} from '../src/services/stripePayments.js';

export const stripeRouter = Router();

/**
 * POST /api/checkout/deposit
 * Generates Milestone 1 (50% Deposit) Checkout Session
 */
stripeRouter.post('/checkout/deposit', async (req: Request, res: Response) => {
  try {
    const payload = req.body as SplitPaymentSessionRequest;
    if (!payload.orderId || !payload.amountCents) {
      return res.status(400).json({ error: 'Missing required orderId or amountCents parameter.' });
    }

    const session = await createDepositPaymentIntent({
      ...payload,
      paymentStage: 'DEPOSIT_50'
    });

    return res.json(session);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to initialize deposit intent.' });
  }
});

/**
 * POST /api/checkout/balance
 * Generates Milestone 2 (50% Remaining Balance) Checkout Session
 */
stripeRouter.post('/checkout/balance', async (req: Request, res: Response) => {
  try {
    const payload = req.body as SplitPaymentSessionRequest;
    if (!payload.orderId || !payload.amountCents) {
      return res.status(400).json({ error: 'Missing required orderId or amountCents parameter.' });
    }

    const session = await createBalancePaymentIntent({
      ...payload,
      paymentStage: 'BALANCE_50'
    });

    return res.json(session);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to initialize balance intent.' });
  }
});

/**
 * POST /api/webhooks/stripe
 * Ingests incoming Stripe webhook lifecycle events with signature header
 */
stripeRouter.post('/webhooks/stripe', async (req: Request, res: Response) => {
  const signature = req.headers['stripe-signature'] as string || '';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_mock_retro_press';

  const result = await handleStripeWebhook(req.body, signature, webhookSecret);
  if (!result.handled) {
    return res.status(400).send(`Webhook Error: ${result.error}`);
  }

  return res.json({ received: true, orderId: result.orderId, newStatus: result.newStatus });
});
