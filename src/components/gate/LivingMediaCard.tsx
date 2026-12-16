import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { StageMediaItem } from '../../types';
import { getMediaUrl, getVideoStreamUrl, getDirectHfVideoUrl } from '../../utils/imageUrlResolver';
import { resolveStaticVideoThumbnail } from '../../utils/thumbnailResolver';
import { isPhotoExtension } from '../../utils/mediaTypeDetector';

export interface LivingMediaCardProps {
  item: StageMediaItem;
  aspectRatio: '9/16' | '16/9' | '3/4';
  subfolderLabel?: string;
  onClick: () => void;
  delayIdx?: number;
  featuredBadge?: string;
}

/**
 * Pure Distraction-Free Media Card:
 * - Zero outlines, zero borders, zero rounded corners
 * - Direct instant display: thumbnails are pre-buffered by the tab/page loading gate
 * - Micro video hover preview (10% to 35% continuous loop)
 */
export const LivingMediaCard: React.FC<LivingMediaCardProps> = ({
  item,
  aspectRatio,
  onClick,
}) => {
  const [isPreviewActive, setIsPreviewActive] = useState(false);
  const [previewProgress, setPreviewProgress] = useState(0);
  const hoverTimerRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isPhoto =
    item.type === 'image' || isPhotoExtension(item.path || item.url || item.name || '');

  const isVideo = !isPhoto;

  const isCapturedFrame =
    item.category === 'Captured Frames' ||
    item.parentAlbum === 'Captured Frames' ||
    (item.id || '').startsWith('captured-') ||
    (item.url || '').startsWith('data:image/');

  const imageSrc =
    (item as any).thumbnail ||
    (isVideo ? resolveStaticVideoThumbnail(item) : '') ||
    item.poster ||
    getMediaUrl(item.url || '');

  const videoSrc = isVideo
    ? getVideoStreamUrl(item) || getDirectHfVideoUrl(item)
    : null;

  const aspectClass =
    aspectRatio === '9/16'
      ? 'aspect-[9/16]'
      : aspectRatio === '16/9'
      ? 'aspect-video'
      : 'aspect-[3/4]';

  // Pause living animation when off-screen + clean up hover timer on unmount
  useEffect(() => {
    const el = cardRef.current;
    const io =
      el && 'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                entry.target.classList.toggle('offscreen', !entry.isIntersecting);
              }
            },
            { rootMargin: '40px' }
          )
        : null;
    if (io && el) io.observe(el);
    return () => {
      io?.disconnect();
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (!isVideo || !videoSrc) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setIsPreviewActive(true);
    }, 150);
  }, [isVideo, videoSrc]);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsPreviewActive(false);
    setPreviewProgress(0);
    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      } catch {}
    }
  }, []);

  const handleLoadedMetadata = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    v.muted = true;
    v.defaultMuted = true;
    const dur = v.duration;
    if (dur && !isNaN(dur) && dur > 0) {
      v.currentTime = dur * 0.1;
    }
    v.play().catch(() => {});
  }, []);

  const handleCanPlay = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    v.muted = true;
    v.defaultMuted = true;
    v.play().catch(() => {});
  }, []);

  const handleTimeUpdate = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    const dur = v.duration;
    if (!dur || isNaN(dur) || dur <= 0) return;

    const start = dur * 0.1;
    const end = dur * 0.35;

    if (v.currentTime >= end || v.currentTime < start) {
      v.currentTime = start;
    }

    const sliceLength = end - start;
    if (sliceLength > 0) {
      const pct = Math.min(100, Math.max(0, ((v.currentTime - start) / sliceLength) * 100));
      setPreviewProgress(pct);
    }
  }, []);

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        borderRadius: 0,
        outline: 'none',
        border: 'none',
      }}
      className={`relative group cursor-pointer ${aspectClass} select-none bg-[#080b12] overflow-hidden w-full living-photo-card`}
    >
      {/* Main Image: Bufferless instant display with smooth 1.05x hover zoom */}
      <img
        src={imageSrc}
        alt=""
        loading="eager"
        className="w-full h-full object-cover filter saturate-[0.95] contrast-[1.05] transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
        style={{ borderRadius: 0, outline: 'none', border: 'none' }}
      />

      {/* Option 2: Minimal Corner Stamp for video-captured frames (real photographs stay clean) */}
      {isCapturedFrame && (
        <div
          className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/85 border-l-2 border-[#38bdf8] text-[9.5px] font-mono font-bold tracking-wider text-white/90 uppercase shadow-[0_4px_12px_rgba(0,0,0,0.65)] z-20 pointer-events-none select-none"
          style={{ borderRadius: 0 }}
        >
          CAPTURED FRAME
        </div>
      )}

      {/* Micro Video Hover Preview Layer (Option B: 10% to 35% continuous loop) */}
      {isPreviewActive && videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={handleCanPlay}
          onTimeUpdate={handleTimeUpdate}
          className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none transition-opacity duration-200"
          style={{ borderRadius: 0, outline: 'none', border: 'none' }}
        />
      )}

      {/* 5. Bottom Light Sweep: 2px Cyber Neon bar sweeping left -> right on hover (text-free, outline-free) */}
      <div
        className="absolute bottom-0 inset-x-0 h-[2px] z-20 pointer-events-none origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          background: 'linear-gradient(90deg, #38bdf8, #a855f7, #ec4899)',
          boxShadow: '0 0 12px rgba(168, 85, 247, 0.85)',
          borderRadius: 0,
        }}
      />

      {/* Tactical Thin Micro Progress Track during active video hover preview */}
      {isPreviewActive && isVideo && (
        <div
          className="absolute bottom-0 inset-x-0 h-[2px] bg-white/20 z-30 pointer-events-none overflow-hidden"
          style={{ borderRadius: 0, outline: 'none', border: 'none' }}
        >
          <div
            className="h-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8] transition-all duration-75 ease-linear"
            style={{ width: `${previewProgress}%`, borderRadius: 0 }}
          />
        </div>
      )}
    </div>
  );
};

export default LivingMediaCard;
