import React, { useEffect, useState } from 'react';

/**
 * Option 2 Start / Restart Screen Animation (Slower Speed):
 * Living Light-Sweep `SARWARFX` wordmark + center-expanding cyan horizon line,
 * locked at the exact middle point of a pure black screen on initial site load/refresh.
 */
export const StartScreenOverlay: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadingOut(true), 2150);
    const removeTimer = setTimeout(() => setVisible(false), 2550);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[220] bg-black flex items-center justify-center pointer-events-none select-none transition-opacity duration-400 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-3">
        <div className="sv-start-wordmark text-[22px] sm:text-[34px] leading-none">
          SARWARFX
        </div>
        <div className="sv-start-horizon" aria-hidden="true" />
      </div>
    </div>
  );
};

export default StartScreenOverlay;
