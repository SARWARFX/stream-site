import React, { useEffect, useState } from 'react';

/**
 * Option 4 Start / Restart Screen Animation:
 * Focus-Snap `streaming-site.pages.dev` wordmark + blue-to-red gradient line,
 * locked at the exact middle point of a pure black screen on initial site load/refresh.
 */
export const StartScreenOverlay: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadingOut(true), 1250);
    const removeTimer = setTimeout(() => setVisible(false), 1600);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[220] bg-black flex items-center justify-center pointer-events-none select-none transition-opacity duration-350 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative inline-flex items-center px-[22px] py-[14px] bg-[#05080e]/80 font-mono font-extrabold text-[22px] sm:text-[26px] tracking-[0.14em] leading-none uppercase overflow-hidden">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[34%] z-[1] pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.45), transparent)',
            animation: 'svStartBeamSweep 1.45s ease-out both',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-3 h-3 border-t-[2.2px] border-l-[2.2px] border-[#38bdf8] z-[3]"
          style={{ animation: 'svStartBoxFade 1.3s ease-out both' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-3 h-3 border-t-[2.2px] border-r-[2.2px] border-[#38bdf8] z-[3]"
          style={{ animation: 'svStartBoxFade 1.3s ease-out both' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-3 h-3 border-b-[2.2px] border-l-[2.2px] border-[#38bdf8] z-[3]"
          style={{ animation: 'svStartBoxFade 1.3s ease-out both' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-3 h-3 border-b-[2.2px] border-r-[2.2px] border-[#38bdf8] z-[3]"
          style={{ animation: 'svStartBoxFade 1.3s ease-out both' }}
        />
        <span className="relative z-[2] inline-flex items-center gap-[7px]">
          <span
            className="text-[#f8fafc]"
            style={{ animation: 'svStartWordLeft 1.3s cubic-bezier(0.16, 1, 0.3, 1) both' }}
          >
            SARWAR
          </span>
          <span
            className="text-[#38bdf8]"
            style={{ animation: 'svStartSlashIgnite 1.3s cubic-bezier(0.16, 1, 0.3, 1) both' }}
          >
            //
          </span>
          <span
            className="text-[#f8fafc]"
            style={{ animation: 'svStartWordRight 1.3s cubic-bezier(0.16, 1, 0.3, 1) both' }}
          >
            FX
          </span>
        </span>
      </div>
    </div>
  );
};

export default StartScreenOverlay;
