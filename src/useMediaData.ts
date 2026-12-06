import { useState, useEffect } from 'react';
import useSWR from 'swr';
import type { HfMediaCatalog, HfMediaItem } from './types';
import { FALLBACK_HF_CATALOG } from './data/fallbackData';
import { getGateAuthHeaders, getGateToken, subscribeGateAuth } from './utils/gateAuth';

export const CATALOG_API_URL = '/api/catalog';
export const MEDIA_JSON_URL = '/media/media.json';

export const CACHE_STORAGE_KEY = 'stream_vault_catalog_cache_v8';
export const CACHE_TTL_MS = 60 * 1000; // 60 seconds TTL

export interface HfTreeItem {
  type: 'file' | 'directory';
  path: string;
  oid?: string;
  size?: number;
  lastCommit?: { date?: string; id?: string; title?: string };
}

interface CachedCatalogEnvelope {
  timestamp: number;
  catalog: HfMediaCatalog;
}

import {
  isVideoExtension,
  isPhotoExtension,
  isHiddenOrSystemPath,
  isExcludedAlbum,
  isThumbnailFile,
  parseMediaPath,
} from './utils/mediaTypeDetector';
import { extractTimestampFromPath, compareMediaItemsDescending } from './utils/albumExtractor';
import { MEDIA_CDN_BASE, getMediaUrl, normalizeRepoPath } from './utils/imageUrlResolver';


export { MEDIA_CDN_BASE, getMediaUrl, normalizeRepoPath };

export const VIDEO_EXTENSIONS = /\.(mp4|mov|mkv|webm|avi)(\?|#|$)/i;
export const PHOTO_EXTENSIONS = /\.(jpg|jpeg|png|webp|gif|avif|bmp|tiff|heic|svg)(\?|#|$)/i;

/**
 * Builds a safe, encoded CDN streaming URL for any file path on the repository,
 * routing through the Cloudflare Worker edge proxy at https://media.sarwar.cyou.
 */
export function buildHfMediaUrl(filePath: string): string {
  if (!filePath) return '';
  return getMediaUrl(filePath);
}

/**
 * Reads valid catalog data from sessionStorage if not expired (< 60s).
 */
export function getCachedCatalog(): HfMediaCatalog | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const envelope: CachedCatalogEnvelope = JSON.parse(raw);
    if (Date.now() - envelope.timestamp < CACHE_TTL_MS) {
      if (
        envelope.catalog &&
        Array.isArray(envelope.catalog.clips) &&
        Array.isArray(envelope.catalog.shorts) &&
        Array.isArray(envelope.catalog.images)
      ) {
        return envelope.catalog;
      }
    }
  } catch {
    // Ignore JSON parse or storage access exceptions
  }
  return null;
}

/**
 * Persists catalog to sessionStorage with current timestamp.
 */
export function setCachedCatalog(catalog: HfMediaCatalog): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const envelope: CachedCatalogEnvelope = {
      timestamp: Date.now(),
      catalog,
    };
    window.sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota or access errors
  }
}

/**
 * Parses raw items from the catalog API into a structured HfMediaCatalog.
 */
export function parseTreeToCatalog(tree: HfTreeItem[]): HfMediaCatalog {
  const clips: HfMediaItem[] = [];
  const shorts: HfMediaItem[] = [];
  const images: HfMediaItem[] = [];
  const bandhobi: HfMediaItem[] = [];
  const allMedia: HfMediaItem[] = [];

  for (const item of tree) {
    if (item.type !== 'file' || !item.path) continue;
    const path = item.path;

    // Strict exclusion: completely ignore any file inside excluded album patterns or thumbnail directories
    if (isHiddenOrSystemPath(path) || isExcludedAlbum(path) || isThumbnailFile(path)) continue;

    const name = path.split('/').pop() || path;
    const url = buildHfMediaUrl(path);
    let lastCommit = item.lastCommit;
    let itemDate: number | undefined;

    // 1. Prefer exact per-file lastCommit.date returned by tree?expand=true
    if (lastCommit?.date) {
      const parsed = new Date(lastCommit.date).getTime();
      if (!isNaN(parsed) && parsed > 0) itemDate = parsed;
    }

    if (!itemDate) {
      itemDate = extractTimestampFromPath(name);
    }

    const parsedPath = parseMediaPath(path);
    const versionHash = lastCommit?.id ? lastCommit.id.slice(0, 8) : '';
    const versionedUrl = versionHash ? `${url}?v=${versionHash}` : url;
    const itemObj = { name, path, url: versionedUrl, lastCommit, date: itemDate };

    // ISOLATE BANDHOBI: Bandhobi media must NEVER be included in main Photographs, Shorts, or Video Clips
    const isBandhobi = path.toLowerCase().startsWith('bandhobiz/') || path.toLowerCase().startsWith('bandhobi/') || path.toLowerCase().startsWith('realtube/');
    if (isBandhobi) {
      bandhobi.push(itemObj);
      allMedia.push(itemObj);
    } else if (isVideoExtension(path)) {
      if (parsedPath.mediaType === 'short') {
        shorts.push(itemObj);
        allMedia.push(itemObj);
      } else {
        clips.push(itemObj);
        allMedia.push(itemObj);
      }
    } else if (isPhotoExtension(path)) {
      // NEVER include thumbnail files in images
      if (!isThumbnailFile(path) && !isExcludedAlbum(path)) {
        images.push(itemObj);
        allMedia.push(itemObj);
      }
    }
  }

  // Sort all catalog items strictly chronologically (newest uploads first)
  clips.sort(compareMediaItemsDescending);
  shorts.sort(compareMediaItemsDescending);
  images.sort(compareMediaItemsDescending);
  bandhobi.sort(compareMediaItemsDescending);
  allMedia.sort(compareMediaItemsDescending);

  return { clips, shorts, images, bandhobi, allMedia };
}

