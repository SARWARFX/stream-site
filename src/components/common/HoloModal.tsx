import React, { useEffect, useState } from 'react';

export interface HoloModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
  role?: 'dialog' | 'alertdialog';
  zIndexClass?: string;
}

/**
 * Uniform Holo-Beam Notification Window Wrapper:
 * - Plays `animate-holo-beam-open` on appearance
 * - Plays `animate-holo-beam-close` on disappearance before unmounting
 * - Consistent `rgba(10, 14, 23, 0.58)` + `blur(24px)` pure-black glassmorphic frame
 */
export const HoloModal: React.FC<HoloModalProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-md',
  role = 'dialog',
  zIndexClass = 'z-[99999]',
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
    } else if (shouldRender) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isOpen, shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      role={role}
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 bg-black/45 select-none pointer-events-auto ${
        isClosing ? 'animate-holo-backdrop-out' : 'animate-holo-backdrop-in'
      }`}
      style={{ borderRadius: 0, outline: 'none', border: 'none' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${maxWidthClass} p-6 sm:p-7 shadow-[0_30px_80px_rgba(0,0,0,0.75)] cursor-default text-white flex flex-col gap-4 ${
          isClosing ? 'animate-holo-beam-close' : 'animate-holo-beam-open'
        }`}
        style={{
          borderRadius: 0,
          outline: 'none',
          border: 'none',
          background: 'rgba(10, 14, 23, 0.58)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default HoloModal;
