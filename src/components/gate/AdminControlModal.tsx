import React, { useState, useEffect, useCallback } from 'react';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { HoloModal } from '../common/HoloModal';
import { getGateAuthHeaders, getGateToken, setGateToken } from '../../utils/gateAuth';

export interface AdminControlModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DEFAULT_FOLDERS = [
  'Photographs/2027',
  'Photographs/Favorite',
  'Photographs/2026',
  'Video Clips/2027',
  'Video Clips/Favorite',
  'Shorts/2027',
];

const HASH_CHUNK_BYTES = 4 * 1024 * 1024;

async function sha256Hex(file: File, onProgress?: (pct: number) => void): Promise<string> {
  const hasher = sha256.create();
  const total = file.size;
  if (total === 0) {
    onProgress?.(100);
    return bytesToHex(hasher.digest());
  }

  let offset = 0;
  let lastPct = -1;
  while (offset < total) {
    const end = Math.min(offset + HASH_CHUNK_BYTES, total);
    const buf = await file.slice(offset, end).arrayBuffer();
    hasher.update(new Uint8Array(buf));
    offset = end;

    const pct = Math.min(100, Math.round((offset / total) * 100));
    if (pct !== lastPct) {
      lastPct = pct;
      onProgress?.(pct);
    }
    // Yield to UI thread so large video hashing never freezes the modal
    if (offset < total) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return bytesToHex(hasher.digest());
}

function putWithProgress(
  url: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (loaded: number, total: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    for (const [k, v] of Object.entries(headers || {})) {
      if (k.toLowerCase() !== 'content-length' && k.toLowerCase() !== 'host') {
        xhr.setRequestHeader(k, v);
      }
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(ev.loaded, ev.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Direct HF upload HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('Network/CORS error during direct upload to Hugging Face'));
    xhr.send(file);
  });
}

const REPO_ID = 'SARWARFX/stream-directory';

function formatBytesMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.ceil(seconds % 60);
  return `${m}m ${s}s`;
}

function buildHfUrl(repoPath: string): string {
  const encoded = repoPath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  return `https://huggingface.co/datasets/${REPO_ID}/blob/main/${encoded}`;
}

function splitNameExt(name: string): { stem: string; ext: string } {
  const idx = name.lastIndexOf('.');
  if (idx <= 0) return { stem: name, ext: '' };
  return { stem: name.slice(0, idx), ext: name.slice(idx) };
}

function sortPagesLatestFirst(pages: string[]): string[] {
  return [...pages].sort((a, b) => {
    const aYear = /^\d{4}$/.test(a) ? Number(a) : null;
    const bYear = /^\d{4}$/.test(b) ? Number(b) : null;
    if (aYear !== null && bYear !== null) return bYear - aYear;
    if (aYear !== null) return -1;
    if (bYear !== null) return 1;
    return a.localeCompare(b);
  });
}

