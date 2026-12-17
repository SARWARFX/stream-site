import React, { useMemo, useRef, useEffect } from 'react';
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
const PORTRAIT_BG_PATH = 'Photographs/Favorite/webmedia-serial-33.jpg';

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
  compactSideMode = false,
}) => {
  const effectiveStatic = isStaticMode ?? isPortrait;
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const reelContainerRef = useRef<HTMLDivElement | null>(null);
  const marqueeLoop = useMemo(() => [...SLIDESHOW_PATHS, ...SLIDESHOW_PATHS], []);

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

  // Portrait mode is ultra-minimalist & showcase-free (zero marquee, zero standing wallpaper, zero reels)
  if (isPortrait) return null;

  return (
    <>
      {/* 1. Global Full-Screen Sliding Background Wallpaper (Everywhere, Option A lazy/async) */}
      <div
        className={`fixed inset-0 flex items-center overflow-hidden pointer-events-none select-none ${
          isPortrait ? 'opacity-[0.48]' : 'opacity-[0.58]'
        }`}
        style={{ zIndex: 1 }}
      >
        <div className="sv-home-track flex items-center gap-0 w-max">
          {marqueeLoop.map((relPath, idx) => (
            <img
              key={`${relPath}-${idx}`}
              src={getMediaUrl(`/media/${relPath}`)}
              alt=""
              loading={idx < 3 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              className="h-[100dvh] w-auto max-w-none object-cover block bg-transparent"
            />
          ))}
        </div>
      </div>

      {/* 2. Portrait Standing Wallpaper (Left-middle, 55% opacity, embedded SARWARFX bottom-left) */}
      {showTheater && isPortrait && (
        <div
          className="fixed inset-0 flex items-center justify-start pl-[5vw] pointer-events-none select-none"
          style={{ zIndex: theaterZIndex, perspective: '950px', perspectiveOrigin: '50% 50%' }}
        >
          <div
            className="relative w-[68vw] h-[68dvh] overflow-hidden opacity-55 pointer-events-none"
            style={{
              transform: 'rotateY(28deg) translateZ(10px)',
              transformOrigin: 'left center',
              transformStyle: 'preserve-3d',
            }}
          >
            <img
              src={portraitSrc}
              alt=""
              decoding="async"
              draggable={false}
              className="block w-full h-full object-fill pointer-events-none"
            />
            <span
              className="sarwarfx-logo-text absolute left-[14px] bottom-[12px] z-[4] whitespace-nowrap pointer-events-none select-none"
              style={{ fontSize: 'clamp(15px, 4.2vw, 22px)', paddingLeft: 0, filter: 'drop-shadow(0 2px 10px rgba(0,0,0,0.9))' }}
            >
              SARWARFX
            </span>
          </div>
        </div>
      )}

      {/* 3. 3D Theater: Left Standing Short/Wallpaper (46.8%, embedded SARWARFX bottom-left) + Right Reel */}
      {showTheater && (
        <div
          className="fixed inset-0 w-screen h-[100dvh] px-[2vw] grid grid-cols-2 items-center gap-[4vw] pointer-events-none select-none"
          style={{ zIndex: theaterZIndex, perspective: '950px', perspectiveOrigin: '50% 50%' }}
        >
          {!isPortrait && (
            <section
              className="relative w-full h-[96dvh] flex items-center justify-start pl-0 pointer-events-none"
              style={{
                transform: compactSideMode ? 'rotateY(0deg)' : 'rotateY(38deg) translateZ(10px)',
                transformOrigin: 'left center',
                transformStyle: compactSideMode ? 'flat' : 'preserve-3d',
              }}
            >
              <div className={`relative ${compactSideMode ? 'w-[min(360px,24vw)] aspect-[9/16]' : 'w-[46.8%] h-[92dvh]'} overflow-hidden pointer-events-none transition-all duration-300`}>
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
                <span
                  className="sarwarfx-logo-text absolute left-[14px] bottom-[14px] z-[4] whitespace-nowrap pointer-events-none select-none"
                  style={{ fontSize: 'clamp(14px, 1.55vw, 22px)', paddingLeft: 0, filter: 'drop-shadow(0 2px 10px rgba(0,0,0,0.9))' }}
                >
                  SARWARFX
                </span>
              </div>
            </section>
          )}

          <section
            ref={reelContainerRef}
            className={`fixed top-[-35dvh] bottom-[-35dvh] ${
              isPortrait ? 'right-0 w-[54vw] opacity-45' : compactSideMode ? 'right-[1.5vw] w-[min(520px,34vw)]' : 'right-[2vw] w-[46vw]'
            } h-auto overflow-hidden pointer-events-none transition-all duration-300`}
            style={{
              zIndex: theaterZIndex,
              transform: compactSideMode ? 'perspective(950px) rotateY(-70deg)' : 'perspective(950px) rotateY(-38deg)',
              transformOrigin: 'right center',
            }}
          >
            <div className={`sv-home-reel-track ${compactSideMode ? 'w-full' : 'w-[78%]'} ml-auto flex flex-col gap-4`}>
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
                        className="w-full h-full object-cover scale-[1.25] block pointer-events-none"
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
                        className="w-full h-full object-cover scale-[1.25] block pointer-events-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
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
