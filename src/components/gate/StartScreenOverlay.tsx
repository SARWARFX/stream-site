import React, { useEffect, useState } from 'react';

/**
 * Unified Global Start / Restart Screen Animation:
 * Exact Living Light-Sweep `SARWARFX` wordmark from the entry veil,
 * centered on pure black on initial site load/refresh.
 */
export const StartScreenOverlay: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadingOut(true), 2200);
    const removeTimer = setTimeout(() => setVisible(false), 2600);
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
      <div className="sv-start-wordmark leading-none">
        SARWARFX
      </div>
    </div>
  );
};

export default StartScreenOverlay;
