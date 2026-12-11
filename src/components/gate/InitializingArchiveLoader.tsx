import React, { useState } from 'react';

export interface InitializingArchiveLoaderProps {
  progress?: number;
  scheme?: 'blue' | 'red' | string; // Kept optional for backwards compatibility; colors are randomized
  className?: string;
}

interface LoaderPalette {
  primary: string;
  secondary: string;
  light: string;
  glow: string;
  tint: string;
  coreBg: string;
}

const LOADER_PALETTES: LoaderPalette[] = [
  // Sky Cyan & Electric Blue
  { primary: '#38bdf8', secondary: '#3b82f6', light: '#7dd3fc', glow: 'rgba(56, 189, 248, 0.55)', tint: 'rgba(56, 189, 248, 0.22)', coreBg: '#e0f2fe' },
  // Crimson & Rose Red
  { primary: '#ef4444', secondary: '#f43f5e', light: '#fda4af', glow: 'rgba(239, 68, 68, 0.55)', tint: 'rgba(239, 68, 68, 0.22)', coreBg: '#ffe4e6' },
  // Emerald & Mint
  { primary: '#10b981', secondary: '#34d399', light: '#6ee7b7', glow: 'rgba(16, 185, 129, 0.55)', tint: 'rgba(16, 185, 129, 0.22)', coreBg: '#d1fae5' },
  // Amber & Solar Gold
  { primary: '#f59e0b', secondary: '#fbbf24', light: '#fde68a', glow: 'rgba(245, 158, 11, 0.55)', tint: 'rgba(245, 158, 11, 0.22)', coreBg: '#fef3c7' },
  // Violet & Electric Purple
  { primary: '#8b5cf6', secondary: '#a855f7', light: '#c4b5fd', glow: 'rgba(139, 92, 246, 0.55)', tint: 'rgba(139, 92, 246, 0.22)', coreBg: '#ede9fe' },
  // Magenta & Hot Pink
  { primary: '#ec4899', secondary: '#f472b6', light: '#fbcfe8', glow: 'rgba(236, 72, 153, 0.55)', tint: 'rgba(236, 72, 153, 0.22)', coreBg: '#fce7f3' },
  // Teal & Aqua
  { primary: '#14b8a6', secondary: '#2dd4bf', light: '#99f6e4', glow: 'rgba(20, 184, 166, 0.55)', tint: 'rgba(20, 184, 166, 0.22)', coreBg: '#ccfbf1' },
  // Indigo & Cobalt
  { primary: '#6366f1', secondary: '#818cf8', light: '#c7d2fe', glow: 'rgba(99, 102, 241, 0.55)', tint: 'rgba(99, 102, 241, 0.22)', coreBg: '#e0e7ff' },
  // Tangerine & Coral
  { primary: '#f97316', secondary: '#fb923c', light: '#fed7aa', glow: 'rgba(249, 115, 22, 0.55)', tint: 'rgba(249, 115, 22, 0.22)', coreBg: '#ffedd5' },
  // Lime & Chartreuse
  { primary: '#84cc16', secondary: '#a3e635', light: '#d9f99d', glow: 'rgba(132, 204, 22, 0.55)', tint: 'rgba(132, 204, 22, 0.22)', coreBg: '#ecfccb' },
];

/**
 * Dead-center viewport loading indicator with 5 randomized static-position animations
 * and 10 randomized color palettes for any tab, page, or search transition.
 */
