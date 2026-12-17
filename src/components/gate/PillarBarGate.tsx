import React, { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import type { StageMediaItem } from '../../types';
import { isPhotoExtension, isVideoExtension } from '../../utils/mediaTypeDetector';
import { sortMediaItemsDescending } from '../../utils/albumExtractor';
import { hapticMedium, hapticLight } from '../../utils/hapticsManager';
import { trackActivityEvent } from '../../utils/usageTelemetry';
import {
  parseAppPathname,
  updateBrowserUrl,
  findMediaByShortId,
  getMediaShortId,
  getSubfolderHref,
} from '../../utils/urlRouter';
import { MediaNotFoundDialog } from '../common/MediaNotFoundDialog';
import { BufferedMediaGrid } from './BufferedMediaGrid';
import { LivingMediaCard } from './LivingMediaCard';
import { InitializingArchiveLoader } from './InitializingArchiveLoader';
import { HomepageCachedFeatured } from './HomepageCachedFeatured';
import { PhotographsSlidingFeatured } from './PhotographsSlidingFeatured';
import { VideoClipsCinemaTheater } from './VideoClipsCinemaTheater';
import { CenterTrioShowcase } from './CenterTrioShowcase';
import { AdminControlModal } from './AdminControlModal';
import { getGateToken, subscribeGateAuth } from '../../utils/gateAuth';
import { DeepDiurnalTelemetryView } from '../telemetry/DeepDiurnalTelemetryView';
import { CyberSearchBar } from '../navigation/CyberSearchBar';
import { useNetworkType } from '../common/NetworkStatusDialog';
import { HoloModal } from '../common/HoloModal';
import { searchWebImages } from '../../services/imageSearchService';
import { triggerOpenOfflineModal } from '../../utils/offlineManager';
import {
  getCachedMediaRecords,
  clearCachedMedia,
  type CacheCategory,
} from '../../utils/cachedMediaManager';
import { ClearCacheConfirmDialog } from '../common/ClearCacheConfirmDialog';
import { AddToHomeScreenDialog } from '../common/AddToHomeScreenDialog';
import { isStandalone, subscribeInstallable } from '../../utils/pwaInstallManager';

export interface PillarBarGateProps {
  items: StageMediaItem[];
  onOpenPhoto: (item: StageMediaItem, playlist: StageMediaItem[], index: number) => void;
  onOpenVideo: (item: StageMediaItem, playlist: StageMediaItem[]) => void;
  onOpenShort: (item: StageMediaItem, shorts: StageMediaItem[], index: number, folderName?: string) => void;
  onOpenSearch?: () => void;
  initialAlbum?: string;
  isModalOpen?: boolean;
}

function getFolderSegments(item: StageMediaItem): { root: string; subfolders: string[] } {
  const raw = item.path || item.parentAlbum || item.category || '';
  let clean = raw.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (clean.includes('://')) {
    clean = clean.split('://')[1].split('/').slice(1).join('/');
  }
  const parts = clean.split('/').map((s) => s.trim()).filter(Boolean);
  const hasExt = parts.length > 0 && /\.[a-z0-9]{2,5}$/i.test(parts[parts.length - 1]);
  const dirParts = hasExt ? parts.slice(0, -1) : parts;

  let root = dirParts.length > 0 ? dirParts[0] : '';
  let sub = dirParts.slice(1);

  if (/^(?:bandhobiz|bandhobi|realtube)$/i.test(root) || clean.toLowerCase().startsWith('bandhobiz/') || clean.toLowerCase().startsWith('bandhobi/') || clean.toLowerCase().startsWith('realtube/')) {
    root = 'bandhobiz';
    let subName = sub.length > 0 ? sub[0] : '';
    if (!subName && clean.toLowerCase().includes('/photographs/')) subName = 'Photographs';
    if (!subName && clean.toLowerCase().includes('/shorts/')) subName = 'Shorts';
    if (!subName && clean.toLowerCase().includes('/video clips/')) subName = 'Video Clips';

    if (/image|photo/i.test(subName) || isPhotoExtension(clean)) {
      sub = ['Photographs'];
    } else if (/short/i.test(subName) || item.mediaType === 'short') {
      sub = ['Shorts'];
    } else {
      sub = ['Video Clips'];
    }
    return { root, subfolders: sub };
  }

  if (/^(?:photographs|images|photography)$/i.test(root) || isPhotoExtension(clean)) {
    root = 'Photographs';
    let subName = sub.length > 0 ? sub[0] : '';
    if (/fav/i.test(subName)) subName = 'Favorite';
    else if (/2027/i.test(subName)) subName = '2027';
    else if (/2026/i.test(subName)) subName = '2026';
    else if (/2025/i.test(subName)) subName = '2025';
    else subName = 'Older';
    return { root, subfolders: [subName] };
  }

  if (/^(?:reels\/shorts|shorts|reels)$/i.test(root) || item.mediaType === 'short' || clean.toLowerCase().includes('/shorts/')) {
    root = 'Shorts';
    let subName = sub.length > 0 ? sub[0] : '';
    if (/2027/i.test(subName)) subName = '2027';
    else subName = 'Older';
    return { root, subfolders: [subName] };
  }

  root = 'Video Clips';
  let subName = sub.length > 0 ? sub[0] : '';
  if (/fav/i.test(subName)) subName = 'Favorite';
  else if (/2027/i.test(subName)) subName = '2027';
  else if (/2026/i.test(subName)) subName = '2026';
  else subName = 'Older';

  return { root, subfolders: [subName] };
}

const HOMEPAGE_CACHED_SUBFOLDERS = ['Photographs', 'Shorts', 'Video Clips'];
const PHOTO_SUBFOLDERS = ['Favorite', '2027', '2026', '2025', 'Older'];
const SHORTS_SUBFOLDERS = ['2027', 'Older'];
const CLIPS_SUBFOLDERS = ['Favorite', '2027', '2026', 'Older'];
const BANDHOBI_SUBFOLDERS = ['Photographs', 'Video Clips', 'Shorts'];



// Selected photo filenames to showcase under bandhobiz -> Featured in user's exact order
export const BANDHOBI_FEATURED_PHOTO_FILENAMES: string[] = [
  'FAV_webmedia-serial-254.jpeg',
  'FAV_Farhana2.png',
  'FAV_Farhana.jpg',
  'FAV_f26140392.jpg',
  'FAV_Eva 2025 (6).jpg',
  'FAV_Eva8.jpg',
  'FAV_Eva6.jpg',
  'FAV_Eva5.jpg',
  'FAV_Eva4.jpg',
  'FAV_Asha5.jpg',
  'FAV_Asha2.jpg',
  'FAV_Anamika7.jpg',
  'FAV_Anamika4.jpg',
  'FAV_Drthrinaislam.jpg',
];

export const PillarBarGate: React.FC<PillarBarGateProps> = ({
  items,
  onOpenPhoto,
  onOpenVideo,
  onOpenShort,
  initialAlbum: _initialAlbum,
  isModalOpen = false,
}) => {
  const initialRoute = useMemo(() => parseAppPathname(), []);

  // 0: Homepage, 1: Photographs, 2: Shorts, 3: Video Clips, 4: Bandhobi, 5: Stories
  const [tabIndex, setTabIndex] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const parsed = parseAppPathname();
    if (parsed.tab === 'PHOTOGRAPHY') return 1;
    if (parsed.tab === 'SHORTS') return 2;
    if (parsed.tab === 'CLIPS') return 3;
    if (parsed.tab === 'BANDHOBI') return 4;
    return 0; // Default to Homepage
  });

  const [homeSubfolder, setHomeSubfolder] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Featured';
    const parsed = parseAppPathname();
    if (parsed.tab === 'HOME' && parsed.subfolder) return parsed.subfolder;
    return 'Featured';
  });

  const [photosSubfolder, setPhotosSubfolder] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Featured';
    const parsed = parseAppPathname();
    if (parsed.tab === 'PHOTOGRAPHY' && parsed.subfolder) return parsed.subfolder;
    return 'Featured';
  });
  const [shortsSubfolder, setShortsSubfolder] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Featured';
    const parsed = parseAppPathname();
    if (parsed.tab === 'SHORTS') return parsed.subfolder || 'Featured';
    return 'Featured';
  });
  const [clipsSubfolder, setClipsSubfolder] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Featured';
    const parsed = parseAppPathname();
    if (parsed.tab === 'CLIPS' && parsed.subfolder) return parsed.subfolder;
    return 'Featured';
  });
  const [bandhobiSubfolder, setBandhobiSubfolder] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Featured';
    const parsed = parseAppPathname();
    if (parsed.tab === 'BANDHOBI' && parsed.subfolder) return parsed.subfolder;
    return 'Featured';
  });
  const [shuffleTrigger, setShuffleTrigger] = useState<number>(0);

  // Active subfolder for current tab
  const currentSubfolder =
    tabIndex === 0
      ? homeSubfolder
      : tabIndex === 1
      ? photosSubfolder
      : tabIndex === 2
      ? shortsSubfolder
      : tabIndex === 3
      ? clipsSubfolder
      : bandhobiSubfolder;

  // Scroll position preservation per subfolder page (guarantees zero jump-to-top on modal close)
  const pageScrollPositionsRef = useRef<Map<string, number>>(new Map());
  const activeScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [barsHidden, setBarsHidden] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [portraitActiveDots, setPortraitActiveDots] = useState<number[]>([0, 0, 0, 0, 0]);
  const [portraitDotToast, setPortraitDotToast] = useState<string | null>(null);
  const portraitPaneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const portraitSectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const portraitToastTimerRef = useRef<number | null>(null);
  const pagerViewportRef = useRef<HTMLDivElement | null>(null);
  const pagerTrackRef = useRef<HTMLDivElement | null>(null);
  const pagerDragRef = useRef<{ x0: number; y0: number; dx: number; locked: 'h' | 'v' | null } | null>(null);
  const PORTRAIT_TAB_ORDER = useMemo(() => [0, 1, 3, 2, 4], []);
  const portraitPagerIdx = Math.max(0, PORTRAIT_TAB_ORDER.indexOf(tabIndex));
  const [showStoriesModal, setShowStoriesModal] = useState<boolean>(false);
  const [storyNoteText, setStoryNoteText] = useState<string>(() => {
    try {
      return window.localStorage.getItem('sv_story_note_text') || '';
    } catch {
      return '';
    }
  });
  const lastScrollTopRef = useRef<number>(0);
  const isRestoringScrollRef = useRef<boolean>(false);

  // Real-time cached media records
  const [cacheUpdateTrigger, setCacheUpdateTrigger] = useState<number>(0);

  useEffect(() => {
    const handleUpdate = () => {
      setCacheUpdateTrigger((prev) => prev + 1);
    };
    window.addEventListener('cached-media-updated', handleUpdate);
    return () => window.removeEventListener('cached-media-updated', handleUpdate);
  }, []);

  const { cachedPhotos, cachedShorts, cachedClips } = useMemo(() => {
    const records = getCachedMediaRecords();
    const p: StageMediaItem[] = [];
    const s: StageMediaItem[] = [];
    const c: StageMediaItem[] = [];

    records.forEach((r) => {
      if (!r || !r.item) return;
      const item = r.item;
      const isShort =
        item.mediaType === 'short' ||
        (item.path || item.url || '').toLowerCase().includes('/shorts/');
      const isVid =
        !isShort &&
        (item.type === 'video' ||
          item.mediaType === 'clip' ||
          isVideoExtension(item.path || item.url || item.name || ''));

      if (isShort) s.push(item);
      else if (isVid) c.push(item);
      else p.push(item);
    });

    return { cachedPhotos: p, cachedShorts: s, cachedClips: c };
  }, [cacheUpdateTrigger]);

  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  const handleExecuteClearCache = useCallback(
    async (deleteAll: boolean) => {
      if (deleteAll) {
        await clearCachedMedia('All');
      } else {
        const cat: CacheCategory =
          homeSubfolder === 'Photographs'
            ? 'Photographs'
            : homeSubfolder === 'Shorts'
            ? 'Shorts'
            : homeSubfolder === 'Video Clips'
            ? 'Video Clips'
            : 'All';
        await clearCachedMedia(cat);
      }
    },
    [homeSubfolder]
  );


  // Screen orientation detection for portrait layout
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Selected day for in-page portrait telemetry (0 = Today, 1 = Yesterday, etc.)
  const [portraitSelectedDay, setPortraitSelectedDay] = useState<number>(0);

  const [showTelemetry, setShowTelemetry] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return parseAppPathname().tab === 'TELEMETRY';
  });
  const [telemetryInitialDay, setTelemetryInitialDay] = useState<number | null>(null);
  const previousRouteRef = useRef<string>('/');

  const handleOpenTelemetryWithDay = useCallback((dayIdx: number) => {
    if (typeof window !== 'undefined') {
      previousRouteRef.current = window.location.pathname;
    }
    setTelemetryInitialDay(dayIdx);
    setShowTelemetry(true);
    updateBrowserUrl('/telemetry');
  }, []);

  const handleOpenTelemetry = useCallback(() => {
    if (typeof window !== 'undefined') {
      previousRouteRef.current = window.location.pathname;
    }
    setTelemetryInitialDay(null);
    setShowTelemetry(true);
    updateBrowserUrl('/telemetry');
  }, []);

  const handleCloseTelemetry = useCallback(() => {
    setShowTelemetry(false);
    setTelemetryInitialDay(null);
    updateBrowserUrl(previousRouteRef.current || '/');
  }, []);

  const [notFoundInfo, setNotFoundInfo] = useState<{
    isOpen: boolean;
    path: string;
    tab?: 'SHORTS' | 'CLIPS' | 'PHOTOGRAPHY' | 'BANDHOBI' | 'STORIES' | 'TRAILER' | 'HOME' | 'TELEMETRY';
  }>({ isOpen: false, path: '' });

  const [showShortcutsNotification, setShowShortcutsNotification] = useState<boolean>(false);
  const [showAdminControl, setShowAdminControl] = useState<boolean>(false);
  const [isGateAdmin, setIsGateAdmin] = useState<boolean>(() => Boolean(getGateToken()));

  useEffect(() => {
    return subscribeGateAuth(() => {
      const authed = Boolean(getGateToken());
      setIsGateAdmin(authed);
      if (!authed) {
        setTabIndex((prev) => {
          if (prev === 4) {
            updateBrowserUrl('/', true);
            return 0;
          }
          return prev;
        });
      }
    });
  }, []);
  const networkType = useNetworkType();
  const [isInstallDialogOpen, setIsInstallDialogOpen] = useState(false);
  const [appStandalone, setAppStandalone] = useState(() => isStandalone());

  useEffect(() => {
    setAppStandalone(isStandalone());
    const unsub = subscribeInstallable(() => {
      setAppStandalone(isStandalone());
    });
    return unsub;
  }, []);

  const [searchState, setSearchState] = useState<{
    isActive: boolean;
    query: string;
    isLoading: boolean;
    results: StageMediaItem[];
  }>({
    isActive: false,
    query: '',
    isLoading: false,
    results: [],
  });

  const canAutoHideBars = !isPortrait && (searchState.isActive || currentSubfolder !== 'Featured');

  const updateBarsVisibilityForScroll = useCallback(
    (top: number) => {
      if (!canAutoHideBars) {
        setBarsHidden(false);
        setShowBackToTop(false);
        lastScrollTopRef.current = top;
        return;
      }
      setShowBackToTop(top > 80);
      if (isRestoringScrollRef.current) {
        lastScrollTopRef.current = top;
        return;
      }
      const delta = top - lastScrollTopRef.current;
      if (top <= 24) {
        setBarsHidden(false);
      } else if (delta > 12 && top > 60) {
        setBarsHidden(true);
      } else if (delta < -10) {
        setBarsHidden(false);
      }
      lastScrollTopRef.current = top;
    },
    [canAutoHideBars]
  );

  // Auto-hide top tab container & bottom page container on widescreen/tablet after 3.5s idle; reveal on mouse/touch
  useEffect(() => {
    if (isPortrait) return;
    if (searchState.isActive || isModalOpen) {
      setBarsHidden(false);
      return;
    }
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const armTimer = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setBarsHidden(true), 3500);
    };
    const wake = () => {
      setBarsHidden(false);
      armTimer();
    };
    armTimer();
    window.addEventListener('mousemove', wake, { passive: true });
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('touchstart', wake, { passive: true });
    window.addEventListener('mousedown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('touchstart', wake);
      window.removeEventListener('mousedown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [isPortrait, searchState.isActive, isModalOpen, tabIndex, currentSubfolder]);

  const handleContainerScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    const pageId = `${tabIndex}-${currentSubfolder}`;
    pageScrollPositionsRef.current.set(pageId, top);
    updateBarsVisibilityForScroll(top);
  }, [tabIndex, currentSubfolder, updateBarsVisibilityForScroll]);

  const handleSearchScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    updateBarsVisibilityForScroll(e.currentTarget.scrollTop);
  }, [updateBarsVisibilityForScroll]);

  // Reset bar visibility & listen to window scroll on media pages so Mobile Chrome collapses its address bar
  useEffect(() => {
    setBarsHidden(false);
    const pageId = `${tabIndex}-${currentSubfolder}`;
    const saved = pageScrollPositionsRef.current.get(pageId) || 0;
    lastScrollTopRef.current = saved;
    if (!canAutoHideBars && typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
  }, [tabIndex, currentSubfolder, searchState.isActive, canAutoHideBars]);

  useEffect(() => {
    if (!canAutoHideBars || isModalOpen || typeof window === 'undefined') return;
    const onWindowScroll = () => {
      const top = window.scrollY || document.documentElement.scrollTop || 0;
      if (!searchState.isActive) {
        const pageId = `${tabIndex}-${currentSubfolder}`;
        pageScrollPositionsRef.current.set(pageId, top);
      }
      updateBarsVisibilityForScroll(top);
    };
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    return () => window.removeEventListener('scroll', onWindowScroll);
  }, [canAutoHideBars, isModalOpen, searchState.isActive, tabIndex, currentSubfolder, updateBarsVisibilityForScroll]);

  // Restore exact scroll position when returning from modal or switching pages
  useLayoutEffect(() => {
    const pageId = `${tabIndex}-${currentSubfolder}`;
    const savedTop = pageScrollPositionsRef.current.get(pageId) || 0;
    if (canAutoHideBars && typeof window !== 'undefined') {
      if (savedTop > 0) {
        isRestoringScrollRef.current = true;
        window.scrollTo(0, savedTop);
        lastScrollTopRef.current = savedTop;
        requestAnimationFrame(() => {
          isRestoringScrollRef.current = false;
        });
      } else {
        window.scrollTo(0, 0);
        lastScrollTopRef.current = 0;
      }
      return;
    }
    const container = activeScrollContainerRef.current;
    if (!container) return;
    if (savedTop > 0) {
      isRestoringScrollRef.current = true;
      container.scrollTop = savedTop;
      lastScrollTopRef.current = savedTop;
      requestAnimationFrame(() => {
        isRestoringScrollRef.current = false;
      });
    }
  }, [tabIndex, currentSubfolder, isModalOpen, canAutoHideBars]);

  const handleWebImageSearch = useCallback(async (query: string) => {
    const q = query.trim();
    if (!q) return;

    setSearchState({
      isActive: true,
      query: q,
      isLoading: true,
      results: [],
    });

    try {
      const items = await searchWebImages(q);
      setSearchState((prev) => ({
        ...prev,
        isLoading: false,
        results: items,
      }));
    } catch {
      setSearchState((prev) => ({
        ...prev,
        isLoading: false,
        results: [],
      }));
    }
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchState({
      isActive: false,
      query: '',
      isLoading: false,
      results: [],
    });
  }, []);

  const switchTab = useCallback((targetIndex: number) => {
    handleClearSearch();

    if (targetIndex === 0) {
      if (tabIndex === 0 && homeSubfolder === 'Featured') return;
      setTabIndex(0);
      setHomeSubfolder('Featured');
      setShuffleTrigger((prev) => prev + 1);
      if (typeof window !== 'undefined') {
        updateBrowserUrl('/');
      }
      return;
    }

    if (targetIndex === tabIndex) {
      if (currentSubfolder === 'Featured') return;

      // Clicked active tab while in a subfolder: Switch back to Featured
      if (tabIndex === 0) setHomeSubfolder('Featured');
      else if (tabIndex === 1) setPhotosSubfolder('Featured');
      else if (tabIndex === 2) setShortsSubfolder('Featured');
      else if (tabIndex === 3) setClipsSubfolder('Featured');
      else if (tabIndex === 4) setBandhobiSubfolder('Featured');
      setShuffleTrigger((prev) => prev + 1);

      if (typeof window !== 'undefined') {
        let route = '/shorts';
        if (tabIndex === 0) route = '/';
        else if (tabIndex === 1) route = '/photographs';
        else if (tabIndex === 2) route = '/shorts';
        else if (tabIndex === 3) route = '/clips';
        else if (tabIndex === 4) route = '/bandhobiz';
        else if (tabIndex === 5) route = '/stories';
        updateBrowserUrl(route);
      }
      return;
    }

    setTabIndex(targetIndex);
    if (targetIndex === 0) setHomeSubfolder('Featured');
    else if (targetIndex === 1) setPhotosSubfolder('Featured');
    else if (targetIndex === 2) setShortsSubfolder('Featured');
    else if (targetIndex === 3) setClipsSubfolder('Featured');
    else if (targetIndex === 4) setBandhobiSubfolder('Featured');
    setShuffleTrigger((prev) => prev + 1);

    if (typeof window !== 'undefined') {
      let route = '/shorts';
      if (targetIndex === 0) route = '/';
      else if (targetIndex === 1) route = '/photographs';
      else if (targetIndex === 2) route = '/shorts';
      else if (targetIndex === 3) route = '/clips';
      else if (targetIndex === 4) route = '/bandhobiz';
      else if (targetIndex === 5) route = '/stories';
      updateBrowserUrl(route);
    }
  }, [tabIndex, currentSubfolder, homeSubfolder, handleClearSearch]);

  // Navigate directly to Homepage at '/' (triggered via website logo)
  const goToHome = useCallback(() => {
    handleClearSearch();
    if (tabIndex === 0 && homeSubfolder === 'Featured') return;

    setTabIndex(0);
    setHomeSubfolder('Featured');
    setShuffleTrigger((prev) => prev + 1);

    if (typeof window !== 'undefined') {
      updateBrowserUrl('/');
    }
  }, [tabIndex, homeSubfolder, handleClearSearch]);

  // Synchronize state when browser Back / Forward (popstate) is clicked
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const launchMatchedItemRef = useRef<(item: StageMediaItem) => void>(() => {});

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseAppPathname();
      if (parsed.isNotFound) {
        setNotFoundInfo({ isOpen: true, path: window.location.pathname });
        return;
      }
      if (parsed.tab === 'TELEMETRY') {
        setShowTelemetry(true);
        return;
      }
      setShowTelemetry(false);

      if (parsed.shortId && itemsRef.current && itemsRef.current.length > 0) {
        const matched = findMediaByShortId(itemsRef.current, parsed.shortId);
        if (matched) {
          launchMatchedItemRef.current(matched.item);
          return;
        }
      }

      setShuffleTrigger((prev) => prev + 1);

      if (parsed.tab === 'PHOTOGRAPHY') {
        const sub = parsed.subfolder || 'Featured';
        setPhotosSubfolder(sub);
        setTabIndex(1);
      } else if (parsed.tab === 'SHORTS') {
        const sub = parsed.subfolder || 'Featured';
        setShortsSubfolder(sub);
        setTabIndex(2);
      } else if (parsed.tab === 'CLIPS') {
        const sub = parsed.subfolder || 'Featured';
        setClipsSubfolder(sub);
        setTabIndex(3);
      } else if (parsed.tab === 'BANDHOBI') {
        const sub = parsed.subfolder || 'Featured';
        setBandhobiSubfolder(sub);
        setTabIndex(4);
      } else {
        // Root / or /cached lands on Homepage
        setTabIndex(0);
        setHomeSubfolder(parsed.subfolder || 'Featured');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Catalog indexation by directory
  const rootMap = useMemo(() => {
    const map = new Map<string, any>();
    const getOrCreate = (name: string) => {
      if (!map.has(name)) {
        map.set(name, {
          name,
          fullPath: name,
          subfolders: new Map(),
          files: [],
        });
      }
      return map.get(name)!;
    };

    for (const item of items) {
      const { root, subfolders } = getFolderSegments(item);
      const rootNode = getOrCreate(root);
      if (subfolders.length === 0) {
        rootNode.files.push(item);
      } else {
        const subName = subfolders[0];
        if (!rootNode.subfolders.has(subName)) {
          rootNode.subfolders.set(subName, {
            name: subName,
            fullPath: `${root}/${subName}`,
            subfolders: new Map(),
            files: [],
          });
        }
        rootNode.subfolders.get(subName)!.files.push(item);
      }
    }

    // Ensure all subfolders strictly display latest media first (newest first)
    for (const rootNode of map.values()) {
      rootNode.files = sortMediaItemsDescending(rootNode.files);
      for (const subNode of rootNode.subfolders.values()) {
        subNode.files = sortMediaItemsDescending(subNode.files);
      }
    }

    return map;
  }, [items]);

  const allPhotosFiles = useMemo(() => {
    const node = rootMap.get('Photographs');
    if (!node) return [];
    const seen = new Set<string>();
    const list: StageMediaItem[] = [];
    for (const f of node.files) {
      const k = f.id || f.url || f.path || f.name;
      if (k && !seen.has(k)) { seen.add(k); list.push(f); }
    }
    for (const sub of node.subfolders.values()) {
      for (const f of sub.files) {
        const k = f.id || f.url || f.path || f.name;
        if (k && !seen.has(k)) { seen.add(k); list.push(f); }
      }
    }
    return sortMediaItemsDescending(list);
  }, [rootMap]);

  const allShortsFiles = useMemo(() => {
    const node = rootMap.get('Shorts');
    if (!node) return [];
    const seen = new Set<string>();
    const list: StageMediaItem[] = [];
    for (const f of node.files) {
      const k = f.id || f.url || f.path || f.name;
      if (k && !seen.has(k)) { seen.add(k); list.push(f); }
    }
    for (const sub of node.subfolders.values()) {
      for (const f of sub.files) {
        const k = f.id || f.url || f.path || f.name;
        if (k && !seen.has(k)) { seen.add(k); list.push(f); }
      }
    }
    return sortMediaItemsDescending(list);
  }, [rootMap]);

  const allClipsFiles = useMemo(() => {
    const node = rootMap.get('Video Clips');
    if (!node) return [];
    const seen = new Set<string>();
    const list: StageMediaItem[] = [];
    for (const f of node.files) {
      const k = f.id || f.url || f.path || f.name;
      if (k && !seen.has(k)) { seen.add(k); list.push(f); }
    }
    for (const sub of node.subfolders.values()) {
      for (const f of sub.files) {
        const k = f.id || f.url || f.path || f.name;
        if (k && !seen.has(k)) { seen.add(k); list.push(f); }
      }
    }
    return sortMediaItemsDescending(list);
  }, [rootMap]);

  const activeBandhobiList: StageMediaItem[] = useMemo(() => {
    const photosNode = rootMap.get('bandhobiz')?.subfolders.get('Photographs') || rootMap.get('Bandhobi')?.subfolders.get('Photographs');
    // Strictly isolate to bandhobiz/Photographs photos only - NEVER accept files outside this directory
    const allPhotos = (photosNode ? photosNode.files : []).filter((item: StageMediaItem) => {
      const p = (item.path || '').toLowerCase();
      return p.startsWith('bandhobiz/photographs/') || p.startsWith('bandhobi/photographs/');
    });

    // Build lookup map ONLY from bandhobiz/Photographs photos
    const itemMap = new Map<string, StageMediaItem>();
    const registerItem = (item: StageMediaItem) => {
      const sid = getMediaShortId(item);
      if (sid) itemMap.set(sid.toLowerCase(), item);
      const name = (item.name || '').toLowerCase();
      if (name) itemMap.set(name, item);
      const pathPart = (item.path || '').split('/').pop()?.toLowerCase();
      if (pathPart) itemMap.set(pathPart, item);
    };

    for (const item of allPhotos) registerItem(item);

    const selected: StageMediaItem[] = [];
    for (const fname of BANDHOBI_FEATURED_PHOTO_FILENAMES) {
      const cleanName = fname.replace(/^fav[_\s-]+/i, '').toLowerCase();
      const favName = `fav_${cleanName}`;
      const match =
        itemMap.get(fname.toLowerCase()) ||
        itemMap.get(favName) ||
        itemMap.get(cleanName);
      if (match && !selected.some((s) => s.id === match.id || s.path === match.path)) {
        selected.push(match);
      }
    }

    // Automatic discovery: STRICTLY within allPhotos (bandhobiz/Photographs only)
    for (const item of allPhotos) {
      const baseName = (item.name || (item.path ? item.path.split('/').pop() : '') || '').toLowerCase();
      if (baseName.startsWith('fav_') || baseName.startsWith('fav-') || item.path?.toLowerCase().includes('/favorite/')) {
        if (!selected.some((s) => s.id === item.id || s.path === item.path)) {
          selected.push(item);
        }
      }
    }

    return selected.length > 0 ? selected : allPhotos.slice(0, 13);
  }, [rootMap]);

  // Full folder playlist launcher for deep links and popstate navigation
  const launchMatchedItem = useCallback(
    (item: StageMediaItem) => {
      const { root, subfolders } = getFolderSegments(item);
      const isPhoto =
        item.type === 'image' || isPhotoExtension(item.path || item.url || item.name || '');
      const isShort =
        item.mediaType === 'short' ||
        item.path?.toLowerCase().includes('short') ||
        item.url?.toLowerCase().includes('short');

      const findIdx = (list: StageMediaItem[]) => {
        return list.findIndex(
          (x) =>
            (x.id && item.id && x.id === item.id) ||
            (x.name && item.name && x.name === item.name) ||
            (x.path && item.path && x.path === item.path) ||
            (x.url && item.url && x.url === item.url)
        );
      };

      const withItem = (list: StageMediaItem[]) => {
        if (findIdx(list) >= 0) return list;
        return [item, ...list];
      };

      if (root === 'bandhobiz' || root === 'Bandhobi') {
        setTabIndex(4);
        const subName = subfolders[0] || (isPhoto ? 'Photographs' : isShort ? 'Shorts' : 'Video Clips');
        setBandhobiSubfolder(subName);

        if (subName === 'Photographs' || isPhoto) {
          const node = rootMap.get('bandhobiz')?.subfolders.get('Photographs') || rootMap.get('Bandhobi')?.subfolders.get('Photographs');
          const rawFiles =
            node && node.files.length > 0
              ? sortMediaItemsDescending<StageMediaItem>(node.files)
              : activeBandhobiList;
          const playlist = withItem(rawFiles);
          const idx = findIdx(playlist);
          onOpenPhoto(item, playlist, idx >= 0 ? idx : 0);
        } else if (subName === 'Shorts' || isShort) {
          const node = rootMap.get('bandhobiz')?.subfolders.get('Shorts') || rootMap.get('Bandhobi')?.subfolders.get('Shorts');
          const rawFiles =
            node && node.files.length > 0
              ? sortMediaItemsDescending<StageMediaItem>(node.files)
              : activeBandhobiList;
          const playlist = withItem(rawFiles);
          const idx = findIdx(playlist);
          onOpenShort(item, playlist, idx >= 0 ? idx : 0, 'bandhobiz');
        } else {
          const node = rootMap.get('bandhobiz')?.subfolders.get('Video Clips') || rootMap.get('Bandhobi')?.subfolders.get('Video Clips');
          const rawFiles =
            node && node.files.length > 0
              ? sortMediaItemsDescending<StageMediaItem>(node.files)
              : activeBandhobiList;
          const playlist = withItem(rawFiles);
          onOpenVideo(item, playlist);
        }
        return;
      }

      if (root === 'Photographs' || isPhoto) {
        setTabIndex(1);
        const subName = subfolders[0] || 'Featured';
        setPhotosSubfolder(subName);

        const node = rootMap.get('Photographs')?.subfolders.get(subName);
        const rawFiles =
          node && node.files.length > 0
            ? sortMediaItemsDescending<StageMediaItem>(node.files)
            : allPhotosFiles;
        const playlist = withItem(rawFiles);
        const idx = findIdx(playlist);
        onOpenPhoto(item, playlist, idx >= 0 ? idx : 0);
        return;
      }

      if (root === 'Shorts' || isShort) {
        setTabIndex(2);
        const subName = subfolders[0] || 'Featured';
        setShortsSubfolder(subName);

        const node = rootMap.get('Shorts')?.subfolders.get(subName);
        const rawFiles =
          node && node.files.length > 0
            ? sortMediaItemsDescending<StageMediaItem>(node.files)
            : allShortsFiles;
        const playlist = withItem(rawFiles);
        const idx = findIdx(playlist);
        onOpenShort(item, playlist, idx >= 0 ? idx : 0, 'Shorts');
        return;
      }

      // Root === 'Video Clips' or fallback
      setTabIndex(3);
      const subName = subfolders[0] || 'Featured';
      setClipsSubfolder(subName);

      const node = rootMap.get('Video Clips')?.subfolders.get(subName);
      const rawFiles =
        node && node.files.length > 0
          ? sortMediaItemsDescending<StageMediaItem>(node.files)
          : allClipsFiles;
      const playlist = withItem(rawFiles);
      onOpenVideo(item, playlist);
    },
    [rootMap, allPhotosFiles, allShortsFiles, allClipsFiles, activeBandhobiList, onOpenPhoto, onOpenShort, onOpenVideo]
  );

  launchMatchedItemRef.current = launchMatchedItem;

  // Deep Link Synchronizer on load
  const hasAutoLaunchedRef = useRef(false);
  useEffect(() => {
    if (hasAutoLaunchedRef.current || !items || items.length === 0) return;

    if (initialRoute.shortId) {
      hasAutoLaunchedRef.current = true;
      const matched = findMediaByShortId(items, initialRoute.shortId);
      if (matched) {
        launchMatchedItem(matched.item);
      } else {
        setNotFoundInfo({ isOpen: true, path: window.location.pathname, tab: initialRoute.tab });
      }
      return;
    }

    const parsed = parseAppPathname();
    if (parsed.isNotFound) {
      setNotFoundInfo({ isOpen: true, path: '/' + parsed.rawPath, tab: parsed.tab });
    }
  }, [items, initialRoute, launchMatchedItem]);

  const currentSubfolderList =
    tabIndex === 0
      ? HOMEPAGE_CACHED_SUBFOLDERS
      : tabIndex === 1
      ? PHOTO_SUBFOLDERS
      : tabIndex === 2
      ? SHORTS_SUBFOLDERS
      : tabIndex === 3
      ? CLIPS_SUBFOLDERS
      : tabIndex === 4
      ? BANDHOBI_SUBFOLDERS
      : [];

  const handleSelectSubfolder = useCallback(
    (sub: string) => {
      if (sub === currentSubfolder) return;

      if (sub === 'ALL' || sub === 'Featured') {
        setShuffleTrigger((prev) => prev + 1);
      }

      if (tabIndex === 0) {
        setHomeSubfolder(sub);
        if (typeof window !== 'undefined') updateBrowserUrl(getSubfolderHref(0, sub));
      } else if (tabIndex === 1) {
        setPhotosSubfolder(sub);
        if (typeof window !== 'undefined') updateBrowserUrl(getSubfolderHref(1, sub));
      } else if (tabIndex === 2) {
        setShortsSubfolder(sub);
        if (typeof window !== 'undefined') updateBrowserUrl(getSubfolderHref(2, sub));
      } else if (tabIndex === 3) {
        setClipsSubfolder(sub);
        if (typeof window !== 'undefined') updateBrowserUrl(getSubfolderHref(3, sub));
      } else if (tabIndex === 4) {
        setBandhobiSubfolder(sub);
        if (typeof window !== 'undefined') updateBrowserUrl(getSubfolderHref(4, sub));
      }
    },
    [tabIndex, currentSubfolder]
  );

  // Global keyboard shortcuts (when no modal/player/input is active)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isModalOpen || showTelemetry || showAdminControl || isClearConfirmOpen || isInstallDialogOpen || notFoundInfo.isOpen) return;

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

      const key = e.key.toLowerCase();

      if (showShortcutsNotification) {
        if (key === 'escape' || key === 'k') {
          e.preventDefault();
          setShowShortcutsNotification(false);
        }
        return;
      }

      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const cycle = [0, 1, 3, 2, 4];
        const curPos = cycle.indexOf(tabIndex);
        const nextTab = cycle[curPos === -1 ? 0 : (curPos + 1) % cycle.length];
        switchTab(nextTab);
        return;
      }

      if (e.key === 'Shift') {
        e.preventDefault();
        if (currentSubfolderList.length > 1) {
          const curIdx = currentSubfolderList.indexOf(currentSubfolder);
          const nextIdx = curIdx === -1 ? 0 : (curIdx + 1) % currentSubfolderList.length;
          handleSelectSubfolder(currentSubfolderList[nextIdx]);
        }
        return;
      }

      if (e.key === '+') {
        e.preventDefault();
        setIsInstallDialogOpen(true);
        return;
      }

      if (e.shiftKey) return;

      const tabKeyMap: Record<string, number> = {
        p: 1, // Photographs
        s: 2, // Shorts
        v: 3, // Video Clips
        b: 4, // bandhobiz
      };

      if (key === 'h') {
        e.preventDefault();
        goToHome();
      } else if (key === 'c') {
        e.preventDefault();
        setIsClearConfirmOpen(true);
      } else if (key === 'g') {
        e.preventDefault();
        handleOpenTelemetryWithDay(0);
      } else if (key === 'u') {
        e.preventDefault();
        setShowAdminControl(true);
      } else if (key === 'k') {
        e.preventDefault();
        setShowShortcutsNotification(true);
      } else if (key in tabKeyMap) {
        e.preventDefault();
        switchTab(tabKeyMap[key]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isModalOpen,
    showTelemetry,
    showAdminControl,
    isGateAdmin,
    tabIndex,
    isClearConfirmOpen,
    isInstallDialogOpen,
    notFoundInfo.isOpen,
    showShortcutsNotification,
    goToHome,
    switchTab,
    handleOpenTelemetryWithDay,
    handleCloseTelemetry,
    currentSubfolderList,
    currentSubfolder,
    handleSelectSubfolder,
  ]);

  type PSection = { id: string; label: string; aspect: '9/16' | '16/9'; kind: 'photo' | 'short' | 'clip'; items: StageMediaItem[] };
  const portraitAllPanes = useMemo(() => {
    if (!isPortrait) return [] as PSection[][];
    const getSubNode = (hubKey: string, subKey: string) => {
      const rootNode = rootMap.get(hubKey);
      if (!rootNode) return undefined;
      if (rootNode.subfolders.has(subKey)) return rootNode.subfolders.get(subKey);
      const subLower = subKey.toLowerCase();
      for (const [k, v] of rootNode.subfolders.entries()) {
        if (k.toLowerCase() === subLower) return v;
      }
      return undefined;
    };

    const buildSectionsForTab = (tIdx: number): PSection[] => {
      const out: PSection[] = [];
      if (tIdx === 0) {
        if (cachedPhotos.length > 0) out.push({ id: 'c-photos', label: 'Cached Photos', aspect: '9/16', kind: 'photo', items: cachedPhotos });
        if (cachedShorts.length > 0) out.push({ id: 'c-shorts', label: 'Cached Shorts', aspect: '9/16', kind: 'short', items: cachedShorts });
        if (cachedClips.length > 0) out.push({ id: 'c-clips', label: 'Cached Clips', aspect: '16/9', kind: 'clip', items: cachedClips });
        return out;
      }
      if (tIdx === 1) {
        PHOTO_SUBFOLDERS.forEach((s) => {
          const node = getSubNode('Photographs', s);
          if (node && node.files.length > 0) out.push({ id: `p-${s}`, label: s, aspect: '9/16', kind: 'photo', items: node.files });
        });
        if (out.length === 0 && allPhotosFiles.length > 0) out.push({ id: 'p-all', label: 'All', aspect: '9/16', kind: 'photo', items: allPhotosFiles });
        return out;
      }
      if (tIdx === 2) {
        SHORTS_SUBFOLDERS.forEach((s) => {
          const node = getSubNode('Shorts', s);
          if (node && node.files.length > 0) out.push({ id: `s-${s}`, label: s, aspect: '9/16', kind: 'short', items: node.files });
        });
        if (out.length === 0 && allShortsFiles.length > 0) out.push({ id: 's-all', label: 'All', aspect: '9/16', kind: 'short', items: allShortsFiles });
        return out;
      }
      if (tIdx === 3) {
        CLIPS_SUBFOLDERS.forEach((s) => {
          const node = getSubNode('Video Clips', s);
          if (node && node.files.length > 0) out.push({ id: `v-${s}`, label: s, aspect: '16/9', kind: 'clip', items: node.files });
        });
        if (out.length === 0 && allClipsFiles.length > 0) out.push({ id: 'v-all', label: 'All', aspect: '16/9', kind: 'clip', items: allClipsFiles });
        return out;
      }
      BANDHOBI_SUBFOLDERS.forEach((s) => {
        const node = getSubNode('bandhobiz', s) || getSubNode('Bandhobi', s);
        if (node && node.files.length > 0) {
          out.push({
            id: `b-${s}`,
            label: s,
            aspect: s === 'Video Clips' ? '16/9' : '9/16',
            kind: s === 'Video Clips' ? 'clip' : s === 'Shorts' ? 'short' : 'photo',
            items: node.files,
          });
        }
      });
      return out;
    };

    return PORTRAIT_TAB_ORDER.map((tIdx) => buildSectionsForTab(tIdx));
  }, [isPortrait, PORTRAIT_TAB_ORDER, rootMap, cachedPhotos, cachedShorts, cachedClips, allPhotosFiles, allShortsFiles, allClipsFiles]);

  const portraitSections = portraitAllPanes[portraitPagerIdx] || [];

  const handlePortraitDotClick = useCallback((sIdx: number, label: string) => {
    hapticLight();
    setPortraitActiveDots((prev) => {
      const next = [...prev];
      next[portraitPagerIdx] = sIdx;
      return next;
    });
    const pane = portraitPaneRefs.current[portraitPagerIdx];
    const el = portraitSectionRefs.current[`${portraitPagerIdx}-${sIdx}`];
    if (pane && el) {
      pane.scrollTo({ top: Math.max(0, el.offsetTop - 76), behavior: 'smooth' });
    }
    setPortraitDotToast(label);
    if (portraitToastTimerRef.current) clearTimeout(portraitToastTimerRef.current);
    portraitToastTimerRef.current = window.setTimeout(() => setPortraitDotToast(null), 1000);
  }, [portraitPagerIdx]);

  const renderViewContent = useCallback(
    (viewTab: number, viewSub: string) => {
      if (viewTab === 0) {
        if (viewSub === 'Featured') {
          const allCached = [...cachedPhotos, ...cachedShorts, ...cachedClips];
          if (allCached.length === 0) return null;
          return (
            <div className="w-full h-full flex items-center justify-start overflow-hidden">
              <PhotographsSlidingFeatured
                photos={allCached}
                onOpenPhoto={(item: StageMediaItem) => {
                  const sIdx = cachedShorts.indexOf(item);
                  if (sIdx !== -1) { onOpenShort(item, cachedShorts, sIdx, 'Cached'); return; }
                  const cIdx = cachedClips.indexOf(item);
                  if (cIdx !== -1) { onOpenVideo(item, cachedClips); return; }
                  const pIdx = cachedPhotos.indexOf(item);
                  onOpenPhoto(item, cachedPhotos, pIdx !== -1 ? pIdx : 0);
                }}
                randomSeed={shuffleTrigger}
              />
            </div>
          );
        }

        // Homepage Cached Subfolder Pages: Photographs, Shorts, Video Clips
        let cachedItems: StageMediaItem[] = [];
        let aspectRatio: '3/4' | '9/16' | '16/9' = '3/4';

        if (viewSub === 'Photographs') {
          cachedItems = cachedPhotos;
          aspectRatio = '9/16';
        } else if (viewSub === 'Shorts') {
          cachedItems = cachedShorts;
          aspectRatio = '9/16';
        } else if (viewSub === 'Video Clips') {
          cachedItems = cachedClips;
          aspectRatio = '16/9';
        }

        if (cachedItems.length === 0) {
          return (
            <div className="w-full flex-1 flex flex-col items-center justify-center py-24 select-none">
              <span
                className="font-firjar text-[#64748b] text-xs font-mono tracking-widest uppercase"
                style={{ fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
              >
                // NO CACHED {viewSub.toUpperCase()}
              </span>
              <span className="text-[#475569] text-[11px] mt-2 font-mono tracking-wider">
                MEDIA CACHES AUTOMATICALLY FOR 7 DAYS AS YOU BROWSE
              </span>
            </div>
          );
        }

        return (
          <BufferedMediaGrid
            key={`cached-${viewSub}`}
            pageKey={`cached-${viewSub}`}
            itemsList={cachedItems}
            aspectRatio={aspectRatio}
            onOpenItem={(item: StageMediaItem, list: StageMediaItem[], idx: number) => {
              if (viewSub === 'Photographs') onOpenPhoto(item, list, idx);
              else if (viewSub === 'Shorts') onOpenShort(item, list, idx, 'Cached');
              else onOpenVideo(item, list);
            }}
            hapticMedium={hapticMedium}
            trackActivityEvent={trackActivityEvent}
          />
        );
      }

      if (viewTab === 1 && viewSub === 'Featured') {
        return (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <CenterTrioShowcase
              items={allPhotosFiles}
              kind="photo"
              onOpenItem={(item: StageMediaItem, playlist: StageMediaItem[], idx: number) =>
                onOpenPhoto(item, playlist, idx)
              }
              randomSeed={shuffleTrigger}
            />
          </div>
        );
      }

      if (viewTab === 2 && viewSub === 'Featured') {
        return (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <CenterTrioShowcase
              items={allShortsFiles}
              kind="short"
              randomSeed={shuffleTrigger}
              onOpenItem={(item: StageMediaItem, playlist: StageMediaItem[], idx: number) =>
                onOpenShort(item, playlist, idx, 'Shorts')
              }
            />
          </div>
        );
      }

      if (viewTab === 3 && viewSub === 'Featured') {
        return (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <VideoClipsCinemaTheater
              clips={allClipsFiles}
              onOpenVideo={(item: StageMediaItem, playlist: StageMediaItem[]) => onOpenVideo(item, playlist)}
              randomSeed={shuffleTrigger}
              isPortrait={isPortrait}
            />
          </div>
        );
      }

      if (viewTab === 4 && viewSub === 'Featured') {
        return (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <CenterTrioShowcase
              items={activeBandhobiList}
              kind="photo"
              randomSeed={shuffleTrigger}
              onOpenItem={(item: StageMediaItem, playlist: StageMediaItem[], idx: number) =>
                onOpenPhoto(item, playlist, idx)
              }
            />
          </div>
        );
      }

      // Subfolder Media Grids
      let itemsList: StageMediaItem[] = [];
      let aspectRatio: '3/4' | '9/16' | '16/9' = '16/9';

      const getSubNode = (hubKey: string, subKey: string) => {
        const rootNode = rootMap.get(hubKey);
        if (!rootNode) return undefined;
        if (rootNode.subfolders.has(subKey)) return rootNode.subfolders.get(subKey);
        const subLower = subKey.toLowerCase();
        for (const [k, v] of rootNode.subfolders.entries()) {
          if (k.toLowerCase() === subLower) return v;
        }
        return undefined;
      };

      if (viewTab === 1) {
        aspectRatio = '9/16';
        if (viewSub === 'Featured' || viewSub === 'ALL') itemsList = allPhotosFiles;
        else {
          const node = getSubNode('Photographs', viewSub);
          itemsList = node && node.files.length > 0 ? node.files : allPhotosFiles;
        }
      } else if (viewTab === 2) {
        aspectRatio = '9/16';
        if (viewSub === 'Featured') itemsList = allShortsFiles;
        else {
          const node = getSubNode('Shorts', viewSub);
          itemsList = node && node.files.length > 0 ? node.files : allShortsFiles;
        }
      } else if (viewTab === 3) {
        aspectRatio = '16/9';
        if (viewSub === 'Featured' || viewSub === 'ALL') itemsList = allClipsFiles;
        else {
          const node = getSubNode('Video Clips', viewSub);
          itemsList = node && node.files.length > 0 ? node.files : allClipsFiles;
        }
      } else if (viewTab === 4) {
        if (viewSub === 'Photographs') {
          aspectRatio = '9/16';
          const node = getSubNode('bandhobiz', 'Photographs') || getSubNode('Bandhobi', 'Photographs');
          itemsList = node && node.files.length > 0 ? node.files : [];
        } else if (viewSub === 'Shorts') {
          aspectRatio = '9/16';
          const node = getSubNode('bandhobiz', 'Shorts') || getSubNode('Bandhobi', 'Shorts');
          itemsList = node && node.files.length > 0 ? node.files : [];
        } else {
          aspectRatio = '16/9';
          const node = getSubNode('bandhobiz', 'Video Clips') || getSubNode('Bandhobi', 'Video Clips');
          itemsList = node && node.files.length > 0 ? node.files : [];
        }
      }

      return (
        <BufferedMediaGrid
          key={`page-${viewTab}-${viewSub}`}
          pageKey={`page-${viewTab}-${viewSub}`}
          itemsList={itemsList}
          aspectRatio={aspectRatio}
          onOpenItem={(item: StageMediaItem, list: StageMediaItem[], idx: number) => {
            const isPhoto = item.type === 'image' || isPhotoExtension(item.path || item.url || item.name || '');
            const isShort = item.mediaType === 'short' || (item.path || item.url || '').toLowerCase().includes('/shorts/');
            if (viewTab === 1) onOpenPhoto(item, list, idx);
            else if (viewTab === 2) onOpenShort(item, list, idx, 'Shorts');
            else if (viewTab === 3) onOpenVideo(item, list);
            else if (viewTab === 4) {
              if (viewSub === 'Photographs' || isPhoto) onOpenPhoto(item, list, idx);
              else if (viewSub === 'Shorts' || isShort) onOpenShort(item, list, idx, 'Bandhobi');
              else onOpenVideo(item, list);
            }
          }}
          hapticMedium={hapticMedium}
          trackActivityEvent={trackActivityEvent}
        />
      );
    },
    [items, allPhotosFiles, allShortsFiles, allClipsFiles, activeBandhobiList, cachedPhotos, cachedShorts, cachedClips, rootMap, isPortrait, portraitSelectedDay, shuffleTrigger, onOpenPhoto, onOpenShort, onOpenVideo]
  );

  return (
    <div
      className={`w-full flex flex-col bg-transparent relative select-none font-sans text-white ${
        isPortrait || !canAutoHideBars ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      }`}
      style={{
        isolation: 'isolate',
        borderRadius: 0,
        outline: 'none',
        border: 'none',
      }}
    >
      {/* Clean Midnight Obsidian Backdrop (No artificial particle animation) */}

      {/* Global Sliding Background Wallpaper + Conditional 3D Theater / Standing Wallpaper */}
      <HomepageCachedFeatured
        allItems={items}
        onOpenPhoto={onOpenPhoto}
        onOpenShort={(item, playlist, idx, folder) => onOpenShort(item, playlist, idx, folder || 'Cached')}
        onOpenVideo={onOpenVideo}
        isPortrait={isPortrait}
        portraitSelectedDay={portraitSelectedDay}
        setPortraitSelectedDay={setPortraitSelectedDay}
        randomSeed={shuffleTrigger}
        showTheater={!searchState.isActive && currentSubfolder === 'Featured' && tabIndex !== 3}
        isStaticMode={isPortrait || tabIndex === 2 || tabIndex === 3}
        compactSideMode={!isPortrait && (tabIndex === 1 || tabIndex === 2 || tabIndex === 4)}
        theaterZIndex={2}
        isPaused={isModalOpen}
      />

      {/* 404 Route Not Found Dialog (Centered with 20px blur) */}
      <MediaNotFoundDialog
        isOpen={notFoundInfo.isOpen}
        attemptedPath={notFoundInfo.path}
        suggestedTab={notFoundInfo.tab}
        onClose={() => {
          setNotFoundInfo((prev) => ({ ...prev, isOpen: false }));
          goToHome();
        }}
        onNavigateTab={(tab) => {
          setNotFoundInfo((prev) => ({ ...prev, isOpen: false }));
          if (tab === 'PHOTOGRAPHY') switchTab(1);
          else if (tab === 'SHORTS') switchTab(2);
          else if (tab === 'CLIPS') switchTab(3);
          else if (tab === 'BANDHOBI') switchTab(4);
          else {
            goToHome();
          }
        }}
      />

      {/* TOP HEADER: PORTRAIT TOP-LEFT MINIMALIST BAR vs WIDESCREEN CENTERED FLOATING PILL */}
      <header
        className={`fixed top-0 left-0 right-0 z-30 flex items-start pointer-events-none ${
          isPortrait ? 'justify-start bg-transparent' : 'justify-center pt-3.5 sm:pt-5 px-4 sm:px-8 bg-transparent'
        }`}
        style={{ borderRadius: 0, outline: 'none', border: 'none' }}
      >
        <div
          className={`flex flex-col transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-auto ${
            isPortrait
              ? 'w-full items-start gap-2 bg-[#030407]/88 backdrop-blur-md px-3.5 pt-3 pb-2.5'
              : 'items-center gap-2 sm:gap-2.5 max-w-full bg-black/58 backdrop-blur-md px-4 sm:px-6 py-2.5'
          } ${
            barsHidden ? '-translate-y-[130%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
          <div className={`flex items-center max-w-full flex-wrap ${isPortrait ? 'justify-start gap-3.5 w-full' : 'justify-center gap-3 sm:gap-4'}`}>

            {/* Network Status Icon (Left of Search Icon: shown only on Mobile Data or Offline) */}
            {networkType === 'cellular' && (
              <span
                className="shrink-0 flex items-center text-amber-400 select-none"
                title="Connected to Mobile Data (Metered)"
                aria-label="Mobile Data Connection"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="2" y="15" width="3.5" height="6" rx="0.75" />
                  <rect x="7.5" y="11" width="3.5" height="10" rx="0.75" />
                  <rect x="13" y="7" width="3.5" height="14" rx="0.75" />
                  <rect x="18.5" y="3" width="3.5" height="18" rx="0.75" />
                </svg>
              </span>
            )}
            {networkType === 'offline' && (
              <span
                onClick={triggerOpenOfflineModal}
                className="shrink-0 flex items-center text-[#ef4444] cursor-pointer select-none"
                title="No Internet Connection (Click to open network dialog)"
                aria-label="No Internet Connection"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="2" y1="2" x2="22" y2="22" />
                  <path d="M8.5 16.5a5 5 0 0 1 7 0" />
                  <path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
                  <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
                  <path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
                  <path d="M5 13a10 10 0 0 1 5.24-2.76" />
                  <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
                </svg>
              </span>
            )}

            {/* Universal Search Bar in Top-Left Header */}
            <CyberSearchBar
              onSearch={handleWebImageSearch}
              onClear={handleClearSearch}
              isLoading={searchState.isLoading}
            />

            {/* Stories Icon beside Search Bar (Always visible across all tabs) */}
            <button
                type="button"
                onClick={() => {
                  hapticLight();
                  setShowStoriesModal(true);
                }}
                className="shrink-0 flex items-center justify-center p-0 bg-transparent border-0 outline-none transition-colors cursor-pointer select-none text-[#64748b] hover:text-white"
                style={{ borderRadius: 0, outline: 'none', border: 'none' }}
                title="Stories"
                aria-label="Open Stories"
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="13" y2="17" />
                </svg>
              </button>

            {/* Activity Telemetry Graph Icon (Always visible across all tabs — Widescreen & Portrait, unified 7D + 24H HoloModal) */}
            <button
                type="button"
                onClick={() => {
                  hapticLight();
                  handleOpenTelemetry();
                }}
                className={`shrink-0 flex items-center justify-center p-0 bg-transparent border-0 outline-none transition-colors cursor-pointer select-none ${
                  showTelemetry ? 'text-white' : 'text-[#64748b] hover:text-white'
                }`}
                style={{ borderRadius: 0, outline: 'none', border: 'none' }}
                title="Open 7-Day & 24-Hour Telemetry"
                aria-label="Open Telemetry Graphs"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <rect x="3" y="13" width="3" height="8" />
                  <rect x="8.5" y="7" width="3" height="14" />
                  <rect x="14" y="10" width="3" height="11" />
                  <rect x="19.5" y="4" width="3" height="17" />
                </svg>
              </button>

            {/* Upload Icon beside Search Box (Always visible across all tabs) */}
            <button
                type="button"
                onClick={() => {
                  hapticLight();
                  setShowAdminControl(true);
                }}
                className="shrink-0 flex items-center justify-center p-0 bg-transparent border-0 outline-none transition-colors cursor-pointer select-none text-[#64748b] hover:text-[#38bdf8]"
                style={{ borderRadius: 0, outline: 'none', border: 'none' }}
                title="Upload & Sign Out"
                aria-label="Open Upload & Sign Out"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </button>

          </div>

          {/* Major Folders (Pure text, zero lines, zero outlines, zero borders — Home stays hidden from text tabs on portrait) */}
          <nav className={`flex items-center ${isPortrait ? 'justify-start gap-3.5 overflow-x-auto max-w-full scrollbar-none' : 'justify-center gap-4 sm:gap-6 flex-wrap'}`}>
            <a
              href="/photographs"
              onClick={(e) => {
                e.preventDefault();
                if (isPortrait && tabIndex === 1) portraitPaneRefs.current[1]?.scrollTo({ top: 0, behavior: 'smooth' });
                else switchTab(1);
              }}
              className={`text-[14px] sm:text-[15.5px] tracking-wide transition-colors cursor-pointer p-0 bg-transparent no-underline whitespace-nowrap ${
                tabIndex === 1 ? 'text-white font-bold' : 'text-[#64748b] font-medium hover:text-white'
              }`}
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              Photographs
            </a>
            <a
              href="/clips"
              onClick={(e) => {
                e.preventDefault();
                if (isPortrait && tabIndex === 3) portraitPaneRefs.current[2]?.scrollTo({ top: 0, behavior: 'smooth' });
                else switchTab(3);
              }}
              className={`text-[14px] sm:text-[15.5px] tracking-wide transition-colors cursor-pointer p-0 bg-transparent no-underline whitespace-nowrap ${
                tabIndex === 3 ? 'text-white font-bold' : 'text-[#64748b] font-medium hover:text-white'
              }`}
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              Video Clips
            </a>
            <a
              href="/shorts"
              onClick={(e) => {
                e.preventDefault();
                if (isPortrait && tabIndex === 2) portraitPaneRefs.current[3]?.scrollTo({ top: 0, behavior: 'smooth' });
                else switchTab(2);
              }}
              className={`text-[14px] sm:text-[15.5px] tracking-wide transition-colors cursor-pointer p-0 bg-transparent no-underline whitespace-nowrap ${
                tabIndex === 2 ? 'text-white font-bold' : 'text-[#64748b] font-medium hover:text-white'
              }`}
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              Shorts
            </a>
            <a
              href="/bandhobiz"
              onClick={(e) => {
                e.preventDefault();
                if (isPortrait && tabIndex === 4) portraitPaneRefs.current[4]?.scrollTo({ top: 0, behavior: 'smooth' });
                else switchTab(4);
              }}
              className={`text-[14px] sm:text-[15.5px] tracking-wide transition-colors cursor-pointer p-0 bg-transparent no-underline ${
                tabIndex === 4 ? 'text-white font-bold' : 'text-[#64748b] font-medium hover:text-white'
              }`}
              style={{ borderRadius: 0, outline: 'none', border: 'none' }}
            >
              bandhobiz
            </a>
          </nav>
        </div>
      </header>

      {/* MIDDLE PAGE SPACE: FULL-SCREEN DOCUMENT SCROLL ON MEDIA PAGES */}
      <main
        className={`flex-1 relative z-10 scrollbar-none flex flex-col ${
          canAutoHideBars ? '' : 'overflow-hidden'
        }`}
        style={{ borderRadius: 0, outline: 'none', border: 'none' }}
      >
        {searchState.isActive ? (
          <div
            onScroll={handleSearchScroll}
            className="w-full flex flex-col px-6 sm:px-10 pt-[108px] sm:pt-[122px] pb-[64px] sm:pb-[74px]"
          >
            {searchState.isLoading ? (
              /* High-Tech Cybernetic Text-as-Slider Loading */
              <div className="w-full flex-1 flex items-center justify-center py-28 px-4 select-none">
                <InitializingArchiveLoader progress={70} scheme="red" />
              </div>
            ) : searchState.results.length > 0 ? (
              /* Search Results: Buffered Pillar Grid */
              <BufferedMediaGrid
                key={`search-${searchState.query}`}
                pageKey={`search-${searchState.query}`}
                itemsList={searchState.results}
                aspectRatio="9/16"
                onOpenItem={(item, list, idx) => onOpenPhoto(item, list, idx)}
                hapticMedium={hapticMedium}
                trackActivityEvent={trackActivityEvent}
              />
            ) : (
              <div
                className="font-firjar w-full flex-1 flex items-center justify-center py-24 text-white/40 text-xs tracking-widest uppercase font-bold"
                style={{ fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
              >
                // NO MEDIA FOUND
              </div>
            )}
          </div>
        ) : isPortrait ? (
          /* PORTRAIT PRELOADED 5-TAB VIEWPAGER (Instant Zero-Wait Horizontal Swipe) */
          <div
            ref={pagerViewportRef}
            className="w-full h-full overflow-hidden relative"
            style={{ touchAction: 'pan-y' }}
            onTouchStart={(e) => {
              if (isModalOpen) return;
              pagerDragRef.current = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, dx: 0, locked: null };
            }}
            onTouchMove={(e) => {
              const d = pagerDragRef.current;
              const tr = pagerTrackRef.current;
              const vp = pagerViewportRef.current;
              if (!d || !tr || !vp) return;
              const dx = e.touches[0].clientX - d.x0;
              const dy = e.touches[0].clientY - d.y0;
              if (d.locked === null) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                d.locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
                if (d.locked === 'h') tr.style.transition = 'none';
              }
              if (d.locked !== 'h') return;
              d.dx = dx;
              const w = vp.clientWidth || 1;
              let offsetPx = dx;
              if ((portraitPagerIdx === 0 && dx > 0) || (portraitPagerIdx === PORTRAIT_TAB_ORDER.length - 1 && dx < 0)) {
                offsetPx = dx * 0.28;
              }
              const basePct = -portraitPagerIdx * 20;
              const dragPct = (offsetPx / (w * 5)) * 100;
              tr.style.transform = `translate3d(${basePct + dragPct}%, 0, 0)`;
            }}
            onTouchEnd={() => {
              const d = pagerDragRef.current;
              const tr = pagerTrackRef.current;
              const vp = pagerViewportRef.current;
              pagerDragRef.current = null;
              if (!d || d.locked !== 'h' || !tr) return;
              tr.style.transition = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)';
              const threshold = Math.min(75, (vp?.clientWidth || 360) * 0.2);
              let nextIdx = portraitPagerIdx;
              if (d.dx < -threshold && portraitPagerIdx < PORTRAIT_TAB_ORDER.length - 1) nextIdx++;
              else if (d.dx > threshold && portraitPagerIdx > 0) nextIdx--;
              tr.style.transform = `translate3d(${-nextIdx * 20}%, 0, 0)`;
              if (nextIdx !== portraitPagerIdx) {
                hapticLight();
                setBarsHidden(false);
                switchTab(PORTRAIT_TAB_ORDER[nextIdx]);
              }
            }}
          >
            <div
              ref={pagerTrackRef}
              className="flex w-[500%] h-full will-change-transform"
              style={{
                transform: `translate3d(${-portraitPagerIdx * 20}%, 0, 0)`,
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {PORTRAIT_TAB_ORDER.map((tIdx, pIdx) => {
                const secs = portraitAllPanes[pIdx] || [];
                return (
                  <div
                    key={`pane-${tIdx}`}
                    ref={(el) => { portraitPaneRefs.current[pIdx] = el; }}
                    onScroll={(e) => {
                      if (pIdx !== portraitPagerIdx) return;
                      const pane = e.currentTarget;
                      const top = pane.scrollTop;
                      const delta = top - lastScrollTopRef.current;
                      if (top <= 16) setBarsHidden(false);
                      else if (delta > 8 && top > 36) setBarsHidden(true);
                      else if (delta < -8) setBarsHidden(false);
                      lastScrollTopRef.current = top;

                      let cur = 0;
                      secs.forEach((_, sIdx) => {
                        const secEl = portraitSectionRefs.current[`${pIdx}-${sIdx}`];
                        if (secEl && top + 110 >= secEl.offsetTop) cur = sIdx;
                      });
                      setPortraitActiveDots((prev) => {
                        if (prev[pIdx] === cur) return prev;
                        const next = [...prev];
                        next[pIdx] = cur;
                        return next;
                      });
                    }}
                    className="w-[20%] h-full overflow-y-auto overflow-x-hidden scrollbar-none px-1.5 pt-[76px] pb-6"
                  >
                    <div className="w-full min-h-full flex flex-col gap-3">
                      {secs.length === 0 ? (
                        <div className="w-full flex-1 flex items-center justify-center py-20 text-center text-[11px] tracking-[0.2em] uppercase text-[#64748b]">
                          {tIdx === 0 ? '// NO CACHED MEDIA YET' : '// NO MEDIA FOUND'}
                        </div>
                      ) : (
                        secs.map((sec, sIdx) => (
                          <section
                            key={sec.id}
                            ref={(el) => { portraitSectionRefs.current[`${pIdx}-${sIdx}`] = el; }}
                            className="scroll-mt-20 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between px-0.5 text-[9.5px] tracking-[0.16em] uppercase text-[#64748b]">
                              <span>{sec.label}</span>
                              <span>{sec.items.length}</span>
                            </div>
                            <div className={`w-full grid gap-1 ${sec.aspect === '16/9' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                              {sec.items.map((item, idx) => (
                                <LivingMediaCard
                                  key={`${sec.id}-${item.id || item.url || item.name}-${idx}`}
                                  item={item}
                                  aspectRatio={sec.aspect}
                                  delayIdx={idx}
                                  onClick={() => {
                                    hapticMedium();
                                    trackActivityEvent(1);
                                    if (sec.kind === 'photo') onOpenPhoto(item, sec.items, idx);
                                    else if (sec.kind === 'short') onOpenShort(item, sec.items, idx, sec.label);
                                    else onOpenVideo(item, sec.items);
                                  }}
                                />
                              ))}
                            </div>
                          </section>
                        ))
                      )}

                      {/* Portrait Page-End Footer (Bottom Left: + APP, Bottom Middle: Styled Logo, Bottom Right: CLEAR CACHE) */}
                      <footer className="w-full mt-auto pt-6 pb-2 px-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div className="justify-self-start">
                          {tIdx === 0 && !appStandalone && (
                            <button
                              type="button"
                              onClick={() => { hapticLight(); setIsInstallDialogOpen(true); }}
                              className="font-firjar text-[11px] text-[#38bdf8] tracking-widest uppercase font-bold bg-transparent border-0 outline-none p-0 cursor-pointer"
                            >
                              + APP
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (tabIndex === 0) portraitPaneRefs.current[0]?.scrollTo({ top: 0, behavior: 'smooth' });
                            else switchTab(0);
                          }}
                          className="justify-self-center inline-flex items-center gap-2 bg-transparent border-0 outline-none p-0 cursor-pointer"
                        >
                          <span className="w-6 h-[1px] bg-gradient-to-r from-transparent via-[#0071e3]/70 to-[#38bdf8]/70" />
                          <span className="w-1 h-1 bg-[#38bdf8]" />
                          <span className="sarwarfx-logo-text text-[12px] tracking-[0.34em] pl-[0.34em]">SARWARFX</span>
                          <span className="w-1 h-1 bg-[#38bdf8]" />
                          <span className="w-6 h-[1px] bg-gradient-to-l from-transparent via-[#0071e3]/70 to-[#38bdf8]/70" />
                        </button>
                        <div className="justify-self-end">
                          {tIdx === 0 && (cachedPhotos.length > 0 || cachedShorts.length > 0 || cachedClips.length > 0) && (
                            <button
                              type="button"
                              onClick={() => { hapticMedium(); setIsClearConfirmOpen(true); }}
                              className="font-firjar text-[11px] text-[#ef4444] tracking-widest uppercase font-bold bg-transparent border-0 outline-none p-0 cursor-pointer"
                            >
                              CLEAR CACHE
                            </button>
                          )}
                        </div>
                      </footer>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Instant Switch Container (Widescreen) */
          <div
            ref={activeScrollContainerRef}
            onScroll={handleContainerScroll}
            key={`view-${tabIndex}-${currentSubfolder}-w`}
            className={`w-full flex flex-col px-6 sm:px-10 ${
              canAutoHideBars
                ? 'pt-[108px] sm:pt-[122px] pb-[64px] sm:pb-[74px]'
                : 'h-full overflow-y-auto overflow-x-hidden scrollbar-none py-4'
            }`}
            style={{ borderRadius: 0, outline: 'none', border: 'none' }}
          >
            {renderViewContent(tabIndex, currentSubfolder)}
          </div>
        )}
      </main>

      {/* PORTRAIT LEFT-MIDDLE VERTICAL DOT CONTROL BOX + 1S SECTION TOAST */}
      {isPortrait && !searchState.isActive && portraitSections.length > 1 && (
        <>
          <div className="fixed left-0 top-1/2 -translate-y-1/2 z-30 bg-black/70 backdrop-blur-md px-1.5 py-2.5 flex flex-col items-center gap-2.5">
            {portraitSections.map((sec, idx) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handlePortraitDotClick(idx, sec.label)}
                title={sec.label}
                aria-label={`Jump to ${sec.label}`}
                className={`w-2 h-2 rounded-full border-0 p-0 cursor-pointer transition-all duration-200 ${
                  idx === (portraitActiveDots[portraitPagerIdx] || 0)
                    ? 'bg-[#38bdf8] scale-[1.35] shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                    : 'bg-slate-400/40 hover:bg-slate-200'
                }`}
              />
            ))}
          </div>
          {portraitDotToast && (
            <div className="fixed left-8 top-1/2 -translate-y-1/2 z-30 bg-black/80 backdrop-blur-md text-[#38bdf8] text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 pointer-events-none">
              {portraitDotToast}
            </div>
          )}
        </>
      )}

      {/* WIDESCREEN BOTTOM NAVIGATION BAR (Hidden on Portrait) */}
      {!isPortrait && (
      <footer
        className="fixed bottom-0 left-0 right-0 z-30 px-4 sm:px-8 pb-3 sm:pb-4 flex items-end justify-center bg-transparent pointer-events-none"
        style={{ borderRadius: 0, outline: 'none', border: 'none' }}
      >
        <div
          className={`flex items-center justify-center gap-4 sm:gap-5 max-w-[94vw] sm:max-w-[75vw] bg-black/58 backdrop-blur-md px-4 sm:px-5 py-2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-auto ${
            barsHidden ? 'translate-y-[130%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
        >
        <div className="flex items-center gap-4 sm:gap-5 overflow-x-auto scrollbar-none">
          {searchState.isActive ? (
            <button
              onClick={handleClearSearch}
              className="font-firjar text-[13px] sm:text-[14px] tracking-wider text-[#38bdf8] hover:text-white font-bold cursor-pointer p-0 bg-transparent border-0 outline-none flex items-center gap-2 transition-colors uppercase"
              style={{ borderRadius: 0, fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
            >
              <span>✕</span>
              <span>CLEAR SEARCH</span>
            </button>
          ) : (
            currentSubfolderList.map((sub) => {
              const isActive = currentSubfolder === sub;
              const href = getSubfolderHref(tabIndex, sub);
              return (
                <a
                  key={sub}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelectSubfolder(sub);
                  }}
                  className={`text-[13px] sm:text-[14px] tracking-wide transition-colors cursor-pointer whitespace-nowrap p-0 bg-transparent no-underline ${
                    isActive ? 'text-white font-bold' : 'text-[#64748b] font-medium hover:text-white'
                  }`}
                  style={{ borderRadius: 0, outline: 'none', border: 'none' }}
                >
                  {sub}
                </a>
              );
            })
          )}
        </div>

        {/* Bottom Right Corner: Controls (INSTALL APP + CLEAR CACHE) */}
        <div className="flex items-center shrink-0 ml-auto pl-4">
          {!appStandalone && tabIndex === 0 && !searchState.isActive && (
            <button
              onClick={() => {
                hapticLight();
                setIsInstallDialogOpen(true);
              }}
              className="font-firjar text-[13px] sm:text-[14px] text-[#38bdf8] hover:text-white tracking-wider uppercase font-bold cursor-pointer transition-colors bg-transparent border-0 outline-none p-0 whitespace-nowrap select-none flex items-center gap-1 mr-4"
              style={{ borderRadius: 0, outline: 'none', border: 'none', fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
              title="Add Streaming Site to Home Screen"
            >
              <span className="text-[#38bdf8] text-xs font-black">+</span>
              <span>APP</span>
            </button>
          )}

          {/* BACK HOME on other tabs/pages (with BACK TO TOP beside it when scrolled), or CLEAR CACHE on Homepage */}
          {tabIndex !== 0 ? (
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  hapticMedium();
                  goToHome();
                }}
                className="font-firjar text-[13px] sm:text-[14px] text-[#38bdf8] hover:text-white tracking-wider uppercase font-bold cursor-pointer transition-colors bg-transparent border-0 outline-none p-0 whitespace-nowrap select-none"
                style={{ borderRadius: 0, outline: 'none', border: 'none', fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
                title="Return to Homepage"
              >
                BACK HOME
              </button>
              {canAutoHideBars && showBackToTop && (
                <button
                  onClick={() => {
                    hapticLight();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="font-firjar text-[13px] sm:text-[14px] text-[#38bdf8] hover:text-white tracking-wider uppercase font-bold cursor-pointer transition-colors bg-transparent border-0 outline-none p-0 whitespace-nowrap select-none"
                  style={{ borderRadius: 0, outline: 'none', border: 'none', fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
                  title="Scroll Back to Top"
                >
                  BACK TO TOP
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-4">
              {canAutoHideBars && showBackToTop && (
                <button
                  onClick={() => {
                    hapticLight();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="font-firjar text-[13px] sm:text-[14px] text-[#38bdf8] hover:text-white tracking-wider uppercase font-bold cursor-pointer transition-colors bg-transparent border-0 outline-none p-0 whitespace-nowrap select-none"
                  style={{ borderRadius: 0, outline: 'none', border: 'none', fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
                  title="Scroll Back to Top"
                >
                  BACK TO TOP
                </button>
              )}
              {(cachedPhotos.length > 0 || cachedShorts.length > 0 || cachedClips.length > 0) &&
                !searchState.isActive && (
                  <button
                    onClick={() => {
                      hapticMedium();
                      setIsClearConfirmOpen(true);
                    }}
                    className="font-firjar text-[13px] sm:text-[14px] text-[#ef4444] hover:text-[#f87171] tracking-wider uppercase font-bold cursor-pointer transition-colors bg-transparent border-0 outline-none p-0 whitespace-nowrap select-none"
                    style={{ borderRadius: 0, outline: 'none', border: 'none', fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
                  >
                    CLEAR CACHE
                  </button>
                )}
            </div>
          )}
        </div>
        </div>
      </footer>
      )}

      {/* Site Control & Direct Upload Modal */}
      <AdminControlModal
        isOpen={showAdminControl}
        onClose={() => setShowAdminControl(false)}
      />

      {/* Clear Cache Confirmation Dialog */}
      <ClearCacheConfirmDialog
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        currentPageName={homeSubfolder}
        onConfirm={handleExecuteClearCache}
      />

      {/* Add to Home Screen Dialog */}
      <AddToHomeScreenDialog
        isOpen={isInstallDialogOpen}
        onClose={() => setIsInstallDialogOpen(false)}
      />

      {/* 24-HOUR DEEP DIURNAL TELEMETRY MATRIX VIEW */}
      {showTelemetry && (
        <DeepDiurnalTelemetryView
          initialDayIndex={telemetryInitialDay}
          onClose={handleCloseTelemetry}
        />
      )}

      {/* Stories Notification Box (Transparent HoloModal) */}
      <HoloModal
        isOpen={showStoriesModal}
        onClose={() => setShowStoriesModal(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-xs font-mono font-bold tracking-[0.18em] uppercase text-[#38bdf8]">
            // STORIES
          </span>
          <button
            type="button"
            onClick={() => setShowStoriesModal(false)}
            className="text-xs font-mono text-white/50 hover:text-white cursor-pointer bg-transparent border-0 outline-none p-0"
          >
            ESC
          </button>
        </div>
        <textarea
          value={storyNoteText}
          onChange={(e) => {
            const val = e.target.value;
            setStoryNoteText(val);
            try {
              window.localStorage.setItem('sv_story_note_text', val);
            } catch {
              /* ignore storage errors */
            }
          }}
          placeholder="Write a story or take a note..."
          rows={7}
          autoFocus
          className="w-full bg-black/30 border border-white/10 focus:border-[#38bdf8]/60 outline-none p-3 text-sm text-white placeholder-white/35 resize-none"
          style={{ borderRadius: 0 }}
        />
      </HoloModal>

      {/* Keyboard Shortcuts Notification (K) */}
      <HoloModal
        isOpen={showShortcutsNotification}
        onClose={() => setShowShortcutsNotification(false)}
        maxWidthClass="max-w-sm"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-xs font-mono font-bold tracking-[0.18em] uppercase text-[#38bdf8]">
            KEYBOARD SHORTCUTS
          </span>
          <button
            onClick={() => setShowShortcutsNotification(false)}
            className="text-xs font-mono text-white/50 hover:text-white cursor-pointer bg-transparent border-0 outline-none p-0"
          >
            ESC
          </button>
        </div>
        <div className="space-y-2 text-xs font-mono">
          {[
            ['H', 'Home'],
            ['P', 'Photographs'],
            ['V', 'Video Clips'],
            ['S', 'Shorts'],
            ['B', 'bandhobiz'],
            ['Tab', 'Switch Tab'],
            ['Shift', 'Switch Page (Current Tab)'],
            ['C', 'Clear Cache'],
            ['G', 'Usage Telemetry Graph'],
            ['U', 'Settings & Upload'],
            ['/', 'Focus Search'],
            ['K', 'Toggle Shortcuts'],
          ].map(([keyLabel, desc]) => (
            <div key={keyLabel} className="flex items-center justify-between gap-4">
              <span className="text-white/70">{desc}</span>
              <kbd className="px-2 py-0.5 bg-white/10 border border-white/15 text-[#38bdf8] font-bold tracking-wider">
                {keyLabel}
              </kbd>
            </div>
          ))}
        </div>
      </HoloModal>
    </div>
  );
};

export default PillarBarGate;
