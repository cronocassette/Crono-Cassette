import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  RotateCcw,
  CheckCircle,
  Plus,
  Trash2,
  AlertTriangle,
  Wallet,
  Wrench,
  Users,
  PieChart
} from 'lucide-react';
import type {
  CassetteQuoteResult,
  CompensationConfig,
  FactoryOperator,
  IndexedPricingMatrix,
  ProductionStageKey,
  StageCompensationRule
} from '../types';
import {
  DEFAULT_COMPENSATION_CONFIG,
  PRODUCTION_STAGE_META,
  calculateStageAmountClp,
  computeOrderCostDistribution,
  normalizeCompensationConfig
} from '../lib/compensationEngine';
import { calculateCassetteQuote } from '../lib/pricingEngine';

const formatClp = (val: number) => `$${Math.round(val).toLocaleString('es-CL')}`;

const inputCls = 'editorial-input px-2 py-1.5 font-mono text-xs tabular-nums w-full text-right';

interface FourPocketsSummaryProps {
  quote: CassetteQuoteResult;
  pricingMatrix: IndexedPricingMatrix;
  compensationConfig: CompensationConfig;
  operators: FactoryOperator[];
  includesAudioDuplication?: boolean;
  overrideHoursByStage?: Partial<Record<ProductionStageKey, number>>;
  overrideOperatorByStage?: Partial<Record<ProductionStageKey, string>>;
  compact?: boolean;
}

