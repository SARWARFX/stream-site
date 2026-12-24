import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { useBackButton } from './utils/backButtonManager';
import { useMediaData } from './useMediaData';
import { organizeVaultFeed } from './utils/vaultFeedOrganizer';
const CyberVideoPlayer = lazy(() => import('./components/CyberVideoPlayer'));
const MediaModal = lazy(() => import('./components/MediaModal'));
const FullAlbumViewModal = lazy(() => import('./components/FullAlbumViewModal'));
import { getActiveAccent, applyAccentToDom } from './utils/themeAccentManager';
import { PlayerErrorBoundary } from './components/PlayerErrorBoundary';
import { addCachedMediaItem } from './utils/cachedMediaManager';
import { NetworkStatusDialog } from './components/common/NetworkStatusDialog';
import { BatteryStatusDialog } from './components/common/BatteryStatusDialog';
import { PillarBarGate } from './components/gate/PillarBarGate';
import type { StageMediaItem, SortOrder } from './types';
import { isVideoExtension } from './utils/mediaTypeDetector';
import { trackActivityEvent } from './utils/usageTelemetry';
import { initKeepAwake } from './utils/keepAwakeManager';
import { addRecentMediaItem } from './utils/recentHistoryManager';
import { getGateAuthHeaders, setGateToken } from './utils/gateAuth';
import {
  parseUrlState,
  syncUrlState,
  findMatchingMediaItem,
  searchCatalogRecursively,
  getMediaPageUrl,
  updateBrowserUrl,
} from './utils/urlRouter';
import { isPhotoExtension } from './utils/mediaTypeDetector';

function buildMediaUrl(item: StageMediaItem, albumContext?: string): string {
  if (typeof window === 'undefined') return '/';
  const isPhoto = item.type === 'image' || isPhotoExtension(item.path || item.url || item.name || '');
  const isShort =
    item.mediaType === 'short' ||
    item.path?.toLowerCase().includes('short') ||
    item.url?.toLowerCase().includes('short') ||
    (typeof albumContext === 'string' && albumContext.toLowerCase().includes('short'));

  const fallbackTab = isPhoto ? 'photographs' : isShort ? 'shorts' : 'clips';
  return getMediaPageUrl(item, fallbackTab);
}

function buildAlbumUrl(albumNameOrSlug: string): string {
  if (typeof window === 'undefined') return '/';
  const clean = albumNameOrSlug.toLowerCase();
  if (clean.includes('bandhobiz') || clean.includes('bandhobi')) return '/bandhobiz';
  if (clean.includes('short')) return '/shorts';
  if (clean.includes('clip') || clean.includes('video')) return '/clips';
  if (clean.includes('photo') || clean.includes('image')) return '/photographs';
  return '/';
}

