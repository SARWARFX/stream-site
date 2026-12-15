import React, { useMemo } from 'react';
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

const VIDEO_PATHS = [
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

function toItem(relPath: string, kind: 'image' | 'short' | 'clip'): StageMediaItem {
  const name = relPath.split('/').pop() || relPath;
  return {
    id: `home-fixed-${relPath}`,
    name,
    title: name,
    path: relPath,
    url: `/media/${relPath}`,
    thumbnail: `/media/${relPath}`,
    type: kind === 'image' ? 'image' : 'video',
    mediaType: kind === 'image' ? 'photo' : kind,
    category: relPath.split('/')[0] || 'Photographs',
  };
}

export const HomepageCachedFeatured: React.FC<HomepageCachedFeaturedProps> = ({
  allItems,
  onOpenPhoto,
  onOpenShort,
  isPortrait,
  randomSeed,
}) => {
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

  const findOrMakeItem = (relPath: string, kind: 'image' | 'short' | 'clip'): StageMediaItem => {
    const match = (allItems || []).find(
      (it) => it.path === relPath || (it.url && it.url.endsWith(relPath))
    );
    return match || toItem(relPath, kind);
  };

  return (
    <div className="fixed inset-0 z-[1] pointer-events-none select-none overflow-hidden bg-transparent">
      {/* 1. Sliding 9:16 Media Cards Marquee (Exact SLIDESHOW_PATHS) */}
      <div
        className={`fixed inset-0 z-[1] flex items-center overflow-hidden pointer-events-none ${
          isPortrait ? 'opacity-[0.38]' : 'opacity-[0.85]'
        }`}
      >
        <div className="sv-home-track flex items-center gap-[18px] w-max">
          {marqueeLoop.map((relPath, idx) => (
            <img
              key={`${relPath}-${idx}`}
              src={getMediaUrl(`/media/${relPath}`)}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-[64dvh] aspect-[9/16] w-auto max-w-none object-cover block bg-transparent"
            />
          ))}
        </div>
      </div>

      {/* 2. Portrait Hero Card (Exact PORTRAIT_BG_PATH, Portrait ONLY) */}
      {isPortrait && (
        <div
          onClick={() => {
            const item = findOrMakeItem(PORTRAIT_BG_PATH, 'image');
            onOpenPhoto(item, [item], 0);
          }}
          className="sv-home-portrait-bg fixed left-1/2 top-1/2 z-[2] flex items-center justify-center w-fit h-fit max-w-[calc(100vw-48px)] max-h-[68dvh] rounded-[18px] overflow-hidden opacity-[0.78] border border-white/[0.18] shadow-[0_24px_60px_rgba(0,0,0,0.72)] pointer-events-auto cursor-pointer"
        >
          <img
            src={portraitSrc}
            alt=""
            decoding="async"
            draggable={false}
            className="block w-auto h-auto max-w-[calc(100vw-48px)] max-h-[68dvh] pointer-events-none"
          />
        </div>
      )}

      {/* 3. 3D Theater: Left 46.8% Short (WALLPAPER_PATH) + Right Scrolling Video Reel (VIDEO_PATHS, Widescreen ONLY) */}
      {!isPortrait && (
        <div
          className="fixed inset-0 z-[2] w-screen h-[100dvh] px-[1.5vw] pr-[2vw] grid grid-cols-2 items-center gap-[4vw] pointer-events-none"
          style={{ perspective: '950px', perspectiveOrigin: '50% 50%' }}
        >
          <section
            className="relative w-full h-[96dvh] flex items-center justify-start pl-[7vw] pointer-events-none"
            style={{
              transform: 'rotateY(38deg) translateZ(10px)',
              transformOrigin: 'left center',
              transformStyle: 'preserve-3d',
            }}
          >
            <div
              onClick={() => {
                const item = findOrMakeItem(WALLPAPER_PATH, 'short');
                onOpenShort(item, [item], 0, 'Shorts');
              }}
              className="relative w-[46.8%] h-[92dvh] overflow-hidden pointer-events-auto cursor-pointer"
            >
              <video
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
            </div>
          </section>

          <section
            className="fixed top-[-35dvh] bottom-[-35dvh] right-[2vw] w-[46vw] h-auto z-[2] overflow-hidden pointer-events-none"
            style={{
              transform: 'perspective(950px) rotateY(-38deg)',
              transformOrigin: 'right center',
            }}
          >
            <div className="sv-home-reel-track w-[78%] ml-auto flex flex-col gap-4">
              {reelLoop.map((relPath, idx) => (
                <div
                  key={`${relPath}-${idx}`}
                  className="relative w-full aspect-video bg-transparent overflow-hidden shrink-0"
                >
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
                </div>
              ))}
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
        .sv-home-portrait-bg {
          will-change: transform;
          animation: svHomePortraitBackForth 8s ease-in-out infinite alternate;
        }
      `}</style>
    </div>
  );
};

export default HomepageCachedFeatured;
