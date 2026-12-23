import React, { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  ShieldCheck,
  Printer,
  CreditCard,
  Bookmark,
  Trash2,
  Edit3,
  RefreshCw,
  Share2,
  AlertTriangle,
  Layers,
  ArrowRight,
  Cloud,
  UserCheck,
  ReceiptText,
  ExternalLink,
  BellRing
} from 'lucide-react';
import {
  CassetteOrder,
  OrderStatus,
  DigitalProofData,
  SavedQuote,
  IndexedPricingMatrix,
  ProjectAssetPackage,
  UploadedAssetFile,
  UserProfile
} from '../types';
import { formatPrintMethodLabel, formatJCardLabel } from '../lib/pricingEngine';
import { KANBAN_STAGES } from './FactoryKanban';
import { FactoryRouteSheetModal } from './FactoryRouteSheetModal';
import { ArtworkPreflightModal } from './ArtworkPreflightModal';
import { ProductionMetricsCard } from './ProductionMetricsCard';
import { ProjectFilesModal } from './ProjectFilesModal';
import { ClientProfilePanel } from './ClientProfilePanel';
import { getAssetDownloadHref, getAssetViewHref } from '../lib/googleDriveStorage';
import {
  formatTaxDocKindLabel,
  formatTaxDocStageLabel,
  isProfileBillingComplete,
  sanitizeHttpsUrl
} from '../lib/taxDocuments';

