import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  Layers,
  DollarSign,
  Disc,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { CassetteOrder } from '../types';
import { buildProductionInsights, MonthlyProductionPoint } from '../lib/productionInsights';

interface ProductionInsightsPanelProps {
  orders: CassetteOrder[];
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
  payload?: MonthlyProductionPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  mode: 'volume' | 'revenue';
}

const InsightsTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  mode
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-[var(--bg-surface-invert)] text-[var(--text-invert)] border border-[var(--border-strong)] rounded-[var(--radius-control)] p-3 font-mono text-xs space-y-1.5 min-w-[205px] tabular-nums">
      <div className="font-display font-bold border-b border-current/20 pb-1">
        {label} · {point.monthKey}
      </div>
      {mode === 'volume' ? (
        <>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Órdenes</span>
            <span className="font-bold text-[#EAA81B]">{point.orderCount} ped.</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Cassettes</span>
            <span className="font-bold text-[#38BDF8]">
              {point.cassetteUnits.toLocaleString('es-CL')} uds
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Urgentes</span>
            <span className="font-bold text-[#FDE68A]">{point.rushOrderCount}</span>
          </div>
        </>
      ) : (
        <>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Ingresos</span>
            <span className="font-bold text-[#86EFAC]">
              ${point.revenueClp.toLocaleString('es-CL')} CLP
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Recaudado</span>
            <span className="font-bold text-[#38BDF8]">
              ${point.collectedClp.toLocaleString('es-CL')} CLP
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="opacity-75">Utilidad</span>
            <span className="font-bold text-[#EAA81B]">
              ${point.utilityClp.toLocaleString('es-CL')} CLP
            </span>
          </div>
        </>
      )}
    </div>
  );
};

