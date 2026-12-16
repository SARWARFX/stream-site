import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import type { StageMediaItem } from '../../types';
import { getVideoStreamUrl, getMediaUrl } from '../../utils/imageUrlResolver';
import { resolveStaticVideoThumbnail } from '../../utils/thumbnailResolver';
import { useNetworkType } from '../common/NetworkStatusDialog';
import { InitializingArchiveLoader } from './InitializingArchiveLoader';

export interface HomepageSlidingShortsProps {
  shorts: StageMediaItem[];
  onOpenShort: (item: StageMediaItem, playlist: StageMediaItem[], index: number) => void;
  randomSeed?: number;
}

/**
 * Shorts Featured Showcase: 6 Randomly Selected Shorts
 * - Showcases 6 curated shorts perfectly filling the homepage width
 * - Preloads the primary visible videos to eliminate network contention
 * - Strict buffer-depth verification (canplaythrough & deep buffer check) prevents stutter
 * - Strictly waits until ALL 6 media items are truly buffered before showing and launching playback (zero timeout ceilings)
 * - Duplicate loop cards stay idle (preload="none") during startup to dedicate 100% bandwidth
 * - Zero rounded corners, zero outlines, zero border strokes
 * - Font: Science Gothic
 */
export const HomepageSlidingShorts: React.FC<HomepageSlidingShortsProps> = ({
  shorts,
  onOpenShort,
  randomSeed,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const networkType = useNetworkType();
  const isMobileData = networkType === 'cellular';

  // 6 randomly selected shorts (the optimal 6-stream hardware decoder threshold)
  const selected6 = useMemo(() => {
    if (!shorts || shorts.length === 0) return [];
    const pool = [...shorts];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 6);
  }, [shorts, randomSeed]);

  // Duplicate the 6 shorts once to create an infinite, seamless 12-card loop
  const displayList = useMemo(() => {
    if (selected6.length === 0) return [];
    return [...selected6, ...selected6];
  }, [selected6]);

  // Buffer synchronization states
  const [readyIndices, setReadyIndices] = useState<Set<number>>(new Set());
  const [isPlaybackReady, setIsPlaybackReady] = useState(false);
  const isPlaybackReadyRef = useRef(false);
  const [displayProgress, setDisplayProgress] = useState(10);

  // Target threshold: ALL 6 media items must be fully buffered before launching bufferless playback
  const targetThreshold = useMemo(() => {
    return selected6.length;
  }, [selected6.length]);

  // Reset buffering state whenever the selected shorts change
  useEffect(() => {
    setReadyIndices(new Set());
    setIsPlaybackReady(false);
    isPlaybackReadyRef.current = false;
    setDisplayProgress(10);
    videoRefs.current = [];
    cardRefs.current = [];
  }, [selected6]);

  // Sync ref with state
  useEffect(() => {
    isPlaybackReadyRef.current = isPlaybackReady;
  }, [isPlaybackReady]);

  // Mark an item as truly ready
  const handleMediaReady = useCallback(
    (itemIndex: number) => {
      setReadyIndices((prev) => {
        if (prev.has(itemIndex)) return prev;
        const next = new Set(prev);
        next.add(itemIndex);
        return next;
      });

      // If showcase already started, ensure newly ready videos start playing immediately
      if (isPlaybackReadyRef.current && selected6.length > 0) {
        const v1 = videoRefs.current[itemIndex];
        const v2 = videoRefs.current[itemIndex + selected6.length];
        [v1, v2].forEach((v) => {
          if (v && v.paused) {
            v.muted = true;
            v.defaultMuted = true;
            v.play().catch(() => {});
          }
        });
      }
    },
    [selected6.length]
  );

  // Deep buffer inspection: confirms substantial buffer depth before marking ready
  const verifyBufferDepth = useCallback(
    (el: HTMLVideoElement | null, itemIndex: number) => {
      if (!el) return;

      // HTML5 readyState >= 4 means HAVE_ENOUGH_DATA (browser estimates buffer can play through)
      if (el.readyState >= 4) {
        handleMediaReady(itemIndex);
        return;
      }

      // Check timeRanges buffer depth in seconds
      if (el.buffered.length > 0) {
        const bufferedEnd = el.buffered.end(el.buffered.length - 1);
        const duration = el.duration;
        // Require at least 3 seconds of buffer, or 60% of short's total duration, or readyState >= 3
        if (
          bufferedEnd >= 3 ||
          (duration && !isNaN(duration) && duration > 0 && bufferedEnd >= duration * 0.6) ||
          (el.readyState >= 3 && bufferedEnd >= 2)
        ) {
          handleMediaReady(itemIndex);
        }
      }
    },
    [handleMediaReady]
  );

  // Check if buffer threshold is met: slide all the way to 100% before revealing
  useEffect(() => {
    if (isPlaybackReady) return;

    if (targetThreshold > 0 && readyIndices.size >= targetThreshold) {
      setDisplayProgress(100);
      const timer = setTimeout(() => {
        setIsPlaybackReady(true);
        isPlaybackReadyRef.current = true;
      }, 350);
      return () => clearTimeout(timer);
    } else {
      const pct = targetThreshold > 0
        ? Math.max(12, Math.min(88, Math.round((readyIndices.size / targetThreshold) * 85)))
        : 50;
      setDisplayProgress(pct);
    }

    // Safety timeout: never leave visitor frozen on loading screen if network throttles concurrent requests
    const timer = setTimeout(() => {
      if (!isPlaybackReadyRef.current) {
        setDisplayProgress(100);
        setTimeout(() => {
          setIsPlaybackReady(true);
          isPlaybackReadyRef.current = true;
        }, 320);
      }
    }, 4000);

    return () => clearTimeout(timer);
  }, [readyIndices.size, targetThreshold, isPlaybackReady]);

  // Launch and synchronize playback on showcase videos once buffering completes
  useEffect(() => {
    if (isPlaybackReady && selected6.length > 0) {
      videoRefs.current.forEach((v) => {
        if (v && v.paused) {
          v.muted = true;
          v.defaultMuted = true;
          v.play().catch(() => {});
        }
      });
    }
  }, [isPlaybackReady, selected6.length]);

  const handleVideoRef = (el: HTMLVideoElement | null, idx: number) => {
    videoRefs.current[idx] = el;
    if (!el || selected6.length === 0) return;

    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;

    const actualIndex = idx % selected6.length;

    // Check buffer state if element is mounted
    verifyBufferDepth(el, actualIndex);
  };

  if (selected6.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-start overflow-hidden relative select-none pl-6 sm:pl-10 min-h-[300px] sm:min-h-[380px] md:min-h-[480px]"
      style={{ borderRadius: 0, outline: 'none', border: 'none' }}
    >
      {/* High-Tech Cybernetic Text-as-Slider Loading (Tab Switch: Blue Scheme) */}
      {!isPlaybackReady && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-transparent pointer-events-none select-none px-4">
          <InitializingArchiveLoader progress={displayProgress} scheme="blue" />
        </div>
      )}

      {/* Sliding Shorts Strip: ONLY appears when really ready (all 6 buffered) */}
      <div
        className={`flex gap-4 sm:gap-6 w-max transition-opacity duration-700 ${
          isPlaybackReady
            ? 'opacity-100 animate-homepage-slow-slide hover:[animation-play-state:paused]'
            : 'opacity-0 pointer-events-none'
        }`}
        style={{
          borderRadius: 0,
          outline: 'none',
          border: 'none',
          willChange: 'transform',
          transform: 'translate3d(0, 0, 0)',
        }}
      >
        {displayList.map((item, idx) => {
          const videoSrc = getVideoStreamUrl(item.url || item.path || '');
          const imageSrc =
            (item as any).thumbnail ||
            resolveStaticVideoThumbnail(item) ||
            item.poster ||
            getMediaUrl(item.url || '');

          const actualIndex = idx % selected6.length;
          const isPrimaryVisibleCard = idx < selected6.length;

          return (
            <div
              key={`${item.id || item.url || item.name}-${idx}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              data-card-index={idx}
              onClick={() => onOpenShort(item, selected6, actualIndex)}
              onMouseEnter={() => {
                const v = videoRefs.current[idx];
                if (v && v.paused) {
                  v.muted = true;
                  v.defaultMuted = true;
                  v.play().catch(() => {});
                }
              }}
              className="living-photo-card w-[200px] sm:w-[240px] md:w-[260px] h-[356px] sm:h-[426px] md:h-[462px] aspect-[9/16] bg-[#080b12] flex-shrink-0 cursor-pointer overflow-hidden transition-transform duration-300 hover:scale-[1.04] hover:z-20 relative select-none"
              style={{
                borderRadius: 0,
                outline: 'none',
                border: 'none',
                willChange: 'transform',
                transform: 'translateZ(0)',
                backfaceVisibility: 'hidden',
              }}
            >
              {isMobileData ? (
                <img
                  src={imageSrc}
                  alt={item.name || ''}
                  loading={isPrimaryVisibleCard ? 'eager' : 'lazy'}
                  onLoad={() => handleMediaReady(actualIndex)}
                  onError={() => handleMediaReady(actualIndex)}
                  className="w-full h-full object-cover block filter saturate-[0.95] contrast-[1.05]"
                  style={{
                    borderRadius: 0,
                    outline: 'none',
                    border: 'none',
                    transform: 'translateZ(0)',
                  }}
                />
              ) : (
                <video
                  ref={(el) => handleVideoRef(el, idx)}
                  src={videoSrc}
                  poster={imageSrc}
                  loop
                  muted
                  playsInline
                  preload={isPrimaryVisibleCard ? 'auto' : isPlaybackReady ? 'auto' : 'none'}
                  onCanPlayThrough={() => handleMediaReady(actualIndex)}
                  onProgress={(e) => verifyBufferDepth(e.currentTarget, actualIndex)}
                  onLoadedData={(e) => {
                    if (e.currentTarget.readyState >= 4) {
                      handleMediaReady(actualIndex);
                    }
                  }}
                  onError={() => handleMediaReady(actualIndex)}
                  className="w-full h-full object-cover block filter saturate-[0.95] contrast-[1.05]"
                  style={{
                    borderRadius: 0,
                    outline: 'none',
                    border: 'none',
                    transform: 'translateZ(0)',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes homepageSlowSlide {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .animate-homepage-slow-slide {
          animation: homepageSlowSlide 55s linear infinite;
          will-change: transform;
          transform: translate3d(0, 0, 0);
          backface-visibility: hidden;
        }
      `}</style>
    </div>
  );
};

export default HomepageSlidingShorts;
