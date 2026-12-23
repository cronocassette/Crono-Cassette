import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Wallet,
  Wrench,
  Printer,
  TrendingUp,
  CheckCircle2,
  Clock
} from 'lucide-react';
import type {
  CassetteOrder,
  CompensationConfig,
  FactoryOperator,
  IndexedPricingMatrix
} from '../types';
import {
  computeMonthlyPayoutReport,
  downloadMonthlyPayoutCsv,
  formatMonthKeyEs,
  getAvailableOrderMonths,
  getCurrentMonthKey
} from '../lib/payoutEngine';

const formatClp = (val: number) => `$${Math.round(val).toLocaleString('es-CL')}`;

interface AdminMonthlyPayoutPanelProps {
  orders: CassetteOrder[];
  pricingMatrix: IndexedPricingMatrix;
  compensationConfig: CompensationConfig;
  operators: FactoryOperator[];
}

export const AdminMonthlyPayoutPanel: React.FC<AdminMonthlyPayoutPanelProps> = ({
  orders,
  pricingMatrix,
  compensationConfig,
  operators
}) => {
  const availableMonths = useMemo(() => getAvailableOrderMonths(orders), [orders]);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => availableMonths[0] || getCurrentMonthKey()
  );
  const [scope, setScope] = useState<'ALL_ACTIVE' | 'SETTLED_OR_DISPATCHED'>('ALL_ACTIVE');
  const [expandedOpId, setExpandedOpId] = useState<string | null>(null);

  const report = useMemo(
    () =>
      computeMonthlyPayoutReport(
        orders,
        selectedMonth,
        pricingMatrix,
        compensationConfig,
        operators,
        scope
      ),
    [orders, selectedMonth, pricingMatrix, compensationConfig, operators, scope]
  );

  const isNegativeProfit = report.netProfitTotalClp < 0;

  return (
    <div className="space-y-5">
      {/* Barra de controles del mes */}
      <div className="editorial-panel-firm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
            <label htmlFor="payout-month" className="font-semibold text-[var(--text-primary)]">
              Mes:
            </label>
            <select
              id="payout-month"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setExpandedOpId(null);
              }}
              className="editorial-input px-2.5 py-1.5 text-xs font-semibold"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyEs(mk)}
                </option>
              ))}
            </select>
          </div>

          <select
            value={scope}
            onChange={(e) =>
              setScope(e.target.value as 'ALL_ACTIVE' | 'SETTLED_OR_DISPATCHED')
            }
            className="editorial-input px-2.5 py-1.5 text-xs"
            aria-label="Filtrar alcance de órdenes"
          >
            <option value="ALL_ACTIVE">Todas las órdenes activas (sin canceladas)</option>
            <option value="SETTLED_OR_DISPATCHED">Solo 100% pagadas o despachadas</option>
          </select>
        </div>

        <button
          type="button"
          disabled={report.ordersCount === 0}
          onClick={() => downloadMonthlyPayoutCsv(report)}
          className="editorial-btn editorial-btn-primary px-3.5 py-2 text-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar Liquidación CSV</span>
        </button>
      </div>

      {/* Aviso de etapas sin asignar */}
      {report.unassignedStagesCount > 0 && (
        <div
          className="px-4 py-3 rounded-[var(--radius-control)] border text-xs flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)'
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Hay <strong>{report.unassignedStagesCount} etapa(s) sin operador asignado</strong> en{' '}
            {formatMonthKeyEs(selectedMonth)}. Ábrelas en el ERP Kanban →{' '}
            <strong>Operadores / Horas</strong> para que el pago mensual quede exacto.
          </span>
        </div>
      )}

      {/* 4 bolsillos consolidados del mes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="editorial-card-sm p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            <span>Mano de Obra</span>
            <Wallet className="w-3.5 h-3.5" style={{ color: '#D9820B' }} />
          </div>
          <div className="font-mono font-bold text-xl tabular-nums text-[var(--text-primary)]">
            {formatClp(report.laborTotalClp)}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Total a pagar a la nómina ({report.ordersCount} orden/es)
          </p>
        </div>

        <div className="editorial-card-sm p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            <span>Imprenta Única</span>
            <Printer className="w-3.5 h-3.5" style={{ color: '#0284C7' }} />
          </div>
          <div className="font-mono font-bold text-xl tabular-nums text-[var(--text-primary)]">
            {formatClp(report.printShopTotalClp)}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            UV cassette + carátulas J-Card del mes
          </p>
        </div>

        <div className="editorial-card-sm p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            <span>Fondo Máquinas</span>
            <Wrench className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          </div>
          <div className="font-mono font-bold text-xl tabular-nums text-[var(--text-primary)]">
            {formatClp(report.machineFundTotalClp)}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Reserva separada para mantención/desgaste
          </p>
        </div>

        <div
          className="editorial-card-sm p-4 space-y-1"
          style={
            isNegativeProfit
              ? {
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)'
                }
              : undefined
          }
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            <span>Ganancia Neta Final</span>
            <TrendingUp
              className="w-3.5 h-3.5"
              style={{ color: isNegativeProfit ? 'var(--status-danger-text)' : '#15803D' }}
            />
          </div>
          <div
            className="font-mono font-bold text-xl tabular-nums"
            style={{ color: isNegativeProfit ? 'var(--status-danger-text)' : '#15803D' }}
          >
            {formatClp(report.netProfitTotalClp)}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Sobre venta neta {formatClp(report.netSaleTotalClp)} (sin IVA/envío)
          </p>
        </div>
      </div>

      {report.ordersCount === 0 ? (
        <div className="editorial-panel-firm p-8 text-center text-xs text-[var(--text-muted)] space-y-1">
          <p className="font-semibold text-[var(--text-primary)]">
            Sin órdenes para {formatMonthKeyEs(selectedMonth)}
          </p>
          <p>
            Cambia el mes o el alcance del filtro para revisar la compilación de pagos del taller.
          </p>
        </div>
      ) : (
        <>
          {/* Tabla principal: Compilado por operador */}
          <div className="editorial-card-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                  Pago mensual por trabajador · {formatMonthKeyEs(selectedMonth)}
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Haz clic en un nombre para ver el detalle de cada orden y etapa que ejecutó.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                Materia Prima: {formatClp(report.rawMaterialTotalClp)} CLP
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-color)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 px-4">Operador</th>
                    <th className="py-2.5 px-3 text-center">Etapas</th>
                    <th className="py-2.5 px-3 text-center">Completadas</th>
                    <th className="py-2.5 px-3 text-right">Horas</th>
                    <th className="py-2.5 px-4 text-right">Total a pagar (CLP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {report.operatorPayouts.map((op) => {
                    const isExpanded = expandedOpId === op.operatorId;
                    const isUnassigned = op.operatorId === '__unassigned__';
                    return (
                      <React.Fragment key={op.operatorId}>
                        <tr
                          onClick={() =>
                            setExpandedOpId(isExpanded ? null : op.operatorId)
                          }
                          className="cursor-pointer hover:bg-[var(--bg-surface-alt)] transition-colors"
                        >
                          <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                            <div className="flex items-center gap-2">
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                              )}
                              <span
                                style={
                                  isUnassigned
                                    ? { color: 'var(--status-warn-text)' }
                                    : undefined
                                }
                              >
                                {op.operatorName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums">
                            {op.tasksCount}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums">
                            {op.completedCount}/{op.tasksCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                            {op.totalHours} h
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-sm text-[var(--text-primary)]">
                            {formatClp(op.totalClp)}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[var(--bg-surface-alt)]/60">
                            <td colSpan={5} className="px-6 py-3">
                              <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-[var(--radius-control)] bg-[var(--bg-surface)]">
                                <table className="w-full text-left text-[11px] border-collapse">
                                  <thead>
                                    <tr className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase text-[var(--text-muted)]">
                                      <th className="py-2 px-3">Orden</th>
                                      <th className="py-2 px-3">Etapa</th>
                                      <th className="py-2 px-3">Origen</th>
                                      <th className="py-2 px-3 text-right">Horas</th>
                                      <th className="py-2 px-3">Estado</th>
                                      <th className="py-2 px-3 text-right">Monto</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[var(--border-subtle)]">
                                    {op.entries.map((entry, idx) => (
                                      <tr key={`${entry.orderId}-${entry.stageKey}-${idx}`}>
                                        <td className="py-2 px-3">
                                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                                            {entry.orderNumber}
                                          </span>
                                          <span className="block text-[var(--text-muted)]">
                                            {entry.artistName} — {entry.projectTitle}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-[var(--text-primary)]">
                                          {entry.stageLabel}
                                          {entry.notes && (
                                            <span className="block text-[10px] text-[var(--text-muted)] italic">
                                              {entry.notes}
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3">
                                          <span className="editorial-tag">
                                            {entry.isDefaultFallback ? 'Por defecto' : 'Asignado'}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                                          {entry.hoursUsed} h
                                        </td>
                                        <td className="py-2 px-3">
                                          {entry.completed ? (
                                            <span
                                              className="inline-flex items-center gap-1 font-semibold"
                                              style={{ color: 'var(--status-ok-text)' }}
                                            >
                                              <CheckCircle2 className="w-3 h-3" />
                                              Lista
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                                              <Clock className="w-3 h-3" />
                                              Pendiente
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                                          {formatClp(entry.amountClp)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[var(--bg-surface-invert)] text-[var(--text-invert)] font-mono font-bold text-xs">
                    <td className="py-3 px-4 font-sans" colSpan={4}>
                      TOTAL MANO DE OBRA DEL MES ({formatMonthKeyEs(selectedMonth)})
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatClp(report.laborTotalClp)} CLP
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Reparto entre Socios sobre Ganancia Neta Final */}
          <div className="editorial-card-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)] flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
                Reparto de socios (% sobre ganancia neta final)
              </h4>
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                Retenido empresa: {formatClp(report.companyRetainedProfitClp)} CLP
              </span>
            </div>

            {report.partnerPayouts.length === 0 ? (
              <div className="p-4 text-xs text-[var(--text-muted)]">
                Aún no hay socios configurados. Agrégalos en{' '}
                <strong className="text-[var(--text-primary)]">
                  Costos &amp; Stock → Pagos, Etapas &amp; Socios
                </strong>
                .
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-color)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-4">Socio</th>
                      <th className="py-2.5 px-3 text-right">% Acordado</th>
                      <th className="py-2.5 px-4 text-right">Monto a repartir (CLP)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {report.partnerPayouts.map((p) => (
                      <tr key={p.operatorId}>
                        <td className="py-2.5 px-4 font-semibold text-[var(--text-primary)]">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {p.pct}%
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                          {formatClp(p.amountClp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
