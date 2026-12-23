import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Camera,
  Printer,
  Filter,
  Download,
  BarChart3,
  Cloud,
  Users,
  ReceiptText
} from 'lucide-react';
import {
  OrderStatus,
  CassetteOrder,
  UploadedAssetFile,
  FactoryOperator,
  IndexedPricingMatrix,
  CompensationConfig,
  OrderStageAssignment,
  TaxDocumentRecord
} from '../types';
import { FactoryRouteSheetModal } from './FactoryRouteSheetModal';
import { AdminPreflightQCModal } from './AdminPreflightQCModal';
import { ProductionInsightsPanel } from './ProductionInsightsPanel';
import { OrderStageAssignmentModal } from './OrderStageAssignmentModal';
import { OrderTaxDocumentsModal } from './OrderTaxDocumentsModal';
import { DEFAULT_INDEXED_PRICING } from '../lib/pricingEngine';
import { DEFAULT_COMPENSATION_CONFIG } from '../lib/compensationEngine';
import { downloadOrdersCsv } from '../lib/csvExport';
import { getAdjacentOrderStage } from '../lib/orderProgress';
import { getAssetDownloadHref, getAssetViewHref } from '../lib/googleDriveStorage';

interface FactoryKanbanProps {
  orders: CassetteOrder[];
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus, notes?: string) => void;
  onOpenPaymentModal?: (order: CassetteOrder) => void;
  onApprovePreflight?: (orderId: string, notes: string) => void;
  onRejectPreflight?: (orderId: string, issues: string[], notes: string) => void;
  onReplaceFileByAdmin?: (orderId: string, assetKey: string, file: UploadedAssetFile) => void;
  onSaveOrderStageAssignments?: (
    orderId: string,
    assignments: OrderStageAssignment[]
  ) => void | Promise<void>;
  onSaveOrderTaxDocuments?: (
    orderId: string,
    docs: TaxDocumentRecord[]
  ) => void | Promise<void>;
  operators?: FactoryOperator[];
  pricingMatrix?: IndexedPricingMatrix;
  compensationConfig?: CompensationConfig;
  activeOperatorName?: string;
}

export const KANBAN_STAGES: Array<{ id: OrderStatus; label: string; code: string; color: string }> = [
  { id: 'ORDER_PLACED_DEPOSIT_OK', label: 'Anticipo 50% Pagado (En Cola)', code: '01', color: 'border-amber-500' },
  { id: 'PREFLIGHT_QC', label: 'Preflight QC (Audio y Gráfica)', code: '02', color: 'border-blue-500' },
  { id: 'PROOF_SENT_TO_CLIENT', label: 'Prueba Digital Enviada', code: '03', color: 'border-indigo-500' },
  { id: 'MASTERING_AND_TAPE_CUT', label: 'Mastering y Corte Pancake', code: '04', color: 'border-purple-500' },
  { id: 'DUPLICATION_IN_PROGRESS', label: 'Duplicación en Curso', code: '05', color: 'border-yellow-500' },
  { id: 'PRINT_SHOP', label: 'Imprenta (UV / Carátulas)', code: '06', color: 'border-pink-500' },
  { id: 'ASSEMBLY_AND_PACKAGING', label: 'Ensamble Norelco y Sellado', code: '07', color: 'border-teal-500' },
  { id: 'QA_PASSED_AWAITING_BALANCE', label: 'QC Aprobado (Saldo 50% Pendiente)', code: '08', color: 'border-orange-500' },
  { id: 'BALANCE_SETTLED', label: '100% Pagado (Etiqueta Lista)', code: '09', color: 'border-emerald-500' },
  { id: 'DISPATCHED', label: 'Despachado con Seguimiento', code: '10', color: 'border-green-600' }
];

