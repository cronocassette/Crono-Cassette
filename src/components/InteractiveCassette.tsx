import React, { useState } from 'react';
import { Play, Pause, RefreshCw } from 'lucide-react';
import { 
  TapeFormulationType, 
  ShellCategoryType, 
  ShellMechanismType, 
  LeaderTapeColorType,
  ShellPrintMethodType 
} from '../lib/pricingEngine';

interface InteractiveCassetteProps {
  artistName: string;
  projectTitle: string;
  catalogNumber: string;
  cLength: number;
  shellType: ShellCategoryType;
  shellColorHex: string;
  shellColorName: string;
  mechanism: ShellMechanismType;
  tapeFormulation: TapeFormulationType;
  leaderTapeColor: LeaderTapeColorType;
  printMethod: ShellPrintMethodType;
  sideADurationSec?: number;
  sideBDurationSec?: number;
}

export const InteractiveCassette: React.FC<InteractiveCassetteProps> = ({
  artistName,
  projectTitle,
  catalogNumber,
  cLength,
  shellType,
  shellColorHex,
  mechanism,
  tapeFormulation,
  leaderTapeColor,
  printMethod,
  sideADurationSec = 1200,
  sideBDurationSec = 1200,
}) => {
  const [currentSide, setCurrentSide] = useState<'A' | 'B'>('A');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Compute tape spool radius distribution
  // When on Side A, left reel has remaining tape, right reel collects played tape
  // Ratio depends on playback progress or Side A vs Side B ratio
  const totalLength = Math.max(1, sideADurationSec + sideBDurationSec);
  const ratioA = sideADurationSec / totalLength;
  
  // Outer spool radius min 24px, max 50px
  const leftSpoolRadius = currentSide === 'A' ? 44 : 30;
  const rightSpoolRadius = currentSide === 'A' ? 30 : 44;

  // Tape formulation color
  const tapeRibbonColor = tapeFormulation === 'TYPE_I_FERRIC' ? '#4A2C2A' : '#1E293B';
  const tapeRibbonGradient = tapeFormulation === 'TYPE_I_FERRIC'
    ? 'linear-gradient(135deg, #5A3331 0%, #381C1A 100%)'
    : 'linear-gradient(135deg, #334155 0%, #0F172A 100%)';

  // Leader tape color
  const leaderColor = leaderTapeColor === 'NEON_RED' 
    ? '#EF4444' 
    : leaderTapeColor === 'COBALT_BLUE' 
    ? '#3B82F6' 
    : '#E2E8F0';

  // Opacity & transparency based on shell type
  const isTransparent = shellType === 'TINTED_TRANSPARENT' || shellType === 'FULL_CLEAR';
  const isMetallic = shellType === 'METALLIC';

  const shellFill = isTransparent
    ? shellType === 'FULL_CLEAR'
      ? 'rgba(240, 244, 248, 0.45)'
      : shellColorHex + 'B3' // 70% alpha hex
    : shellColorHex;

  return (
    <div className="flex flex-col items-center select-none w-full max-w-xl mx-auto">
      {/* Top status bar above cassette */}
      <div className="w-full flex items-center justify-between px-3 py-1.5 mb-2 bg-[#09090B] text-[#F8F5EE] border-2 border-[var(--border-color)] font-mono text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#EAA81B]" />
          <span className="text-[#F8F5EE] font-semibold uppercase tracking-wider">
            {tapeFormulation === 'TYPE_I_FERRIC' ? 'TYPE I / NORMAL BIAS 120μs' : 'TYPE II / HIGH BIAS 70μs EQ'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-zinc-400">SIDE {currentSide}</span>
          <span className="bg-[#EAA81B] text-[#09090B] px-1.5 py-0.5 font-bold font-mono text-xs tabular-nums">
            C-{cLength}
          </span>
        </div>
      </div>

      {/* Cassette SVG Housing */}
      <div className="relative w-full aspect-[1.58/1] transition-transform duration-500 rounded-[var(--radius-card)] overflow-hidden border border-[var(--border-strong)] bg-[#0D0E10] p-2">
        <svg 
          viewBox="0 0 500 315" 
          className="w-full h-full drop-shadow-md"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Metallic gradient */}
            <linearGradient id="metallicSheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="35%" stopColor="#94A3B8" />
              <stop offset="65%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>

            <linearGradient id="goldSheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="45%" stopColor="#D97706" />
              <stop offset="75%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>

            {/* Hub Cog Wheel Pattern */}
            <pattern id="spoolTeeth" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="10" cy="10" r="4" fill="#18181B" />
            </pattern>

            {/* Drop shadow filter */}
            <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="1" dy="2" stdDeviation="2" floodOpacity="0.4" />
            </filter>
          </defs>

          {/* 1. Outer Cassette Shell Body */}
          <rect
            x="10"
            y="10"
            width="480"
            height="295"
            rx="14"
            ry="14"
            fill={isMetallic ? (shellColorHex.includes('D97706') || shellColorHex.includes('B45309') ? 'url(#goldSheen)' : 'url(#metallicSheen)') : shellFill}
            stroke="#111111"
            strokeWidth="3.5"
          />

          {/* Upper recessed top edge */}
          <path
            d="M 35 15 L 465 15 L 455 25 L 45 25 Z"
            fill="rgba(0, 0, 0, 0.18)"
          />

          {/* Left & Right finger grip indentations */}
          <rect x="12" y="70" width="6" height="50" rx="3" fill="rgba(0, 0, 0, 0.25)" />
          <rect x="482" y="70" width="6" height="50" rx="3" fill="rgba(0, 0, 0, 0.25)" />

          {/* Bottom tape head trapezoid section */}
          <polygon
            points="70,305 100,230 400,230 430,305"
            fill="rgba(0, 0, 0, 0.22)"
            stroke="#111111"
            strokeWidth="2.5"
          />

          {/* Head access window and pressure pad hole */}
          <circle cx="140" cy="275" r="9" fill="#18181B" stroke="#333" strokeWidth="1.5" />
          <circle cx="360" cy="275" r="9" fill="#18181B" stroke="#333" strokeWidth="1.5" />
          <rect x="235" y="260" width="30" height="20" rx="3" fill="#09090B" />
          {/* Pressure pad bronze spring bar */}
          <rect x="242" y="267" width="16" height="6" fill="#B45309" />

          {/* Tape Guide Rollers in bottom corners */}
          <circle cx="100" cy="280" r="11" fill="#D4D4D8" stroke="#18181B" strokeWidth="2" />
          <circle cx="100" cy="280" r="5" fill="#71717A" />
          <circle cx="400" cy="280" r="11" fill="#D4D4D8" stroke="#18181B" strokeWidth="2" />
          <circle cx="400" cy="280" r="5" fill="#71717A" />

          {/* Leader tape visible path */}
          <line x1="100" y1="280" x2="160" y2="155" stroke={leaderColor} strokeWidth="3" opacity="0.8" />
          <line x1="400" y1="280" x2="340" y2="155" stroke={leaderColor} strokeWidth="3" opacity="0.8" />

          {/* Internal Tape Spool Reels (Supply & Take-up) */}
          {/* Left Spool Reel */}
          <g transform="translate(160, 155)">
            {/* Wound magnetic tape pack */}
            <circle
              cx="0"
              cy="0"
              r={leftSpoolRadius}
              fill={tapeRibbonColor}
              stroke="#09090B"
              strokeWidth="2"
            />
            {/* White plastic hub ring */}
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#27272A" strokeWidth="2" />
            {/* Spinning inner teeth drive ring */}
            <g className={isPlaying ? 'animate-[spin_4s_linear_infinite]' : ''}>
              <circle cx="0" cy="0" r="13" fill="#18181B" />
              {/* Drive cogs / 6 teeth */}
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <rect
                  key={deg}
                  x="-3"
                  y="-18"
                  width="6"
                  height="7"
                  rx="1"
                  fill="#FFFFFF"
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r="7" fill="#F4F4F5" />
            </g>
          </g>

          {/* Right Spool Reel */}
          <g transform="translate(340, 155)">
            {/* Wound magnetic tape pack */}
            <circle
              cx="0"
              cy="0"
              r={rightSpoolRadius}
              fill={tapeRibbonColor}
              stroke="#09090B"
              strokeWidth="2"
            />
            {/* White plastic hub ring */}
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#27272A" strokeWidth="2" />
            {/* Spinning inner teeth drive ring */}
            <g className={isPlaying ? 'animate-[spin_4s_linear_infinite]' : ''}>
              <circle cx="0" cy="0" r="13" fill="#18181B" />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <rect
                  key={deg}
                  x="-3"
                  y="-18"
                  width="6"
                  height="7"
                  rx="1"
                  fill="#FFFFFF"
                  transform={`rotate(${deg})`}
                />
              ))}
              <circle cx="0" cy="0" r="7" fill="#F4F4F5" />
            </g>
          </g>

          {/* 2. On-Shell Artwork / Printed Sticker Label / Direct UV Print */}
          {printMethod !== 'NONE_BLANK' && (
            <g>
              {/* Label background plate */}
              {printMethod === 'PAPER_LABEL_DIE_CUT' ? (
                <rect
                  x="50"
                  y="45"
                  width="400"
                  height="175"
                  rx="6"
                  fill="#FFFDF7"
                  stroke="#18181B"
                  strokeWidth="2"
                  filter="url(#softShadow)"
                />
              ) : (
                /* Direct UV or Tampo pad print is printed direct onto shell surface */
                <rect
                  x="50"
                  y="45"
                  width="400"
                  height="175"
                  rx="6"
                  fill="none"
                  stroke={isTransparent ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)'}
                  strokeWidth="1.5"
                  strokeDasharray="4 2"
                />
              )}

              {/* Side A / Side B Indicator Box */}
              <rect 
                x="65" 
                y="55" 
                width="34" 
                height="34" 
                rx="2" 
                fill="#EAA81B" 
                stroke="#09090B" 
                strokeWidth="1.5" 
              />
              <text
                x="82"
                y="80"
                fill="#09090B"
                fontSize="24"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
                textAnchor="middle"
              >
                {currentSide}
              </text>

              {/* Artist Name & Project Title */}
              <text
                x="115"
                y="72"
                fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#0D0E10' : (isTransparent || shellColorHex === '#18181B' ? '#FFFFFF' : '#0D0E10')}
                fontSize="16"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="0.04em"
              >
                {artistName || 'CRONO CASSETTE'}
              </text>
              <text
                x="115"
                y="90"
                fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#43454B' : '#EAA81B'}
                fontSize="13"
                fontWeight="700"
                fontFamily="Inter, sans-serif"
              >
                {projectTitle || 'STEREO CASSETTE MASTER'}
              </text>

              {/* Technical Catalog & Type Badges */}
              <text
                x="430"
                y="70"
                fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#0D0E10' : '#FFFFFF'}
                fontSize="12"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                textAnchor="end"
              >
                {catalogNumber || 'CRONO-001'}
              </text>
              <text
                x="430"
                y="86"
                fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#646C77' : '#A2AAB6'}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                textAnchor="end"
              >
                {tapeFormulation === 'TYPE_I_FERRIC' ? 'NORM POSITION / 120μs' : 'CrO2 HIGH BIAS / 70μs'}
              </text>

              {/* Compact Cassette / Dolby Vintage Style Logo */}
              <g transform="translate(68, 190)">
                <rect x="0" y="0" width="30" height="18" rx="2" fill="none" stroke={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#09090B' : '#EAA81B'} strokeWidth="1.5" />
                <circle cx="8" cy="9" r="4" fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#09090B' : '#EAA81B'} />
                <circle cx="22" cy="9" r="4" fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#09090B' : '#EAA81B'} />
                <text x="36" y="14" fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#09090B' : '#EAA81B'} fontSize="9" fontWeight="bold" fontFamily="JetBrains Mono, monospace">
                  HI-FI STEREO
                </text>
              </g>

              {/* Tape Length Indicator */}
              <text
                x="430"
                y="204"
                fill={printMethod === 'PAPER_LABEL_DIE_CUT' ? '#09090B' : '#EAA81B'}
                fontSize="12"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                textAnchor="end"
              >
                C-{cLength} MINUTES
              </text>
            </g>
          )}

          {/* 3. Center Transparent Window (allows viewing tape spool movement) */}
          <rect
            x="195"
            y="115"
            width="110"
            height="80"
            rx="4"
            fill="rgba(240, 245, 250, 0.15)"
            stroke="#18181B"
            strokeWidth="2.5"
          />

          {/* Tape Counter Scale Ticks in window */}
          <line x1="205" y1="155" x2="295" y2="155" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />
          <line x1="215" y1="150" x2="215" y2="160" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.8" />
          <line x1="235" y1="152" x2="235" y2="158" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />
          <line x1="250" y1="148" x2="250" y2="162" stroke="#EAA81B" strokeWidth="2" opacity="0.95" />
          <line x1="265" y1="152" x2="265" y2="158" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />
          <line x1="285" y1="150" x2="285" y2="160" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.8" />
          <text x="250" y="143" fill="#ECEDF0" fontSize="9" fontFamily="IBM Plex Mono, monospace" textAnchor="middle" opacity="0.9">
            0 · 50 · 100
          </text>

          {/* 4. Fasteners: 5-Screw Vintage Metal vs Sonic Welds */}
          {mechanism === 'FIVE_SCREW_VINTAGE' ? (
            <g>
              {/* Corner 1: Top Left */}
              <circle cx="28" cy="28" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
              <line x1="25" y1="28" x2="31" y2="28" stroke="#0F172A" strokeWidth="1.5" />
              {/* Corner 2: Top Right */}
              <circle cx="472" cy="28" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
              <line x1="469" y1="28" x2="475" y2="28" stroke="#0F172A" strokeWidth="1.5" />
              {/* Corner 3: Bottom Left */}
              <circle cx="28" cy="287" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
              <line x1="25" y1="287" x2="31" y2="287" stroke="#0F172A" strokeWidth="1.5" />
              {/* Corner 4: Bottom Right */}
              <circle cx="472" cy="287" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
              <line x1="469" y1="287" x2="475" y2="287" stroke="#0F172A" strokeWidth="1.5" />
              {/* Center 5: Top Center Screw */}
              <circle cx="250" cy="28" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
              <line x1="247" y1="28" x2="253" y2="28" stroke="#0F172A" strokeWidth="1.5" />
            </g>
          ) : (
            /* Sonic Welded Dimples */
            <g opacity="0.35">
              <circle cx="28" cy="28" r="4" fill="none" stroke="#000" strokeWidth="1.5" />
              <circle cx="472" cy="28" r="4" fill="none" stroke="#000" strokeWidth="1.5" />
              <circle cx="28" cy="287" r="4" fill="none" stroke="#000" strokeWidth="1.5" />
              <circle cx="472" cy="287" r="4" fill="none" stroke="#000" strokeWidth="1.5" />
            </g>
          )}
        </svg>
      </div>

      {/* Cassette Deck Transport Controls */}
      <div className="w-full mt-3 flex items-center justify-between gap-2 p-2 editorial-panel-firm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="editorial-btn editorial-btn-primary px-3 py-1.5 font-mono text-xs"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'PAUSE HUBS' : 'SPIN REELS'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentSide(currentSide === 'A' ? 'B' : 'A')}
            className="editorial-btn editorial-btn-ghost px-3 py-1.5 font-mono text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>FLIP TO SIDE {currentSide === 'A' ? 'B' : 'A'}</span>
          </button>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-[var(--text-secondary)]">
            {currentSide === 'A' ? `A: ${Math.floor(sideADurationSec / 60)}m ${sideADurationSec % 60}s` : `B: ${Math.floor(sideBDurationSec / 60)}m ${sideBDurationSec % 60}s`}
          </span>
          <span className="text-[var(--text-primary)] font-bold">
            {mechanism === 'FIVE_SCREW_VINTAGE' ? '5-SCREW' : 'SONIC WELD'}
          </span>
        </div>
      </div>
    </div>
  );
};
