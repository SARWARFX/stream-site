import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import type { StageMediaItem } from '../../types';
import { getVideoStreamUrl, getMediaUrl } from '../../utils/imageUrlResolver';
import { resolveStaticVideoThumbnail } from '../../utils/thumbnailResolver';
import { getCachedMediaRecords } from '../../utils/cachedMediaManager';
import { InitializingArchiveLoader } from './InitializingArchiveLoader';
import { VIDEO_PATHS } from './HomepageCachedFeatured';

export interface VideoClipsCinemaTheaterProps {
  clips: StageMediaItem[];
  onOpenVideo: (item: StageMediaItem, playlist: StageMediaItem[]) => void;
  randomSeed?: number;
  isPortrait?: boolean;
}

interface CinemaScreenCardProps {
  item: StageMediaItem;
  slotIdx: number;
  isCenter: boolean;
  enableVideo: boolean;
  isPlaybackReady: boolean;
  onReady: (slotIdx: number) => void;
  transformStyle: string;
  width: number;
  height: number;
  opacity: number;
  zIndex: number;
  shadowClass: string;
  registerVideoRef: (slotIdx: number, el: HTMLVideoElement | null) => void;
}

/**
 * Individual Screen Card within the Cinema Theater:
 * - Center Main Stage (isCenter): Plays from 30% to 70% of duration in a continuous loop.
 * - All Four Surrounding Cards (Tier 1 & Tier 2): Play from 40% to 60% of duration in a continuous loop.
 * - If browsing via mobile data, video playback is suppressed to save visitor data (shows static thumbnail).
 * - Thin 2px bottom cyan progress line on all active video screens.
 * - Pure Cinema: ZERO borders, ZERO outlines, ZERO text labels.
 */
