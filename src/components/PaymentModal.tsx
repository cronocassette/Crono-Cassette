import React, { useEffect, useState } from 'react';
import {
  X,
  CreditCard,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { auth } from '../firebase';
import {
  validateRutChileno,
  formatRutChileno,
  formatCLP,
  commitWebpayTransaction,
  WebpayVoucherData
} from '../services/transbankWebpay';
import {
  checkWebpayHealth,
  createRealWebpayTransaction,
  submitWebpayPostForm,
  WebpayHealthStatus
} from '../lib/webpayHelpers';
import type { StoreCheckoutPayload } from './CartDrawer';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string;
  orderId: string;
  projectTitle: string;
  artistName: string;
  stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE';
  amountClp: number;
  customerEmail: string;
  defaultRut?: string;
  storeCheckoutPayload?: StoreCheckoutPayload | null;
  initialVoucher?: WebpayVoucherData | null;
  onPaymentSuccess: (stage: 'DEPOSIT_50' | 'BALANCE_50' | 'STORE_PURCHASE', intentId: string, targetOrderId: string) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  orderNumber,
  orderId,
  projectTitle,
  artistName,
  stage,
  amountClp,
  customerEmail,
  defaultRut,
  storeCheckoutPayload,
  initialVoucher,
  onPaymentSuccess
}) => {
  const [health, setHealth] = useState<WebpayHealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(!initialVoucher);
  const [paymentMethod, setPaymentMethod] = useState<'DEBIT_REDCOMPRA' | 'CREDIT' | 'PREPAID'>('DEBIT_REDCOMPRA');
  const [selectedBank, setSelectedBank] = useState('Banco de Chile / Edwards');
  const [rutInput, setRutInput] = useState(defaultRut || '');
  const [installments, setInstallments] = useState<number>(1);
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardHolder, setCardHolder] = useState(artistName || '');
  const [isProcessing, setIsProcessing] = useState(false);
  const [voucher, setVoucher] = useState<WebpayVoucherData | null>(initialVoucher || null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || initialVoucher) return;
    let active = true;
    setCheckingHealth(true);
    checkWebpayHealth().then((status) => {
      if (!active) return;
      setHealth(status);
      setCheckingHealth(false);
    });
    return () => {
      active = false;
    };
  }, [isOpen, initialVoucher]);

  useEffect(() => {
    if (initialVoucher) {
      setVoucher(initialVoucher);
    }
  }, [initialVoucher]);

  if (!isOpen) return null;

  const isRealWebpayReady = Boolean(health?.ok && health.configured);
  const isRutValid = validateRutChileno(rutInput);

  const CHILEAN_BANKS = [
    'Banco de Chile / Edwards',
    'Banco Santander Chile',
    'BancoEstado / CuentaRUT',
    'BCI (Banco de Crédito e Inversiones)',
    'Scotiabank Chile',
    'Itaú Corpbanca',
    'Banco BICE',
    'Banco Security',
    'Banco Falabella'
  ];

  const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatRutChileno(e.target.value);
    setRutInput(formatted);
    if (errorMsg) setErrorMsg(null);
  };

  const handleStartRealWebpay = async () => {
    const user = auth.currentUser;
    if (!user) {
      setErrorMsg('Inicia sesión nuevamente para continuar con el pago seguro.');
      return;
    }
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const idToken = await user.getIdToken();
      const tx = await createRealWebpayTransaction(idToken, {
        stage,
        orderId,
        orderNumber,
        buyerName: storeCheckoutPayload?.buyerName || artistName,
        buyerEmail: storeCheckoutPayload?.buyerEmail || customerEmail,
        shippingMethod: storeCheckoutPayload?.shippingMethod,
        shippingAddress: storeCheckoutPayload?.shippingAddress,
        items: storeCheckoutPayload?.items.map((item) => ({
          releaseId: item.release.id,
          quantity: item.quantity
        }))
      });
      submitWebpayPostForm(tx.url, tx.token);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'No se pudo conectar con Transbank Webpay Plus.';
      setErrorMsg(message);
      setIsProcessing(false);
    }
  };

  const handleSimulatedPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRutValid) {
      setErrorMsg('El RUT ingresado no es válido según el algoritmo Módulo 11.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const token = `tbk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const result = await commitWebpayTransaction(
        token,
        {
          token,
          paymentMethod,
          bankCode: selectedBank,
          installments: paymentMethod === 'CREDIT' ? installments : 1,
          cardNumberLast4: cardNumber.replace(/[^0-9]/g, '').slice(-4) || '4242',
          cardholderRut: rutInput
        },
        `OC-${orderNumber}`,
        amountClp
      );

      setVoucher(result);
      setIsProcessing(false);

      setTimeout(() => {
        onPaymentSuccess(stage, result.authorizationCode, orderId);
      }, 500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error de conexión con la pasarela de pago.';
      setErrorMsg(message);
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="editorial-card w-full max-w-lg overflow-hidden my-8">
        <div className="bg-[#ED1C24] text-white px-6 py-3.5 flex items-center justify-between border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <div className="bg-white text-zinc-950 px-2 py-0.5 rounded-[2px] border border-black font-display font-bold text-xs flex items-center gap-1">
              <span className="text-[#ED1C24] font-black text-sm">webpay</span>
              <span className="bg-[#ED1C24] text-white text-[9px] px-1 rounded-[2px] font-mono font-bold">PLUS</span>
            </div>
            <div className="text-[11px] leading-tight">
              <span className="font-semibold block">Portal de Pago Seguro Chile</span>
              <span className="opacity-85 text-[10px]">
                {isRealWebpayReady
                  ? health?.env === 'production'
                    ? 'Transbank S.A. · Ambiente en vivo'
                    : 'Transbank S.A. · Ambiente de pruebas'
                  : 'Transbank S.A. · Webpay Plus'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pasarela de pago"
            className="text-white hover:bg-black/20 p-1.5 rounded-[var(--radius-control)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {voucher ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-[var(--radius-control)] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-center space-y-1.5">
              <CheckCircle2 className="w-9 h-9 text-[var(--status-ok-border)] mx-auto" />
              <h3 className="font-display font-bold text-base text-[var(--status-ok-text)]">
                Transacción aprobada
              </h3>
              <p className="text-xs text-[var(--status-ok-text)]">
                El pago fue registrado correctamente para tu orden en Crono Cassette.
              </p>
            </div>

            <div className="editorial-panel-firm p-4 font-mono text-xs space-y-2.5 tabular-nums">
              <div className="text-center border-b border-[var(--border-subtle)] pb-2">
                <span className="font-bold block text-[11px] uppercase">Comprobante Webpay Plus</span>
                <span className="text-[10px] text-[var(--text-muted)]">Transbank S.A. · Venta Normal</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <span className="text-[var(--text-muted)]">Comercio</span>
                <span className="font-semibold text-right">Crono Cassette</span>
                <span className="text-[var(--text-muted)]">Código Comercio</span>
                <span className="font-semibold text-right">{voucher.commerceCode}</span>
                <span className="text-[var(--text-muted)]">Orden de Compra</span>
                <span className="font-semibold text-right">{voucher.buyOrder}</span>
                <span className="text-[var(--text-muted)]">Cód. Autorización</span>
                <span className="font-bold text-right text-[var(--status-ok-text)]">{voucher.authorizationCode}</span>
                <span className="text-[var(--text-muted)]">Tipo de Pago</span>
                <span className="font-semibold text-right">{voucher.paymentMethodName}</span>
                <span className="text-[var(--text-muted)]">Tarjeta</span>
                <span className="font-semibold text-right">•••• {voucher.cardLast4Digits}</span>
                <span className="text-[var(--text-muted)]">Fecha</span>
                <span className="font-semibold text-right">{new Date(voucher.transactionDate).toLocaleString('es-CL')}</span>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-2 flex justify-between items-center text-sm">
                <span className="font-display font-bold">Total Pagado</span>
                <span className="font-bold text-[var(--status-ok-text)]">
                  {formatCLP(voucher.amountClp)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="editorial-btn editorial-btn-primary w-full py-3 text-xs"
            >
              <span>Continuar a Mis Proyectos →</span>
            </button>
          </div>
        ) : checkingHealth ? (
          <div className="p-8 text-center space-y-3 text-xs text-[var(--text-secondary)]">
            <div className="w-6 h-6 border-2 border-[#ED1C24] border-t-transparent rounded-full animate-spin mx-auto" />
            <p>Verificando disponibilidad de Transbank Webpay Plus...</p>
          </div>
        ) : isRealWebpayReady ? (
          <div className="p-6 space-y-5">
            <div className="editorial-panel-firm p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--status-warn-text)] font-bold block">
                  {stage === 'DEPOSIT_50'
                    ? 'Anticipo 50% de producción'
                    : stage === 'BALANCE_50'
                      ? 'Saldo final 50% / despacho'
                      : 'Compra Tienda de Ediciones'}
                </span>
                <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                  {projectTitle}
                </h4>
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  {artistName} · Orden #{orderNumber}
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase block">Total a pagar</span>
                <span className="font-mono font-bold text-lg text-[var(--status-ok-text)] tabular-nums">
                  {formatCLP(amountClp)}
                </span>
              </div>
            </div>

            <div className="editorial-panel p-4 space-y-2 text-xs text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--status-ok-border)]" />
                <span>Redirección segura a Transbank</span>
              </div>
              <p>
                Al continuar irás directamente al sitio oficial de <strong>Webpay Plus</strong> para
                pagar con Débito Redcompra, Tarjeta de Crédito (cuotas) o Prepago. Crono Cassette
                nunca almacena los datos de tu tarjeta.
              </p>
              {health?.env === 'integration' && (
                <p className="font-mono text-[11px] text-[var(--status-warn-text)] pt-1">
                  Ambiente de integración activo (tarjetas de prueba Transbank, sin cobro real).
                </p>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-[var(--radius-control)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger-text)] text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleStartRealWebpay}
              className="editorial-btn w-full py-3 px-4 text-xs bg-[#ED1C24] text-white hover:bg-[#d3161e] border-[#ED1C24]"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Redirigiendo a Transbank...</span>
                </>
              ) : (
                <>
                  <span>Ir a pagar {formatCLP(amountClp)} en Transbank</span>
                  <ExternalLink className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSimulatedPayment} className="p-6 space-y-5">
            <div
              className="p-3 rounded-[var(--radius-control)] border text-[11px] leading-relaxed flex items-start gap-2"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                borderColor: 'var(--status-warn-border)',
                color: 'var(--status-warn-text)'
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Modo prueba local (sin cobro real):</strong> el servidor de pagos Transbank
                aún no está desplegado en Firebase. Puedes probar el flujo completo aquí mientras
                terminamos la activación.
              </span>
            </div>

            <div className="editorial-panel-firm p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--status-warn-text)] font-bold block">
                  {stage === 'DEPOSIT_50'
                    ? 'Anticipo 50% de producción'
                    : stage === 'BALANCE_50'
                      ? 'Saldo final 50% / despacho'
                      : 'Compra Tienda de Ediciones'}
                </span>
                <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                  {projectTitle}
                </h4>
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  {artistName} · Orden #{orderNumber}
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase block">Total a pagar</span>
                <span className="font-mono font-bold text-lg text-[var(--status-ok-text)] tabular-nums">
                  {formatCLP(amountClp)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-2">
                Medio de pago (simulación)
              </label>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                {[
                  { id: 'DEBIT_REDCOMPRA', title: 'Redcompra', sub: 'Débito', iconCls: 'text-red-600' },
                  { id: 'CREDIT', title: 'Crédito', sub: 'Cuotas s/i', iconCls: 'text-sky-600' },
                  { id: 'PREPAID', title: 'Prepago', sub: 'MACH / Tenpo', iconCls: 'text-emerald-600' }
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as 'DEBIT_REDCOMPRA' | 'CREDIT' | 'PREPAID')}
                    className={`p-3 rounded-[var(--radius-control)] border text-center flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                      paymentMethod === m.id
                        ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--bg-surface-invert)] font-bold'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-color)]'
                    }`}
                  >
                    <CreditCard className={`w-4 h-4 ${paymentMethod === m.id ? 'text-[var(--accent-primary)]' : m.iconCls}`} />
                    <span className="text-xs">{m.title}</span>
                    <span className="text-[10px] opacity-75">{m.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'DEBIT_REDCOMPRA' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Institución bancaria
                </label>
                <select
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                  className="editorial-input px-3 py-2 text-xs"
                >
                  {CHILEAN_BANKS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}

            {paymentMethod === 'CREDIT' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Número de cuotas
                </label>
                <select
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                  className="editorial-input px-3 py-2 text-xs"
                >
                  <option value={1}>1 cuota (Sin interés) — {formatCLP(amountClp)}</option>
                  <option value={3}>3 cuotas sin interés de {formatCLP(amountClp / 3)}</option>
                  <option value={6}>6 cuotas sin interés de {formatCLP(amountClp / 6)}</option>
                  <option value={12}>12 cuotas sin interés de {formatCLP(amountClp / 12)}</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-[var(--text-primary)]">R.U.T. del titular</label>
                  {rutInput.trim().length > 0 && isRutValid && (
                    <span className="text-[11px] text-[var(--status-ok-text)] font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Válido
                    </span>
                  )}
                  {rutInput.trim().length > 0 && !isRutValid && (
                    <span className="text-[11px] text-[var(--status-danger-text)] font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Inválido
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ej. 76.543.210-3"
                  value={rutInput}
                  onChange={handleRutChange}
                  className={`editorial-input px-3 py-2 font-mono text-xs ${
                    rutInput.trim().length > 0 && !isRutValid ? '!border-[var(--status-danger-border)]' : ''
                  }`}
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-primary)] mb-1">Nombre en tarjeta</label>
                <input
                  type="text"
                  required
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="editorial-input px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="editorial-panel-firm p-3.5 text-xs space-y-2">
              <div className="flex justify-between items-center font-mono text-[10px] text-[var(--text-muted)]">
                <span>Tarjeta de prueba (simulada)</span>
                <span>Sin cobro real</span>
              </div>
              <input
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="editorial-input px-3 py-2 font-mono text-xs"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-[var(--radius-control)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger-text)] text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isProcessing || !isRutValid}
              className="editorial-btn w-full py-3 px-4 text-xs bg-[#ED1C24] text-white hover:bg-[#d3161e] border-[#ED1C24]"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Procesando prueba...</span>
                </>
              ) : (
                <>
                  <span>Simular pago {formatCLP(amountClp)}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