function App() {
  const { data, isLoading, isDynamicReady } = useMediaData();

  const [sortOrder] = useState<SortOrder>(() => {
    const { sortQuery } = parseUrlState();
    return (sortQuery === 'oldest' || sortQuery === 'name-asc') ? sortQuery : 'newest';
  });

  // Modal / Player States - STRICTLY PRESERVED
  const [theaterState, setTheaterState] = useState<{
    isOpen: boolean;
    item: StageMediaItem | null;
    playlist: StageMediaItem[];
    albumContext?: string;
  }>({
    isOpen: false,
    item: null,
    playlist: [],
  });

  const [shortsState, setShortsState] = useState<{
    isOpen: boolean;
    shorts: StageMediaItem[];
    initialIndex: number;
    activeIndex?: number;
  }>({
    isOpen: false,
    shorts: [],
    initialIndex: 0,
    activeIndex: 0,
  });

  const [lightboxState, setLightboxState] = useState<{
    isOpen: boolean;
    item: StageMediaItem | null;
    items: StageMediaItem[];
    initialIndex: number;
    albumContext?: string;
  }>({
    isOpen: false,
    item: null,
    items: [],
    initialIndex: 0,
  });

  // Dedicated "View All" Album View State for deep linking compatibility
  const [viewAllState, setViewAllState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    items: StageMediaItem[];
    variant?: 'standard' | 'shorts' | 'photo';
    hasMultipleTypes?: boolean;
    typeCounts?: {
      photos: number;
      clips: number;
      shorts: number;
    };
  }>({
    isOpen: false,
    title: '',
    items: [],
  });

  // Active modal history depth tracker for smart browser back navigation
  const historyDepthRef = useRef<number>(0);
  const isPopStateRef = useRef<boolean>(false);

  const pushModalState = useCallback((viewName: string, targetUrl?: string) => {
    historyDepthRef.current++;
    const stateObj = { modalOpen: true, view: viewName };
    if (targetUrl) {
      window.history.pushState(stateObj, '', targetUrl);
    } else {
      window.history.pushState(stateObj, '');
    }
  }, []);

  const handleCloseModal = useCallback((type?: 'theater' | 'lightbox' | 'shorts' | 'viewAll', fromPopState = false) => {
    // 0. Hard order: immediately silence and pause any unmuted video/audio on the page before unmounting
    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => {
        if (!media.muted) {
          try {
            media.muted = true;
            media.pause();
            media.removeAttribute('src');
            media.load();
          } catch {}
        }
      });
    }
    // 1. Immediately reset all modal states to completely unmount players
    setTheaterState({ isOpen: false, item: null, playlist: [] });
    setShortsState({ isOpen: false, shorts: [], initialIndex: 0 });
    setLightboxState({ isOpen: false, item: null, items: [], initialIndex: 0 });
    setViewAllState({ isOpen: false, title: '', items: [] });
    historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);

    // 2. If triggered by browser popstate (phone hardware back button), the browser
    // has ALREADY reverted window.location to the exact tab / subfolder URL.
    // Overriding the URL on popstate would incorrectly clobber the user's active tab.
    if (!fromPopState) {
      if (typeof window !== 'undefined' && window.history.length > 1 && historyDepthRef.current > 0) {
        window.history.back();
      } else {
        const targetUrl =
          type === 'shorts' ? '/shorts'
          : type === 'lightbox' ? '/photographs'
          : type === 'theater' ? '/clips'
          : '/';
        updateBrowserUrl(targetUrl, true);
      }
    }
  }, []);

  // Web Theme Accent Initialization
  useEffect(() => {
    applyAccentToDom(getActiveAccent());
  }, []);

  // Listen for programmatic close modal events (e.g. from dock navigation)
  useEffect(() => {
    const handleCloseAll = () => {
      handleCloseModal();
    };
    window.addEventListener('streamvault_close_modal', handleCloseAll);
    return () => {
      window.removeEventListener('streamvault_close_modal', handleCloseAll);
    };
  }, [handleCloseModal]);

  // Global fallback back handler for active modals
  useBackButton(
    useCallback(() => {
      handleCloseModal(undefined, true);
      return true;
    }, [handleCloseModal]),
    theaterState.isOpen || shortsState.isOpen || lightboxState.isOpen || viewAllState.isOpen
  );

  // Organize raw catalog data into structured discovery feed
  const rawFeed = useMemo(() => organizeVaultFeed(data, sortOrder), [data, sortOrder]);

  // Initialize wake lock manager
  useEffect(() => {
    initKeepAwake();
  }, []);

  // Global Z shortcut: instant session-only sign-out to lock screen from any page or player
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let isLoggingOut = false;

    const onGlobalKeyDown = async (e: KeyboardEvent) => {
      if (isLoggingOut || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key !== 'z' && e.key !== 'Z') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      isLoggingOut = true;

      // Immediately silence/pause any active media and exit fullscreen
      document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => {
        try {
          media.muted = true;
          media.pause();
          media.removeAttribute('src');
          media.load();
        } catch {}
      });
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }

      handleCloseModal(undefined, true);

      try {
        await fetch('/_gate/logout?scope=local', {
          method: 'POST',
          headers: getGateAuthHeaders(),
        });
      } catch {
        // Ignore network errors
      }
      setGateToken('');
      window.location.href = '/';
    };

    window.addEventListener('keydown', onGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', onGlobalKeyDown, true);
  }, [handleCloseModal]);

  // Pause all active video/audio playback (including Video Player & Shorts Player) when tab is switched or minimized
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => {
          try {
            if (!media.paused) media.pause();
          } catch {}
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Universal Media Player / Lightbox Dispatcher with strict mutual exclusivity
  const openMediaItem = useCallback(
    (
      item: StageMediaItem,
      playlistContext?: StageMediaItem[],
      preferredAlbum?: string,
      pushHistory = true,
      indexHint?: number
    ) => {
      trackActivityEvent(1);
      addCachedMediaItem(item);
      const isExplicitImage = Boolean(
        item.type === 'image' ||
        item.mediaType === 'photo' ||
        item.url?.startsWith('data:image/')
      );

      const isShort = !isExplicitImage && Boolean(
        item.mediaType === 'short' ||
        item.category?.toLowerCase().includes('short') ||
        item.category?.toLowerCase().includes('reel') ||
        item.url?.toLowerCase().includes('/shorts/') ||
        item.id?.toLowerCase().includes('shorts')
      );

      const isVid =
        !isExplicitImage &&
        !isShort &&
        (item.type === 'video' ||
         item.mediaType === 'clip' ||
         isVideoExtension(item.url || item.id || item.path));

      if (isShort) {
        const fullShortsList =
          (playlistContext && playlistContext.length > 1
            ? playlistContext
            : rawFeed.shorts.length > 0
            ? rawFeed.shorts
            : playlistContext && playlistContext.length > 0
            ? playlistContext
            : [item]).filter(Boolean);

        // Find exact index within the folder's shorts array:
        let clickedIndex = -1;
        if (indexHint !== undefined && indexHint >= 0 && indexHint < fullShortsList.length) {
          const candidate = fullShortsList[indexHint];
          if (
            candidate &&
            (candidate.id === item.id ||
              candidate.name === item.name ||
              candidate.url === item.url ||
              candidate.path === item.path)
          ) {
            clickedIndex = indexHint;
          }
        }

        if (clickedIndex === -1) {
          clickedIndex = fullShortsList.findIndex(
            (s) =>
              s &&
              ((item.id && (s.id || s.name) === item.id) ||
                (item.id && s.id === item.id) ||
                (item.name && (s.name || s.id) === item.name) ||
                (item.url && s.url === item.url) ||
                (item.path && s.path === item.path))
          );
        }

        if (clickedIndex === -1) {
          const itemQuery = item.title || item.name || item.id || '';
          const matchResult = findMatchingMediaItem(fullShortsList, itemQuery);
          if (matchResult) {
            clickedIndex = matchResult.index;
          }
        }

        const targetIndex = clickedIndex >= 0 && clickedIndex < fullShortsList.length ? clickedIndex : 0;
        const targetItem = fullShortsList[targetIndex] || item;
        const albumTarget = preferredAlbum || targetItem.category || targetItem.parentAlbum || 'Shorts';
        const targetUrl = buildMediaUrl(targetItem, albumTarget);
        if (pushHistory) {
          pushModalState('shorts', targetUrl);
        }

        // STRICT MUTUAL EXCLUSIVITY: Opening short -> set activeVideo = null, isVideoOpen = false, clear lightbox & viewAll
        setTheaterState({ isOpen: false, item: null, playlist: [] });
        setLightboxState({ isOpen: false, item: null, items: [], initialIndex: 0 });
        setViewAllState({ isOpen: false, title: '', items: [] });
        setShortsState({
          isOpen: true,
          shorts: fullShortsList,
          initialIndex: targetIndex,
          activeIndex: targetIndex,
        });
        addRecentMediaItem(targetItem);
        return;
      }

      if (isVid) {
        const albumTarget = preferredAlbum || item.category || item.parentAlbum || playlistContext?.[0]?.category;
        const targetUrl = buildMediaUrl(item, albumTarget);
        if (pushHistory) {
          pushModalState('theater', targetUrl);
        }

        // STRICT MUTUAL EXCLUSIVITY: Opening video -> set activeShort = null, isShortsOpen = false, clear lightbox & viewAll
        setShortsState({ isOpen: false, shorts: [], initialIndex: 0 });
        setLightboxState({ isOpen: false, item: null, items: [], initialIndex: 0 });
        setViewAllState({ isOpen: false, title: '', items: [] });
        setTheaterState({
          isOpen: true,
          item,
          playlist: playlistContext || [item],
          albumContext: albumTarget,
        });
        addRecentMediaItem(item);
        return;
      }

      // Photographic / Image asset: Opening photo -> clear both active video and short states
      const photoPlaylist =
        playlistContext && playlistContext.length > 0
          ? playlistContext
          : [item];

      const photoIdx = photoPlaylist.findIndex(
        (p) => p.id === item.id || p.url === item.url
      );

      const targetIndex = photoIdx !== -1 ? photoIdx : 0;
      const targetItem = photoPlaylist[targetIndex] || item;
      const albumTarget = preferredAlbum || targetItem.category || targetItem.parentAlbum;
      const targetUrl = buildMediaUrl(targetItem, albumTarget);

      if (pushHistory) {
        pushModalState('lightbox', targetUrl);
      }

      // STRICT MUTUAL EXCLUSIVITY: Opening photo -> clear both active video and short states
      setTheaterState({ isOpen: false, item: null, playlist: [] });
      setShortsState({ isOpen: false, shorts: [], initialIndex: 0 });
      setViewAllState({ isOpen: false, title: '', items: [] });
      setLightboxState({
        isOpen: true,
        item: targetItem,
        items: photoPlaylist,
        initialIndex: targetIndex,
        albumContext: albumTarget,
      });
      addRecentMediaItem(targetItem);
    },
    [rawFeed.shorts, pushModalState]
  );

  const handleSelectItem = useCallback(
    (item: StageMediaItem, playlistContext?: StageMediaItem[], preferredAlbum?: string) => {
      openMediaItem(item, playlistContext, preferredAlbum, true);
    },
    [openMediaItem]
  );

  const handleOpenPhoto = useCallback(
    (photo: StageMediaItem, playlist: StageMediaItem[], _index: number) => {
      openMediaItem(photo, playlist, photo.category || photo.parentAlbum, true);
    },
    [openMediaItem]
  );

  const handleOpenVideo = useCallback(
    (video: StageMediaItem, playlist: StageMediaItem[]) => {
      openMediaItem(video, playlist, video.category || video.parentAlbum, true);
    },
    [openMediaItem]
  );

  const handleOpenShort = useCallback(
    (short: StageMediaItem, shorts: StageMediaItem[], index: number, folderName?: string) => {
      const albumTarget = folderName || short.category || short.parentAlbum || 'Shorts';
      openMediaItem(short, shorts, albumTarget, true, index);
    },
    [openMediaItem]
  );

  // Dedicated "View All" Album Navigator (for deep link routing)
  const handleOpenViewAll = useCallback(
    (
      albumTitle: string,
      albumItems: StageMediaItem[],
      variant: 'standard' | 'shorts' | 'photo' = 'standard',
      subtitle?: string,
      hasMultipleTypes?: boolean,
      typeCounts?: { photos: number; clips: number; shorts: number },
      pushHistory = true
    ) => {
      const targetUrl = buildAlbumUrl(albumTitle);
      if (pushHistory) {
        pushModalState('viewAll', targetUrl);
      }
      // STRICT MUTUAL EXCLUSIVITY: Explicitly reset all player states when opening album view
      setTheaterState({ isOpen: false, item: null, playlist: [] });
      setShortsState({ isOpen: false, shorts: [], initialIndex: 0 });
      setLightboxState({ isOpen: false, item: null, items: [], initialIndex: 0 });
      setViewAllState({
        isOpen: true,
        title: albumTitle,
        subtitle,
        items: albumItems,
        variant,
        hasMultipleTypes,
        typeCounts,
      });
    },
    [pushModalState]
  );

  // Intercept hardware/browser Back & Forward buttons across the entire website
  useEffect(() => {
    const handlePopState = () => {
      isPopStateRef.current = true;
      if (historyDepthRef.current > 0) {
        historyDepthRef.current--;
      }

      const { albumQuery, mediaQuery } = parseUrlState();

      // 1. If mediaQuery is present, open or switch to that media item directly
      if (mediaQuery) {
        const resolved = searchCatalogRecursively(
          rawFeed.albums,
          rawFeed.allMediaPool,
          rawFeed.shorts,
          albumQuery,
          mediaQuery
        );
        if (resolved && resolved.matchedItem) {
          openMediaItem(resolved.matchedItem, resolved.playlist, resolved.preferredAlbum, false, resolved.targetIndex);
          return;
        }
      }

      // 2. Unmount media players
      setTheaterState({ isOpen: false, item: null, playlist: [] });
      setShortsState({ isOpen: false, shorts: [], initialIndex: 0 });
      setLightboxState({ isOpen: false, item: null, items: [], initialIndex: 0 });

      // 3. Close album view when neither media nor album param is present
      setViewAllState({ isOpen: false, title: '', items: [] });
      historyDepthRef.current = 0;
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [rawFeed, openMediaItem, handleOpenViewAll]);

  // Deep Link Synchronizer: Always land cleanly on Pillar Gate category tabs
  const hasInitializedUrlRef = useRef(false);

  useEffect(() => {
    if (isLoading || !data || !rawFeed || rawFeed.allMediaPool.length === 0 || !isDynamicReady) return;
    if (hasInitializedUrlRef.current) return;
    hasInitializedUrlRef.current = true;
    setViewAllState({ isOpen: false, title: '', items: [] });
  }, [isLoading, isDynamicReady, data, rawFeed]);

  // URL state synchronizer: Keeps browser URL bar aligned with open modals
  useEffect(() => {
    if (!hasInitializedUrlRef.current) return;
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }

    if (theaterState.isOpen && theaterState.item) {
      syncUrlState({
        album: theaterState.albumContext || theaterState.item.category || theaterState.item.parentAlbum,
        mediaItem: theaterState.item,
        sort: sortOrder,
        replace: true,
      });
    } else if (lightboxState.isOpen && lightboxState.item) {
      syncUrlState({
        album: lightboxState.albumContext || lightboxState.item.category || lightboxState.item.parentAlbum,
        mediaItem: lightboxState.item,
        sort: sortOrder,
        replace: true,
      });
    } else if (shortsState.isOpen && shortsState.shorts[shortsState.initialIndex]) {
      syncUrlState({
        album: 'shorts',
        mediaItem: shortsState.shorts[shortsState.initialIndex],
        sort: sortOrder,
        replace: true,
      });
    } else if (viewAllState.isOpen && viewAllState.title) {
      syncUrlState({
        album: viewAllState.title,
        mediaItem: null,
        sort: sortOrder,
        replace: true,
      });
    } else {
      // Pillar Gate manages URL state directly
    }
  }, [
    theaterState.isOpen,
    theaterState.item,
    theaterState.albumContext,
    lightboxState.isOpen,
    lightboxState.item,
    lightboxState.albumContext,
    shortsState.isOpen,
    shortsState.initialIndex,
    shortsState.shorts,
    viewAllState.isOpen,
    viewAllState.title,
    sortOrder,
  ]);

  const initialAlbumTarget = useMemo(() => {
    const { albumQuery } = parseUrlState();
    return albumQuery || undefined;
  }, []);

  // Watch for remote session invalidation (e.g. "Sign Out" clicked on another device)
  useEffect(() => {
    let cancelled = false;
    const checkSession = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/_gate/status', {
          cache: 'no-store',
          headers: getGateAuthHeaders(),
        });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return;
        const data = await res.json().catch(() => null);
        if (!cancelled && data && data.authenticated === false) {
          setGateToken('');
          window.location.replace('/');
        }
      } catch {
        // Ignore offline/network errors
      }
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkSession();
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    const intervalId = window.setInterval(checkSession, 15000);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <div
      className="relative w-full min-h-[100dvh] overflow-x-clip select-none text-[#1d1d1f] bg-white"
      style={{ isolation: 'isolate' }}
    >
      <Suspense fallback={null}>
        <PillarBarGate
          items={rawFeed.allMediaPool}
          initialAlbum={initialAlbumTarget}
          isModalOpen={
            theaterState.isOpen ||
            shortsState.isOpen ||
            lightboxState.isOpen ||
            viewAllState.isOpen
          }
          onOpenPhoto={handleOpenPhoto}
          onOpenVideo={handleOpenVideo}
          onOpenShort={handleOpenShort}
        />
      </Suspense>

      {/* 3. Single Global Video Player (Clips) - Completely unmounted when closed */}
      {theaterState.isOpen && theaterState.item && (
        <PlayerErrorBoundary onClose={() => handleCloseModal('theater')} fallbackTitle="Video Player Error">
          <Suspense fallback={null}>
            <CyberVideoPlayer
              isOpen={theaterState.isOpen}
              onClose={() => handleCloseModal('theater')}
              item={theaterState.item}
              mediaType="clips"
              playlist={theaterState.playlist}
              allFolders={rawFeed.videoVaultFolders}
              photoPool={rawFeed.allMediaPool.filter(
                (i) => i.type === 'image' || isPhotoExtension(i.path || i.url || i.name || '')
              )}
              shortsPool={rawFeed.shorts}
              onSelectItem={(item) => {
                setTheaterState((prev) => ({ ...prev, item }));
                addRecentMediaItem(item);
                addCachedMediaItem(item);
              }}
              onSelectFolder={(folder) => {
                if (folder.items.length > 0) {
                  const firstItem = folder.items[0];
                  openMediaItem(firstItem, folder.items, folder.name, true);
                }
              }}
            />
          </Suspense>
        </PlayerErrorBoundary>
      )}

      {/* 4. Shorts routed through the single unified CyberVideoPlayer */}
      {shortsState.isOpen && shortsState.shorts[shortsState.initialIndex] && (
        <PlayerErrorBoundary onClose={() => handleCloseModal('shorts')} fallbackTitle="Shorts Player Error">
          <Suspense fallback={null}>
            <CyberVideoPlayer
              isOpen={shortsState.isOpen}
              onClose={() => handleCloseModal('shorts')}
              item={shortsState.shorts[shortsState.initialIndex]}
              mediaType="shorts"
              playlist={shortsState.shorts}
              allFolders={rawFeed.videoVaultFolders}
              photoPool={rawFeed.allMediaPool.filter(
                (i) => i.type === 'image' || isPhotoExtension(i.path || i.url || i.name || '')
              )}
              shortsPool={rawFeed.shorts}
              onSelectItem={(selected) => {
                const idx = shortsState.shorts.findIndex((s) => s.id === selected.id || s.url === selected.url);
                if (idx >= 0) {
                  setShortsState((prev) => ({ ...prev, initialIndex: idx }));
                } else {
                  setShortsState((prev) => ({
                    ...prev,
                    shorts: [selected, ...prev.shorts],
                    initialIndex: 0,
                  }));
                }
                addRecentMediaItem(selected);
                addCachedMediaItem(selected);
              }}
              onSelectFolder={(folder) => {
                if (folder.items.length > 0) {
                  const firstItem = folder.items[0];
                  openMediaItem(firstItem, folder.items, folder.name, true);
                }
              }}
            />
          </Suspense>
        </PlayerErrorBoundary>
      )}

      {/* 5. Single High-Definition Image Lightbox - Completely unmounted when closed */}
      {lightboxState.isOpen && lightboxState.item && (
        <PlayerErrorBoundary onClose={() => handleCloseModal('lightbox')} fallbackTitle="Image Viewer Error">
          <Suspense fallback={null}>
            <MediaModal
              isOpen={lightboxState.isOpen}
              onClose={() => handleCloseModal('lightbox')}
              url={lightboxState.item?.url || null}
              type="image"
              title={lightboxState.item?.title}
              items={lightboxState.items}
              currentIndex={lightboxState.initialIndex}
              allFolders={rawFeed.photoVaultFolders}
              onSelectFolder={(folder) => {
                if (folder.items.length > 0) {
                  const firstItem = folder.items[0];
                  openMediaItem(firstItem, folder.items, folder.name, true);
                }
              }}
              onIndexChange={(idx) => {
                setLightboxState((prev) => {
                  const nextItem = prev.items[idx] || prev.item;
                  if (nextItem) {
                    addRecentMediaItem(nextItem);
                    addCachedMediaItem(nextItem);
                  }
                  return {
                    ...prev,
                    initialIndex: idx,
                    item: nextItem,
                  };
                });
              }}
            />
          </Suspense>
        </PlayerErrorBoundary>
      )}

      {/* 6. FullAlbumViewModal (for backward compatibility / deep links) */}
      {viewAllState.isOpen && (
        <PlayerErrorBoundary onClose={() => handleCloseModal('viewAll')} fallbackTitle="Album View Error">
          <Suspense fallback={null}>
            <FullAlbumViewModal
              isOpen={viewAllState.isOpen}
              title={viewAllState.title}
              subtitle={viewAllState.subtitle}
              items={viewAllState.items}
              variant={viewAllState.variant}
              hasMultipleTypes={viewAllState.hasMultipleTypes}
              typeCounts={viewAllState.typeCounts}
              onClose={() => handleCloseModal('viewAll')}
              onSelectItem={(item, currentList) => handleSelectItem(item, currentList, viewAllState.title)}
            />
          </Suspense>
        </PlayerErrorBoundary>
      )}
      {/* Universal Topmost Floating Notifications (Visible above all media players & modals) */}
      <NetworkStatusDialog />
      <BatteryStatusDialog />
    </div>
  );
}

export default App;
