import React, { useState, useEffect, useMemo } from 'react';
import { hapticMedium } from '../../utils/hapticsManager';
import { isIos, isStandalone, hasDeferredPrompt, promptPwaInstall } from '../../utils/pwaInstallManager';
import { HoloModal } from './HoloModal';

export interface AddToHomeScreenDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface InstallGuide {
  heading: string;
  steps: string[];
  note?: string;
}

function getDynamicInstallGuide(): InstallGuide {
  if (typeof navigator === 'undefined') {
    return {
      heading: 'Install Streaming Site on your device:',
      steps: [
        'Open your browser menu.',
        'Select "Install app" or "Add to Home screen".',
        'Confirm to launch it full-screen like a native app.',
      ],
    };
  }

  const ua = navigator.userAgent || '';
  const android = /Android/i.test(ua);
  const ios = isIos();
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !ios;
  const isEdge = /EdgA?|EdgiOS/i.test(ua);
  const isSamsung = /SamsungBrowser/i.test(ua);
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  const isChrome = /Chrome|CriOS/i.test(ua) && !isEdge && !isSamsung && !/OPR|Opera/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !isChrome && !isEdge && !isFirefox && !isSamsung && !/OPR|Opera/i.test(ua);

  if (isStandalone()) {
    return {
      heading: 'Already installed on this device:',
      steps: ['You are already running Streaming Site in standalone app mode.'],
    };
  }

  // iPhone / iPad
  if (ios) {
    if (isSafari) {
      return {
        heading: 'Install on iPhone / iPad (Safari):',
        steps: [
          'Tap the Share button in Safari’s bottom toolbar.',
          'Scroll down and tap "Add to Home Screen".',
          'Tap "Add" in the top-right corner.',
        ],
      };
    }
    return {
      heading: 'Install on iPhone / iPad:',
      steps: [
        'Tap the Share icon in your browser (or open this page in Safari).',
        'Choose "Add to Home Screen".',
        'Tap "Add" in the top-right corner to finish.',
      ],
      note: 'Safari provides the smoothest standalone full-screen install on iOS.',
    };
  }

  // Android
  if (android) {
    if (isSamsung) {
      return {
        heading: 'Install on Android (Samsung Internet):',
        steps: [
          'Tap the Menu button (≡) at the bottom right.',
          'Tap "Add page to" → "Home screen" or "Install app".',
          'Confirm to add the icon to your home screen.',
        ],
      };
    }
    if (isEdge) {
      return {
        heading: 'Install on Android (Microsoft Edge):',
        steps: [
          'Tap the Menu button (⋯) at the bottom.',
          'Tap "Add to phone" or "Install".',
          'Confirm to add Streaming Site to your apps.',
        ],
      };
    }
    if (isFirefox) {
      return {
        heading: 'Install on Android (Firefox):',
        steps: [
          'Tap the Menu button (⋮) next to the address bar.',
          'Tap "Install" or "Add to Home screen".',
          'Confirm to launch it from your home screen.',
        ],
      };
    }
    return {
      heading: 'Install on Android (Chrome):',
      steps: [
        'Tap the Menu button (⋮) in the top-right corner.',
        'Tap "Install app" or "Add to Home screen".',
        'Tap "Install" to add the icon to your home screen.',
      ],
    };
  }

  // Desktop (Windows / macOS / Linux)
  if (isEdge) {
    return {
      heading: 'Install on Desktop (Microsoft Edge):',
      steps: [
        'Click the Install icon inside the right side of the address bar, or open the Menu (⋯).',
        'Choose "Apps" → "Install this site as an app".',
        'Click "Install" to pin it to your desktop or taskbar.',
      ],
    };
  }
  if (isChrome) {
    return {
      heading: 'Install on Desktop (Google Chrome):',
      steps: [
        'Click the Install icon on the right side of the address bar, or open the Menu (⋮).',
        'Select "Cast, save, and share" → "Install page as app…".',
        'Click "Install" to open Streaming Site in its own window.',
      ],
    };
  }
  if (isMac && isSafari) {
    return {
      heading: 'Install on Mac (Safari):',
      steps: [
        'Click "File" in the top macOS menu bar.',
        'Select "Add to Dock…".',
        'Click "Add" to launch it like a desktop app.',
      ],
    };
  }
  if (isFirefox) {
    return {
      heading: 'Desktop Firefox Note:',
      steps: [
        'Desktop Firefox does not support native app installation.',
        'Open this link in Chrome, Edge, or Safari to install it as a standalone app.',
      ],
    };
  }

  return {
    heading: 'Install on Desktop:',
    steps: [
      'Open your browser menu (⋮ or ⋯).',
      'Select "Install app" or "Install this site as an app".',
      'Confirm to launch Streaming Site in its own window.',
    ],
  };
}