/**
 * Timeout-wrapped fetch helper with no-cache headers to ensure immediate discovery.
 */
export async function fetchWithTimeout(url: string, options: RequestInit = {}, timeout = 4000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        ...options.headers,
      },
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(id);
  }
}

/**
 * Parses the RFC 5988 Link header for rel="next" pagination URL.
 */
/**
 * Multi-tier non-blocking catalog resolver:
 * 1. sessionStorage cache (< 60s)
 * 2. /api/catalog server-side proxy (or /media/media.json fallback)
 * 3. Instant bundled fallback data (guaranteed zero hang)
 */
export async function fetchDynamicCatalog(forceBypassCache = false): Promise<HfMediaCatalog> {
  // 1. Session Cache (if not explicitly bypassed)
  if (!forceBypassCache) {
    const cached = getCachedCatalog();
    if (cached) {
      return cached;
    }
  }

  // 2. Fetch catalog via our server-side /api/catalog proxy (falls back to /media/media.json)
  try {
    const catalogRes = await fetchWithTimeout(
      CATALOG_API_URL,
      { headers: getGateAuthHeaders(), cache: 'no-store' },
      8000
    );
    if (catalogRes.ok) {
      const payload = await catalogRes.json();
      const treeItems: HfTreeItem[] = Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : [];
      if (treeItems.length > 0) {
        const parsed = parseTreeToCatalog(treeItems);
        if (parsed.images.length > 0 || parsed.clips.length > 0 || parsed.shorts.length > 0) {
          setCachedCatalog(parsed);
          return parsed;
        }
      }
    }

    // Tier B: Proxy media.json if /api/catalog returned empty or non-OK
    const mediaRes = await fetchWithTimeout(MEDIA_JSON_URL, {}, 4000);
    if (mediaRes.ok) {
      const rawData = await mediaRes.json();
      if (Array.isArray(rawData.images) || Array.isArray(rawData.clips) || Array.isArray(rawData.shorts)) {
        const enrichItem = (x: HfMediaItem): HfMediaItem => {
          const rawPath = x.path || x.name || '';
          const path = normalizeRepoPath(rawPath);
          const name = x.name || path.split('/').pop() || '';
          const date = x.date || extractTimestampFromPath(name);
          return {
            ...x,
            path,
            name,
            url: buildHfMediaUrl(path),
            date,
          };
        };

        const sortItems = (arr: HfMediaItem[]) => [...arr].sort(compareMediaItemsDescending);

        const rawClipsList = (rawData.clips || []).map(enrichItem);
        const rawShortsList = (rawData.shorts || []).map(enrichItem);
        const rawImagesList = (rawData.images || []).map(enrichItem);
        const rawBandhobiList = (rawData.bandhobi || []).map(enrichItem);
        const allEnrichedRaw = [...rawClipsList, ...rawShortsList, ...rawImagesList, ...rawBandhobiList];
        const rawClips: HfMediaItem[] = [];
        const rawShorts: HfMediaItem[] = [];
        const rawImages: HfMediaItem[] = [];
        const rawBandhobi: HfMediaItem[] = [];
        const seen = new Set<string>();
        for (const item of allEnrichedRaw) {
          const p = item.path || item.name || '';
          if (isHiddenOrSystemPath(p) || isThumbnailFile(p)) continue;
          const key = p.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);

          // ISOLATE BANDHOBI:
          if (p.toLowerCase().startsWith('bandhobiz/') || p.toLowerCase().startsWith('bandhobi/') || p.toLowerCase().startsWith('realtube/')) {
            rawBandhobi.push(item);
          } else if (isVideoExtension(p)) {
            const parsed = parseMediaPath(p);
            if (parsed.mediaType === 'short') {
              rawShorts.push(item);
            } else {
              rawClips.push(item);
            }
          } else if (isPhotoExtension(p)) {
            rawImages.push(item);
          }
        }
        const clips = sortItems(rawClips);
        const shorts = sortItems(rawShorts);
        const images = sortItems(rawImages);
        const bandhobi = sortItems(rawBandhobi);
        const allMedia = sortItems([...clips, ...shorts, ...images]);

        const catalog: HfMediaCatalog = {
          clips,
          shorts,
          images,
          bandhobi,
          allMedia,
        };
        setCachedCatalog(catalog);
        return catalog;
      }
    }
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('Parallel dynamic catalog fetch failed, using fallback data:', err);
    }
  }

  // 3. Bundled Fallback (instant zero-delay)
  return getNormalizedFallbackCatalog();
}

