import React, { useMemo, useState } from 'react';
import { X, Save, Users, RotateCcw, CheckSquare, Square, Clock } from 'lucide-react';
import type {
  CassetteOrder,
  CompensationConfig,
  FactoryOperator,
  IndexedPricingMatrix,
  OrderStageAssignment,
  ProductionStageKey
} from '../types';
import {
  PRODUCTION_STAGE_META,
  normalizeCompensationConfig
} from '../lib/compensationEngine';
import {
  buildDefaultStageAssignments,
  buildEffectiveStageAssignments,
  resolveOrderDistributionWithAssignments,
  sanitizeStageAssignments
} from '../lib/payoutEngine';
import { FourPocketsSummary } from './AdminCompensationPanel';

const formatClp = (val: number) => `$${Math.round(val).toLocaleString('es-CL')}`;

interface OrderStageAssignmentModalProps {
  order: CassetteOrder;
  pricingMatrix: IndexedPricingMatrix;
  compensationConfig: CompensationConfig;
  operators: FactoryOperator[];
  onClose: () => void;
  onSave: (orderId: string, assignments: OrderStageAssignment[]) => void | Promise<void>;
}

export const OrderStageAssignmentModal: React.FC<OrderStageAssignmentModalProps> = ({
  order,
  pricingMatrix,
  compensationConfig,
  operators,
  onClose,
  onSave
}) => {
  const normComp = useMemo(
    () => normalizeCompensationConfig(compensationConfig),
    [compensationConfig]
  );
  const [rows, setRows] = useState<OrderStageAssignment[]>(() =>
    buildEffectiveStageAssignments(order, normComp, operators)
  );
  const [isSaving, setIsSaving] = useState(false);

  const activeOps = useMemo(
    () => operators.filter((op) => op.active !== false),
    [operators]
  );

  const { distribution } = useMemo(
    () =>
      resolveOrderDistributionWithAssignments(
        order,
        pricingMatrix,
        normComp,
        operators,
        rows
      ),
    [order, pricingMatrix, normComp, operators, rows]
  );

  const overrideOperatorByStage = useMemo(() => {
    const map: Partial<Record<ProductionStageKey, string>> = {};
    for (const r of rows) {
      if (r.operatorId) map[r.stageKey] = r.operatorId;
    }
    return map;
  }, [rows]);

  const overrideHoursByStage = useMemo(() => {
    const map: Partial<Record<ProductionStageKey, number>> = {};
    for (const r of rows) {
      if (r.actualHours !== undefined && Number.isFinite(r.actualHours)) {
        map[r.stageKey] = r.actualHours;
      }
    }
    return map;
  }, [rows]);

  const updateRow = (
    stageKey: ProductionStageKey,
    patch: Partial<OrderStageAssignment>
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.stageKey === stageKey ? { ...row, ...patch } : row))
    );
  };

  const handleApplyDefaults = () => {
    const defaults = buildDefaultStageAssignments(normComp, operators);
    setRows((prev) =>
      defaults.map((def) => {
        const current = prev.find((p) => p.stageKey === def.stageKey);
        return {
          ...def,
          completed: current?.completed ?? false,
          ...(current?.actualHours !== undefined ? { actualHours: current.actualHours } : {}),
          ...(current?.notes ? { notes: current.notes } : {})
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const clean = sanitizeStageAssignments(rows, operators);
      await onSave(order.id, clean);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const completedCount = rows.filter((r) => {
    const detail = distribution.stagePayouts.find((s) => s.stageKey === r.stageKey);
    return detail?.applied && r.completed;
  }).length;
  const appliedCount = distribution.stagePayouts.filter((s) => s.applied).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-modal-title"
    >
      <div className="editorial-card w-full max-w-4xl max-h-[92vh] overflow-y-auto flex flex-col">
        <div className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-strong)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="stage-modal-title"
                className="font-display font-bold text-base text-[var(--text-primary)] truncate"
              >
                Operadores, Horas y Pagos · {order.orderNumber}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {order.artistName} — {order.projectTitle} · {order.quote.quantity} uds · C-
                {order.quote.bracketedCLength} ({completedCount}/{appliedCount} etapas completadas)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="editorial-btn editorial-btn-ghost p-2"
            aria-label="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-[var(--text-secondary)]">
              Asigna quién ejecutó cada etapa en esta edición y registra las{' '}
              <strong className="text-[var(--text-primary)]">horas reales</strong> (si lo dejas vacío se usa la estimación de la tabla).
            </p>
            <button
              type="button"
              onClick={handleApplyDefaults}
              className="editorial-btn editorial-btn-ghost px-3 py-1.5 text-xs shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Usar responsables por defecto</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[var(--border-color)] rounded-[var(--radius-control)]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 px-3">Hecha</th>
                  <th className="py-2.5 px-3">Etapa</th>
                  <th className="py-2.5 px-3">Operador responsable</th>
                  <th className="py-2.5 px-3 text-right">Horas reales</th>
                  <th className="py-2.5 px-3">Nota breve</th>
                  <th className="py-2.5 px-3 text-right">Pago etapa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {normComp.stages.map((rule) => {
                  const row = rows.find((r) => r.stageKey === rule.stageKey);
                  const payout = distribution.stagePayouts.find(
                    (s) => s.stageKey === rule.stageKey
                  );
                  if (!row || !payout) return null;
                  const meta = PRODUCTION_STAGE_META[rule.stageKey];
                  const usesHourly = rule.hourlyRateClp > 0;
                  const savedHistoricalOp =
                    row.operatorId &&
                    !activeOps.some((o) => o.id === row.operatorId)
                      ? operators.find((o) => o.id === row.operatorId) || {
                          id: row.operatorId,
                          name: row.operatorName || 'Operador anterior',
                          roleTitle: 'Inactivo / Histórico',
                          station: 'DUPLICATION' as const,
                          email: '',
                          active: false
                        }
                      : null;

                  return (
                    <tr
                      key={rule.stageKey}
                      className={
                        payout.applied
                          ? 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]/50'
                          : 'bg-[var(--bg-surface-alt)]/60 opacity-55'
                      }
                    >
                      <td className="py-2.5 px-3 align-top">
                        <button
                          type="button"
                          disabled={!payout.applied}
                          onClick={() =>
                            updateRow(rule.stageKey, { completed: !row.completed })
                          }
                          className="p-0.5 text-[var(--text-primary)] cursor-pointer disabled:cursor-not-allowed"
                          aria-label={`Marcar ${rule.label} como completada`}
                        >
                          {row.completed ? (
                            <CheckSquare className="w-4 h-4 text-[var(--status-ok-text)]" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[180px]">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {rule.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {payout.applied
                            ? usesHourly
                              ? `${formatClp(rule.hourlyRateClp)}/h · est. ${rule.estimatedHours} h`
                              : meta.hint
                            : 'No aplica a esta orden'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[190px]">
                        <select
                          value={row.operatorId}
                          disabled={!payout.applied}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            const found = operators.find((o) => o.id === selectedId);
                            updateRow(rule.stageKey, {
                              operatorId: selectedId,
                              operatorName: found?.name || 'Sin asignar'
                            });
                          }}
                          className="editorial-input px-2 py-1.5 text-xs w-full"
                        >
                          <option value="">— Sin asignar —</option>
                          {activeOps.map((op) => (
                            <option key={op.id} value={op.id}>
                              {op.name} ({op.roleTitle})
                            </option>
                          ))}
                          {savedHistoricalOp && (
                            <option value={savedHistoricalOp.id}>
                              {savedHistoricalOp.name} (Histórico)
                            </option>
                          )}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 align-top w-28">
                        <div className="relative flex items-center">
                          <Clock className="w-3 h-3 text-[var(--text-muted)] absolute left-2 pointer-events-none" />
                          <input
                            type="number"
                            min={0}
                            step="0.25"
                            disabled={!payout.applied}
                            placeholder={String(rule.estimatedHours)}
                            value={row.actualHours ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                updateRow(rule.stageKey, { actualHours: undefined });
                                return;
                              }
                              const parsed = parseFloat(raw);
                              updateRow(rule.stageKey, {
                                actualHours:
                                  Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
                              });
                            }}
                            className="editorial-input pl-6 pr-2 py-1.5 font-mono text-xs tabular-nums text-right w-full"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[140px]">
                        <input
                          type="text"
                          disabled={!payout.applied}
                          maxLength={140}
                          placeholder="Ej. tomó 2 tandas"
                          value={row.notes || ''}
                          onChange={(e) =>
                            updateRow(rule.stageKey, { notes: e.target.value })
                          }
                          className="editorial-input px-2 py-1.5 text-xs w-full"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-[var(--text-primary)]">
                          {formatClp(payout.totalClp)}
                        </span>
                        {usesHourly && payout.applied && (
                          <span className="block text-[10px] text-[var(--text-muted)]">
                            {payout.hoursUsed} h × {formatClp(rule.hourlyRateClp)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <FourPocketsSummary
            quote={order.quote}
            pricingMatrix={pricingMatrix}
            compensationConfig={normComp}
            operators={operators}
            includesAudioDuplication={order.config?.audioSourceType !== 'BLANK_TAPE'}
            overrideOperatorByStage={overrideOperatorByStage}
            overrideHoursByStage={overrideHoursByStage}
            compact
          />

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="editorial-btn editorial-btn-ghost px-4 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="editorial-btn editorial-btn-primary px-5 py-2 text-xs"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Guardando...' : 'Guardar asignaciones y horas'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