interface ClientDashboardProps {
  orders: CassetteOrder[];
  savedQuotes: SavedQuote[];
  currentUser?: UserProfile | null;
  onUpdateUserProfile?: (patch: Partial<UserProfile>) => Promise<void> | void;
  onNewProject: () => void;
  onOpenPaymentModal: (order: CassetteOrder) => void;
  onApproveProof: (orderId: string, proof: DigitalProofData) => void;
  onEditQuote: (quote: SavedQuote) => void;
  onUpdateQuotePricing: (quoteId: string) => void;
  onDeleteQuote: (quoteId: string) => void;
  onConvertQuoteToOrder: (quote: SavedQuote) => void;
  onUpdateQuoteAsset?: (quoteId: string, assetKey: keyof ProjectAssetPackage, file: UploadedAssetFile) => Promise<void> | void;
  onUpdateOrderAsset?: (orderId: string, assetKey: keyof ProjectAssetPackage, file: UploadedAssetFile) => Promise<void> | void;
  onNotify?: (msg: string) => void;
  pricingMatrix: IndexedPricingMatrix;
}

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  orders,
  savedQuotes,
  currentUser,
  onUpdateUserProfile,
  onNewProject,
  onOpenPaymentModal,
  onApproveProof,
  onEditQuote,
  onUpdateQuotePricing,
  onDeleteQuote,
  onConvertQuoteToOrder,
  onUpdateQuoteAsset,
  onUpdateOrderAsset,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<'quotes' | 'orders' | 'profile'>(
    savedQuotes.length > 0 ? 'quotes' : 'orders'
  );
  const [selectedRouteOrder, setSelectedRouteOrder] = useState<CassetteOrder | null>(null);
  const [proofingOrder, setProofingOrder] = useState<CassetteOrder | null>(null);
  const [filesTarget, setFilesTarget] = useState<{ kind: 'quote' | 'order'; id: string } | null>(null);
  const [copiedSerial, setCopiedSerial] = useState<string | null>(null);
  const [deletingQuoteId, setDeletingQuoteId] = useState<string | null>(null);

  const balanceDueOrders = orders.filter(
    (order) => order.status === 'QA_PASSED_AWAITING_BALANCE' && !order.balancePaid
  );
  const profileComplete = isProfileBillingComplete(currentUser);

  const activeFilesQuote =
    filesTarget?.kind === 'quote' ? savedQuotes.find((q) => q.id === filesTarget.id) || null : null;
  const activeFilesOrder =
    filesTarget?.kind === 'order' ? orders.find((o) => o.id === filesTarget.id) || null : null;

  const getStageIndex = (status: OrderStatus) => {
    return KANBAN_STAGES.findIndex((s) => s.id === status);
  };

  const handleCopyShareLink = (serial: string) => {
    const url = `${window.location.origin}/#quote-${serial}`;
    navigator.clipboard?.writeText(url);
    setCopiedSerial(serial);
    setTimeout(() => setCopiedSerial(null), 3000);
  };

  return (
    <div className="space-y-8">
      {/* Cabecera Portal del Cliente */}
      <div className="editorial-card p-6 sm:p-7 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
            Portal del Cliente
          </p>
          <h1 className="type-h1 font-bold text-[var(--text-primary)]">
            Mis Cotizaciones y Proyectos
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Administra presupuestos guardados, material gráfico, masters y avance de fabricación en taller.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="editorial-btn editorial-btn-primary px-4 py-2.5 text-xs whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva cotización</span>
        </button>
      </div>

      {/* Alerta destacada cuando hay órdenes terminadas esperando saldo final 50% */}
      {balanceDueOrders.length > 0 && (
        <div
          className="editorial-card p-5 space-y-3 border-2"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)'
          }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] font-bold text-[var(--status-warn-text)]">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>
              {balanceDueOrders.length === 1
                ? '¡Tu edición está terminada! — Saldo 50% pendiente'
                : `Tienes ${balanceDueOrders.length} ediciones terminadas esperando saldo final 50%`}
            </span>
          </div>

          <div className="space-y-2.5">
            {balanceDueOrders.map((order) => (
              <div
                key={order.id}
                className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{order.orderNumber}</strong> · {order.config.quantity} cassettes · Control de calidad aprobado
                  </div>
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {order.artistName} — {order.projectTitle}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Una vez pagado el saldo final, preparamos tu despacho inmediato.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPaymentModal(order)}
                  className="editorial-btn editorial-btn-primary px-5 py-2.5 text-xs whitespace-nowrap"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    Pagar saldo 50% (${order.quote.balanceDueAmountClp.toLocaleString('es-CL')} CLP)
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tarjeta de Métricas D3 */}
      <ProductionMetricsCard orders={orders} onGoToNewProject={onNewProject} />

      {/* Pestañas editoriales */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-color)] pb-3 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('quotes')}
          className={`px-4 py-2 rounded-[var(--radius-control)] border cursor-pointer flex items-center gap-2 transition-colors ${
            activeTab === 'quotes'
              ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-color)]'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Cotizaciones guardadas ({savedQuotes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 rounded-[var(--radius-control)] border cursor-pointer flex items-center gap-2 transition-colors ${
            activeTab === 'orders'
              ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-color)]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Órdenes activas ({orders.length})</span>
        </button>

        {currentUser && (
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-[var(--radius-control)] border cursor-pointer flex items-center gap-2 transition-colors ${
              activeTab === 'profile'
                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--border-strong)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-color)]'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Mis Datos y Facturación</span>
            {!profileComplete && (
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" title="Faltan datos por completar" />
            )}
          </button>
        )}
      </div>

      {activeTab === 'quotes' && (
        <div className="space-y-5">
          {savedQuotes.length === 0 ? (
            <div className="editorial-card p-12 text-center space-y-3 text-xs">
              <Bookmark className="w-9 h-9 mx-auto text-[var(--text-muted)]" />
              <div className="font-display font-bold text-base text-[var(--text-primary)]">
                No tienes cotizaciones guardadas
              </div>
              <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                Configura tu proyecto paso a paso y guarda un presupuesto serializado para conocer el valor hoy y subir los archivos finales más adelante.
              </p>
              <button
                type="button"
                onClick={onNewProject}
                className="editorial-btn editorial-btn-primary mt-2 px-4 py-2 text-xs"
              >
                Crear primera cotización
              </button>
            </div>
          ) : (
            savedQuotes.map((sq) => {
              const audioA = sq.assets?.audioMasterSideA || sq.assets?.audioSideA;
              const audioB = sq.assets?.audioMasterSideB || sq.assets?.audioSideB;
              const jCardFront = sq.assets?.jCardFrontCover || sq.assets?.jCardArtwork;
              const hasAudio = Boolean(
                (getAssetDownloadHref(audioA) || getAssetViewHref(audioA)) &&
                (getAssetDownloadHref(audioB) || getAssetViewHref(audioB))
              );
              const hasArtwork = Boolean(
                (getAssetDownloadHref(jCardFront) || getAssetViewHref(jCardFront)) &&
                (getAssetDownloadHref(sq.assets?.shellPrintSideA) || getAssetViewHref(sq.assets?.shellPrintSideA))
              );

              return (
                <div
                  key={sq.id}
                  className="editorial-card p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-secondary)]">
                        <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                          {sq.quoteSerial}
                        </span>
                        <span>·</span>
                        <span>CAT {sq.catalogNumber || 'S/N'}</span>
                        <span>·</span>
                        <span>{sq.config.quantity} copias</span>
                        <span>·</span>
                        <span>{new Date(sq.createdAt).toLocaleDateString('es-CL')}</span>
                      </div>

                      <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                        {sq.artistName} — {sq.projectTitle}
                      </h3>

                      <div className="text-xs font-mono text-[var(--text-secondary)] flex flex-wrap gap-2">
                        <span>{sq.shellColorName}</span>
                        <span>·</span>
                        <span>C-{sq.quote.bracketedCLength}</span>
                        <span>·</span>
                        <span>{sq.config.tapeFormulation === 'TYPE_I_FERRIC' ? 'Tipo I Férrico' : 'Tipo II Cromo'}</span>
                        <span>·</span>
                        <span>{formatPrintMethodLabel(sq.config.printMethod)}</span>
                        <span>·</span>
                        <span>{formatJCardLabel(sq.config.jCardType)}</span>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums">
                      <div className="text-[11px] text-[var(--text-muted)] uppercase">Presupuesto total</div>
                      <div className="text-xl font-bold text-[var(--text-primary)]">
                        ${sq.quote.totalAmountClp.toLocaleString('es-CL')} CLP
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        Anticipo 50%: ${sq.quote.depositAmountClp.toLocaleString('es-CL')} CLP
                      </div>
                    </div>
                  </div>

                  <div className="editorial-panel-firm grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">Master de Audio A/B</span>
                      {hasAudio ? (
                        <span className="text-[var(--status-ok-text)] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cargado
                        </span>
                      ) : (
                        <span className="text-[var(--status-warn-text)] font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Pendiente
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">Archivos Gráficos (J-Card y UV)</span>
                      {hasArtwork ? (
                        <span className="text-[var(--status-ok-text)] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cargado
                        </span>
                      ) : (
                        <span className="text-[var(--status-warn-text)] font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Pendiente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditQuote(sq)}
                        className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Abrir y editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onUpdateQuotePricing(sq.id)}
                        className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                        title="Recalcula el presupuesto con los valores vigentes de la fábrica"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                        <span>Actualizar valores</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFilesTarget({ kind: 'quote', id: sq.id })}
                        className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Subir archivos (Drive)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(sq.quoteSerial)}
                        className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{copiedSerial === sq.quoteSerial ? 'Enlace copiado' : 'Compartir'}</span>
                      </button>

                      {deletingQuoteId === sq.id ? (
                        <div className="flex items-center gap-1.5 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-[var(--radius-control)] px-2.5 py-1 text-xs">
                          <span className="font-bold text-[var(--status-danger-text)]">¿Eliminar?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteQuote(sq.id);
                              setDeletingQuoteId(null);
                            }}
                            className="px-2 py-0.5 rounded-[2px] bg-rose-600 text-white font-semibold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingQuoteId(null)}
                            className="px-2 py-0.5 rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-primary)] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeletingQuoteId(sq.id)}
                          aria-label={`Eliminar cotización ${sq.quoteSerial}`}
                          className="p-2 rounded-[var(--radius-control)] text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer transition-colors"
                          title="Eliminar cotización"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {sq.status === 'CONVERTED_TO_ORDER' ? (
                      <span className="editorial-tag bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)] px-3 py-1.5">
                        Convertida en orden de taller
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onConvertQuoteToOrder(sq)}
                        className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
                      >
                        <span>Concretar y pagar 50%</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-6">
          {orders.length === 0 ? (
            <div className="editorial-card p-12 text-center space-y-3 text-xs">
              <Layers className="w-9 h-9 mx-auto text-[var(--text-muted)]" />
              <div className="font-display font-bold text-base text-[var(--text-primary)]">
                No tienes órdenes activas
              </div>
              <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                Cuando concretes una cotización y abones el 50% de anticipo, tu proyecto entrará a revisión técnica y duplicación en planta.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const currentStageIdx = getStageIndex(order.status);

              return (
                <div
                  key={order.id}
                  className="editorial-card p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-secondary)]">
                        <span className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)]">
                          {order.orderNumber}
                        </span>
                        <span>·</span>
                        <span>CAT {order.catalogNumber}</span>
                        <span>·</span>
                        <span>{order.config.quantity} cassettes</span>
                        {order.quoteSerial && (
                          <>
                            <span>·</span>
                            <span>Ref {order.quoteSerial}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                        {order.artistName} — {order.projectTitle}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-[11px] text-[var(--text-muted)] uppercase">Total orden</div>
                        <div className="font-bold text-base text-[var(--text-primary)]">
                          ${order.quote.totalAmountClp.toLocaleString('es-CL')} CLP
                        </div>
                      </div>

                      {order.status === 'QA_PASSED_AWAITING_BALANCE' && !order.balancePaid ? (
                        <button
                          type="button"
                          onClick={() => onOpenPaymentModal(order)}
                          className="editorial-btn editorial-btn-primary px-4 py-2 text-xs"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>
                            Pagar saldo 50% (${order.quote.balanceDueAmountClp.toLocaleString('es-CL')} CLP)
                          </span>
                        </button>
                      ) : order.balancePaid ? (
                        <div className="editorial-tag bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)] px-3 py-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>100% pagado</span>
                        </div>
                      ) : (
                        <div className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)] px-3 py-1.5">
                          {order.depositPaid ? 'Anticipo 50% pagado' : 'Anticipo pendiente'}
                        </div>
                      )}
                    </div>
                  </div>

                  {order.preflightReview && (
                    <div
                      className={`p-3.5 rounded-[var(--radius-control)] border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        order.preflightReview.status === 'APPROVED'
                          ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)]'
                          : order.preflightReview.status === 'REJECTED_NEEDS_CHANGES'
                            ? 'bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger-text)]'
                            : 'bg-[var(--status-info-bg)] border-[var(--status-info-border)] text-[var(--status-info-text)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          Revisión técnica:{' '}
                          <strong>
                            {order.preflightReview.status === 'APPROVED'
                              ? 'Archivos aprobados para taller'
                              : order.preflightReview.status === 'REJECTED_NEEDS_CHANGES'
                                ? 'Requiere ajustes en gráficas o audio'
                                : 'En cola de revisión por técnico de taller'}
                          </strong>
                        </span>
                      </div>
                      {order.preflightReview.operatorNotes && (
                        <span className="text-[11px] italic">
                          Nota: &quot;{order.preflightReview.operatorNotes}&quot;
                        </span>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap justify-between items-center text-xs gap-2">
                      <span className="text-[var(--text-secondary)] font-semibold">Progreso de fabricación (10 etapas)</span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        Etapa {currentStageIdx + 1} de 10 · {KANBAN_STAGES[currentStageIdx]?.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                      {KANBAN_STAGES.map((stage, idx) => {
                        const isDone = idx < currentStageIdx;
                        const isCurrent = idx === currentStageIdx;

                        return (
                          <div
                            key={stage.id}
                            className={`p-2 rounded-[var(--radius-badge)] border text-center transition-colors ${
                              isCurrent
                                ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border-[var(--accent-primary)] font-bold'
                                : isDone
                                  ? 'bg-[var(--status-ok-border)] text-white border-[var(--border-color)] font-semibold'
                                  : 'bg-[var(--bg-surface-alt)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <div className="text-[10px] font-mono leading-none">{stage.code}</div>
                            <div className="text-[9px] truncate mt-1">{stage.label.split(' ')[0]}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Documentos tributarios adjuntos por taller (Boleta / Factura) */}
                  <div className="editorial-panel-firm p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <ReceiptText className="w-4 h-4 text-[var(--accent-primary)]" />
                        <span>Documentos tributarios (SII)</span>
                      </span>
                      {(!order.taxDocuments || order.taxDocuments.length === 0) && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          Boleta / factura pendiente de emisión
                        </span>
                      )}
                    </div>

                    {order.taxDocuments && order.taxDocuments.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {order.taxDocuments.map((taxDoc) => {
                          const safeLink = sanitizeHttpsUrl(taxDoc.pdfUrl);
                          return (
                            <div
                              key={taxDoc.id}
                              className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] p-2.5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="space-y-0.5 font-mono text-[11px]">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {formatTaxDocKindLabel(taxDoc.kind)}
                                  </span>
                                  <span className="text-[var(--text-muted)]">·</span>
                                  <span className="text-[var(--text-secondary)]">
                                    {formatTaxDocStageLabel(taxDoc.stage)}
                                  </span>
                                </div>
                                <div className="text-[var(--text-secondary)]">
                                  Folio #{taxDoc.folio} · ${Math.round(taxDoc.amountClp).toLocaleString('es-CL')} CLP · {taxDoc.issuedAt}
                                </div>
                              </div>

                              {safeLink && (
                                <a
                                  href={safeLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="editorial-btn editorial-btn-ghost px-2.5 py-1 text-[11px]"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Ver / Descargar PDF</span>
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)] text-xs">
                    <div className="flex items-center gap-4 font-mono text-[var(--text-secondary)] text-[11px]">
                      <span>Transportista: {order.shipping?.carrierMethod?.toUpperCase() || 'STARKEN'}</span>
                      {order.trackingNumber && (
                        <span className="font-bold text-[var(--text-primary)]">
                          Seguimiento: {order.trackingNumber}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status !== 'DISPATCHED' && (
                        <button
                          type="button"
                          onClick={() => setFilesTarget({ kind: 'order', id: order.id })}
                          className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                        >
                          <Cloud className="w-3.5 h-3.5" />
                          <span>Archivos en la nube</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedRouteOrder(order)}
                        className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Hoja de ruta</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setProofingOrder(order)}
                        className="editorial-btn editorial-btn-primary px-3.5 py-1.5 text-xs"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Prueba digital &amp; QC</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'profile' && currentUser && (
        <ClientProfilePanel
          user={currentUser}
          onSave={async (patch) => {
            if (onUpdateUserProfile) {
              await onUpdateUserProfile(patch);
            }
          }}
        />
      )}

      {selectedRouteOrder && (
        <FactoryRouteSheetModal
          isOpen={true}
          order={selectedRouteOrder}
          onClose={() => setSelectedRouteOrder(null)}
        />
      )}

      {proofingOrder && (
        <ArtworkPreflightModal
          isOpen={true}
          projectTitle={proofingOrder.projectTitle}
          artistName={proofingOrder.artistName}
          existingProof={proofingOrder.digitalProof}
          onClose={() => setProofingOrder(null)}
          onApproveProof={(proof) => {
            onApproveProof(proofingOrder.id, proof);
            setProofingOrder(null);
          }}
        />
      )}

      {(activeFilesQuote || activeFilesOrder) && (
        <ProjectFilesModal
          isOpen={true}
          onClose={() => setFilesTarget(null)}
          title={
            activeFilesQuote
              ? `${activeFilesQuote.artistName} — ${activeFilesQuote.projectTitle}`
              : `${activeFilesOrder!.artistName} — ${activeFilesOrder!.projectTitle}`
          }
          subtitle={
            activeFilesQuote
              ? `Cotización ${activeFilesQuote.quoteSerial} · CAT ${activeFilesQuote.catalogNumber}`
              : `Orden ${activeFilesOrder!.orderNumber} · CAT ${activeFilesOrder!.catalogNumber}`
          }
          catalogNumber={activeFilesQuote?.catalogNumber || activeFilesOrder?.catalogNumber}
          quoteSerial={activeFilesQuote?.quoteSerial || activeFilesOrder?.quoteSerial || activeFilesOrder?.orderNumber}
          ownerUid={activeFilesQuote?.userId || activeFilesOrder?.userId}
          assets={activeFilesQuote?.assets || activeFilesOrder?.assets || {}}
          onUpdateAsset={async (assetKey, file) => {
            if (activeFilesQuote && onUpdateQuoteAsset) {
              await onUpdateQuoteAsset(activeFilesQuote.id, assetKey, file);
            } else if (activeFilesOrder && onUpdateOrderAsset) {
              await onUpdateOrderAsset(activeFilesOrder.id, assetKey, file);
            }
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
