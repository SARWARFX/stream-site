import React, { useRef, useMemo, useState, useEffect } from 'react';
import type { StageMediaItem } from '../../types';
import { getMediaUrl } from '../../utils/imageUrlResolver';
import { InitializingArchiveLoader } from './InitializingArchiveLoader';

export interface BandhobiSlidingFeaturedPhotosProps {
  photos: StageMediaItem[];
  onOpenPhoto: (item: StageMediaItem, playlist: StageMediaItem[], index: number) => void;
  randomSeed?: number;
}

function shuffleItems<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Bandhobi Featured Showcase
 * - Shuffles FAV_ photos and picks 10 cards per visit/tab switch
 * - Slides smoothly and infinitely from right to left
 * - High-Tech Cybernetic Text-as-Slider loader ensures bufferless readiness
 * - Zero rounded corners, zero outlines, zero text
 */
export const BandhobiSlidingFeaturedPhotos: React.FC<BandhobiSlidingFeaturedPhotosProps> = ({
  photos,
  onOpenPhoto,
  randomSeed = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [isPlaybackReady, setIsPlaybackReady] = useState(false);

  // Pick 10 shuffled FAV_ photos
  const selected10 = useMemo(() => {
    if (!photos || photos.length === 0) return [];
    const favOnly = photos.filter((item) => {
      const baseName = (item.name || (item.path ? item.path.split('/').pop() : '') || '').toLowerCase();
      return baseName.startsWith('fav_') || baseName.startsWith('fav-');
    });
    const pool = favOnly.length > 0 ? favOnly : photos;
    return shuffleItems(pool).slice(0, 10);
  }, [photos, randomSeed]);

  // Seamless infinite loop: duplicate list
  const displayList = useMemo(() => {
    if (selected10.length === 0) return [];
    if (selected10.length < 6) {
      return [...selected10, ...selected10, ...selected10, ...selected10];
    }
    return [...selected10, ...selected10];
  }, [selected10]);

  // Buffer Gate: Preload initial batch of photos for bufferless presentation
  useEffect(() => {
    if (selected10.length === 0) {
      setIsPlaybackReady(true);
      return;
    }

    setIsPlaybackReady(false);
    setDisplayProgress(0);

    const initialBatch = selected10.slice(0, Math.min(8, selected10.length));
    const total = initialBatch.length;
    let loadedCount = 0;
    let isCancelled = false;

    const checkComplete = () => {
      loadedCount++;
      const pct = Math.min(95, Math.round((loadedCount / total) * 100));
      setDisplayProgress(pct);

      if (loadedCount >= total) {
        setDisplayProgress(100);
        setTimeout(() => {
          if (!isCancelled) {
            setIsPlaybackReady(true);
          }
        }, 350);
      }
    };

    initialBatch.forEach((item) => {
      const src =
        item.thumbnail ||
        item.poster ||
        getMediaUrl(item.url || item.path || '');

      let done = false;
      const onImageLoaded = () => {
        if (done) return;
        done = true;
        checkComplete();
      };

      const img = new Image();
      img.onload = onImageLoaded;
      img.onerror = onImageLoaded;
      img.src = src;

      if (img.complete && img.naturalWidth > 0) {
        onImageLoaded();
      }
    });

    const safetyTimer = setTimeout(() => {
      if (!isCancelled && loadedCount < total) {
        setDisplayProgress(100);
        setTimeout(() => {
          if (!isCancelled) setIsPlaybackReady(true);
        }, 200);
      }
    }, 2800);

    return () => {
      isCancelled = true;
      clearTimeout(safetyTimer);
    };
  }, [selected10]);

  if (selected10.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-start overflow-hidden relative select-none pl-6 sm:pl-10"
      style={{ borderRadius: 0, outline: 'none', border: 'none' }}
    >
      {/* High-Tech Cybernetic Text-as-Slider Loading (Tab Switch: Blue Scheme) */}
      {!isPlaybackReady && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-transparent pointer-events-none select-none px-4">
          <InitializingArchiveLoader progress={displayProgress} scheme="blue" />
        </div>
      )}

      {/* Sliding Strip: Only revealed bufferlessly when 100% loaded */}
      <div
        className={`flex gap-4 sm:gap-6 w-max transition-opacity duration-700 ${
          isPlaybackReady
            ? 'opacity-100 animate-bandhobi-slow-slide hover:[animation-play-state:paused]'
            : 'opacity-0 pointer-events-none'
        }`}
        style={{
          borderRadius: 0,
          outline: 'none',
          border: 'none',
        }}
      >
        {displayList.map((item, idx) => {
          const imageSrc =
            item.thumbnail ||
            item.poster ||
            getMediaUrl(item.url || item.path || '');

          const actualIndex = idx % selected10.length;

          return (
            <div
              key={`${item.id || item.url || item.name}-${idx}`}
              data-card-index={idx}
              onClick={() => onOpenPhoto(item, selected10, actualIndex)}
              className="living-photo-card w-[200px] sm:w-[240px] md:w-[260px] h-[356px] sm:h-[426px] md:h-[462px] aspect-[9/16] bg-[#080b12] flex-shrink-0 cursor-pointer overflow-hidden transition-transform duration-300 hover:scale-[1.04] hover:z-20 relative"
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              <img
                src={imageSrc}
                alt=""
                loading={idx < 8 ? 'eager' : 'lazy'}
                className="w-full h-full object-cover block filter saturate-[0.98] contrast-[1.03]"
                style={{ borderRadius: 0, outline: 'none', border: 'none' }}
              />
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes bandhobiSlowSlide {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-bandhobi-slow-slide {
          animation: bandhobiSlowSlide 100s linear infinite;
          will-change: transform;
        }
      `}</style>
    </div>
  );
};

export default BandhobiSlidingFeaturedPhotos;
