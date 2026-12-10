import React from 'react';
import { Disc, SlidersHorizontal, ArrowRight } from 'lucide-react';

interface HomeHeroProps {
  onGoToStore: () => void;
  onGoToFabrication: () => void;
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  onGoToStore,
  onGoToFabrication
}) => {
  return (
    <section className="w-full py-4 sm:py-10">
      <div className="w-full max-w-4xl mx-auto bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] shadow-[var(--shadow-hard-lg)] px-5 py-8 sm:px-12 sm:py-14 text-center space-y-8">
        {/* Encabezado central fiel a la versión inicial */}
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center gap-2 bg-[#111215] text-[#EAA81B] px-3.5 sm:px-4 py-1.5 font-mono text-[9.5px] sm:text-[11px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.14em] max-w-full leading-snug">
            <span className="w-2 h-2 rounded-full bg-[#EAA81B] shrink-0" />
            <span>
              Planta de Duplicación &amp; Sello Discográfico · Santiago de Chile
            </span>
          </div>

          <h1 className="type-hero font-extrabold text-[var(--text-primary)] uppercase">
            Crono Cassette
          </h1>

          <p className="font-mono text-[11px] sm:text-xs font-bold tracking-[0.22em] text-[var(--accent-secondary)] uppercase">
            Audio Analógico · Cinta Magnética · Ediciones Físicas
          </p>

          <p className="max-w-xl mx-auto text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed pt-1">
            Bienvenido a Crono Cassette. Plataforma especializada en la manufactura y duplicación personalizada de cassettes de audio para músicos y sellos independientes en Chile, junto a nuestra tienda de ediciones físicas en cinta.
          </p>
        </div>

        {/* Dos tarjetas de acceso equivalentes a la versión inicial */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto text-left pt-2">
          {/* 01. Tienda de Ediciones */}
          <button
            type="button"
            onClick={onGoToStore}
            className="editorial-card-interactive group bg-[#E2E1DC] dark:bg-[#20232B] p-6 sm:p-7 text-left flex flex-col justify-between cursor-pointer min-h-[236px]"
          >
            <div className="space-y-4">
              <div className="w-10 h-10 bg-[#09090B] text-[#EAA81B] flex items-center justify-center">
                <Disc className="w-5 h-5 transition-transform duration-150 group-hover:rotate-45" />
              </div>

              <div className="space-y-2">
                <h2 className="font-mono font-bold text-lg tracking-[0.04em] uppercase text-[var(--text-primary)]">
                  Tienda de Ediciones
                </h2>
                <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Explora y adquiere lanzamientos físicos en cinta magnética de nuestro catálogo y sellos asociados.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t-2 border-[var(--border-strong)] flex items-center justify-between font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">
              <span>Entrar a la tienda</span>
              <ArrowRight className="w-4 h-4 text-[var(--accent-secondary)] transition-transform duration-150 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 02. Fábrica de Cassette */}
          <button
            type="button"
            onClick={onGoToFabrication}
            className="editorial-card-interactive group !bg-[#EAA81B] !text-[#09090B] !border-[#09090B] p-6 sm:p-7 text-left flex flex-col justify-between cursor-pointer min-h-[236px]"
          >
            <div className="space-y-4">
              <div className="w-10 h-10 bg-[#09090B] text-[#EAA81B] flex items-center justify-center">
                <SlidersHorizontal className="w-5 h-5 transition-transform duration-150 group-hover:scale-110" />
              </div>

              <div className="space-y-2">
                <h2 className="font-mono font-bold text-lg tracking-[0.04em] uppercase text-[#09090B]">
                  Fábrica de Cassette
                </h2>
                <p className="text-xs sm:text-[13px] text-[#09090B]/80 leading-relaxed font-medium">
                  Configurador paso a paso para cotizar y fabricar tu tirada de cassettes con especificaciones de taller.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t-2 border-[#09090B] flex items-center justify-between font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#09090B]">
              <span>Iniciar fabricación</span>
              <ArrowRight className="w-4 h-4 text-[#09090B] transition-transform duration-150 group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>
    </section>
  );
};
