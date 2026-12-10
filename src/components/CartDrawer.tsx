import React, { useEffect, useState } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, Disc, Lock } from 'lucide-react';
import { CartItem, UserProfile } from '../types';

export interface StoreCheckoutPayload {
  buyerName: string;
  buyerEmail: string;
  shippingMethod: 'starken' | 'chilexpress' | 'pickup';
  shippingAddress: string;
  totalClp: number;
  items: CartItem[];
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (releaseId: string, quantity: number) => void;
  onRemoveItem: (releaseId: string) => void;
  onClearCart?: () => void;
  currentUser: UserProfile | null;
  onOpenAuthModal: () => void;
  onStartStoreCheckout: (payload: StoreCheckoutPayload) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  currentUser,
  onOpenAuthModal,
  onStartStoreCheckout
}) => {
  const [shippingMethod, setShippingMethod] = useState<'starken' | 'chilexpress' | 'pickup'>('starken');
  const [buyerName, setBuyerName] = useState(currentUser?.name || '');
  const [buyerEmail, setBuyerEmail] = useState(currentUser?.email || '');
  const [shippingAddress, setShippingAddress] = useState('');

  useEffect(() => {
    if (currentUser) {
      setBuyerName((prev) => prev || currentUser.name);
      setBuyerEmail((prev) => prev || currentUser.email);
    }
  }, [currentUser]);

  if (!isOpen) return null;

  const subtotalClp = cart.reduce((sum, item) => sum + item.release.priceClp * item.quantity, 0);

  let shippingCostClp = 3900;
  if (shippingMethod === 'chilexpress') {
    shippingCostClp = 5200;
  } else if (shippingMethod === 'pickup') {
    shippingCostClp = 0;
  }

  const totalClp = subtotalClp + shippingCostClp;

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }

    onStartStoreCheckout({
      buyerName: buyerName.trim() || currentUser.name,
      buyerEmail: buyerEmail.trim() || currentUser.email,
      shippingMethod,
      shippingAddress: shippingMethod === 'pickup' ? 'Retiro en Taller Crono Santiago' : shippingAddress.trim(),
      totalClp,
      items: cart
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] border-l border-[var(--border-color)] w-full max-w-md h-full flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[var(--text-primary)]" />
            <span className="font-display font-bold text-sm">
              Carro de compras ({cart.reduce((s, i) => s + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="editorial-btn editorial-btn-ghost w-8 h-8 p-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="p-10 my-auto text-center space-y-3 text-sm text-[var(--text-secondary)]">
            <Disc className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
            <div className="font-display font-bold text-base text-[var(--text-primary)]">
              Tu carro está vacío
            </div>
            <p className="text-xs leading-relaxed max-w-xs mx-auto">
              Explora el catálogo de ediciones en cassette y agrega tus títulos favoritos.
            </p>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="flex-1 flex flex-col justify-between overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {cart.map((item) => (
                <div
                  key={item.release.id}
                  className="editorial-panel-firm p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 truncate">
                    <span className="font-mono text-[10px] text-[var(--text-muted)] block uppercase">
                      {item.release.catalogNumber}
                    </span>
                    <h4 className="font-display font-bold text-sm text-[var(--text-primary)] truncate">
                      {item.release.title}
                    </h4>
                    <span className="text-xs text-[var(--text-secondary)] block truncate">
                      {item.release.artist}
                    </span>
                    <span className="font-mono text-sm font-bold text-[var(--text-primary)] block pt-0.5 tabular-nums">
                      ${(item.release.priceClp * item.quantity).toLocaleString('es-CL')} CLP
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center rounded-[var(--radius-control)] border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.release.id, item.quantity - 1)}
                        className="px-2.5 py-1 hover:bg-[var(--bg-surface-alt)] cursor-pointer font-mono font-bold"
                      >
                        -
                      </button>
                      <span className="px-2 font-mono font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.release.id, item.quantity + 1)}
                        className="px-2.5 py-1 hover:bg-[var(--bg-surface-alt)] cursor-pointer font-mono font-bold"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.release.id)}
                      aria-label={`Quitar ${item.release.title}`}
                      className="text-[var(--text-muted)] hover:text-[var(--status-danger-text)] p-1.5 rounded-[var(--radius-control)] hover:bg-[var(--status-danger-bg)] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="editorial-panel-firm p-3.5 text-xs space-y-2.5">
                <span className="font-semibold text-[var(--text-primary)] block">
                  Método de envío (Chile)
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'starken', label: 'Starken ($3.900)' },
                    { id: 'chilexpress', label: 'Chilexpress ($5.200)' },
                    { id: 'pickup', label: 'Retiro ($0)' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShippingMethod(opt.id as 'starken' | 'chilexpress' | 'pickup')}
                      className={`p-2 rounded-[var(--radius-control)] border text-center cursor-pointer text-[11px] font-semibold transition-colors ${
                        shippingMethod === opt.id
                          ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--bg-surface-invert)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-color)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Camila Silva"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    className="editorial-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="tu@correo.cl"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    className="editorial-input px-3 py-2 text-xs"
                  />
                </div>
                {shippingMethod !== 'pickup' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Dirección de despacho y comuna
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Calle, número, comuna, ciudad"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="editorial-input px-3 py-2 text-xs"
                    />
                  </div>
                )}
              </div>

              {!currentUser && (
                <div className="p-3 rounded-[var(--radius-control)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs flex items-center gap-2 text-[var(--status-warn-text)]">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Al continuar se solicitará iniciar sesión con Google para emitir tu comprobante.</span>
                </div>
              )}
            </div>

            <div className="p-5 border-t border-[var(--border-color)] bg-[var(--bg-surface-alt)] space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-mono uppercase text-[var(--text-secondary)]">Total con envío</span>
                <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  ${totalClp.toLocaleString('es-CL')} CLP
                </span>
              </div>

              <button
                type="submit"
                className="editorial-btn editorial-btn-primary w-full py-3 text-xs"
              >
                <span>{currentUser ? 'Pagar con Webpay Plus' : 'Conectar Google y pagar'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