export const ProductionInsightsPanel: React.FC<ProductionInsightsPanelProps> = ({
  orders
}) => {
  const [monthsWindow, setMonthsWindow] = useState<6 | 12 | 'ALL'>(6);
  const [volumeMetric, setVolumeMetric] = useState<'orderCount' | 'cassetteUnits'>('orderCount');

  const insights = useMemo(
    () => buildProductionInsights(orders, monthsWindow),
    [orders, monthsWindow]
  );

  const formatCompactCurrency = (val: number) => {
    if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `$${Math.round(val / 1_000)}k`;
    return `$${val}`;
  };

  const collectionRatePct =
    insights.totalRevenueClp > 0
      ? Math.round((insights.totalCollectedClp / insights.totalRevenueClp) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de rango */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            <span>Rendimiento Mensual de Planta</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Tendencia de órdenes, volumen duplicado e ingresos mensuales de fabricación
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[var(--radius-control)] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] text-xs font-semibold">
          {([
            { id: 6, label: '6 Meses' },
            { id: 12, label: '12 Meses' },
            { id: 'ALL', label: 'Histórico' }
          ] as const).map((opt) => (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => setMonthsWindow(opt.id)}
              className={`px-3 py-1 rounded-[2px] cursor-pointer transition-colors ${
                monthsWindow === opt.id
                  ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs de planta */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="editorial-card-sm p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Órdenes activas</span>
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div className="font-mono text-2xl font-bold text-[var(--text-primary)] mt-1 tabular-nums">
            {insights.totalOrders}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1 flex items-center gap-1">
            <Zap className="w-3 h-3 text-[var(--status-danger-border)]" />
            <span>{insights.rushOrders} urgentes (8 días)</span>
          </div>
        </div>

        <div className="editorial-card-sm p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Volumen duplicado</span>
            <Disc className="w-3.5 h-3.5" />
          </div>
          <div className="font-mono text-2xl font-bold text-[var(--text-primary)] mt-1 tabular-nums">
            {insights.totalCassetteUnits.toLocaleString('es-CL')}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
            Promedio: {insights.averageUnitsPerOrder} uds / orden
          </div>
        </div>

        <div className="editorial-card-sm p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Ingresos facturados</span>
            <DollarSign className="w-3.5 h-3.5 text-[var(--status-ok-border)]" />
          </div>
          <div className="font-mono text-xl sm:text-2xl font-bold text-[var(--status-ok-text)] mt-1 truncate tabular-nums">
            ${insights.totalRevenueClp.toLocaleString('es-CL')} CLP
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
            Ticket prom.: ${insights.averageOrderValueClp.toLocaleString('es-CL')} CLP
          </div>
        </div>

        <div className="editorial-card-sm p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Cobranza 50/50</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-warn-border)]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[var(--text-primary)] mt-1 truncate tabular-nums">
            {collectionRatePct}%
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
            Margen CRONO: ${insights.totalUtilityClp.toLocaleString('es-CL')} CLP
          </div>
        </div>
      </div>

      {insights.totalOrders === 0 && (
        <div className="p-3.5 rounded-[var(--radius-control)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-xs text-[var(--status-warn-text)] font-medium">
          Aún no hay órdenes confirmadas registradas. Los gráficos reflejarán datos en vivo a medida que ingresen pedidos.
        </div>
      )}

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="editorial-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <h4 className="font-display font-bold text-sm flex items-center gap-1.5 text-[var(--text-primary)]">
                <BarChart3 className="w-4 h-4" />
                <span>Volumen en el Tiempo</span>
              </h4>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Pedidos ingresados y unidades en tirada por mes
              </span>
            </div>

            <div className="flex p-0.5 rounded-[var(--radius-control)] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setVolumeMetric('orderCount')}
                className={`px-2.5 py-1 rounded-[2px] cursor-pointer transition-colors ${
                  volumeMetric === 'orderCount'
                    ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Órdenes
              </button>
              <button
                type="button"
                onClick={() => setVolumeMetric('cassetteUnits')}
                className={`px-2.5 py-1 rounded-[2px] cursor-pointer transition-colors ${
                  volumeMetric === 'cassetteUnits'
                    ? 'bg-[var(--bg-surface-invert)] text-[var(--text-invert)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Unidades
              </button>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={insights.monthlySeries}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.2)" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#646C77"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#646C77"
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<InsightsTooltip mode="volume" />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'IBM Plex Mono, monospace' }} />
                {volumeMetric === 'orderCount' ? (
                  <Bar
                    dataKey="orderCount"
                    name="Órdenes de Producción"
                    fill="#EAA81B"
                    stroke="#09090B"
                    strokeWidth={1.5}
                    radius={[0, 0, 0, 0]}
                  />
                ) : (
                  <Bar
                    dataKey="cassetteUnits"
                    name="Unidades de Cassette"
                    fill="#0284C7"
                    stroke="#09090B"
                    strokeWidth={1.5}
                    radius={[0, 0, 0, 0]}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="editorial-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <h4 className="font-display font-bold text-sm flex items-center gap-1.5 text-[var(--text-primary)]">
                <TrendingUp className="w-4 h-4 text-[var(--status-ok-border)]" />
                <span>Ingresos por Mes (CLP)</span>
              </h4>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Facturación bruta mensual vs recaudación efectiva 50/50
              </span>
            </div>

            <span className="editorial-tag bg-[var(--bg-surface-alt)]">
              Pesos Chilenos (CLP)
            </span>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={insights.monthlySeries}
                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.2)" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#646C77"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#646C77"
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<InsightsTooltip mode="revenue" />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'IBM Plex Mono, monospace' }} />
                <Area
                  type="monotone"
                  dataKey="revenueClp"
                  name="Ingresos Totales (CLP)"
                  stroke="#15803D"
                  strokeWidth={2}
                  fill="#15803D"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="collectedClp"
                  name="Recaudado 50/50 (CLP)"
                  stroke="#0284C7"
                  strokeWidth={2}
                  fill="#0284C7"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Carga por Etapa y Mix de Cinta */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        <div className="lg:col-span-2 editorial-card p-5 space-y-3">
          <div className="font-display font-bold text-sm text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2.5">
            Carga activa por etapa Kanban
          </div>
          {insights.stageBreakdown.length === 0 ? (
            <p className="text-[var(--text-secondary)] py-6 text-center">Sin órdenes activas en etapas de taller.</p>
          ) : (
            <div className="space-y-3 pt-1">
              {insights.stageBreakdown.map((stage) => {
                const pct =
                  insights.totalOrders > 0
                    ? Math.round((stage.count / insights.totalOrders) * 100)
                    : 0;
                return (
                  <div key={stage.status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{stage.label}</span>
                      <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                        {stage.count} orden(es) · {stage.units.toLocaleString('es-CL')} uds ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-[1px] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--bg-surface-invert)]"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="editorial-card p-5 space-y-4">
          <div className="font-display font-bold text-sm text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-2.5">
            Mix por formulación de cinta
          </div>
          <div className="space-y-4 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[var(--text-secondary)]">Tipo I Férrica (120μs)</span>
                <span className="font-mono font-bold tabular-nums">
                  {insights.ferricUnits.toLocaleString('es-CL')} uds
                </span>
              </div>
              <div className="w-full h-2 rounded-[1px] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] overflow-hidden">
                <div
                  className="h-full bg-[var(--bg-surface-invert)]"
                  style={{
                    width: `${
                      insights.totalCassetteUnits > 0
                        ? Math.round((insights.ferricUnits / insights.totalCassetteUnits) * 100)
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[var(--text-secondary)]">Tipo II Cromo (70μs)</span>
                <span className="font-mono font-bold text-[var(--accent-secondary)] tabular-nums">
                  {insights.chromeUnits.toLocaleString('es-CL')} uds
                </span>
              </div>
              <div className="w-full h-2.5 rounded-[2px] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-secondary)]"
                  style={{
                    width: `${
                      insights.totalCassetteUnits > 0
                        ? Math.round((insights.chromeUnits / insights.totalCassetteUnits) * 100)
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