function getMediaMismatchWarning(folder: string, files: File[]): string {
  if (!folder || files.length === 0) return '';
  const lower = folder.toLowerCase();
  const isThumbFolder = /\bthumbnails\b/.test(lower);
  const expectsPhotos = /\bphotographs\b/.test(lower) || isThumbFolder;
  const expectsVideos = !isThumbFolder && (/\bshorts\b/.test(lower) || /\bvideo clips\b/.test(lower));

  if (expectsPhotos) {
    const bad = files.filter(
      (f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(f.name)
    );
    if (bad.length > 0) {
      return `Warning: Video file selected for "${folder}" (${bad.map((f) => f.name).join(', ')}).`;
    }
  } else if (expectsVideos) {
    const bad = files.filter(
      (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|bmp|heic)$/i.test(f.name)
    );
    if (bad.length > 0) {
      return `Warning: Image file selected for "${folder}" (${bad.map((f) => f.name).join(', ')}).`;
    }
  }
  return '';
}

export const AdminControlModal: React.FC<AdminControlModalProps> = ({ isOpen, onClose }) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState('');
  const [gateKey, setGateKey] = useState('');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const [folders, setFolders] = useState<string[]>(DEFAULT_FOLDERS);
  const [targetFolder, setTargetFolder] = useState(DEFAULT_FOLDERS[0]);
  const [userPickedFolder, setUserPickedFolder] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [batchName, setBatchName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<'ready' | 'hashing' | 'uploading' | 'committing' | 'done'>('ready');
  const [uploadStatus, setUploadStatus] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [uploadMeta, setUploadMeta] = useState<{
    uploadedBytes: number;
    totalBytes: number;
    speedMbps: string;
    etaText: string;
  } | null>(null);
  const [uploadedResults, setUploadedResults] = useState<
    { path: string; hfUrl: string }[]
  >([]);

  const fetchStatus = useCallback(async () => {
    const hasLocalToken = Boolean(getGateToken());
    if (hasLocalToken) {
      // Optimistically show upload options immediately; confirm silently in the background
      setAuthenticated(true);
      setLoadingStatus(false);
    } else {
      setLoadingStatus(true);
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch('/_gate/status', {
        cache: 'no-store',
        headers: getGateAuthHeaders(),
        signal: ctrl.signal,
      });
      if (r.ok) {
        const d = await r.json();
        const ok = Boolean(d.authenticated);
        if (!ok) setGateToken('');
        setAuthenticated(ok);
      } else if (r.status === 401 || r.status === 403) {
        setGateToken('');
        setAuthenticated(false);
      }
    } catch {
      // Keep optimistic state on timeout/network hiccup so mobile Chrome never gets stuck
    } finally {
      window.clearTimeout(timer);
      setLoadingStatus(false);
    }
  }, []);

  const fetchFolders = useCallback(async () => {
    try {
      const r = await fetch('/_gate/folders', {
        cache: 'no-store',
        headers: getGateAuthHeaders(),
      });
      if (!r.ok) return;
      const d = await r.json();
      const items: { type?: string; path?: string }[] = Array.isArray(d.items) ? d.items : [];
      const dirSet = new Set<string>();
      for (const x of items) {
        if (!x.path) continue;
        if (x.type === 'directory') {
          dirSet.add(x.path);
        } else if (x.type === 'file' && x.path.includes('/')) {
          const parts = x.path.split('/');
          for (let i = 1; i < parts.length; i++) {
            dirSet.add(parts.slice(0, i).join('/'));
          }
        }
      }
      const dirs = [...dirSet]
        .filter((p) => {
          const lower = p.toLowerCase();
          return p.includes('/') && lower !== 'thumbnails' && !lower.startsWith('thumbnails/');
        })
        .sort((a, b) => a.localeCompare(b));
      if (dirs.length > 0) {
        setFolders(dirs);
        if (!userPickedFolder || !dirs.includes(targetFolder)) {
          const curTab = targetFolder.split('/')[0];
          const preferredTab = dirs.some((d) => d.startsWith(`${curTab}/`))
            ? curTab
            : dirs.some((d) => d.startsWith('Photographs/'))
              ? 'Photographs'
              : dirs[0].split('/')[0];
          const tabPages = sortPagesLatestFirst(
            dirs.filter((d) => d.startsWith(`${preferredTab}/`)).map((d) => d.slice(preferredTab.length + 1))
          );
          setTargetFolder(tabPages[0] ? `${preferredTab}/${tabPages[0]}` : dirs[0]);
        }
      }
    } catch {
      // Keep default folders
    }
  }, [targetFolder, userPickedFolder]);

  useEffect(() => {
    if (isOpen) {
      setUserPickedFolder(false);
      setLogoutNotice('');
      fetchStatus();
    }
  }, [isOpen, fetchStatus]);

  useEffect(() => {
    if (isOpen && authenticated) {
      fetchFolders();
    }
  }, [isOpen, authenticated, fetchFolders]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setLogoutNotice('');
    try {
      const r = await fetch('/_gate/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gateKey, pin }),
      });
      if (!r.ok) {
        setPinError('Access denied.');
        return;
      }
      const d = await r.json();
      if (d && d.token) {
        setGateToken(String(d.token));
      }
      setGateKey('');
      setPin('');
      setAuthenticated(true);
    } catch {
      setPinError('Verification failed.');
    }
  };

  const handleLogoutThisSession = async () => {
    try {
      await fetch('/_gate/logout?scope=local', {
        method: 'POST',
        headers: getGateAuthHeaders(),
      });
    } catch {
      // Ignore
    }
    setGateToken('');
    setAuthenticated(false);
    onClose();
    window.location.href = '/';
  };

  const handleLogoutEverywhere = async () => {
    try {
      await fetch('/_gate/logout', {
        method: 'POST',
        headers: getGateAuthHeaders(),
      });
    } catch {
      // Ignore
    }
    setGateToken('');
    setAuthenticated(false);
    onClose();
    window.location.href = '/';
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || uploading) return;

    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as any).connection ||
          (navigator as any).mozConnection ||
          (navigator as any).webkitConnection
        : null;
    const isMobileData =
      Boolean(
        conn &&
          (conn.type === 'cellular' ||
            conn.saveData === true ||
            conn.effectiveType === '2g' ||
            conn.effectiveType === 'slow-2g')
      ) ||
      (typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-data: reduce)').matches);

    const LIMIT_200MB = 200 * 1024 * 1024;
    const isVideoOrShortTab =
      /^Video Clips(\/|$)/i.test(targetFolder) || /^Shorts(\/|$)/i.test(targetFolder);
    const hasLargeVideo = selectedFiles.some((f) => {
      const isVid =
        (f.type && f.type.startsWith('video/')) ||
        /\.(mp4|mov|mkv|webm|avi|m4v|3gp)$/i.test(f.name || '') ||
        isVideoOrShortTab;
      return isVid && f.size > LIMIT_200MB;
    });

    if (isMobileData && hasLargeVideo) {
      const proceed = window.confirm(
        'You are on mobile data and selected a video/short larger than 200 MB. You should upload it later when connected to Wi-Fi.\n\nDo you still want to upload now?'
      );
      if (!proceed) return;
    }
    setUploading(true);
    setUploadPhase('hashing');
    setProgressPct(0);
    setUploadMeta(null);
    setUploadedResults([]);
    setUploadStatus(`Checking existing files in ${targetFolder}...`);

    try {
      const fr = await fetch(`/_gate/folders?folder=${encodeURIComponent(targetFolder)}`, {
        cache: 'no-store',
        headers: getGateAuthHeaders(),
      });
      if (!fr.ok) {
        throw new Error(`Could not check existing files in ${targetFolder} (HTTP ${fr.status})`);
      }
      const fd = await fr.json();
      const existingLower = new Set<string>(
        (Array.isArray(fd.items) ? fd.items : []).map((x: { path: string }) =>
          x.path.split('/').pop()!.toLowerCase()
        )
      );

      const usedLower = new Set(existingLower);
      const base = batchName.trim();
      const planned: { file: File; path: string }[] = [];
      let batchCounter = 1;

      selectedFiles.forEach((file) => {
        const { stem, ext } = splitNameExt(file.name);
        let candidate: string;
        if (base) {
          while (usedLower.has(`${base} ${batchCounter}${ext}`.toLowerCase())) {
            batchCounter++;
          }
          candidate = `${base} ${batchCounter}${ext}`;
          batchCounter++;
        } else {
          candidate = file.name;
          if (usedLower.has(candidate.toLowerCase())) {
            let n = 2;
            while (usedLower.has(`${stem} (${n})${ext}`.toLowerCase())) n++;
            candidate = `${stem} (${n})${ext}`;
          }
        }
        usedLower.add(candidate.toLowerCase());
        planned.push({ file, path: `${targetFolder}/${candidate}` });
      });

      const committedFiles: { path: string; oid: string; size: number }[] = [];
      const totalBytes = planned.reduce((sum, item) => sum + item.file.size, 0);
      let completedBytes = 0;
      const startTimeMs = performance.now();

      for (let i = 0; i < planned.length; i++) {
        const { file, path } = planned[i];
        setUploadPhase('hashing');
        setUploadStatus(`Hashing (${i + 1}/${planned.length}): ${file.name} (0%)`);
        const oid = await sha256Hex(file, (pct) => {
          setUploadStatus(`Hashing (${i + 1}/${planned.length}): ${file.name} (${pct}%)`);
        });

        const presignRes = await fetch('/_gate/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getGateAuthHeaders() },
          body: JSON.stringify({ path, oid, size: file.size }),
        });
        if (!presignRes.ok) {
          const err = await presignRes.json().catch(() => ({}));
          throw new Error(err.error || `Presign HTTP ${presignRes.status}`);
        }
        const { upload, verify } = await presignRes.json();

        if (upload && upload.href) {
          setUploadPhase('uploading');
          setUploadStatus(`Uploading (${i + 1}/${planned.length}): ${path}`);
          await putWithProgress(upload.href, upload.header || {}, file, (loaded) => {
            const currentBytes = completedBytes + loaded;
            const elapsedSec = Math.max(0.1, (performance.now() - startTimeMs) / 1000);
            const bytesPerSec = currentBytes / elapsedSec;
            const remainingBytes = Math.max(0, totalBytes - currentBytes);
            const pct = totalBytes > 0 ? Math.min(100, Math.round((currentBytes / totalBytes) * 100)) : 100;
            setProgressPct(pct);
            setUploadMeta({
              uploadedBytes: currentBytes,
              totalBytes,
              speedMbps: (bytesPerSec / (1024 * 1024)).toFixed(2),
              etaText: pct >= 100 ? '0s' : formatEta(bytesPerSec > 0 ? remainingBytes / bytesPerSec : 0),
            });
          });
          if (verify && verify.href) {
            await fetch(verify.href, {
              method: 'POST',
              headers: { 'Content-Type': 'application/vnd.git-lfs+json', ...(verify.header || {}) },
              body: JSON.stringify({ oid, size: file.size }),
            });
          }
        }
        completedBytes += file.size;
        committedFiles.push({ path, oid, size: file.size });
        const pctAfter = totalBytes > 0 ? Math.round((completedBytes / totalBytes) * 100) : 100;
        setProgressPct(pctAfter);
      }

      setUploadPhase('committing');
      setUploadStatus('Committing to Hugging Face...');
      const commitRes = await fetch('/_gate/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getGateAuthHeaders() },
        body: JSON.stringify({
          summary: `Upload ${committedFiles.length} file(s) to ${targetFolder}`,
          files: committedFiles,
        }),
      });
      if (!commitRes.ok) {
        const err = await commitRes.json().catch(() => ({}));
        throw new Error(err.error || `Commit HTTP ${commitRes.status}`);
      }

      setUploadPhase('done');
      setUploadStatus(`Uploaded ${committedFiles.length} file(s) to ${targetFolder}!`);
      setUploadedResults(
        committedFiles.map((f) => ({
          path: f.path,
          hfUrl: buildHfUrl(f.path),
        }))
      );
      setSelectedFiles([]);
      setBatchName('');
    } catch (err) {
      setUploadPhase('ready');
      setUploadStatus(`Error: ${err instanceof Error ? err.message : 'Upload failed'}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <HoloModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-lg">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <span className="text-xs font-mono font-bold tracking-[0.18em] uppercase text-[#38bdf8]">
          SITE CONTROL // VAULT
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-mono text-white/50 hover:text-white cursor-pointer bg-transparent border-0 outline-none p-0"
        >
          ✕
        </button>
      </div>

      {loadingStatus ? (
        <div className="py-6 text-center text-xs font-mono text-neutral-400">Checking session...</div>
      ) : !authenticated ? (
        <form onSubmit={handleAuthSubmit} autoComplete="on" className="flex flex-col gap-3">
          {logoutNotice && (
            <div className="px-3 py-2 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-mono text-xs">
              {logoutNotice}
            </div>
          )}
          <input
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={gateKey}
            onChange={(e) => setGateKey(e.target.value)}
            placeholder="Enter gate_key_1"
            autoFocus
            required
            style={{ WebkitTextSecurity: 'disc' } as React.CSSProperties}
            className="w-full px-3 py-2.5 bg-black/50 border border-white/15 text-white font-mono text-sm outline-none focus:border-[#38bdf8]"
          />
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter gate_key_2"
            inputMode="numeric"
            required
            className="w-full px-3 py-2.5 bg-black/50 border border-white/15 text-white font-mono text-sm outline-none focus:border-[#38bdf8]"
          />
          {pinError && <div className="text-xs font-mono text-rose-400">{pinError}</div>}
          <button
            type="submit"
            className="w-full py-2.5 bg-[#38bdf8] text-black font-mono text-xs font-bold tracking-wider uppercase border-0 cursor-pointer hover:opacity-90"
          >
            AUTHENTICATE
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Sign Out Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-black/35 px-3.5 py-2.5 border border-white/10 font-mono text-xs">
            <span className="text-emerald-400 font-bold">VAULT // AUTHENTICATED</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLogoutThisSession}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-mono text-[11px] font-bold uppercase cursor-pointer"
                title="Sign out this browser session only"
              >
                Sign out this session
              </button>
              <button
                type="button"
                onClick={handleLogoutEverywhere}
                className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 font-mono text-[11px] font-bold uppercase cursor-pointer"
                title="Sign out and revoke all signed-in devices"
              >
                Sign out everywhere
              </button>
            </div>
          </div>

          {/* Direct-to-Hugging-Face Uploader */}
          <div className="flex flex-col gap-3 bg-black/35 p-3.5 border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                Direct Upload
              </span>
              <button
                type="button"
                onClick={fetchFolders}
                className="text-[11px] font-mono text-[#38bdf8] bg-transparent border-0 cursor-pointer"
              >
                Refresh
              </button>
            </div>

            {(() => {
              const tabGroups: Record<string, string[]> = {};
              for (const f of folders) {
                const slash = f.indexOf('/');
                if (slash <= 0) continue;
                const tab = f.slice(0, slash);
                const page = f.slice(slash + 1);
                if (!tabGroups[tab]) tabGroups[tab] = [];
                if (!tabGroups[tab].includes(page)) tabGroups[tab].push(page);
              }
              for (const tab of Object.keys(tabGroups)) {
                tabGroups[tab] = sortPagesLatestFirst(tabGroups[tab]);
              }
              const tabOrder = ['Photographs', 'Video Clips', 'Shorts', 'bandhobiz'];
              const tabNames = Object.keys(tabGroups).sort((a, b) => {
                const ia = tabOrder.indexOf(a);
                const ib = tabOrder.indexOf(b);
                if (ia !== -1 && ib !== -1) return ia - ib;
                if (ia !== -1) return -1;
                if (ib !== -1) return 1;
                return a.localeCompare(b);
              });
              const curSlash = targetFolder.indexOf('/');
              const rawTab = curSlash > 0 ? targetFolder.slice(0, curSlash) : '';
              const selectedTab = tabNames.includes(rawTab) ? rawTab : tabNames[0] || '';
              const pagesForTab = tabGroups[selectedTab] || [];
              const rawPage = curSlash > 0 ? targetFolder.slice(curSlash + 1) : '';
              const selectedPage = pagesForTab.includes(rawPage) ? rawPage : pagesForTab[0] || '';

              return (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selectedTab}
                    onChange={(e) => {
                      setUserPickedFolder(true);
                      const nextTab = e.target.value;
                      const nextPages = tabGroups[nextTab] || [];
                      const latest = nextPages[0] || '';
                      setTargetFolder(latest ? `${nextTab}/${latest}` : nextTab);
                    }}
                    aria-label="Select Tab"
                    className="w-full px-3 py-2 bg-black/60 border border-white/15 text-white font-mono text-xs outline-none"
                  >
                    {tabNames.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedPage}
                    onChange={(e) => {
                      setUserPickedFolder(true);
                      setTargetFolder(`${selectedTab}/${e.target.value}`);
                    }}
                    aria-label="Select Page"
                    className="w-full px-3 py-2 bg-black/60 border border-white/15 text-white font-mono text-xs outline-none"
                  >
                    {pagesForTab.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })()}

            <input
              type="text"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="Optional batch rename (e.g. Jacqueline)"
              className="w-full px-3 py-2 bg-black/60 border border-white/15 text-white font-mono text-xs outline-none"
            />

            <label className="w-full py-3 px-3 border border-dashed border-[#38bdf8]/40 text-center text-xs font-mono text-neutral-300 cursor-pointer hover:bg-[#38bdf8]/5">
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  setSelectedFiles(Array.from(e.target.files || []));
                  setUploadPhase('ready');
                }}
              />
              {selectedFiles.length > 0
                ? `${selectedFiles.length} file(s) selected (${(
                    selectedFiles.reduce((a, b) => a + b.size, 0) /
                    (1024 * 1024)
                  ).toFixed(2)} MB)`
                : 'Tap to select Photos or Videos'}
            </label>

            {(() => {
              const mismatchWarning = getMediaMismatchWarning(targetFolder, selectedFiles);
              return mismatchWarning ? (
                <div className="px-3 py-2 bg-amber-500/15 border border-amber-400/50 text-amber-300 font-mono text-[11px] break-words">
                  {mismatchWarning}
                </div>
              ) : null;
            })()}

            {uploadPhase === 'uploading' && uploadMeta && (
              <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400">
                <span>
                  {formatBytesMB(uploadMeta.uploadedBytes)} / {formatBytesMB(uploadMeta.totalBytes)}
                </span>
                <span>
                  {uploadMeta.speedMbps} MB/s • ETA {uploadMeta.etaText}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={uploading || (uploadPhase === 'ready' && selectedFiles.length === 0) || uploadPhase === 'done'}
              onClick={handleUpload}
              className={`relative w-full h-9.5 overflow-hidden font-mono text-xs font-bold uppercase border cursor-pointer flex items-center justify-center ${
                uploadPhase === 'ready'
                  ? 'bg-[#38bdf8] border-[#38bdf8] text-black disabled:opacity-40'
                  : uploadPhase === 'done'
                    ? 'bg-emerald-500 border-emerald-500 text-black'
                    : 'bg-[#0b1220] border-white/15 text-white cursor-wait'
              }`}
            >
              {uploadPhase === 'hashing' && (
                <span className="absolute inset-0 bg-amber-500/75 animate-pulse" />
              )}
              {uploadPhase === 'uploading' && (
                <span
                  className="absolute left-0 top-0 bottom-0 transition-[width] duration-150 ease-linear"
                  style={{
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)',
                  }}
                />
              )}
              {uploadPhase === 'committing' && (
                <span className="absolute inset-0 bg-purple-500/85" />
              )}
              <span
                className="relative z-10 px-2 truncate"
                style={
                  uploadPhase === 'ready' || uploadPhase === 'done'
                    ? undefined
                    : { textShadow: '0 1px 2px rgba(0,0,0,0.65)' }
                }
              >
                {uploadPhase === 'hashing'
                  ? 'HASHING...'
                  : uploadPhase === 'uploading'
                    ? 'UPLOADING...'
                    : uploadPhase === 'committing'
                      ? 'COMMITTING...'
                      : uploadPhase === 'done'
                        ? 'UPLOADED ✓'
                        : 'UPLOAD DIRECTLY TO HUGGING FACE'}
              </span>
            </button>

            {uploadStatus && (
              <div className="text-[11px] font-mono text-neutral-300 whitespace-pre-wrap break-all">
                {uploadStatus}
              </div>
            )}

            {uploadedResults.length > 0 && (
              <div className="flex flex-col gap-2 max-h-40 overflow-y-auto border-t border-white/10 pt-2.5">
                {uploadedResults.map((item) => (
                  <div
                    key={item.path}
                    className="flex flex-col gap-1 bg-black/45 p-2 border border-white/10 text-[11px] font-mono"
                  >
                    <div className="text-white truncate" title={item.path}>
                      {item.path}
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={item.hfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#38bdf8] hover:underline no-underline"
                      >
                        Hugging Face ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </HoloModal>
  );
};

export default AdminControlModal;