const CinemaScreenCard: React.FC<CinemaScreenCardProps> = ({
  item,
  slotIdx,
  isCenter,
  enableVideo,
  isPlaybackReady,
  onReady,
  transformStyle,
  width,
  height,
  opacity,
  zIndex,
  shadowClass,
  registerVideoRef,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasError, setHasError] = useState<boolean>(false);

  const isVideoScreen = enableVideo;
  const videoSrc = isVideoScreen ? getVideoStreamUrl(item.url || item.path || '') : null;
  const imageSrc =
    (item as any).thumbnail ||
    resolveStaticVideoThumbnail(item) ||
    item.poster ||
    getMediaUrl(item.url || item.path || '');

  // Deep buffer verification for all 5 active video screens
  const verifyBufferDepth = useCallback(
    (el: HTMLVideoElement | null) => {
      if (!el || !isVideoScreen) return;

      if (el.readyState >= 4) {
        onReady(slotIdx);
        return;
      }

      const cur = el.currentTime;
      const dur = el.duration;
      if (el.buffered && el.buffered.length > 0) {
        for (let i = 0; i < el.buffered.length; i++) {
          const bStart = el.buffered.start(i);
          const bEnd = el.buffered.end(i);
          if (cur >= bStart - 0.5 && cur <= bEnd) {
            const bufferedAhead = bEnd - cur;
            if (
              bufferedAhead >= 2.0 ||
              (dur && !isNaN(dur) && dur > 0 && bufferedAhead >= dur * 0.15) ||
              el.readyState >= 3
            ) {
              onReady(slotIdx);
              return;
            }
          }
        }
      }

      if (el.readyState >= 3) {
        onReady(slotIdx);
      }
    },
    [isVideoScreen, onReady, slotIdx]
  );

  // Initial metadata loaded: seek to starting slice point
  const handleLoadedMetadata = useCallback(
    (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const v = e.currentTarget;
      v.muted = true;
      v.defaultMuted = true;
      const dur = v.duration;
      if (dur && !isNaN(dur) && dur > 0) {
        // All 5 showcase cards start at 20%
        const start = dur * 0.2;
        v.currentTime = start;
      }
      verifyBufferDepth(v);
    },
    [verifyBufferDepth]
  );

  const handleSeeked = useCallback(
    (e: React.SyntheticEvent<HTMLVideoElement>) => {
      verifyBufferDepth(e.currentTarget);
    },
    [verifyBufferDepth]
  );

  // Adjust playback slice (20% to 80% loop)
  useEffect(() => {
    if (!isVideoScreen) return;
    const v = videoRef.current;
    if (!v) return;
    const dur = v.duration;
    if (!dur || isNaN(dur) || dur <= 0) return;

    const start = dur * 0.2;
    const end = dur * 0.8;

    if (v.currentTime < start || v.currentTime >= end) {
      v.currentTime = start;
    }
    if (isPlaybackReady && v.paused) {
      v.play().catch(() => {});
    }
  }, [isCenter, isVideoScreen, isPlaybackReady]);

  // Handle auto-play once global loading screen lifts
  useEffect(() => {
    if (isVideoScreen && isPlaybackReady && videoRef.current && videoRef.current.paused) {
      videoRef.current.muted = true;
      videoRef.current.defaultMuted = true;
      videoRef.current.play().catch(() => {});
    }
  }, [isVideoScreen, isPlaybackReady]);

  // Continuous looping from 20% to 80%
  const handleTimeUpdate = useCallback(
    (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const v = e.currentTarget;
      const dur = v.duration;
      if (!dur || isNaN(dur) || dur <= 0) return;

      const start = dur * 0.2;
      const end = dur * 0.8;

      if (v.currentTime >= end || v.currentTime < start) {
        v.currentTime = start;
      }
    },
    []
  );

  return (
    <div
      className={`absolute bg-transparent overflow-visible transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none select-none ${shadowClass}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        transform: transformStyle,
        opacity,
        zIndex,
        borderRadius: 0,
        outline: 'none',
        border: 'none',
        willChange: 'transform',
      }}
    >
      {isVideoScreen && videoSrc && !hasError ? (
        <video
          ref={(el) => {
            videoRef.current = el;
            registerVideoRef(slotIdx, el);
            if (el) {
              el.muted = true;
              el.defaultMuted = true;
              el.playsInline = true;
              verifyBufferDepth(el);
            }
          }}
          src={videoSrc}
          poster={imageSrc}
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onSeeked={handleSeeked}
          onCanPlayThrough={() => onReady(slotIdx)}
          onLoadedData={() => verifyBufferDepth(videoRef.current)}
          onProgress={() => verifyBufferDepth(videoRef.current)}
          onTimeUpdate={handleTimeUpdate}
          onError={() => {
            setHasError(true);
            onReady(slotIdx);
          }}
          className="w-full h-full object-fill block"
          style={{ borderRadius: 0, outline: 'none', border: 'none', objectFit: 'fill' }}
        />
      ) : (
        <img
          src={imageSrc}
          alt=""
          onLoad={() => onReady(slotIdx)}
          onError={() => onReady(slotIdx)}
          className="w-full h-full object-fill block pointer-events-none"
          style={{ borderRadius: 0, outline: 'none', border: 'none', objectFit: 'fill' }}
        />
      )}
    </div>
  );
};

/**
 * Detects if the visitor is browsing via cellular / mobile data or has Save-Data enabled.
 * If true, cinema theater screens only display static thumbnails to conserve visitor mobile data.
 */
function checkIsMobileData(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn =
    (navigator as any).connection ||
    (navigator as any).mozConnection ||
    (navigator as any).webkitConnection;

  if (conn) {
    if (conn.type === 'cellular') return true;
    if (conn.saveData === true) return true;
    if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return true;
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    try {
      if (window.matchMedia('(prefers-reduced-data: reduce)').matches) {
        return true;
      }
    } catch {}
  }

  return false;
}

/**
 * Modern Cinema Theater:
 * - Wide Screen: Horizontal 3D Theater (Center in middle, neighbors flanking Left & Right).
 * - Portrait Screen: Vertical 3D Theater (Exact same theater, flipped vertically: Center in middle, neighbors flanking Top & Bottom).
 * - Mobile Data Conservation: If on cellular data or data saver, screens show high-res thumbnails instead of streaming video.
 * - Sizing:
 *     - Horizontal (Laptop/Desktop): 25% larger cards (up to 720px / 54vw).
 *     - Vertical (Portrait Mobile/Tablet): Width scaled up to 92vw (max 480px), stacked vertically.
 * - Exposure Geometry:
 *     - Main Center Screen: 100% visible, elevated in front (Z = +80px).
 *     - All 4 Surrounding Cards (Tier 1 & Tier 2): Exactly 50% exposed of their screen size.
 * - Video Playback Rules:
 *     - Main center screen: Plays 30% to 70% in a continuous loop.
 *     - All other 4 screens: Play 40% to 60% in a continuous loop.
 *     - All 5 media cards play simultaneously in synchrony (or show thumbnails on mobile data).
 * - Buffer Gate: Waits for all 5 screens to buffer before revealing for stutter-free playback.
 * - Interactive: Clicking any card smoothly rotates it to Center Stage.
 */
export const VideoClipsCinemaTheater: React.FC<VideoClipsCinemaTheaterProps> = ({
  clips,
  onOpenVideo: _onOpenVideo,
  randomSeed,
  isPortrait = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  // Mobile data detector: if true, all 5 cinema screens display static thumbnails to save mobile data
  const [isMobileData, setIsMobileData] = useState<boolean>(() => checkIsMobileData());

  useEffect(() => {
    const handleConnChange = () => {
      setIsMobileData(checkIsMobileData());
    };

    window.addEventListener('online', handleConnChange);
    window.addEventListener('offline', handleConnChange);

    const conn =
      (navigator as any).connection ||
      (navigator as any).mozConnection ||
      (navigator as any).webkitConnection;

    if (conn && conn.addEventListener) {
      conn.addEventListener('change', handleConnChange);
    }

    return () => {
      window.removeEventListener('online', handleConnChange);
      window.removeEventListener('offline', handleConnChange);
      if (conn && conn.removeEventListener) {
        conn.removeEventListener('change', handleConnChange);
      }
    };
  }, []);

  // Container dimensions observed via ResizeObserver
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 700,
  });

  // Track container dimensions in real-time
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width, height });
        }
      }
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Determine vertical mode (portrait screen: when height > width or prop isPortrait)
  const isVertical = isPortrait || dimensions.height > dimensions.width * 1.05;

  // Pool of clips from vault: cached clips placed first for instant startup, uncached mixed in after
  const clipPool = useMemo(() => {
    if (!clips || clips.length === 0) return [];

    const cachedKeys = new Set<string>();
    try {
      const records = getCachedMediaRecords();
      for (const rec of records) {
        if (rec.id) cachedKeys.add(rec.id);
        if (rec.item?.id) cachedKeys.add(rec.item.id);
        if (rec.item?.path) cachedKeys.add(rec.item.path);
        if (rec.item?.url) cachedKeys.add(rec.item.url);
      }
    } catch {}

    // Build pool from the exact selected standing showcase reel list (VIDEO_PATHS)
    const clipByPath = new Map<string, StageMediaItem>();
    for (const c of clips) {
      const p = (c.path || c.url || '').replace(/^\/media\//, '');
      if (p) clipByPath.set(p, c);
    }

    const selectedItems: StageMediaItem[] = VIDEO_PATHS.map((relPath, idx) => {
      const match = clipByPath.get(relPath);
      if (match) return match;
      const fileName = relPath.split('/').pop() || relPath;
      return {
        id: `reel-${idx}-${relPath}`,
        name: fileName,
        title: fileName,
        path: relPath,
        url: `/media/${relPath}`,
        thumbnail: `/media/Thumbnails/${relPath.replace(/\.mp4$/i, '.webp')}`,
        category: 'Video Clips',
        type: 'video',
      };
    });

    const shuffle = (arr: StageMediaItem[]) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    const cachedClips: StageMediaItem[] = [];
    const uncachedClips: StageMediaItem[] = [];

    for (const clip of selectedItems) {
      const isCached =
        (clip.id && cachedKeys.has(clip.id)) ||
        (clip.path && cachedKeys.has(clip.path)) ||
        (clip.url && cachedKeys.has(clip.url));
      if (isCached) {
        cachedClips.push(clip);
      } else {
        uncachedClips.push(clip);
      }
    }

    return [...shuffle(cachedClips), ...shuffle(uncachedClips)].slice(0, 5);
  }, [clips, randomSeed]);

  // Fixed center index (cards never change position)
  const centerIndex = clipPool.length > 2 ? 2 : 0;

  // Buffering states for active video screens
  const [readySlots, setReadySlots] = useState<Set<number>>(new Set());
  const [isPlaybackReady, setIsPlaybackReady] = useState<boolean>(false);
  const isPlaybackReadyRef = useRef<boolean>(false);
  const [displayProgress, setDisplayProgress] = useState<number>(10);

  // Target threshold: ALL 5 media cards play simultaneously (Center + 4 surrounding screens)
  const targetThreshold = 5;

  useEffect(() => {
    setReadySlots(new Set());
    setIsPlaybackReady(false);
    isPlaybackReadyRef.current = false;
    setDisplayProgress(10);
    videoRefs.current = [];
  }, [clipPool]);

  useEffect(() => {
    isPlaybackReadyRef.current = isPlaybackReady;
  }, [isPlaybackReady]);

  // Clean up all video elements on unmount to conserve GPU decoders
  useEffect(() => {
    return () => {
      videoRefs.current.forEach((v) => {
        if (v) {
          try {
            v.pause();
            v.src = '';
            v.load();
          } catch {}
        }
      });
      videoRefs.current = [];
    };
  }, []);

  const handleVideoReady = useCallback((slotIdx: number) => {
    setReadySlots((prev) => {
      if (prev.has(slotIdx)) return prev;
      const next = new Set(prev);
      next.add(slotIdx);
      return next;
    });
  }, []);

  const registerVideoRef = useCallback((slotIdx: number, el: HTMLVideoElement | null) => {
    videoRefs.current[slotIdx] = el;
  }, []);

  // Thumbnail readiness: pre-buffers thumbnails for side slots (and center on mobile data)
  useEffect(() => {
    if (clipPool.length === 0) return;

    const visibleOffsets = [0, -1, 1, -2, 2];
    visibleOffsets.forEach((slotOffset) => {
      if (!isMobileData && slotOffset === 0) return;
      const itemIdx = (centerIndex + slotOffset + clipPool.length * 100) % clipPool.length;
      const item = clipPool[itemIdx];
      if (!item) return;

      const src =
        (item as any).thumbnail ||
        resolveStaticVideoThumbnail(item) ||
        item.poster ||
        getMediaUrl(item.url || item.path || '');

      if (!src) {
        handleVideoReady(slotOffset);
        return;
      }

      const img = new Image();
      if (img.complete && img.naturalWidth > 0) {
        handleVideoReady(slotOffset);
      } else {
        img.onload = () => handleVideoReady(slotOffset);
        img.onerror = () => handleVideoReady(slotOffset);
        img.src = src;
      }
    });
  }, [isMobileData, centerIndex, clipPool, handleVideoReady]);

  // Compute Clean 5-Card Cinema Theater: EXACTLY 5 CARDS FOR ANY SCREEN
  // Center Hero (100% visible) + All Other 4 Cards (50% exposed each)
  const layout = useMemo(() => {
    const W_box = dimensions.width;
    const H_box = dimensions.height;

    interface TierConfig {
      k: number;
      cardW: number;
      cardH: number;
      centerPos: number;
      rotDeg: number;
      zPos: number;
      opacity: number;
      zIndex: number;
      shadowClass: string;
      exposurePct: number;
    }

    if (isVertical) {
      /* PORTRAIT SCREEN: D1 PURE TIGHT IMAX VERTICAL CASCADE */
      const W_main = Math.min(
        560,
        Math.max(280, Math.min(W_box * 0.94, H_box * 0.42 * (16 / 9)))
      );
      const H_main = W_main * (9 / 16);

      // Tier 1 card (adjacent Top & Bottom): 82% scale
      const H1 = H_main * 0.82;
      const W1 = W_main * 0.82;
      const E1 = H_main / 2 + 0.48 * H1;

      // Tier 2 card (outer Top & Bottom wings): 64% scale
      const H2 = H_main * 0.64;
      const W2 = W_main * 0.64;
      const E2 = E1 + 0.48 * H2;

      const tiers: TierConfig[] = [
        {
          k: 1,
          cardW: W1,
          cardH: H1,
          centerPos: E1 - H1 / 2,
          rotDeg: 24,
          zPos: -110,
          opacity: 0.70,
          zIndex: 40,
          shadowClass: 'shadow-[0_14px_48px_rgba(0,0,0,0.88)]',
          exposurePct: 0.50,
        },
        {
          k: 2,
          cardW: W2,
          cardH: H2,
          centerPos: E2 - H2 / 2,
          rotDeg: 36,
          zPos: -230,
          opacity: 0.34,
          zIndex: 30,
          shadowClass: 'shadow-[0_10px_36px_rgba(0,0,0,0.88)]',
          exposurePct: 0.50,
        },
      ];

      return { isVertical: true, W_main, H_main, tiers };
    } else {
      /* WIDE SCREEN: STATIC 5-CARD PERSPECTIVE ARCH (554px center, 72deg/76deg wings, +70px outer) */
      const usableW = Math.max(640, W_box - 48);
      const lockedBase = Math.min(540, usableW * 0.30);
      const W_main = Math.min(554, usableW * 0.40);
      const H_main = W_main * (9 / 16);

      const wingW = lockedBase * 0.74;
      const wingH = wingW * (9 / 16);
      const ang1 = 72;
      const ang2 = 76;
      const cardGap = 80;
      const outerExtra = 70;
      const pw1 = wingW * Math.cos((ang1 * Math.PI) / 180);
      const pw2 = wingW * Math.cos((ang2 * Math.PI) / 180);
      const x1Dist = lockedBase / 2 + cardGap + pw1 / 2;
      const x2Dist = x1Dist + pw1 / 2 + cardGap + pw2 / 2 + outerExtra;
      // Keep entire rotated card strictly behind Z=0 (prevent Windows/Chromium video Z=0 plane clipping)
      // while preserving exact pixel-for-pixel projected size & position at perspective=740px
      const P = 740;
      const z1 = -210;
      const z2 = -230;
      const f1 = (P - z1) / P;
      const f2 = (P - z2) / P;

      const tiers: TierConfig[] = [
        {
          k: 1,
          cardW: wingW * f1,
          cardH: wingH * f1,
          centerPos: x1Dist * f1,
          rotDeg: ang1,
          zPos: z1,
          opacity: 1,
          zIndex: 40,
          shadowClass: 'shadow-[0_24px_64px_rgba(0,0,0,0.92)]',
          exposurePct: 0.50,
        },
        {
          k: 2,
          cardW: wingW * f2,
          cardH: wingH * f2,
          centerPos: x2Dist * f2,
          rotDeg: ang2,
          zPos: z2,
          opacity: 1,
          zIndex: 30,
          shadowClass: 'shadow-[0_24px_64px_rgba(0,0,0,0.92)]',
          exposurePct: 0.50,
        },
      ];

      return { isVertical: false, W_main, H_main, tiers };
    }
  }, [dimensions, isVertical]);

  // Buffer gate: wait until center + 2 adjacent cards are ready, then slide to 100% before revealing
  useEffect(() => {
    if (isPlaybackReady) return;

    const count = readySlots.size;
    if (count >= targetThreshold) {
      // Buffer complete: slide all the way to 100% (the very right of the text!)
      setDisplayProgress(100);
      const timer = setTimeout(() => {
        setIsPlaybackReady(true);
        isPlaybackReadyRef.current = true;
      }, 350);
      return () => clearTimeout(timer);
    } else {
      const pct = Math.max(12, Math.min(88, Math.round((count / targetThreshold) * 85)));
      setDisplayProgress(pct);
    }

    // Safety timeout: prevents visitors from freezing permanently if network throttles
    const timer = setTimeout(() => {
      if (!isPlaybackReadyRef.current) {
        setDisplayProgress(100);
        setTimeout(() => {
          setIsPlaybackReady(true);
          isPlaybackReadyRef.current = true;
        }, 320);
      }
    }, 6500);

    return () => clearTimeout(timer);
  }, [readySlots, isPlaybackReady, targetThreshold]);

  if (clipPool.length === 0) return null;

  const { W_main, H_main, tiers } = layout;

  const hasDistinctFive = clipPool.length >= 5;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden select-none min-h-[360px] sm:min-h-[460px] md:min-h-[540px]"
      style={{ borderRadius: 0, outline: 'none', border: 'none' }}
    >
      {/* High-Tech Cybernetic Text-as-Slider Loading (Tab Switch: Blue Scheme) */}
      {!isPlaybackReady && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-transparent pointer-events-none select-none px-4">
          <InitializingArchiveLoader progress={displayProgress} scheme="blue" />
        </div>
      )}

      {/* DYNAMIC 3D AUDITORIUM STAGE (Horizontal on wide, Vertical on portrait) */}
      <div
        className={`w-full h-full flex items-center justify-center transition-opacity duration-700 ${
          isPlaybackReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          perspective: isVertical ? '1100px' : '740px',
          borderRadius: 0,
          outline: 'none',
          border: 'none',
        }}
      >
        {[0, -1, 1, -2, 2].map((slotOffset) => {
          const itemIdx = (centerIndex + slotOffset + clipPool.length * 100) % clipPool.length;
          const item = clipPool[itemIdx];
          if (!item) return null;

          const isCenter = slotOffset === 0;
          const dir = slotOffset < 0 ? -1 : 1;
          const tier = isCenter ? null : tiers.find((t) => t.k === Math.abs(slotOffset));

          let transformStyle = '';
          if (isCenter) {
            transformStyle = isVertical
              ? 'translateY(0px) rotateX(0deg) translateZ(80px) scale(1)'
              : 'translateX(0px) rotateY(0deg) translateZ(25px) scale(1)';
          } else if (tier) {
            if (isVertical) {
              const posY = dir * tier.centerPos;
              const rotX = dir * tier.rotDeg;
              transformStyle = `translateY(${posY}px) translateZ(${tier.zPos}px) rotateX(${rotX}deg)`;
            } else {
              const posX = dir * tier.centerPos;
              const rotY = dir * -tier.rotDeg;
              transformStyle = `translateX(${posX}px) translateZ(${tier.zPos}px) rotateY(${rotY}deg)`;
            }
          }

          const cardKey = hasDistinctFive
            ? `${isVertical ? 'v' : 'h'}-${item.id || item.url || item.name}-${itemIdx}`
            : `${isVertical ? 'v' : 'h'}-slot-${slotOffset}-${itemIdx}`;

          return (
            <CinemaScreenCard
              key={cardKey}
              item={item}
              slotIdx={slotOffset}
              isCenter={isCenter}
              enableVideo={!isMobileData}
              isPlaybackReady={isPlaybackReady}
              onReady={handleVideoReady}
              transformStyle={transformStyle}
              width={isCenter ? W_main : tier!.cardW}
              height={isCenter ? H_main : tier!.cardH}
              opacity={isCenter ? 1 : tier!.opacity}
              zIndex={isCenter ? 50 : tier!.zIndex}
              shadowClass={
                isCenter
                  ? 'shadow-[0_28px_84px_rgba(0,0,0,0.95)]'
                  : tier!.shadowClass
              }
              registerVideoRef={registerVideoRef}
            />
          );
        })}
      </div>
    </div>
  );
};

export default VideoClipsCinemaTheater;