export const AddToHomeScreenDialog: React.FC<AddToHomeScreenDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const [canPrompt, setCanPrompt] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCanPrompt(hasDeferredPrompt());
    }
  }, [isOpen]);

  const guide = useMemo(() => (isOpen ? getDynamicInstallGuide() : null), [isOpen]);

  // Handle ESC key to dismiss
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hapticMedium();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !guide) return null;

  const handleInstallClick = async () => {
    hapticMedium();
    const result = await promptPwaInstall();
    if (result === 'accepted' || result === 'dismissed' || result === 'unavailable') {
      onClose();
    }
  };

  return (
    <HoloModal
      isOpen={isOpen}
      onClose={() => {
        hapticMedium();
        onClose();
      }}
    >
      {/* Top Header: Badge & Close Button */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs sm:text-sm font-bold font-mono tracking-tight text-[#38bdf8] uppercase flex items-center gap-2">
          <span
            className="inline-block w-2.5 h-2.5 bg-[#38bdf8] shrink-0"
            style={{
              borderRadius: 0,
              boxShadow: '0 0 8px #38bdf8',
            }}
          />
          // ADD TO HOME SCREEN
        </h3>

        <button
          type="button"
          onClick={() => {
            hapticMedium();
            onClose();
          }}
          aria-label="Close dialog"
          className="w-7 h-7 flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer text-base font-mono p-0"
          style={{ borderRadius: 0, outline: 'none', border: 'none', background: 'transparent' }}
          title="Close"
        >
          ✕
        </button>
      </div>

      {/* Brand Icon & Heading */}
      <div className="flex items-center gap-4">
        <img
          src="/icon-192.png"
          alt="Streaming Site Emblem"
          className="w-12 h-12 shrink-0 object-contain border border-white/10 p-1 bg-black/40 shadow-[0_0_15px_rgba(56,189,248,0.25)]"
          style={{ borderRadius: 0 }}
        />
        <div className="flex flex-col">
          <span className="text-base sm:text-lg font-bold font-mono text-white tracking-wide">
            Streaming Site
          </span>
          <span className="text-xs text-white/60 font-mono tracking-normal">
            High-Tech Media Vault &amp; Photographic Experience
          </span>
        </div>
      </div>

      {/* Dynamic Device / Browser Instructions */}
      <div className="flex flex-col gap-3 font-mono text-xs sm:text-[13px] text-white/80 bg-white/[0.03] p-4 border border-white/5">
        <p className="text-white/95 font-medium">{guide.heading}</p>
        <div className="flex flex-col gap-2.5 pt-0.5 text-white/75">
          {guide.steps.map((step, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="w-5 h-5 flex items-center justify-center bg-[#38bdf8]/15 text-[#38bdf8] text-xs font-bold shrink-0 mt-0.5">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </div>
          ))}
        </div>
        {guide.note && (
          <p className="text-[11px] text-white/50 pt-1">{guide.note}</p>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2">
        {canPrompt ? (
          <>
            <button
              type="button"
              onClick={() => {
                hapticMedium();
                onClose();
              }}
              className="px-4 py-2 text-xs sm:text-sm font-bold font-mono tracking-wider text-white/60 hover:text-white transition-colors cursor-pointer uppercase bg-transparent"
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              CLOSE
            </button>
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-5 py-2 text-xs sm:text-sm font-bold font-mono tracking-wider text-white bg-[#ef4444] hover:bg-[#dc2626] transition-colors cursor-pointer uppercase shadow-[0_0_15px_rgba(239,68,68,0.4)]"
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              INSTALL APP
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              hapticMedium();
              onClose();
            }}
            className="px-5 py-2 text-xs sm:text-sm font-bold font-mono tracking-wider text-black bg-[#38bdf8] hover:bg-[#7dd3fc] transition-colors cursor-pointer uppercase"
            style={{ borderRadius: 0, outline: 'none', border: 'none' }}
          >
            GOT IT
          </button>
        )}
      </div>
    </HoloModal>
  );
};