export const FactoryKanban: React.FC<FactoryKanbanProps> = ({
  orders,
  onUpdateOrderStatus,
  onOpenPaymentModal,
  onApprovePreflight,
  onRejectPreflight,
  onReplaceFileByAdmin,
  onSaveOrderStageAssignments,
  onSaveOrderTaxDocuments,
  operators = [],
  pricingMatrix = DEFAULT_INDEXED_PRICING,
  compensationConfig = DEFAULT_COMPENSATION_CONFIG,
  activeOperatorName = 'Jefe de Taller Crono'
}) => {
  const [selectedRouteOrder, setSelectedRouteOrder] = useState<CassetteOrder | null>(null);
  const [preflightReviewOrderId, setPreflightReviewOrderId] = useState<string | null>(null);
  const [stageAssignOrderId, setStageAssignOrderId] = useState<string | null>(null);
  const [taxDocsOrderId, setTaxDocsOrderId] = useState<string | null>(null);
  const [filterPriority, setFilterPriority] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'kanban' | 'catalog' | 'insights'>('kanban');

  const preflightReviewOrder = preflightReviewOrderId
    ? orders.find((o) => o.id === preflightReviewOrderId) || null
    : null;
  const stageAssignOrder = stageAssignOrderId
    ? orders.find((o) => o.id === stageAssignOrderId) || null
    : null;
  const taxDocsOrder = taxDocsOrderId
    ? orders.find((o) => o.id === taxDocsOrderId) || null
    : null;

  const [catalogItems, setCatalogItems] = useState([
    { sku: 'C0-BLK-01', name: 'Carcasa Negro Onyx Sólido C-0', stock: 12400, unitCostClp: 4100 },
    { sku: 'C0-CLR-02', name: 'Carcasa Cristal Estudio (Clear)', stock: 8300, unitCostClp: 4280 },
    { sku: 'C0-SMK-03', name: 'Carcasa Ahumado Translúcido', stock: 5400, unitCostClp: 4380 },
    { sku: 'CINTA-T1-FE', name: 'Pancake Cinta Férrica Tipo I (metros)', stock: 48000, unitCostClp: 15 },
    { sku: 'CINTA-T2-CR', name: 'Pancake Cinta Cromo/Cobalto Tipo II (metros)', stock: 21000, unitCostClp: 28 },
    { sku: 'IMP-UV-4C', name: 'Servicio Impresión UV Directa 4/4 (Proveedor 1)', stock: 850, unitCostClp: 700 },
    { sku: 'CAJA-NOR-CC', name: 'Estuche Norelco Cristal Estándar', stock: 15600, unitCostClp: 310 },
    { sku: 'SELL-CEL-01', name: 'Sellado Celofán Abre-Fácil (unidades)', stock: 12000, unitCostClp: 400 }
  ]);

  const filteredOrders = orders.filter((order) => {
    if (filterPriority !== 'ALL' && order.priority !== filterPriority) return false;
    return true;
  });

  const getStageIndex = (status: OrderStatus) => {
    return KANBAN_STAGES.findIndex((s) => s.id === status);
  };

  const advanceOrderStage = (order: CassetteOrder) => {
    const nextStageObj = getAdjacentOrderStage(order.status, 'next');
    if (nextStageObj) {
      onUpdateOrderStatus(
        order.id,
        nextStageObj.id,
        `${activeOperatorName} avanzó orden a ${nextStageObj.code} ${nextStageObj.label}`
      );
    }
  };

  const retreatOrderStage = (order: CassetteOrder) => {
    const prevStageObj = getAdjacentOrderStage(order.status, 'prev');
    if (prevStageObj) {
      onUpdateOrderStatus(
        order.id,
        prevStageObj.id,
        `${activeOperatorName} retrocedió orden a etapa anterior ${prevStageObj.code} ${prevStageObj.label}`
      );
    }
  };

  const formatPriorityLabel = (priority: CassetteOrder['priority']) => {
    if (priority === 'RUSH') return 'Urgente';
    if (priority === 'HIGH') return 'Alta';
    return 'Estándar';
  };

  return (
    <div className="space-y-5">
      {/* Barra Superior Backoffice ERP */}
      <div className="editorial-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span className="w-1.5 h-1.5 bg-[var(--accent-primary)] inline-block" />
            <span>ERP Planta · 10 Estaciones</span>
          </div>
          <h2 className="type-h2 font-bold text-[var(--text-primary)]">
            Control de Planta y ERP Kanban
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Flujo secuencial en tiempo real · Operador: <span className="font-semibold text-[var(--text-primary)]">{activeOperatorName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="editorial-panel-firm flex flex-wrap p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('kanban')}
              className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold transition-colors ${
                activeTab === 'kanban'
                  ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Flujo 10 Etapas ({filteredOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold transition-colors ${
                activeTab === 'catalog'
                  ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Inventario de Insumos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('insights')}
              className={`px-3 py-1.5 rounded-[var(--radius-control)] cursor-pointer font-semibold flex items-center gap-1.5 transition-colors ${
                activeTab === 'insights'
                  ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Insights de Producción</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-color)]">
            <Filter className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="bg-transparent text-[var(--text-primary)] text-xs font-medium focus:outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Todas las prioridades</option>
              <option value="RUSH" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Urgente (Rush 8 días)</option>
              <option value="HIGH" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Prioridad Alta</option>
              <option value="NORMAL" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Tirada Estándar</option>
            </select>
          </div>

          <button
            type="button"
            disabled={filteredOrders.length === 0}
            onClick={() => downloadOrdersCsv(filteredOrders, 'crono-erp-ordenes')}
            className="editorial-btn editorial-btn-primary px-3.5 py-2 text-xs"
            title="Exportar órdenes filtradas a CSV para inventario y finanzas"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV ({filteredOrders.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'kanban' && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-[3200px]">
            {KANBAN_STAGES.map((stage) => {
              const stageOrders = filteredOrders.filter((o) => o.status === stage.id);

              return (
                <div
                  key={stage.id}
                  className="editorial-panel-firm w-80 shrink-0 flex flex-col max-h-[750px] overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-color)] flex items-center justify-between gap-2">
                    <div className="truncate flex items-center gap-2">
                      <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
                        {stage.code}
                      </span>
                      <span className="font-display font-bold text-xs text-[var(--text-primary)] truncate">
                        {stage.label}
                      </span>
                    </div>
                    <span className="min-w-6 h-6 px-1.5 rounded-[var(--radius-badge)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-mono text-xs tabular-nums flex items-center justify-center font-bold">
                      {stageOrders.length}
                    </span>
                  </div>

                  <div className="p-3 space-y-3 overflow-y-auto flex-1">
                    {stageOrders.length === 0 ? (
                      <div className="text-center py-8 text-[var(--text-muted)] text-xs font-mono border border-dashed border-[var(--border-subtle)] rounded-[var(--radius-control)]">
                        Sin órdenes en esta etapa
                      </div>
                    ) : (
                      stageOrders.map((order) => {
                        const prevStage = getAdjacentOrderStage(order.status, 'prev');
                        const nextStage = getAdjacentOrderStage(order.status, 'next');
                        const cloudFilesCount = [
                          order.assets?.jCardFrontCover || order.assets?.jCardArtwork,
                          order.assets?.jCardInsideCover,
                          order.assets?.shellPrintSideA,
                          order.assets?.shellPrintSideB,
                          order.assets?.audioMasterSideA || order.assets?.audioSideA,
                          order.assets?.audioMasterSideB || order.assets?.audioSideB
                        ].filter((item) => Boolean(getAssetDownloadHref(item) || getAssetViewHref(item))).length;

                        return (
                          <div
                            key={order.id}
                            className="editorial-card-sm p-3.5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-xs text-[var(--text-primary)]">
                                {order.orderNumber}
                              </span>
                              <span
                                className="editorial-tag"
                                style={
                                  order.priority === 'RUSH'
                                    ? {
                                        backgroundColor: 'var(--status-danger-bg)',
                                        borderColor: 'var(--status-danger-border)',
                                        color: 'var(--status-danger-text)'
                                      }
                                    : order.priority === 'HIGH'
                                      ? {
                                          backgroundColor: 'var(--status-warn-bg)',
                                          borderColor: 'var(--status-warn-border)',
                                          color: 'var(--status-warn-text)'
                                        }
                                      : {
                                          backgroundColor: 'var(--bg-surface-alt)',
                                          color: 'var(--text-secondary)'
                                        }
                                }
                              >
                                {formatPriorityLabel(order.priority)}
                              </span>
                            </div>

                            <div>
                              <h4 className="font-display font-bold text-sm leading-snug text-[var(--text-primary)] truncate">
                                {order.artistName}
                              </h4>
                              <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                                {order.projectTitle}
                              </p>
                            </div>

                            <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)] flex items-center gap-1.5 flex-wrap">
                              <span>{order.config.quantity} uds</span>
                              <span>·</span>
                              <span className="font-bold text-[var(--text-primary)] bg-[var(--accent-tint)] px-1 rounded-[var(--radius-badge)]">
                                C-{order.quote.bracketedCLength}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-[var(--border-color)] inline-block"
                                  style={{ backgroundColor: order.shellColorHex }}
                                />
                                {order.shellColorName}
                              </span>
                            </div>

                            <div className="editorial-panel p-2.5 text-[11px] font-mono tabular-nums space-y-1">
                              <div className="flex justify-between">
                                <span className="text-[var(--text-muted)]">Anticipo (50%):</span>
                                <span className="font-bold" style={{ color: 'var(--status-ok-text)' }}>
                                  {order.depositPaid ? 'Pagado' : 'Pendiente'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-[var(--text-muted)]">Saldo (50%):</span>
                                <span
                                  className="font-bold"
                                  style={{
                                    color: order.balancePaid ? 'var(--status-ok-text)' : 'var(--status-warn-text)'
                                  }}
                                >
                                  {order.balancePaid
                                    ? 'Pagado'
                                    : `$${(order.quote.balanceDueAmountClp || 0).toLocaleString('es-CL')} CLP`}
                                </span>
                              </div>
                            </div>

                            {order.status === 'QA_PASSED_AWAITING_BALANCE' && !order.balancePaid && (
                              <div
                                className="p-2.5 rounded-[var(--radius-control)] border text-xs"
                                style={{
                                  backgroundColor: 'var(--status-warn-bg)',
                                  borderColor: 'var(--status-warn-border)',
                                  color: 'var(--status-warn-text)'
                                }}
                              >
                                <div className="font-bold flex items-center gap-1.5">
                                  <Camera className="w-3.5 h-3.5" /> Foto QC verificada
                                </div>
                                <div className="mt-1 text-[11px]">Esperando cobro del saldo 50% previo a despacho.</div>
                                {onOpenPaymentModal && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenPaymentModal(order)}
                                    className="editorial-btn editorial-btn-primary mt-2 w-full py-1.5 text-[11px]"
                                  >
                                    Cobrar Saldo 50% (Webpay)
                                  </button>
                                )}
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[11px] font-mono px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)]">
                              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                                <Cloud className="w-3.5 h-3.5" />
                                <span>Archivos en nube</span>
                              </span>
                              <span
                                className="font-bold tabular-nums"
                                style={{
                                  color: cloudFilesCount > 0 ? 'var(--status-ok-text)' : 'var(--status-warn-text)'
                                }}
                              >
                                {cloudFilesCount}/6 listos
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setPreflightReviewOrderId(order.id)}
                              className={`editorial-btn w-full py-2 px-3 text-xs ${
                                order.status === 'PREFLIGHT_QC' ? 'editorial-btn-primary' : 'editorial-btn-ghost'
                              }`}
                              title="Inspeccionar y descargar archivos técnicos de audio y gráfica"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Revisión taller QC / Descargar</span>
                            </button>

                            <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                              {(prevStage || nextStage) && (
                                <div className="flex items-center gap-2">
                                  {prevStage && (
                                    <button
                                      type="button"
                                      onClick={() => retreatOrderStage(order)}
                                      className="editorial-btn editorial-btn-ghost flex-1 px-2 py-1.5 text-[11px]"
                                      title={`Volver a etapa anterior: ${prevStage.code} ${prevStage.label}`}
                                      aria-label={`Retroceder orden ${order.orderNumber} a etapa anterior ${prevStage.label}`}
                                    >
                                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                                      <span>Etapa ant.</span>
                                    </button>
                                  )}

                                  {nextStage && (
                                    <button
                                      type="button"
                                      onClick={() => advanceOrderStage(order)}
                                      className="editorial-btn editorial-btn-ink flex-1 px-2 py-1.5 text-[11px]"
                                      title={`Avanzar a siguiente etapa: ${nextStage.code} ${nextStage.label}`}
                                      aria-label={`Avanzar orden ${order.orderNumber} a siguiente etapa ${nextStage.label}`}
                                    >
                                      <span>Avanzar</span>
                                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                    </button>
                                  )}
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => setStageAssignOrderId(order.id)}
                                className="editorial-btn editorial-btn-ghost w-full px-2.5 py-1.5 text-[11px]"
                                title="Asignar operadores y registrar horas reales por etapa"
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>
                                  Operadores / Horas
                                  {order.stageAssignments && order.stageAssignments.length > 0
                                    ? ` (${order.stageAssignments.filter((a) => a.completed).length}/${order.stageAssignments.length})`
                                    : ''}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setTaxDocsOrderId(order.id)}
                                className="editorial-btn editorial-btn-ghost w-full px-2.5 py-1.5 text-[11px]"
                                title="Registrar o revisar Boleta / Factura SII de esta orden"
                              >
                                <ReceiptText className="w-3.5 h-3.5" />
                                <span>
                                  Boleta / Factura
                                  {order.taxDocuments && order.taxDocuments.length > 0
                                    ? ` (${order.taxDocuments.length})`
                                    : ''}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setSelectedRouteOrder(order)}
                                className="editorial-btn editorial-btn-ghost w-full px-2.5 py-1.5 text-[11px]"
                                title="Imprimir Hoja de Ruta de 1 Página"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Hoja de ruta</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'catalog' && (
        <div className="editorial-card p-6">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                Inventario de Materias Primas e Insumos
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Control referencial de insumos físicos y costos unitarios base en Pesos Chilenos (CLP)
              </p>
            </div>
            <span className="editorial-tag bg-[var(--bg-surface-alt)] text-[var(--text-primary)]">
              {catalogItems.length} líneas activas
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] font-mono text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="py-2.5 px-3 font-semibold">SKU</th>
                  <th className="py-2.5 px-3 font-semibold">Descripción insumo</th>
                  <th className="py-2.5 px-3 font-semibold">Stock en taller</th>
                  <th className="py-2.5 px-3 font-semibold">Costo unitario</th>
                  <th className="py-2.5 px-3 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {catalogItems.map((item, idx) => (
                  <tr key={item.sku} className="hover:bg-[var(--bg-surface-alt)] transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-[var(--text-primary)]">
                      {item.sku}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[var(--text-primary)]">
                      {item.name}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <span>{item.stock.toLocaleString('es-CL')} uds</span>
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...catalogItems];
                            copy[idx] = { ...copy[idx], stock: copy[idx].stock + 1000 };
                            setCatalogItems(copy);
                          }}
                          className="editorial-btn editorial-btn-ghost px-2 py-0.5 text-[11px]"
                        >
                          +1.000
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-[var(--text-primary)]">
                      ${item.unitCostClp.toLocaleString('es-CL')} CLP
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className="editorial-tag"
                        style={{
                          backgroundColor: 'var(--status-ok-bg)',
                          borderColor: 'var(--status-ok-border)',
                          color: 'var(--status-ok-text)'
                        }}
                      >
                        En stock
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'insights' && (
        <ProductionInsightsPanel orders={filteredOrders} />
      )}

      {selectedRouteOrder && (
        <FactoryRouteSheetModal
          isOpen={!!selectedRouteOrder}
          onClose={() => setSelectedRouteOrder(null)}
          order={selectedRouteOrder}
        />
      )}

      {preflightReviewOrder && (
        <AdminPreflightQCModal
          order={preflightReviewOrder}
          onClose={() => setPreflightReviewOrderId(null)}
          activeOperatorName={activeOperatorName}
          onApprovePreflight={(orderId, notes) => {
            if (onApprovePreflight) {
              onApprovePreflight(orderId, notes);
            } else {
              onUpdateOrderStatus(orderId, 'MASTERING_AND_TAPE_CUT', `Preflight aprobado por ${activeOperatorName}: ${notes}`);
            }
            setPreflightReviewOrderId(null);
          }}
          onRejectPreflight={(orderId, issues, notes) => {
            if (onRejectPreflight) {
              onRejectPreflight(orderId, issues, notes);
            } else {
              onUpdateOrderStatus(orderId, 'PREFLIGHT_QC', `Observaciones: ${issues.join(', ')}. ${notes}`);
            }
            setPreflightReviewOrderId(null);
          }}
          onReplaceFileByAdmin={(orderId, assetKey, file) => {
            if (onReplaceFileByAdmin) {
              onReplaceFileByAdmin(orderId, assetKey, file);
            }
          }}
        />
      )}

      {stageAssignOrder && (
        <OrderStageAssignmentModal
          order={stageAssignOrder}
          pricingMatrix={pricingMatrix}
          compensationConfig={compensationConfig}
          operators={operators}
          onClose={() => setStageAssignOrderId(null)}
          onSave={async (orderId, assignments) => {
            if (onSaveOrderStageAssignments) {
              await onSaveOrderStageAssignments(orderId, assignments);
            }
          }}
        />
      )}

      {taxDocsOrder && (
        <OrderTaxDocumentsModal
          order={taxDocsOrder}
          onClose={() => setTaxDocsOrderId(null)}
          onSave={async (orderId, docs) => {
            if (onSaveOrderTaxDocuments) {
              await onSaveOrderTaxDocuments(orderId, docs);
            }
          }}
        />
      )}
    </div>
  );
};
