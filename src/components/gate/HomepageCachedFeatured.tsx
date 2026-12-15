import React, { useMemo } from 'react';
import type { StageMediaItem } from '../../types';
import { getMediaUrl, getVideoStreamUrl } from '../../utils/imageUrlResolver';
import { isVideoExtension } from '../../utils/mediaTypeDetector';
import { getCachedMediaRecords } from '../../utils/cachedMediaManager';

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

const FALLBACK_SHORT_URL =
  'https://huggingface.co/datasets/SARWARFX/stream-directory/resolve/main/Shorts/Older/INDEX_84.mp4';
const FALLBACK_PORTRAIT_URL =
  'https://huggingface.co/datasets/SARWARFX/stream-directory/resolve/main/Photographs/Favorite/webmedia-serial-33.jpg';

export const HomepageCachedFeatured: React.FC<HomepageCachedFeaturedProps> = ({
  allItems,
  onOpenPhoto,
  onOpenShort,
  isPortrait,
}) => {
  const { marqueePhotos, portraitHero, heroShort, reelClips, photosPlaylist, shortsPlaylist } =
    useMemo(() => {
      const cached = getCachedMediaRecords()
        .map((r) => r?.item)
        .filter((it): it is StageMediaItem => Boolean(it));

      const sourcePool = cached.length > 0 ? [...cached, ...(allItems || [])] : allItems || [];
      const seen = new Set<string>();
      const photos: StageMediaItem[] = [];
      const shorts: StageMediaItem[] = [];
      const clips: StageMediaItem[] = [];

      for (const item of sourcePool) {
        const key = item.path || item.url || item.id || item.name || '';
        if (!key || seen.has(key)) continue;
        seen.add(key);

        const lower = key.toLowerCase();
        const isShort = item.mediaType === 'short' || lower.includes('/shorts/');
        const isClip =
          !isShort &&
          (item.type === 'video' || item.mediaType === 'clip' || isVideoExtension(key));

        if (isShort) shorts.push(item);
        else if (isClip) clips.push(item);
        else photos.push(item);
      }

      const basePhotos = photos.slice(0, 10);
      const favPortrait =
        photos.find((p) => (p.path || p.url || '').includes('webmedia-serial-33')) ||
        basePhotos[0] ||
        null;

      const baseClips = clips.slice(0, 4);
      const loopedClips =
        baseClips.length > 0 ? [...baseClips, ...baseClips, ...baseClips] : [];

      return {
        marqueePhotos: basePhotos.length > 0 ? [...basePhotos, ...basePhotos] : [],
        portraitHero: favPortrait,
        heroShort: shorts[0] || null,
        reelClips: loopedClips,
        photosPlaylist: photos,
        shortsPlaylist: shorts,
      };
    }, [allItems]);

  const heroShortSrc = heroShort
    ? getVideoStreamUrl(heroShort.url || heroShort.path || '')
    : FALLBACK_SHORT_URL;

  const portraitSrc = portraitHero
    ? portraitHero.thumbnail || portraitHero.poster || getMediaUrl(portraitHero.url || portraitHero.path || '')
    : FALLBACK_PORTRAIT_URL;

  return (
    <div className="fixed inset-0 z-[1] pointer-events-none select-none overflow-hidden bg-[#030407]">
      {/* 1. Sliding 9:16 Media Cards Marquee (Widescreen + Portrait) */}
      {marqueePhotos.length > 0 && (
        <div
          className={`fixed inset-0 z-[1] flex items-center overflow-hidden pointer-events-none ${
            isPortrait ? 'opacity-[0.38]' : 'opacity-[0.85]'
          }`}
        >
          <div className="sv-home-track flex items-center gap-[18px] w-max">
            {marqueePhotos.map((item, idx) => {
              const src =
                item.thumbnail || item.poster || getMediaUrl(item.url || item.path || '');
              return (
                <img
                  key={`${item.id || item.url || idx}-${idx}`}
                  src={src}
                  alt=""
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="h-[64dvh] aspect-[9/16] w-auto max-w-none object-cover block bg-[#080b12]"
                />
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Portrait Hero Card (Portrait ONLY) */}
      {isPortrait && (
        <div
          onClick={() => {
            if (portraitHero) onOpenPhoto(portraitHero, photosPlaylist, 0);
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

      {/* 3. 3D Theater: Left 46.8% Short + Right Scrolling Video Reel (Widescreen ONLY) */}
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
                if (heroShort) onOpenShort(heroShort, shortsPlaylist, 0, 'Cached');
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
              {reelClips.map((clip, idx) => {
                const clipSrc = getVideoStreamUrl(clip.url || clip.path || '');
                return (
                  <div
                    key={`${clip.id || clip.url || idx}-${idx}`}
                    className="relative w-full aspect-video bg-black overflow-hidden shrink-0"
                  >
                    <video
                      src={clipSrc}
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
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Top & Bottom Scrims so PillarBarGate navigation remains crisp */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[130px] z-[8] pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(3,4,7,0.88) 0%, rgba(3,4,7,0.45) 60%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed bottom-0 left-0 right-0 h-[90px] z-[8] pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(3,4,7,0.92) 0%, rgba(3,4,7,0.45) 65%, transparent 100%)',
        }}
      />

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
