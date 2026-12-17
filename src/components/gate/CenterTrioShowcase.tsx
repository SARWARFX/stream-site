import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { StageMediaItem } from '../../types';
import { getMediaUrl, getVideoStreamUrl } from '../../utils/imageUrlResolver';
import { resolveStaticVideoThumbnail } from '../../utils/thumbnailResolver';
import { useNetworkType } from '../common/NetworkStatusDialog';

export interface CenterTrioShowcaseProps {
  items: StageMediaItem[];
  onOpenItem: (item: StageMediaItem, playlist: StageMediaItem[], idx: number) => void;
  randomSeed?: number;
  kind?: 'photo' | 'short';
}

type TrioAnim = 'flip' | 'split' | 'depth';
const ANIMS: TrioAnim[] = ['flip', 'split', 'depth'];

function pickAnim(prev?: TrioAnim): TrioAnim {
  const pool = prev ? ANIMS.filter((a) => a !== prev) : ANIMS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getCardImage(item: StageMediaItem, kind: 'photo' | 'short'): string {
  if (kind === 'short') {
    return (
      (item as any).thumbnail ||
      resolveStaticVideoThumbnail(item) ||
      item.poster ||
      getMediaUrl(item.url || item.path || '')
    );
  }
  return item.thumbnail || item.poster || getMediaUrl(item.url || item.path || '');
}

export const CenterTrioShowcase: React.FC<CenterTrioShowcaseProps> = ({
  items,
  onOpenItem,
  randomSeed = 0,
  kind = 'photo',
}) => {
  const networkType = useNetworkType();
  const isCellular = networkType === 'cellular';
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const shuffled = useMemo(() => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [items, randomSeed]);

  const [batchIdx, setBatchIdx] = useState(0);
  const [phase, setPhase] = useState<'enter' | 'visible' | 'exit'>('enter');
  const [anim, setAnim] = useState<TrioAnim>(() => pickAnim());

  useEffect(() => {
    setBatchIdx(0);
    setPhase('enter');
    setAnim(pickAnim());
  }, [shuffled]);

  useEffect(() => {
    if (phase === 'enter') {
      const raf1 = requestAnimationFrame(() => {
        const raf2 = requestAnimationFrame(() => setPhase('visible'));
        return () => cancelAnimationFrame(raf2);
      });
      return () => cancelAnimationFrame(raf1);
    }
  }, [phase]);

  useEffect(() => {
    if (shuffled.length <= 3) return;
    const holdTimer = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setPhase('exit');
      setTimeout(() => {
        setBatchIdx((b) => (b + 1) % Math.max(1, Math.ceil(shuffled.length / 3)));
        setAnim((prev) => pickAnim(prev));
        setPhase('enter');
      }, 650);
    }, 4200);
    return () => clearInterval(holdTimer);
  }, [shuffled.length]);

  useEffect(() => {
    if (kind !== 'short') return;
    const onVis = () => {
      const hidden = document.visibilityState === 'hidden';
      videoRefs.current.forEach((v) => {
        if (!v) return;
        if (hidden) v.pause();
        else v.play().catch(() => {});
      });
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [kind]);

  if (shuffled.length === 0) return null;

  const start = (batchIdx * 3) % shuffled.length;
  const visibleItems = [0, 1, 2]
    .slice(0, Math.min(3, shuffled.length))
    .map((offset) => shuffled[(start + offset) % shuffled.length]);

  const getCardStyle = (i: number): React.CSSProperties => {
    const delay = phase === 'exit' ? `${i * 70}ms` : `${i * 110}ms`;
    if (anim === 'flip') {
      return {
        transform:
          phase === 'visible'
            ? 'rotateY(0deg) scale(1)'
            : phase === 'exit'
            ? 'rotateY(-90deg) scale(0.92)'
            : 'rotateY(90deg) scale(0.92)',
        opacity: phase === 'visible' ? 1 : 0,
        transition: `transform 650ms cubic-bezier(0.16,1,0.3,1) ${delay}, opacity 420ms ease ${delay}`,
      };
    }
    if (anim === 'split') {
      return {
        clipPath: phase === 'visible' ? 'inset(0 0 0 0)' : 'inset(0 50% 0 50%)',
        opacity: phase === 'visible' ? 1 : phase === 'exit' ? 0 : 1,
        transition: `clip-path 700ms cubic-bezier(0.16,1,0.3,1) ${delay}, opacity 450ms ease ${delay}`,
      };
    }
    // depth (Z-Depth Fly)
    return {
      transform:
        phase === 'visible'
          ? 'translateZ(0px) scale(1)'
          : phase === 'exit'
          ? 'translateZ(140px) scale(1.08)'
          : 'translateZ(-280px) scale(0.85)',
      opacity: phase === 'visible' ? 1 : 0,
      transition: `transform 700ms cubic-bezier(0.16,1,0.3,1) ${delay}, opacity 550ms ease ${delay}`,
    };
  };

  return (
    <div
      className="w-full h-full flex items-center justify-center pointer-events-none select-none"
      style={{ perspective: '1100px' }}
    >
      <div className="flex items-center justify-center gap-[18px] pointer-events-auto">
        {visibleItems.map((item, i) => {
          const origIdx = items.indexOf(item);
          return (
            <div
              key={`${batchIdx}-${i}-${item.id || item.url || item.name}`}
              onClick={() => onOpenItem(item, items, origIdx !== -1 ? origIdx : i)}
              className="w-[clamp(180px,18vw,270px)] aspect-[9/16] bg-[#0f172a] overflow-hidden relative cursor-pointer shadow-[0_20px_50px_rgba(0,0,0,0.82)]"
              style={getCardStyle(i)}
            >
              {kind === 'short' && !isCellular ? (
                <video
                  ref={(el) => {
                    videoRefs.current[i] = el;
                    if (el) {
                      el.muted = true;
                      el.defaultMuted = true;
                    }
                  }}
                  src={getVideoStreamUrl(item.url || item.path || '')}
                  poster={getCardImage(item, 'short')}
                  autoPlay
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  disableRemotePlayback
                  className="w-full h-full object-fill block pointer-events-none"
                />
              ) : (
                <img
                  src={getCardImage(item, kind)}
                  alt={item.name || ''}
                  decoding="async"
                  draggable={false}
                  className={`w-full h-full object-fill block transition-transform duration-[5500ms] ease-out ${
                    phase === 'visible' ? 'scale-[1.06]' : 'scale-100'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CenterTrioShowcase;
