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

function splitNameExt(name: string): { stem: string; ext: string } {
  const idx = name.lastIndexOf('.');
  if (idx <= 0) return { stem: name, ext: '' };
  return { stem: name.slice(0, idx), ext: name.slice(idx) };
}

export const AdminControlModal: React.FC<AdminControlModalProps> = ({ isOpen, onClose }) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [gateKey, setGateKey] = useState('');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const [folders, setFolders] = useState<string[]>(DEFAULT_FOLDERS);
  const [targetFolder, setTargetFolder] = useState(DEFAULT_FOLDERS[0]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [batchName, setBatchName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const r = await fetch('/_gate/status', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        setAuthenticated(Boolean(d.authenticated));
        setIsHidden(Boolean(d.isHidden));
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
      const dirs = (Array.isArray(d.items) ? d.items : [])
        .filter((x: { type?: string; path?: string }) => x.type === 'directory' && x.path)
        .map((x: { path: string }) => x.path)
        .sort();
      if (dirs.length > 0) {
        setFolders(dirs);
        if (!dirs.includes(targetFolder)) setTargetFolder(dirs[0]);
      }
    } catch {
      // Keep default folders
    }
  }, [targetFolder]);

  useEffect(() => {
    if (isOpen) {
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
    try {
      const r = await fetch('/_gate/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gateKey, pin }),
      });
      if (!r.ok) {
        setPinError('Invalid Gate Key or PIN.');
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

  const handleVisibilityAction = async (action: 'open' | 'hidden' | 'logout') => {
    try {
      const r = await fetch('/_gate/visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const d = await r.json();
      if (action === 'logout') {
        setAuthenticated(false);
        onClose();
        window.location.reload();
        return;
      }
      if (r.ok) {
        setIsHidden(Boolean(d.isHidden));
      }
    } catch {
      // Ignore
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || uploading) return;
    setUploading(true);
    setProgressPct(0);
    setUploadStatus(`Checking existing files in ${targetFolder}...`);

    try {
      let existingLower = new Set<string>();
      try {
        const fr = await fetch(`/_gate/folders?folder=${encodeURIComponent(targetFolder)}`, {
          cache: 'no-store',
        });
        if (fr.ok) {
          const fd = await fr.json();
          existingLower = new Set(
            (Array.isArray(fd.items) ? fd.items : []).map((x: { path: string }) =>
              x.path.split('/').pop()!.toLowerCase()
            )
          );
        }
      } catch {
        // Proceed without collision list
      }

      const usedLower = new Set(existingLower);
      const base = batchName.trim();
      const planned: { file: File; path: string }[] = [];

      selectedFiles.forEach((file, idx) => {
        const { stem, ext } = splitNameExt(file.name);
        let candidate = base ? `${base} ${idx + 1}${ext}` : file.name;
        if (usedLower.has(candidate.toLowerCase())) {
          const baseStem = base || stem;
          let n = 2;
          while (usedLower.has(`${baseStem} (${n})${ext}`.toLowerCase())) n++;
          candidate = `${baseStem} (${n})${ext}`;
        }
        usedLower.add(candidate.toLowerCase());
        planned.push({ file, path: `${targetFolder}/${candidate}` });
      });

      const committedFiles: { path: string; oid: string; size: number }[] = [];

      for (let i = 0; i < planned.length; i++) {
        const { file, path } = planned[i];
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
          setUploadStatus(`Uploading directly to Hugging Face (${i + 1}/${planned.length}): ${path}`);
          await putWithProgress(upload.href, upload.header || {}, file, (loaded, total) => {
            const fileFrac = total > 0 ? loaded / total : 0;
            setProgressPct(Math.round(((i + fileFrac) / planned.length) * 100));
          });
          if (verify && verify.href) {
            await fetch(verify.href, {
              method: 'POST',
              headers: { 'Content-Type': 'application/vnd.git-lfs+json', ...(verify.header || {}) },
              body: JSON.stringify({ oid, size: file.size }),
            });
          }
        }
        committedFiles.push({ path, oid, size: file.size });
        setProgressPct(Math.round(((i + 1) / planned.length) * 100));
      }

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

      setUploadStatus(`Uploaded ${committedFiles.length} file(s) to ${targetFolder}!`);
      setSelectedFiles([]);
      setBatchName('');
    } catch (err) {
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
          <p className="text-xs text-neutral-300">
            Enter your <span className="font-mono text-white">GATE_PATH</span> and{' '}
            <span className="font-mono text-white">GATE_PIN</span> to unlock site visibility controls and direct uploads.
          </p>
          <input
            type="password"
            value={gateKey}
            onChange={(e) => setGateKey(e.target.value)}
            placeholder="Enter GATE_PATH"
            autoFocus
            required
            className="w-full px-3 py-2.5 bg-black/50 border border-white/15 text-white font-mono text-sm outline-none focus:border-[#38bdf8]"
          />
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter GATE_PIN"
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
          {/* Visibility Controls */}
          <div className="flex flex-col gap-2.5 bg-black/35 p-3.5 border border-white/10">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-neutral-400">PUBLIC STATUS (SITE_KV)</span>
              <span className={isHidden ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                {isHidden ? 'HIDDEN [503]' : 'OPEN [200]'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleVisibilityAction(isHidden ? 'open' : 'hidden')}
                className={`flex-1 py-2 font-mono text-xs font-bold uppercase border-0 cursor-pointer ${
                  isHidden ? 'bg-emerald-500 text-black' : 'bg-rose-500 text-white'
                }`}
              >
                {isHidden ? 'Open For Everyone' : 'Lock For Everyone'}
              </button>
              <button
                type="button"
                onClick={() => handleVisibilityAction('logout')}
                className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white font-mono text-xs uppercase border-0 cursor-pointer"
                title="Clear your personal session cookie"
              >
                Lock My Session
              </button>
            </div>
          </div>

          {/* Direct-to-Hugging-Face Uploader */}
          <div className="flex flex-col gap-3 bg-black/35 p-3.5 border border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                Direct Upload (No 100MB Limit)
              </span>
              <button
                type="button"
                onClick={fetchFolders}
                className="text-[11px] font-mono text-[#38bdf8] bg-transparent border-0 cursor-pointer"
              >
                Refresh
              </button>
            </div>

            <select
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              className="w-full px-3 py-2 bg-black/60 border border-white/15 text-white font-mono text-xs outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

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
                onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
              />
              {selectedFiles.length > 0
                ? `${selectedFiles.length} file(s) selected (${(
                    selectedFiles.reduce((a, b) => a + b.size, 0) /
                    (1024 * 1024)
                  ).toFixed(2)} MB)`
                : 'Tap to select Photos or Videos'}
            </label>

            {uploading && (
              <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            <button
              type="button"
              disabled={uploading || selectedFiles.length === 0}
              onClick={handleUpload}
              className="w-full py-2.5 bg-[#38bdf8] disabled:opacity-40 text-black font-mono text-xs font-bold uppercase border-0 cursor-pointer"
            >
              {uploading ? `Uploading ${progressPct}%...` : 'Upload Directly to Hugging Face'}
            </button>

            {uploadStatus && (
              <div className="text-[11px] font-mono text-neutral-300 whitespace-pre-wrap break-all">
                {uploadStatus}
              </div>
            )}
          </div>
        </div>
      )}
    </HoloModal>
  );
};

export default AdminControlModal;
