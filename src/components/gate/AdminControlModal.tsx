import React, { useState, useEffect, useCallback } from 'react';
import { HoloModal } from '../common/HoloModal';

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

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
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

const OPEN_DURATION_OPTIONS: { label: string; ms: number }[] = [
  { label: 'Open for 1 Hour', ms: 60 * 60 * 1000 },
  { label: 'Open for 7 Hours', ms: 7 * 60 * 60 * 1000 },
  { label: 'Open for 10 Hours', ms: 10 * 60 * 60 * 1000 },
  { label: 'Open for 1 Day', ms: 24 * 60 * 60 * 1000 },
  { label: 'Open for 7 Days', ms: 7 * 24 * 60 * 60 * 1000 },
  { label: 'Always Open', ms: 0 },
];

function formatRemaining(ms: number): string {
  if (ms <= 0) return '0s';
  const totalSec = Math.ceil(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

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

function buildWebsiteUrl(repoPath: string): string {
  const parts = repoPath.split('/').filter(Boolean);
  if (parts.length < 2) return window.location.origin;
  const rootMap: Record<string, string> = {
    photographs: 'photographs',
    shorts: 'shorts',
    'video clips': 'clips',
    bandhobi: 'bandhobiz',
    bandhobiz: 'bandhobiz',
  };
  const mappedRoot = rootMap[parts[0].toLowerCase()] || encodeURIComponent(parts[0].toLowerCase());
  const sub = parts.length >= 3 ? encodeURIComponent(parts[1].toLowerCase()) : '';
  const file = encodeURIComponent(parts[parts.length - 1]);
  const rel = sub ? `/${mappedRoot}/${sub}/${file}` : `/${mappedRoot}/${file}`;
  return `${window.location.origin}${rel}`;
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
  const [isHidden, setIsHidden] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [selectedDurationMs, setSelectedDurationMs] = useState<number>(60 * 60 * 1000);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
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
    { path: string; hfUrl: string; siteUrl: string }[]
  >([]);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const r = await fetch('/_gate/status', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        setAuthenticated(Boolean(d.authenticated));
        setIsHidden(Boolean(d.isHidden));
        setExpiresAt(typeof d.expiresAt === 'number' && d.expiresAt > 0 ? d.expiresAt : null);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const fetchFolders = useCallback(async () => {
    try {
      const r = await fetch('/_gate/folders', { cache: 'no-store' });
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
      fetchStatus();
    }
  }, [isOpen, fetchStatus]);

  useEffect(() => {
    if (isOpen && authenticated) {
      fetchFolders();
    }
  }, [isOpen, authenticated, fetchFolders]);

  useEffect(() => {
    if (!isOpen || isHidden || expiresAt === null) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expiresAt) {
        setIsHidden(true);
        setExpiresAt(null);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, isHidden, expiresAt]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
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
      setGateKey('');
      setPin('');
      setAuthenticated(true);
      fetchStatus();
    } catch {
      setPinError('Verification failed.');
    }
  };

  const handleVisibilityAction = async (action: 'open' | 'hidden' | 'logout' | 'lock_all') => {
    try {
      const payload =
        action === 'open' ? { action, durationMs: selectedDurationMs } : { action };
      const r = await fetch('/_gate/visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (action === 'logout' || action === 'lock_all') {
        setAuthenticated(false);
        onClose();
        window.location.reload();
        return;
      }
      if (r.ok) {
        setIsHidden(Boolean(d.isHidden));
        setExpiresAt(typeof d.expiresAt === 'number' && d.expiresAt > 0 ? d.expiresAt : null);
        setNowMs(Date.now());
      }
    } catch {
      // Ignore
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || uploading) return;
    setUploading(true);
    setUploadPhase('hashing');
    setProgressPct(0);
    setUploadMeta(null);
    setUploadedResults([]);
    setUploadStatus(`Checking existing files in ${targetFolder}...`);

    try {
      const fr = await fetch(`/_gate/folders?folder=${encodeURIComponent(targetFolder)}`, {
        cache: 'no-store',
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
        setUploadStatus(`Hashing (${i + 1}/${planned.length}): ${file.name}`);
        const oid = await sha256Hex(file);

        const presignRes = await fetch('/_gate/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
          siteUrl: buildWebsiteUrl(f.path),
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
        <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3">
          <input
            type="password"
            value={gateKey}
            onChange={(e) => setGateKey(e.target.value)}
            placeholder="Key"
            autoFocus
            required
            className="w-full px-3 py-2.5 bg-black/50 border border-white/15 text-white font-mono text-sm outline-none focus:border-[#38bdf8]"
          />
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN"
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
        <div className="flex flex-col gap-5">
          {/* Visibility Controls (Concept B: Compact Dropdown Bar) */}
          <div className="flex flex-col gap-2.5 bg-black/35 p-3.5 border border-white/10">
            <div
              className={`flex items-center gap-2 font-mono text-xs font-bold ${
                isHidden ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              <span
                className={`inline-block w-2 h-2 animate-pulse ${
                  isHidden
                    ? 'bg-rose-500 shadow-[0_0_8px_#ef4444]'
                    : 'bg-emerald-400 shadow-[0_0_8px_#22c55e]'
                }`}
              />
              <span>
                {isHidden
                  ? 'SITE LOCKED'
                  : expiresAt !== null
                    ? `OPEN • ${formatRemaining(expiresAt - nowMs)} LEFT`
                    : 'OPEN • ALWAYS'}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2">
              {isHidden ? (
                <>
                  <select
                    value={selectedDurationMs}
                    onChange={(e) => setSelectedDurationMs(Number(e.target.value))}
                    aria-label="Open duration"
                    className="w-full px-2.5 py-2 bg-black/60 border border-white/15 text-white font-mono text-xs outline-none"
                  >
                    {OPEN_DURATION_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.ms}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleVisibilityAction('open')}
                    className="px-4 py-2 bg-[#38bdf8] text-black font-mono text-xs font-bold uppercase border-0 cursor-pointer hover:opacity-90"
                  >
                    OPEN
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center font-mono text-[11px] text-neutral-400">
                    Public access active
                  </div>
                  <button
                    type="button"
                    onClick={() => handleVisibilityAction('hidden')}
                    className="px-4 py-2 bg-rose-500 text-white font-mono text-xs font-bold uppercase border-0 cursor-pointer hover:opacity-90"
                  >
                    LOCK VISITORS
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 font-mono text-[11px] text-neutral-400">
              <span>Session &amp; Edge Control</span>
              <button
                type="button"
                onClick={() => handleVisibilityAction('lock_all')}
                className="bg-transparent border-0 p-0 text-rose-300 hover:text-rose-200 underline font-mono text-[11px] font-bold cursor-pointer"
                title="Lock site for everyone and revoke sessions on all devices"
              >
                Lock Universally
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
                      <a
                        href={item.siteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 hover:underline no-underline"
                      >
                        Website ↗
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