export const InitializingArchiveLoader: React.FC<InitializingArchiveLoaderProps> = ({
  className = '',
}) => {
  const [variant] = useState<number>(() => Math.floor(Math.random() * 5));
  const [palette] = useState<LoaderPalette>(
    () => LOADER_PALETTES[Math.floor(Math.random() * LOADER_PALETTES.length)]
  );

  const { primary, secondary, light, glow, tint, coreBg } = palette;

  return (
    <div
      className={`fixed inset-0 z-[120] flex items-center justify-center pointer-events-none select-none ${className}`}
    >
      {/* Variant 0 (Option 1): Dual Orbital Ring (No Text) */}
      {variant === 0 && (
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-full border-[2.5px] border-transparent"
            style={{
              borderTopColor: primary,
              borderRightColor: tint,
              filter: `drop-shadow(0 0 10px ${glow})`,
              animation: 'svLoaderSpin 1.2s linear infinite',
            }}
          />
          <div
            className="absolute inset-[14px] sm:inset-[16px] rounded-full border-[2.5px] border-transparent"
            style={{
              borderBottomColor: secondary,
              borderLeftColor: tint,
              animation: 'svLoaderSpinRev 0.85s linear infinite',
            }}
          />
          <div
            className="w-3 h-3 rounded-full"
            style={{
              backgroundColor: coreBg,
              boxShadow: `0 0 14px ${primary}`,
              animation: 'svLoaderPulseCore 1.2s ease-in-out infinite',
            }}
          />
        </div>
      )}

      {/* Variant 1 (Option 2): 5-Bar Laser Equalizer (No Text) */}
      {variant === 1 && (
        <div className="flex items-center gap-[7px] sm:gap-[8px] h-[48px]">
          {[0, 0.12, 0.24, 0.36, 0.48].map((delay, idx) => (
            <span
              key={idx}
              className="w-[4px] sm:w-[5px] h-[14px] rounded-full"
              style={{
                background: `linear-gradient(180deg, ${light}, ${secondary})`,
                boxShadow: `0 0 12px ${glow}`,
                animation: `svLoaderEq 1s ease-in-out ${delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Variant 2 (Option 3): Diamond Aperture Pulse (No Text) */}
      {variant === 2 && (
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-xl"
            style={{
              border: `1.5px solid ${primary}`,
              animation: 'svLoaderPingDiamond 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
            }}
          />
          <div
            className="absolute inset-1.5 rounded-xl"
            style={{
              border: `2.5px solid ${primary}`,
              boxShadow: `0 0 18px ${glow}, inset 0 0 12px ${tint}`,
              animation: 'svLoaderBreatheDiamond 1.5s ease-in-out infinite',
            }}
          />
        </div>
      )}

      {/* Variant 3 (Option 4): Shimmer Wordmark + Hairline Sweep */}
      {variant === 3 && (
        <div className="flex flex-col items-center gap-3.5 px-4">
          <div
            className="text-lg sm:text-2xl md:text-3xl font-bold tracking-[0.14em] uppercase whitespace-nowrap"
            style={{
              fontFamily: "'Science Gothic', 'Inter', sans-serif",
              backgroundImage: `linear-gradient(90deg, #64748b 0%, ${primary} 35%, #ffffff 50%, ${secondary} 65%, #64748b 100%)`,
              backgroundSize: '220% auto',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: `drop-shadow(0 0 14px ${glow})`,
              animation: 'svLoaderShimmer 2s linear infinite',
            }}
          >
            INITIALIZING ARCHIVE
          </div>
          <div className="w-[160px] sm:w-[220px] h-[2.5px] rounded-full overflow-hidden bg-white/10 relative">
            <div
              className="absolute inset-y-0 left-0 w-[45%] rounded-full"
              style={{
                background: `linear-gradient(90deg, transparent, ${primary}, #ffffff)`,
                boxShadow: `0 0 12px ${primary}`,
                animation: 'svLoaderSlideBar 1.1s ease-in-out infinite',
              }}
            />
          </div>
        </div>
      )}

      {/* Variant 4 (Option 5): Minimal Pulse Dot + Split Address */}
      {variant === 4 && (
        <div className="flex items-center gap-3.5 text-base sm:text-xl md:text-2xl font-semibold tracking-[0.08em] whitespace-nowrap px-4">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{
              backgroundColor: primary,
              boxShadow: `0 0 14px ${primary}`,
              animation: 'svLoaderPulseCore 1s ease-in-out infinite',
            }}
          />
          <span className="uppercase">
            <span className="text-white">INITIALIZING </span>
            <span
              style={{
                color: primary,
                textShadow: `0 0 14px ${glow}`,
              }}
            >
              ARCHIVE
            </span>
          </span>
        </div>
      )}
    </div>
  );
};

export default InitializingArchiveLoader;
