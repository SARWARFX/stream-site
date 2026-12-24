import React, { useMemo, useRef, useEffect, useState } from 'react';
import type { StageMediaItem } from '../../types';
import { getMediaUrl, getVideoStreamUrl } from '../../utils/imageUrlResolver';

export interface HomepageCachedFeaturedProps {
  allItems: StageMediaItem[];
  onOpenPhoto: (item: StageMediaItem, playlist: StageMediaItem[], index: number) => void;
  onOpenShort: (item: StageMediaItem, shorts: StageMediaItem[], index: number, folderName?: string) => void;
  onOpenVideo: (item: StageMediaItem, playlist: StageMediaItem[]) => void;
  isPortrait: boolean;
  portraitSelectedDay: number;
  setPortraitSelectedDay: (dayIdx: number) => void;
  randomSeed?: number;
  showTheater?: boolean;
  isStaticMode?: boolean;
  theaterZIndex?: number;
  isPaused?: boolean;
  compactSideMode?: boolean;
}

const WALLPAPER_PATH = 'Shorts/Older/INDEX_84.mp4';
export const PORTRAIT_BG_PATH = 'Photographs/Favorite/webmedia-serial-33.jpg';

const SLIDESHOW_PATHS = [
  'Photographs/Favorite/webmedia-serial-36.jpg',
  'Photographs/Favorite/webmedia-serial-31.jpg',
  'Photographs/Favorite/Akhi1.jpeg',
  'Photographs/2027/file- 24.jpg',
  'Photographs/2027/file- 18.jpg',
  'Photographs/2027/Kriti2.jpg',
  'Photographs/2027/kar.jpg',
  'Photographs/2027/jacq (9).jpg',
  'Photographs/2027/jacq (1).jpg',
  'Photographs/2027/TSMOU (2).jpg',
  'Photographs/2027/TSMOU (1).jpg',
  'Photographs/2026/Priyanka Chopra.jpg',
  'Photographs/2026/webmedia-serial-242.jpeg',
  'Photographs/2026/webmedia-serial-215.png',
  'Photographs/2026/webmedia-serial-205.jpg',
  'Photographs/2026/webmedia-serial-200.jpg',
  'Photographs/2026/webmedia-serial-189.jpg',
  'Photographs/2026/webmedia-serial-188.jpg',
  'Photographs/2026/webmedia-serial-179.jpg',
  'Photographs/2025/images.webp',
  'Photographs/2026/article.jpg',
  'Photographs/2025/webmedia-serial-162.jpeg',
  'Photographs/2025/webmedia-serial-160.jpeg',
  'Photographs/2025/webmedia-serial-152.webp',
  'Photographs/2025/webmedia-serial-134.jpg',
  'Photographs/2025/webmedia-serial-119.jpg',
  'Photographs/2025/webmedia-serial-88.jpg',
  'Photographs/2025/webmedia-serial-83.jpeg',
  'Photographs/2025/webmedia-serial-78.jpeg',
  'Photographs/Older/Capturey.PNG',
];

export const VIDEO_PATHS = [
  'Video Clips/Favorite/webmedia-serial-496.mp4',
  'Video Clips/Favorite/webmedia-serial-476.mp4',
  'Video Clips/Favorite/webmedia-serial-467.mp4',
  'Video Clips/Favorite/webmedia-serial-462.mp4',
  'Video Clips/Favorite/webmedia-serial-458.mp4',
  'Video Clips/Favorite/webmedia-serial-463.mp4',
  'Video Clips/Favorite/webmedia-serial-450.mp4',
  'Video Clips/Favorite/webmedia-serial-449.mp4',
  'Video Clips/Favorite/webmedia-serial-445.mp4',
  'Video Clips/Favorite/webmedia-serial-443.mp4',
  'Video Clips/Favorite/webmedia-serial-442.mp4',
  'Video Clips/Favorite/webmedia-serial-437.mp4',
  'Video Clips/Favorite/Neela Mami4.mp4',
  'Video Clips/Favorite/Konika anty.mp4',
  'Video Clips/Favorite/beauty& Sarwar 2.mp4',
  'Video Clips/Favorite/batch_progress_converter2.mp4',
  'Video Clips/2027/Sarwar&Tanzila.mp4',
  'Video Clips/2027/webmedia-serial-426.mp4',
  'Video Clips/2025/file- 10.mp4',
  'Video Clips/Older/Clip (23).mp4',
  'Video Clips/Older/Sarwar&Neela mami.mp4',
  'Video Clips/Older/webmedia-serial-357.mp4',
  'Video Clips/Older/satals.mp4',
  'Video Clips/Older/webmedia-serial-359.mp4',
];

