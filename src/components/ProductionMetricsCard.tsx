import React, { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { Activity, Disc } from 'lucide-react';
import { CassetteOrder } from '../types';
import { ActiveOrderProgress, buildClientProductionMetrics } from '../lib/orderProgress';

interface CircularGaugeProps {
  item: ActiveOrderProgress;
}

const CircularOrderGauge: React.FC<CircularGaugeProps> = ({ item }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const size = 128;
    const center = size / 2;
    const outerRadius = 54;
    const innerRadius = 42;
    const targetAngle = (Math.max(0, Math.min(100, item.progressPercent)) / 100) * 2 * Math.PI;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const g = svg
      .attr('viewBox', `0 0 ${size} ${size}`)
      .append('g')
      .attr('transform', `translate(${center}, ${center})`);

    // Pista circular técnica adaptativa
    const trackArc = d3
      .arc<unknown>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .startAngle(0)
      .endAngle(2 * Math.PI);

    g.append('path')
      .attr('d', trackArc({}) || '')
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.1)
      .attr('stroke', 'currentColor')
      .attr('stroke-opacity', 0.28)
      .attr('stroke-width', 1);

    // Arco de progreso calculado con D3
    const progressArc = d3
      .arc<number>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .cornerRadius(2)
      .startAngle(0)
      .endAngle((angle) => angle);

    const progressPath = g
      .append('path')
      .datum(targetAngle)
      .attr('fill', item.accentHex)
      .attr('stroke', 'currentColor')
      .attr('stroke-opacity', 0.45)
      .attr('stroke-width', 1)
      .attr('d', progressArc(0) || '');

    const durationMs = 650;
    const interpolateAngle = d3.interpolate(0, targetAngle);
    let rafId: number | null = null;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, Math.max(0, elapsed / durationMs));
      const eased = d3.easeCubicOut(t);
      progressPath.attr('d', progressArc(interpolateAngle(eased)) || '');
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(step);
    } else {
      progressPath.attr('d', progressArc(targetAngle) || '');
    }

    // Porcentaje central
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.05em')
      .attr('fill', 'currentColor')
      .attr('class', 'font-mono font-bold tabular-nums')
      .style('font-size', '21px')
      .text(`${item.progressPercent}%`);

    // Indicador de etapa 1..10
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.4em')
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.62)
      .attr('class', 'font-mono font-semibold')
      .style('font-size', '9.5px')
      .text(`ETAPA ${item.stageIndex}/${item.totalStages}`);

    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [item.progressPercent, item.accentHex, item.stageIndex, item.totalStages]);

  return (
    <div className="editorial-panel-firm p-4 flex flex-col items-center text-center space-y-2.5 bg-[var(--bg-surface-alt)]">
      <div className="w-full flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
        <span className="font-bold text-[var(--text-primary)]">{item.orderNumber}</span>
        <span className="tabular-nums">{item.quantity} uds</span>
      </div>

      <svg
        ref={svgRef}
        className="w-28 h-28 text-[var(--text-primary)]"
        role="img"
        aria-label={`Progreso de ${item.orderNumber}: ${item.progressPercent}% (${item.stageLabel})`}
      />

      <div className="w-full space-y-0.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="font-display font-bold text-xs text-[var(--text-primary)] truncate">
          {item.projectTitle}
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] truncate">{item.artistName}</div>
        <div className="text-[11px] font-mono font-semibold text-[var(--text-primary)] pt-1 truncate">
          {item.stageCode} · {item.stageLabel}
        </div>
      </div>
    </div>
  );
};

interface ProductionMetricsCardProps {
  orders: CassetteOrder[];
  onGoToNewProject?: () => void;
}

export const ProductionMetricsCard: React.FC<ProductionMetricsCardProps> = ({
  orders,
  onGoToNewProject
}) => {
  const { activeOrders, averageProgressPercent, totalActiveUnits } = useMemo(
    () => buildClientProductionMetrics(orders),
    [orders]
  );

  return (
    <section className="editorial-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-color)]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--text-primary)]" />
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              Métricas de Producción y Avance
            </h3>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Progreso porcentual en tiempo real por cada tirada activa en taller
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <div className="text-[var(--text-secondary)]">
            Activas: <strong className="text-[var(--text-primary)]">{activeOrders.length}</strong> ({totalActiveUnits.toLocaleString('es-CL')} uds)
          </div>
          <div className="editorial-tag bg-[var(--bg-surface-invert)] text-[var(--text-invert)] px-2.5 py-1">
            Promedio: {averageProgressPercent}%
          </div>
        </div>
      </div>

      {activeOrders.length === 0 ? (
        <div className="py-10 px-4 rounded-[var(--radius-control)] bg-[var(--bg-surface-alt)] border border-dashed border-[var(--border-color)] text-center space-y-2.5 text-xs">
          <Disc className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
          <div className="font-display font-bold text-sm text-[var(--text-primary)]">
            Sin órdenes activas en línea de producción
          </div>
          <p className="text-[var(--text-secondary)] max-w-md mx-auto">
            Cuando concretes una cotización con el anticipo del 50%, verás aquí el indicador circular de avance por las 10 etapas de planta.
          </p>
          {onGoToNewProject && (
            <button
              type="button"
              onClick={onGoToNewProject}
              className="editorial-btn editorial-btn-primary mt-2 px-4 py-2 text-xs"
            >
              Iniciar cotización
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {activeOrders.map((item) => (
            <CircularOrderGauge key={item.orderId} item={item} />
          ))}
        </div>
      )}
    </section>
  );
};