const getNormalizedFallbackCatalog = (): HfMediaCatalog => {
  const sortItems = (arr: HfMediaItem[]) => [...arr].sort(compareMediaItemsDescending);

  const clips = sortItems(
    (FALLBACK_HF_CATALOG.clips || []).map((x) => ({
      ...x,
      date: x.date || extractTimestampFromPath(x.name || (x.path ? x.path.split('/').pop() : '') || ''),
      url: getMediaUrl(x.url || x.path || x.name),
    }))
  );
  const shorts = sortItems(
    (FALLBACK_HF_CATALOG.shorts || []).map((x) => ({
      ...x,
      date: x.date || extractTimestampFromPath(x.name || (x.path ? x.path.split('/').pop() : '') || ''),
      url: getMediaUrl(x.url || x.path || x.name),
    }))
  );
  const images = sortItems(
    (FALLBACK_HF_CATALOG.images || []).map((x) => ({
      ...x,
      date: x.date || extractTimestampFromPath(x.name || (x.path ? x.path.split('/').pop() : '') || ''),
      url: getMediaUrl(x.url || x.path || x.name),
    }))
  );
  const bandhobi = getGateToken()
    ? sortItems(
        (FALLBACK_HF_CATALOG.bandhobi || []).map((x) => ({
          ...x,
          date: x.date || extractTimestampFromPath(x.name || (x.path ? x.path.split('/').pop() : '') || ''),
          url: getMediaUrl(x.url || x.path || x.name),
        }))
      )
    : [];
  const allMedia = sortItems([...clips, ...shorts, ...images]);

  return {
    clips,
    shorts,
    images,
    bandhobi,
    allMedia,
  };
};

export const useMediaData = () => {
  const [isDynamicReady, setIsDynamicReady] = useState<boolean>(() => {
    return typeof window !== 'undefined' && Boolean(getCachedCatalog());
  });

  const initialData =
    typeof window !== 'undefined'
      ? getCachedCatalog() || getNormalizedFallbackCatalog()
      : getNormalizedFallbackCatalog();

  const { data, error, isLoading, isValidating, mutate } = useSWR<HfMediaCatalog>(
    'hf-dynamic-catalog',
    async () => {
      try {
        const res = await fetchDynamicCatalog(false);
        setIsDynamicReady(true);
        return res;
      } catch (err) {
        setIsDynamicReady(true);
        throw err;
      }
    },
    {
      fallbackData: initialData,
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: CACHE_TTL_MS,
      onSuccess: () => setIsDynamicReady(true),
      onError: () => setIsDynamicReady(true),
    }
  );

  const syncMedia = async (bypassCache = true) => {
    try {
      const refreshed = await fetchDynamicCatalog(bypassCache);
      await mutate(refreshed, false);
      setIsDynamicReady(true);
      return refreshed;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Error refreshing dynamic media catalog from Hugging Face CDN:', err);
      }
    }
  };

  useEffect(() => {
    return subscribeGateAuth(() => {
      try {
        window.sessionStorage.removeItem(CACHE_STORAGE_KEY);
      } catch {
        // Ignore
      }
      void syncMedia(true);
    });
  }, []);

  return {
    data: data || initialData,
    isLoading: (isLoading && !data) || (!isDynamicReady && !error),
    isDynamicReady,
    isValidating,
    isError: error,
    syncMedia,
  };
};