export const HomepageCachedFeatured: React.FC<HomepageCachedFeaturedProps> = ({
  allItems: _allItems,
  onOpenPhoto: _onOpenPhoto,
  onOpenShort: _onOpenShort,
  isPortrait,
  randomSeed,
  showTheater = true,
  isStaticMode,
  theaterZIndex = 2,
  isPaused = false,
  compactSideMode: _compactSideMode = false,
}) => {
  const effectiveStatic = isStaticMode ?? false;
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const reelContainerRef = useRef<HTMLDivElement | null>(null);

  // Rotating 3 Photo Media Cards (Trio) sourced from SLIDESHOW_PATHS
  const [trioOffset, setTrioOffset] = useState(0);
  useEffect(() => {
    if (!showTheater || isPaused) return;
    const t = window.setInterval(() => {
      setTrioOffset((prev) => (prev + 3) % SLIDESHOW_PATHS.length);
    }, 4200);
    return () => window.clearInterval(t);
  }, [showTheater, isPaused]);

  const trioPaths = useMemo(() => {
    return [0, 1, 2].map((i) => SLIDESHOW_PATHS[(trioOffset + i) % SLIDESHOW_PATHS.length]);
  }, [trioOffset]);

  // Exact user-tuned specs from homepage-showcase-sliders.html
  const spec = isPortrait
    ? { shortW: 67, shortAngle: 45, shortX: 6, shortY: 38, reelW: 57, reelH: 160, reelAngle: -52, reelX: 3, reelY: 60, trioW: 21, trioGap: 10, trioY: 85 }
    : { shortW: 26, shortAngle: 75, shortX: 3, shortY: 52, reelW: 33, reelH: 160, reelAngle: -80, reelX: 3, reelY: 64, trioW: 18, trioGap: 15, trioY: 51 };

  const reelLoop = useMemo(() => {
    const picks: string[] = [];
    const target = Math.min(5, VIDEO_PATHS.length);
    const pool = [...VIDEO_PATHS];
    while (picks.length < target && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picks.push(pool.splice(idx, 1)[0]);
    }
    return [...picks, ...picks, ...picks];
  }, [randomSeed]);

  const heroShortSrc = getVideoStreamUrl(`/media/${WALLPAPER_PATH}`);
  const portraitSrc = getMediaUrl(`/media/${PORTRAIT_BG_PATH}`);

  // Standing Short default 1.0x speed + pause when hidden/paused
  useEffect(() => {
    const v = heroVideoRef.current;
    if (!v) return;
    v.defaultPlaybackRate = 1.0;
    v.playbackRate = 1.0;
    if (!showTheater || effectiveStatic || isPaused || document.hidden) {
      v.pause();
    } else {
      v.play().catch(() => {});
    }
  }, [showTheater, effectiveStatic, isPaused]);

  // Pause off-screen showcase reel videos & pause all videos when tab is hidden
  useEffect(() => {
    const container = reelContainerRef.current;
    const videos = container ? Array.from(container.querySelectorAll('video')) : [];
    const visibleSet = new Set<HTMLVideoElement>();

    const io =
      'IntersectionObserver' in window && showTheater && !effectiveStatic && !isPaused
        ? new IntersectionObserver(
            (entries) => {
              for (const e of entries) {
                const vid = e.target as HTMLVideoElement;
                if (e.isIntersecting && !document.hidden) {
                  visibleSet.add(vid);
                  vid.play().catch(() => {});
                } else {
                  visibleSet.delete(vid);
                  vid.pause();
                }
              }
            },
            { rootMargin: '80px' }
          )
        : null;

    if (io) {
      videos.forEach((v) => io.observe(v));
    } else {
      videos.forEach((v) => v.pause());
    }

    const handleVis = () => {
      if (document.hidden) {
        heroVideoRef.current?.pause();
        videos.forEach((v) => v.pause());
      } else if (showTheater && !isPaused) {
        if (!effectiveStatic) heroVideoRef.current?.play().catch(() => {});
        visibleSet.forEach((v) => v.play().catch(() => {}));
      }
    };
    document.addEventListener('visibilitychange', handleVis);

    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', handleVis);
    };
  }, [showTheater, effectiveStatic, isPaused, reelLoop]);

  // Single unified showcase with exact user-tuned Widescreen & Portrait specs
  return (
    <>
      {/* 1. Clean Ambient Obsidian Backdrop (matches other tabs) */}
      <div
        className="fixed inset-0 pointer-events-none select-none overflow-hidden"
        style={{
          zIndex: 1,
          background:
            'radial-gradient(ellipse at 25% 35%, rgba(56,189,248,0.08), transparent 55%), radial-gradient(ellipse at 75% 65%, rgba(168,85,247,0.07), transparent 55%), #070a11',
        }}
      />

      {/* 2. Exact Spec 3D Stage: Left Standing Short + Right Scrolling Video Reel + 3 Photo Media Cards */}
      {showTheater && (
        <div
          className="fixed inset-0 w-screen h-[100dvh] pointer-events-none select-none overflow-hidden"
          style={{ zIndex: theaterZIndex, perspective: '950px', perspectiveOrigin: '50% 50%' }}
        >
          {/* Left: Standing Short (No SARWARFX text) */}
          <div
            className="absolute aspect-[9/16] overflow-hidden shadow-[0_20px_55px_rgba(0,0,0,0.85)] pointer-events-none"
            style={{
              width: `${spec.shortW}vw`,
              left: `${spec.shortX}%`,
              top: `${spec.shortY}%`,
              transformOrigin: 'left center',
              transform: `translateY(-50%) rotateY(${spec.shortAngle}deg)`,
              zIndex: 3,
            }}
          >
            {effectiveStatic ? (
              <img
                src={portraitSrc}
                alt=""
                decoding="async"
                draggable={false}
                className="block w-full h-full object-fill pointer-events-none"
              />
            ) : (
              <video
                ref={heroVideoRef}
                src={heroShortSrc}
                autoPlay
                muted
                loop
                playsInline
                disablePictureInPicture
                disableRemotePlayback
                tabIndex={-1}
                className="block w-full h-full object-fill pointer-events-none"
              />
            )}
          </div>

          {/* Right: Scrolling Video Showcase Reels */}
          <div
            ref={reelContainerRef}
            className="absolute overflow-hidden pointer-events-none"
            style={{
              width: `${spec.reelW}vw`,
              height: `${spec.reelH}dvh`,
              right: `${spec.reelX}%`,
              top: `${spec.reelY}%`,
              transformOrigin: 'right center',
              transform: `translateY(-50%) rotateY(${spec.reelAngle}deg)`,
              zIndex: 2,
            }}
          >
            <div className="sv-home-reel-track w-full flex flex-col gap-3">
              {reelLoop.map((relPath, idx) => {
                const thumbPath = `Thumbnails/${relPath.replace(/\.mp4$/i, '.webp')}`;
                return (
                  <div
                    key={`${relPath}-${idx}`}
                    className="relative w-full aspect-video bg-transparent overflow-hidden shrink-0"
                  >
                    {effectiveStatic ? (
                      <img
                        src={getMediaUrl(`/media/${thumbPath}`)}
                        alt=""
                        decoding="async"
                        loading="lazy"
                        draggable={false}
                        className="w-full h-full object-cover scale-[1.2] block pointer-events-none"
                      />
                    ) : (
                      <video
                        src={getVideoStreamUrl(`/media/${relPath}`)}
                        autoPlay
                        muted
                        loop
                        playsInline
                        disablePictureInPicture
                        disableRemotePlayback
                        tabIndex={-1}
                        className="w-full h-full object-cover scale-[1.2] block pointer-events-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Photo Media Cards (Trio): Centered on Widescreen, Bottom-Left on Portrait */}
          <div
            className="absolute flex items-center pointer-events-none"
            style={
              isPortrait
                ? {
                    left: '3%',
                    top: `${spec.trioY}%`,
                    transform: 'translateY(-50%)',
                    gap: `${spec.trioGap}px`,
                    zIndex: 6,
                  }
                : {
                    left: '50%',
                    top: `${spec.trioY}%`,
                    transform: 'translate(-50%, -50%)',
                    gap: `${spec.trioGap}px`,
                    zIndex: 6,
                  }
            }
          >
            {trioPaths.map((relPath, i) => (
              <div
                key={`${relPath}-${trioOffset}-${i}`}
                className="aspect-[9/16] overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.75)] bg-[#0b1120] border border-white/15 shrink-0"
                style={{ width: `${spec.trioW}vw` }}
              >
                <img
                  src={getMediaUrl(`/media/${relPath}`)}
                  alt=""
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-cover block pointer-events-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes svHomeSlideRTL {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes svHomeReelUp {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(0, -33.333333%, 0); }
        }
        @keyframes svHomePortraitBackForth {
          0% { transform: translate3d(-50%, -50%, 0) scale(0.95); }
          100% { transform: translate3d(-50%, -50%, 0) scale(1.06); }
        }
        .sv-home-track {
          will-change: transform;
          animation: svHomeSlideRTL 150s linear infinite;
        }
        .sv-home-reel-track {
          will-change: transform;
          animation: svHomeReelUp 34s linear infinite;
        }
      `}</style>
    </>
  );
};

export default HomepageCachedFeatured;
