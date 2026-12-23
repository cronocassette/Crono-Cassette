import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderEmailMessage,
  buildPayBalanceUrl,
  detectOrderEmailEvents,
  escapeHtml,
  sanitizeEmailAddress
} from '../../functions/src/emailTemplates';

test('escapeHtml neutralizes XSS payloads in dynamic email fields', () => {
  const escaped = escapeHtml('<script>alert("xss")</script> & \'test\'');
  assert.equal(escaped.includes('<script>'), false);
  assert.equal(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('sanitizeEmailAddress accepts valid emails and rejects malformed ones', () => {
  assert.equal(sanitizeEmailAddress('  Cliente@Sello.cl '), 'cliente@sello.cl');
  assert.equal(sanitizeEmailAddress('not-an-email'), null);
  assert.equal(sanitizeEmailAddress('bad\n@evil.com'), null);
});

test('detectOrderEmailEvents detects QA balance due, deposit, dispatch, and new tax docs without duplicates', () => {
  const before = {
    depositPaid: false,
    balancePaid: false,
    status: 'ASSEMBLY_AND_PACKAGING',
    taxDocuments: [{ id: 'tax-1', kind: 'BOLETA_39', stage: 'DEPOSIT_50', folio: '100', amountClp: 100000, issuedAt: '2026-12-20' }]
  };
  const after = {
    depositPaid: true,
    balancePaid: false,
    status: 'QA_PASSED_AWAITING_BALANCE',
    taxDocuments: [
      { id: 'tax-1', kind: 'BOLETA_39', stage: 'DEPOSIT_50', folio: '100', amountClp: 100000, issuedAt: '2026-12-20' },
      { id: 'tax-2', kind: 'FACTURA_33', stage: 'BALANCE_50', folio: '101', amountClp: 100000, issuedAt: '2026-12-22', pdfUrl: 'https://drive.google.com/file/101' }
    ]
  };

  const events = detectOrderEmailEvents(before, after, 'ord-123');
  assert.deepEqual(
    events.map((e) => e.kind),
    ['DEPOSIT_CONFIRMED', 'QA_READY_BALANCE_DUE', 'TAX_DOCUMENT_ADDED']
  );
  assert.equal(events[2].taxDoc?.folio, '101');
});

test('buildOrderEmailMessage escapes user text and builds safe pay link for QA_READY_BALANCE_DUE', () => {
  const url = buildPayBalanceUrl('https://evil.attacker.com', 'ord-42');
  assert.equal(url, 'https://cronocassette.cl/?view=dashboard&payOrder=ord-42');

  const msg = buildOrderEmailMessage(
    { kind: 'QA_READY_BALANCE_DUE', eventKey: 'ord-42_QA_READY_BALANCE_DUE' },
    {
      orderNumber: 'CR-2026-042',
      customerName: 'Ana <b>Rock</b>',
      artistName: 'Banda <script>',
      projectTitle: 'Album Demo',
      config: { quantity: 100 },
      quote: { balanceDueAmountClp: 350000 }
    },
    'ord-42',
    'https://cronocassette.cl'
  );
  assert.ok(msg.subject.includes('CR-2026-042'));
  assert.ok(msg.html.includes('https://cronocassette.cl/?view=dashboard&amp;payOrder=ord-42'));
  assert.equal(msg.html.includes('<script>'), false);
  assert.equal(msg.html.includes('<b>Rock</b>'), false);
});