export const FourPocketsSummary: React.FC<FourPocketsSummaryProps> = ({
  quote,
  pricingMatrix,
  compensationConfig,
  operators,
  includesAudioDuplication = true,
  overrideHoursByStage,
  overrideOperatorByStage,
  compact = false
}) => {
  const dist = useMemo(
    () =>
      computeOrderCostDistribution(quote, pricingMatrix, compensationConfig, operators, {
        includesAudioDuplication,
        overrideHoursByStage,
        overrideOperatorByStage
      }),
    [
      quote,
      pricingMatrix,
      compensationConfig,
      operators,
      includesAudioDuplication,
      overrideHoursByStage,
      overrideOperatorByStage
    ]
  );

  const safeBarPct = (val: number) => (val > 0 ? Math.min(100, val) : 0);
  const isNegative = dist.netProfitClp < 0;

  return (
    <div className="editorial-panel-firm p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-display font-bold text-sm text-[var(--text-primary)]">
              ¿A dónde va el dinero? · Torta del 100% ({quote.quantity} uds · C-{quote.bracketedCLength})
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              Calculado sobre venta neta de fabricación ({formatClp(dist.netSaleClp)} CLP, sin IVA ni envío)
            </p>
          </div>
        </div>
        <div className="font-mono text-xs tabular-nums text-right">
          <span className="text-[var(--text-muted)] block text-[10px] uppercase tracking-wider">
            Cuadre exacto
          </span>
          <span className="font-bold text-[var(--text-primary)]">
            {formatClp(
              dist.rawMaterialClp +
                dist.printShopClp +
                dist.laborTotalClp +
                dist.machineFundClp +
                dist.netProfitClp
            )}{' '}
            CLP
          </span>
        </div>
      </div>

      {/* Barra visual proporcional */}
      <div className="h-3.5 w-full rounded-[var(--radius-control)] overflow-hidden flex border border-[var(--border-strong)] bg-[var(--bg-surface-alt)]">
        <div
          style={{ width: `${safeBarPct(dist.rawMaterialPct)}%`, backgroundColor: '#18181B' }}
          title={`Materia Prima: ${dist.rawMaterialPct}%`}
        />
        <div
          style={{ width: `${safeBarPct(dist.printShopPct)}%`, backgroundColor: '#0284C7' }}
          title={`Imprenta: ${dist.printShopPct}%`}
        />
        <div
          style={{ width: `${safeBarPct(dist.laborPct)}%`, backgroundColor: '#D9820B' }}
          title={`Mano de Obra: ${dist.laborPct}%`}
        />
        <div
          style={{ width: `${safeBarPct(dist.machineFundPct)}%`, backgroundColor: '#6B7280' }}
          title={`Fondo Máquinas: ${dist.machineFundPct}%`}
        />
        {dist.netProfitPctOfSale > 0 && (
          <div
            style={{ width: `${safeBarPct(dist.netProfitPctOfSale)}%`, backgroundColor: '#15803D' }}
            title={`Ganancia Neta Final: ${dist.netProfitPctOfSale}%`}
          />
        )}
      </div>

      {/* 4 Bolsillos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
        <div className="editorial-card-sm p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-sans font-semibold">
            <span className="w-2.5 h-2.5 inline-block bg-[#18181B] border border-[var(--border-strong)]" />
            <span>1. Materia prima</span>
          </div>
          <div className="font-display font-extrabold text-lg text-[var(--text-primary)]">
            {formatClp(dist.rawMaterialClp)}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {dist.rawMaterialPct}% · {formatClp(dist.rawMaterialClp / quote.quantity)} / ud
          </div>
        </div>

        <div className="editorial-card-sm p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-sans font-semibold">
            <span className="w-2.5 h-2.5 inline-block bg-[#0284C7]" />
            <span>2. Imprenta (única)</span>
          </div>
          <div className="font-display font-extrabold text-lg text-[var(--text-primary)]">
            {formatClp(dist.printShopClp)}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {dist.printShopPct}% · UV + Carátulas
          </div>
        </div>

        <div className="editorial-card-sm p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-sans font-semibold">
            <span className="w-2.5 h-2.5 inline-block bg-[#D9820B]" />
            <span>3. Mano de obra</span>
          </div>
          <div className="font-display font-extrabold text-lg text-[var(--text-primary)]">
            {formatClp(dist.laborTotalClp)}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {dist.laborPct}% · Etapas activas
          </div>
        </div>

        <div
          className="editorial-card-sm p-3 space-y-1 border"
          style={
            isNegative
              ? {
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)'
                }
              : {
                  backgroundColor: 'var(--status-ok-bg)',
                  borderColor: 'var(--status-ok-border)',
                  color: 'var(--status-ok-text)'
                }
          }
        >
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-sans font-bold">
            <span
              className="w-2.5 h-2.5 inline-block"
              style={{ backgroundColor: isNegative ? '#DC2626' : '#15803D' }}
            />
            <span>4. Crono (Ganancia neta)</span>
          </div>
          <div className="font-display font-extrabold text-lg">
            {formatClp(dist.netProfitClp)}
          </div>
          <div className="text-[11px] opacity-90">
            {dist.netProfitPctOfSale}% · + Fondo Máq. {formatClp(dist.machineFundClp)}
          </div>
        </div>
      </div>

      {isNegative && (
        <div
          className="p-3 rounded-[var(--radius-control)] border text-xs flex items-start gap-2"
          style={{
            backgroundColor: 'var(--status-danger-bg)',
            borderColor: 'var(--status-danger-border)',
            color: 'var(--status-danger-text)'
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Atención: margen negativo.</strong> Con estas reglas de pago y costos, esta orden no cubre todos los gastos. Sube la utilidad % o ajusta los montos por etapa.
          </span>
        </div>
      )}

      {!compact && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
          {/* Subtotales estimados por operador */}
          <div className="editorial-card-sm p-3.5 space-y-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wide text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1.5">
              Pago estimado por etapas (por persona)
            </div>
            {dist.operatorSubtotals.length === 0 ? (
              <p className="text-[var(--text-muted)] text-[11px]">
                No hay montos asignados a operadores en las etapas activas.
              </p>
            ) : (
              <div className="space-y-1.5 font-mono tabular-nums">
                {dist.operatorSubtotals.map((op) => (
                  <div key={op.operatorId} className="flex justify-between gap-3">
                    <span className="font-sans text-[var(--text-secondary)] truncate">{op.operatorName}</span>
                    <span className="font-bold text-[var(--text-primary)] shrink-0">
                      {formatClp(op.amountClp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reparto entre socios sobre ganancia neta final */}
          <div className="editorial-card-sm p-3.5 space-y-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wide text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1.5 flex justify-between gap-2">
              <span>Reparto ganancia neta (Socios)</span>
              <span className="tabular-nums">{dist.partnerPctSum}%</span>
            </div>
            {dist.partnerPayouts.length === 0 ? (
              <p className="text-[var(--text-muted)] text-[11px]">
                Aún no configuras socios: el 100% ({formatClp(dist.netProfitClp)}) queda en caja Crono.
              </p>
            ) : (
              <div className="space-y-1.5 font-mono tabular-nums">
                {dist.partnerPayouts.map((p) => (
                  <div key={p.operatorId} className="flex justify-between gap-3">
                    <span className="font-sans text-[var(--text-secondary)] truncate">
                      {p.name} ({p.pct}%)
                    </span>
                    <span className="font-bold text-[var(--text-primary)] shrink-0">
                      {formatClp(p.amountClp)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between gap-3 pt-1.5 border-t border-[var(--border-subtle)]">
                  <span className="font-sans font-semibold text-[var(--text-primary)]">
                    Caja / Reserva Crono ({Math.max(0, +(100 - dist.partnerPctSum).toFixed(2))}%)
                  </span>
                  <span className="font-bold text-[var(--text-primary)] shrink-0">
                    {formatClp(dist.companyRetainedProfitClp)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminCompensationPanelProps {
  compensationConfig: CompensationConfig;
  onUpdateCompensationConfig: (updated: CompensationConfig) => void | Promise<void>;
  pricingMatrix: IndexedPricingMatrix;
  operators: FactoryOperator[];
}

export const AdminCompensationPanel: React.FC<AdminCompensationPanelProps> = ({
  compensationConfig,
  onUpdateCompensationConfig,
  pricingMatrix,
  operators
}) => {
  const [form, setForm] = useState<CompensationConfig>(() =>
    normalizeCompensationConfig(compensationConfig)
  );
  const [savedAlert, setSavedAlert] = useState(false);
  const [simQty, setSimQty] = useState(100);
  const [simWithPrint, setSimWithPrint] = useState(true);
  const [newPartnerOpId, setNewPartnerOpId] = useState<string>(operators[0]?.id || '');
  const [newPartnerPct, setNewPartnerPct] = useState<string>('25');

  useEffect(() => {
    setForm(normalizeCompensationConfig(compensationConfig));
  }, [compensationConfig]);

  useEffect(() => {
    if (!newPartnerOpId && operators.length > 0) {
      setNewPartnerOpId(operators[0].id);
    }
  }, [operators, newPartnerOpId]);

  const simQuote = useMemo(
    () =>
      calculateCassetteQuote(
        {
          quantity: simQty,
          numberOfTapes: 1,
          audioSourceType: 'DUPLICATE_AUDIO',
          assemblyMode: 'AUTO',
          sideAMinutes: 30,
          sideASeconds: 0,
          sideBMinutes: 30,
          sideBSeconds: 0,
          tapeFormulation: 'TYPE_I_FERRIC',
          shellType: 'SOLID_COLOR',
          mechanism: 'WELDED_SONIC_SEAL',
          leaderTapeColor: 'STANDARD_CLEAR',
          printMethod: simWithPrint ? 'DIRECT_UV_LED_4COLOR' : 'NONE_BLANK',
          jCardType: simWithPrint ? 'J_1_EXTENDED' : 'NONE',
          packagingCase: 'NORELCO_CLEAR_CLEAR',
          includeOCardSlipcase: false,
          polyShrinkwrapped: true,
          analogPreMastering: false,
          shippingCarrier: 'pickup'
        },
        pricingMatrix
      ),
    [simQty, simWithPrint, pricingMatrix]
  );

  const updateStage = (
    stageKey: StageCompensationRule['stageKey'],
    patch: Partial<StageCompensationRule>
  ) => {
    setForm((prev) => ({
      ...prev,
      stages: prev.stages.map((s) => (s.stageKey === stageKey ? { ...s, ...patch } : s))
    }));
  };

  const partnerPctSum = +(
    form.partnerShares.reduce((sum, p) => sum + (Number(p.pct) || 0), 0)
  ).toFixed(2);

  const handleAddPartner = () => {
    const pct = parseFloat(newPartnerPct);
    if (!newPartnerOpId || !Number.isFinite(pct) || pct <= 0) return;
    if (form.partnerShares.some((p) => p.operatorId === newPartnerOpId)) {
      setForm((prev) => ({
        ...prev,
        partnerShares: prev.partnerShares.map((p) =>
          p.operatorId === newPartnerOpId ? { ...p, pct: Math.min(100, pct) } : p
        )
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      partnerShares: [...prev.partnerShares, { operatorId: newPartnerOpId, pct: Math.min(100, pct) }]
    }));
  };

  const handleUpdatePartnerPct = (operatorId: string, raw: string) => {
    const parsed = parseFloat(raw);
    setForm((prev) => ({
      ...prev,
      partnerShares: prev.partnerShares.map((p) =>
        p.operatorId === operatorId
          ? { ...p, pct: Number.isFinite(parsed) && parsed >= 0 ? Math.min(100, parsed) : 0 }
          : p
      )
    }));
  };

  const handleRemovePartner = (operatorId: string) => {
    setForm((prev) => ({
      ...prev,
      partnerShares: prev.partnerShares.filter((p) => p.operatorId !== operatorId)
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (partnerPctSum > 100) return;
    await onUpdateCompensationConfig(normalizeCompensationConfig(form));
    setSavedAlert(true);
    setTimeout(() => setSavedAlert(false), 3500);
  };

  const handleReset = () => {
    setForm(normalizeCompensationConfig(DEFAULT_COMPENSATION_CONFIG));
  };

  return (
    <form onSubmit={handleSave} className="editorial-card p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Reglas de Pago por Etapa, Maquinaria y Socios
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Define cuánto se paga en cada etapa (fijo, por unidad y/o por hora real), separa el fondo de máquinas y reparte el % acordado entre socios sobre la <strong>ganancia neta final</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {savedAlert && (
            <div
              className="px-3 py-1.5 rounded-[var(--radius-control)] border text-xs font-semibold flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--status-ok-bg)',
                borderColor: 'var(--status-ok-border)',
                color: 'var(--status-ok-text)'
              }}
            >
              <CheckCircle className="w-4 h-4" />
              <span>Reglas guardadas</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="editorial-btn editorial-btn-ghost px-3 py-2 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Valores base</span>
          </button>
          <button
            type="submit"
            disabled={partnerPctSum > 100}
            className="editorial-btn editorial-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>Guardar reglas de pago</span>
          </button>
        </div>
      </div>

      {/* Tabla de etapas */}
      <div className="editorial-card-sm overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-[var(--bg-surface-alt)] border-b border-[var(--border-color)] font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-muted)]">
              <th className="py-2.5 px-3 font-semibold">Etapa de trabajo</th>
              <th className="py-2.5 px-3 font-semibold w-44">Responsable por defecto</th>
              <th className="py-2.5 px-2 font-semibold text-right w-24">Fijo / orden</th>
              <th className="py-2.5 px-2 font-semibold text-right w-24">$ / unidad</th>
              <th className="py-2.5 px-2 font-semibold text-right w-24">$ / hora</th>
              <th className="py-2.5 px-2 font-semibold text-right w-18">Hrs est.</th>
              <th className="py-2.5 px-3 font-semibold text-right w-28">Est. ({simQty} uds)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {form.stages.map((stage) => {
              const meta = PRODUCTION_STAGE_META[stage.stageKey];
              const est = calculateStageAmountClp(stage, simQty);
              const conditionOff = meta.requiresPrint && !simWithPrint;

              return (
                <tr
                  key={stage.stageKey}
                  className={`hover:bg-[var(--bg-surface-alt)] transition-colors ${!stage.enabled ? 'opacity-55' : ''}`}
                >
                  <td className="py-2.5 px-3">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stage.enabled}
                        onChange={(e) => updateStage(stage.stageKey, { enabled: e.target.checked })}
                        className="mt-0.5 accent-[var(--accent-primary)]"
                      />
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{meta.label}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{meta.hint}</div>
                      </div>
                    </label>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      value={operators.some((o) => o.id === stage.defaultOperatorId) ? stage.defaultOperatorId : operators[0]?.id || ''}
                      onChange={(e) =>
                        updateStage(stage.stageKey, { defaultOperatorId: e.target.value })
                      }
                      className="editorial-input w-full px-2 py-1.5 text-xs"
                    >
                      {operators.map((op) => (
                        <option key={op.id} value={op.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                          {op.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      value={stage.fixedClp}
                      onChange={(e) =>
                        updateStage(stage.stageKey, {
                          fixedClp: Math.max(0, parseInt(e.target.value) || 0)
                        })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      value={stage.perUnitClp}
                      onChange={(e) =>
                        updateStage(stage.stageKey, {
                          perUnitClp: Math.max(0, parseInt(e.target.value) || 0)
                        })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      value={stage.hourlyRateClp}
                      onChange={(e) =>
                        updateStage(stage.stageKey, {
                          hourlyRateClp: Math.max(0, parseInt(e.target.value) || 0)
                        })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      step="0.25"
                      value={stage.estimatedHours}
                      onChange={(e) =>
                        updateStage(stage.stageKey, {
                          estimatedHours: Math.max(0, parseFloat(e.target.value) || 0)
                        })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[var(--text-primary)]">
                    {!stage.enabled || conditionOff ? '—' : formatClp(est.totalClp)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Fondo Maquinaria + Socios */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        {/* Fondo Maquinaria */}
        <div className="editorial-panel-firm p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <Wrench className="w-4 h-4 text-[var(--text-primary)]" />
            <span className="font-mono font-bold uppercase tracking-wide text-[11px] text-[var(--text-primary)]">
              Fondo Maquinaria (No es sueldo)
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Reserva separada para mantención de cabezales, rodillos, grabadora de pancake y equipos de planta.
          </p>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={form.usePricingDepreciationForMachineFund}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  usePricingDepreciationForMachineFund: e.target.checked
                }))
              }
              className="accent-[var(--accent-primary)]"
            />
            <span>
              Usar valor “Depreciación Máquinas” de la Matriz ({formatClp(pricingMatrix.depreciacionMaquinasClp)})
            </span>
          </label>
          {!form.usePricingDepreciationForMachineFund && (
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                Monto fijo Fondo Maquinaria por orden (CLP)
              </label>
              <input
                type="number"
                min={0}
                value={form.machineFundFixedClp}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    machineFundFixedClp: Math.max(0, parseInt(e.target.value) || 0)
                  }))
                }
                className="editorial-input px-3 py-2 font-mono text-xs tabular-nums w-48"
              />
            </div>
          )}
        </div>

        {/* Reparto entre Socios */}
        <div className="editorial-panel-firm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--text-primary)]" />
              <span className="font-mono font-bold uppercase tracking-wide text-[11px] text-[var(--text-primary)]">
                % Socios sobre Ganancia Neta Final
              </span>
            </div>
            <span
              className="editorial-tag font-mono font-bold tabular-nums"
              style={
                partnerPctSum > 100
                  ? {
                      backgroundColor: 'var(--status-danger-bg)',
                      borderColor: 'var(--status-danger-border)',
                      color: 'var(--status-danger-text)'
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-alt)',
                      color: 'var(--text-primary)'
                    }
              }
            >
              Total: {partnerPctSum}%
            </span>
          </div>

          <p className="text-[11px] text-[var(--text-secondary)]">
            Se aplica únicamente al dinero que sobra después de pagar materia prima, imprenta, etapas trabajadas y fondo de máquinas.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={newPartnerOpId}
              onChange={(e) => setNewPartnerOpId(e.target.value)}
              className="editorial-input px-2.5 py-1.5 text-xs flex-1 min-w-[160px]"
            >
              {operators.map((op) => (
                <option key={op.id} value={op.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                  {op.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={newPartnerPct}
              onChange={(e) => setNewPartnerPct(e.target.value)}
              className="editorial-input px-2.5 py-1.5 font-mono text-xs tabular-nums w-20 text-right"
              placeholder="%"
            />
            <button
              type="button"
              onClick={handleAddPartner}
              className="editorial-btn editorial-btn-primary px-3 py-1.5 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Asignar</span>
            </button>
          </div>

          {partnerPctSum > 100 && (
            <div
              className="p-2.5 rounded-[var(--radius-control)] border text-[11px] flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                borderColor: 'var(--status-danger-border)',
                color: 'var(--status-danger-text)'
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>La suma de socios ({partnerPctSum}%) supera el 100%. Ajusta antes de guardar.</span>
            </div>
          )}

          {form.partnerShares.length > 0 && (
            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-control)]">
              {form.partnerShares.map((p) => {
                const name = operators.find((o) => o.id === p.operatorId)?.name || p.operatorId;
                return (
                  <div key={p.operatorId} className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)] truncate">{name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={p.pct}
                        onChange={(e) => handleUpdatePartnerPct(p.operatorId, e.target.value)}
                        className="editorial-input px-2 py-1 font-mono text-xs tabular-nums w-16 text-right"
                      />
                      <span className="font-mono text-[var(--text-muted)]">%</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePartner(p.operatorId)}
                        className="editorial-btn editorial-btn-ghost p-1"
                        title="Quitar socio"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[var(--status-danger-text)]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Controles rápidos de simulación para la torta del 100% */}
      <div className="flex flex-wrap items-center justify-end gap-2 font-mono text-xs">
        <span className="font-sans text-[var(--text-muted)]">Simular con:</span>
        <label className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5">
          <span className="text-[var(--text-muted)]">Uds:</span>
          <input
            type="number"
            min={25}
            value={simQty}
            onChange={(e) => setSimQty(Math.max(25, parseInt(e.target.value) || 100))}
            className="w-14 bg-transparent font-bold text-right tabular-nums text-[var(--text-primary)] focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-[var(--radius-control)] px-2.5 py-1.5 font-sans font-semibold text-[var(--text-primary)] cursor-pointer">
          <input
            type="checkbox"
            checked={simWithPrint}
            onChange={(e) => setSimWithPrint(e.target.checked)}
            className="accent-[var(--accent-primary)]"
          />
          <span>Con imprenta (UV + J-Card)</span>
        </label>
      </div>

      <FourPocketsSummary
        quote={simQuote}
        pricingMatrix={pricingMatrix}
        compensationConfig={form}
        operators={operators}
      />
    </form>
  );
};
