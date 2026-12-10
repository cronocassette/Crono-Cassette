import React, { useState } from 'react';
import { ShoppingBag, Play, Pause, Filter, X, ArrowRight } from 'lucide-react';
import { StoreRelease } from '../types';

interface StoreCatalogProps {
  releases: StoreRelease[];
  onAddToCart: (release: StoreRelease) => void;
  onGoToFabrication: () => void;
}

export const StoreCatalog: React.FC<StoreCatalogProps> = ({
  releases,
  onAddToCart,
  onGoToFabrication
}) => {
  const [selectedGenre, setSelectedGenre] = useState<string>('ALL');
  const [playingReleaseId, setPlayingReleaseId] = useState<string | null>(null);
  const [detailRelease, setDetailRelease] = useState<StoreRelease | null>(null);

  const isLightShell = (hex: string): boolean => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.52;
  };

  const genres = ['ALL', ...Array.from(new Set(releases.map((r) => r.genre)))];
  const filtered = selectedGenre === 'ALL' ? releases : releases.filter((r) => r.genre === selectedGenre);

  const togglePlay = (releaseId: string) => {
    if (playingReleaseId === releaseId) {
      setPlayingReleaseId(null);
    } else {
      setPlayingReleaseId(releaseId);
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.2);
      } catch {
        // Ignorar si Web Audio no está permitido
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Encabezado editorial de catálogo */}
      <div className="editorial-card p-6 sm:p-7 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
            Catálogo Físico · Ediciones Limitadas
          </p>
          <h1 className="type-h1 font-bold text-[var(--text-primary)]">
            Tienda de Ediciones
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Cassettes originales duplicados en Santiago de Chile por Crono y sellos asociados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 h-10 rounded-[var(--radius-control)] border border-[var(--border-color)] bg-[var(--bg-surface-alt)] text-xs">
            <Filter className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <select
              aria-label="Filtrar por género"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="bg-transparent text-[var(--text-primary)] font-semibold focus:outline-none cursor-pointer"
            >
              {genres.map((g) => (
                <option key={g} value={g} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                  {g === 'ALL' ? 'Todos los géneros' : g}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onGoToFabrication}
            className="editorial-btn editorial-btn-primary px-4 h-10 text-xs whitespace-nowrap"
          >
            <span>Fabricar tu edición</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Grid de 3 columnas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((release) => {
          const isPlaying = playingReleaseId === release.id;
          const light = isLightShell(release.shellColorHex);

          return (
            <article
              key={release.id}
              className="editorial-card-interactive p-4 flex flex-col justify-between"
            >
              <div>
                {/* Visualizador del Cassette con marco archivístico */}
                <div
                  onClick={() => setDetailRelease(release)}
                  className="aspect-[1.42/1] rounded-[var(--radius-control)] bg-[var(--bg-surface-alt)] border border-[var(--border-color)] p-4 flex items-center justify-center cursor-pointer overflow-hidden"
                >
                  <div
                    className="w-full aspect-[1.58/1] rounded-[2px] border border-black/80 p-3 flex flex-col justify-between relative transition-transform duration-150 hover:scale-[1.015]"
                    style={{ backgroundColor: release.shellColorHex }}
                  >
                    <div
                      className={`flex justify-between text-[10px] font-mono font-semibold ${
                        light ? 'text-zinc-900' : 'text-zinc-100'
                      }`}
                    >
                      <span className="truncate max-w-[140px]">{release.artist}</span>
                      <span>{release.catalogNumber}</span>
                    </div>

                    <div className="my-auto text-center px-1">
                      <div
                        className={`font-display font-bold text-sm truncate px-2 py-0.5 rounded-[1px] ${
                          light ? 'bg-zinc-950 text-zinc-50' : 'bg-black/45 text-white'
                        }`}
                      >
                        {release.title}
                      </div>
                      <div
                        className={`text-[10px] font-mono mt-1 ${
                          light ? 'text-zinc-800' : 'text-zinc-200/90'
                        }`}
                      >
                        C-{release.cLength} · {release.tapeFormulation === 'TYPE_I_FERRIC' ? 'NORM 120μs' : 'CrO2 70μs'}
                      </div>
                    </div>

                    <div className="flex justify-between items-center px-6">
                      <div
                        className={`w-5 h-5 rounded-full bg-white border border-black flex items-center justify-center ${
                          isPlaying ? 'animate-spin' : ''
                        }`}
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                      </div>
                      <span
                        className={`text-[9px] font-mono tracking-wider uppercase ${
                          light ? 'text-zinc-900' : 'text-zinc-200/80'
                        }`}
                      >
                        Crono Chile
                      </span>
                      <div
                        className={`w-5 h-5 rounded-full bg-white border border-black flex items-center justify-center ${
                          isPlaying ? 'animate-spin' : ''
                        }`}
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Metadatos editoriales limpios */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                    <span className="truncate">
                      {release.label} · {release.year} · {release.genre}
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePlay(release.id)}
                      className="shrink-0 font-semibold text-[var(--text-primary)] underline underline-offset-2 flex items-center gap-1 hover:text-[var(--accent-secondary)] cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isPlaying ? 'Pausar' : 'Demo'}</span>
                    </button>
                  </div>

                  <h2
                    onClick={() => setDetailRelease(release)}
                    className="font-display font-bold text-base text-[var(--text-primary)] hover:underline cursor-pointer truncate"
                  >
                    {release.title}
                  </h2>

                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span className="truncate font-medium">{release.artist}</span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">
                      {release.stockUnits} disp.
                    </span>
                  </div>
                </div>
              </div>

              {/* Precio y Acciones */}
              <div className="mt-5 pt-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                  ${release.priceClp.toLocaleString('es-CL')} CLP
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailRelease(release)}
                    className="editorial-btn editorial-btn-ghost px-3 h-8 text-xs"
                  >
                    Ficha
                  </button>

                  <button
                    type="button"
                    onClick={() => onAddToCart(release)}
                    className="editorial-btn editorial-btn-primary px-3.5 h-8 text-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal Ficha Técnica */}
      {detailRelease && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="editorial-card w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface-alt)]">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                  Ficha Técnica · {detailRelease.catalogNumber}
                </span>
                <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  {detailRelease.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailRelease(null)}
                aria-label="Cerrar ficha técnica"
                className="editorial-btn editorial-btn-ghost w-8 h-8 p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {(() => {
                  const light = isLightShell(detailRelease.shellColorHex);
                  return (
                    <div
                      className="w-full aspect-[1.58/1] rounded-[var(--radius-control)] border border-black/80 p-4 flex flex-col justify-between"
                      style={{ backgroundColor: detailRelease.shellColorHex }}
                    >
                      <div
                        className={`flex justify-between text-xs font-mono font-semibold ${
                          light ? 'text-zinc-900' : 'text-zinc-100'
                        }`}
                      >
                        <span>{detailRelease.artist}</span>
                        <span>{detailRelease.catalogNumber}</span>
                      </div>
                      <div className="my-auto text-center px-2">
                        <div
                          className={`font-display font-bold text-lg px-2 py-0.5 rounded-[1px] ${
                            light ? 'bg-zinc-950 text-zinc-50' : 'bg-black/45 text-white'
                          }`}
                        >
                          {detailRelease.title}
                        </div>
                        <div className={`text-xs font-mono mt-1 ${light ? 'text-zinc-800' : 'text-zinc-200'}`}>
                          {detailRelease.shellColorName}
                        </div>
                      </div>
                      <div
                        className={`flex justify-between items-center text-[10px] font-mono ${
                          light ? 'text-zinc-900' : 'text-zinc-200/80'
                        }`}
                      >
                        <span>C-{detailRelease.cLength} MIN</span>
                        <span>CRONO CASSETTE CHILE</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-2.5">
                  <p className="font-mono text-xs text-[var(--text-secondary)]">
                    {detailRelease.label} · {detailRelease.year} · {detailRelease.genre}
                  </p>
                  <p className="text-sm font-bold text-[var(--text-primary)]">{detailRelease.artist}</p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {detailRelease.description}
                  </p>
                  <p className="text-xs font-mono text-[var(--text-secondary)] pt-1">
                    Empaque: <strong className="text-[var(--text-primary)]">{detailRelease.packagingDesc}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)] text-xs">
                <div className="editorial-panel-firm p-4">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-2">
                    Lado A
                  </span>
                  <ul className="space-y-1.5 font-mono text-[var(--text-primary)]">
                    {detailRelease.tracksSideA.map((track, i) => (
                      <li key={i}>
                        <span className="text-[var(--text-muted)] mr-2">{String(i + 1).padStart(2, '0')}</span>
                        {track}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="editorial-panel-firm p-4">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-2">
                    Lado B
                  </span>
                  <ul className="space-y-1.5 font-mono text-[var(--text-primary)]">
                    {detailRelease.tracksSideB.map((track, i) => (
                      <li key={i}>
                        <span className="text-[var(--text-muted)] mr-2">{String(i + 1).padStart(2, '0')}</span>
                        {track}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--bg-surface-alt)] flex items-center justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] text-[var(--text-secondary)] block uppercase">Precio Edición</span>
                <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  ${detailRelease.priceClp.toLocaleString('es-CL')} CLP
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onAddToCart(detailRelease);
                  setDetailRelease(null);
                }}
                className="editorial-btn editorial-btn-primary px-5 py-2.5 text-xs"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Agregar al carro</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
