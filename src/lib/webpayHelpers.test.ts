import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidWebpayRedirectUrl,
  parseWebpayReturnParams,
  stripWebpayReturnParamsFromUrl
} from './webpayHelpers';
import {
  buildBuyOrder,
  buildReturnRedirectUrl,
  buildSessionId,
  computeAuthoritativeStoreTotalClp,
  isAllowedOrigin,
  isValidTbkRedirectUrl,
  isValidTbkToken,
  mapPaymentTypeCode,
  resolveSafeReturnOrigin,
  resolveWebpayEnv
} from '../../functions/src/webpayCore';

test('isValidWebpayRedirectUrl and isValidTbkRedirectUrl accept only official Transbank hosts', () => {
  assert.equal(
    isValidWebpayRedirectUrl('https://webpay3gint.transbank.cl/webpayserver/initTransaction'),
    true
  );
  assert.equal(
    isValidTbkRedirectUrl('https://webpay3g.transbank.cl/webpayserver/initTransaction'),
    true
  );
  assert.equal(isValidWebpayRedirectUrl('http://webpay3gint.transbank.cl/init'), false);
  assert.equal(isValidWebpayRedirectUrl('https://evil.example.com/pay'), false);
  assert.equal(isValidTbkRedirectUrl('javascript:alert(1)'), false);
});

test('origin allowlist blocks open redirects and resolves safe return URL', () => {
  assert.equal(isAllowedOrigin('https://cronocassette.cl'), true);
  assert.equal(isAllowedOrigin('https://crono-web-2423c.web.app'), true);
  assert.equal(isAllowedOrigin('https://evil.attacker.com'), false);
  assert.equal(resolveSafeReturnOrigin('https://evil.attacker.com'), 'https://cronocassette.cl');
  assert.equal(
    buildReturnRedirectUrl('https://evil.attacker.com', { webpay: 'ok', order: 'CR-101' }),
    'https://cronocassette.cl/?webpay=ok&order=CR-101'
  );
});

test('buildBuyOrder and buildSessionId respect Transbank max lengths', () => {
  const buyOrder = buildBuyOrder('DEPOSIT_50', 'CR-2026-VERY-LONG-SERIAL-99999', 1700000123456);
  assert.ok(buyOrder.length <= 26);
  assert.ok(buyOrder.startsWith('ANT-'));

  const sessionId = buildSessionId('a'.repeat(80), 1700000123456);
  assert.ok(sessionId.length <= 61);
  assert.equal(resolveWebpayEnv('production'), 'production');
  assert.equal(resolveWebpayEnv(undefined), 'integration');
  assert.equal(isValidTbkToken('01ab23cd45ef6789'), true);
  assert.equal(isValidTbkToken('../evil'), false);
  assert.equal(mapPaymentTypeCode('VD'), 'Redcompra Débito');
});

test('computeAuthoritativeStoreTotalClp uses server prices and blocks bad/duplicate items', () => {
  const releases = new Map([
    ['rel-1', { priceClp: 12000, stockUnits: 5, title: 'Disco A' }],
    ['rel-2', { priceClp: 8500, stockUnits: 1, title: 'Disco B' }]
  ]);

  const ok = computeAuthoritativeStoreTotalClp(
    [
      { releaseId: 'rel-1', quantity: 2 },
      { releaseId: 'rel-2', quantity: 1 }
    ],
    releases
  );
  assert.equal(ok.error, null);
  assert.equal(ok.totalClp, 32500);

  const dup = computeAuthoritativeStoreTotalClp(
    [
      { releaseId: 'rel-1', quantity: 1 },
      { releaseId: 'rel-1', quantity: 2 }
    ],
    releases
  );
  assert.ok(dup.error);

  const overStock = computeAuthoritativeStoreTotalClp(
    [{ releaseId: 'rel-2', quantity: 2 }],
    releases
  );
  assert.ok(overStock.error);
});

test('parseWebpayReturnParams and stripWebpayReturnParamsFromUrl handle return query strings', () => {
  const parsed = parseWebpayReturnParams('?webpay=ok&token=abc123456789&order=CR-88&stage=BALANCE_50');
  assert.deepEqual(parsed, {
    outcome: 'ok',
    token: 'abc123456789',
    orderNumber: 'CR-88',
    stage: 'BALANCE_50'
  });
  assert.equal(parseWebpayReturnParams('?foo=bar'), null);
  assert.equal(
    stripWebpayReturnParamsFromUrl(
      'https://cronocassette.cl/?webpay=ok&token=abc123&order=CR-88&stage=BALANCE_50&keep=1#dash'
    ),
    '/?keep=1#dash'
  );
});
