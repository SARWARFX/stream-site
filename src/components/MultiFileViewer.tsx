import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { StageMediaItem } from '../types';
import { getMediaUrl, getVideoStreamUrl } from '../utils/imageUrlResolver';
import { resolveStaticVideoThumbnail } from '../utils/thumbnailResolver';
import { isPhotoExtension } from '../utils/mediaTypeDetector';

export interface MultiFileViewerProps {
  isOpen: boolean;
  cachedPhotos: StageMediaItem[];
  cachedShorts: StageMediaItem[];
  cachedClips: StageMediaItem[];
  onClose: () => void;
}

interface OpenFrameState {
  id: string;
  item: StageMediaItem;
  kind: 'image' | 'video';
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  zoom: number;
  speed: number;
  z: number;
  playing: boolean;
}

function getItemKey(item: StageMediaItem, fallbackIdx: number): string {
  return String(item.id || item.path || item.url || item.name || fallbackIdx);
}

function getItemKind(item: StageMediaItem, fallback: 'image' | 'video'): 'image' | 'video' {
  if (item.type === 'image' || isPhotoExtension(item.path || item.url || item.name || '')) return 'image';
  if (item.type === 'video' || item.mediaType === 'short') return 'video';
  return fallback;
}

export const MultiFileViewer: React.FC<MultiFileViewerProps> = ({
  isOpen,
  cachedPhotos,
  cachedShorts,
  cachedClips,
  onClose,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const zCounterRef = useRef(50);
  const videoElsRef = useRef<Record<string, HTMLVideoElement | null>>({});

  const [showPicker, setShowPicker] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [frames, setFrames] = useState<OpenFrameState[]>([]);
  const [activeUnmutedId, setActiveUnmutedId] = useState<string | null>(null);
  const [visibleUiIds, setVisibleUiIds] = useState<Set<string>>(new Set());
  const [stageUiVisible, setStageUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const uiTimersRef = useRef<Record<string, number>>({});
  const stageTimerRef = useRef<number | null>(null);

  const wakeStageUi = useCallback(() => {
    setStageUiVisible(true);
    if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
    stageTimerRef.current = window.setTimeout(() => setStageUiVisible(false), 3000);
  }, []);

  const wakeFrameUi = useCallback((id: string) => {
    wakeStageUi();
    setVisibleUiIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    if (uiTimersRef.current[id]) window.clearTimeout(uiTimersRef.current[id]);
    uiTimersRef.current[id] = window.setTimeout(() => {
      setVisibleUiIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 3000);
  }, [wakeStageUi]);

  useEffect(() => {
    return () => {
      if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
      Object.values(uiTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (!showPicker && isOpen) wakeStageUi();
  }, [showPicker, isOpen, wakeStageUi]);

  const catalog = React.useMemo(() => {
    const out: { id: string; item: StageMediaItem; kind: 'image' | 'video' }[] = [];
    const seen = new Set<string>();
    const push = (list: StageMediaItem[], fallbackKind: 'image' | 'video') => {
      list.forEach((item, i) => {
        const id = getItemKey(item, out.length + i);
        if (seen.has(id)) return;
        seen.add(id);
        out.push({ id, item, kind: getItemKind(item, fallbackKind) });
      });
    };
    push(cachedPhotos, 'image');
    push(cachedShorts, 'video');
    push(cachedClips, 'video');
    return out;
  }, [cachedPhotos, cachedShorts, cachedClips]);

  // Track fullscreen state (manual toggle only — no auto-fullscreen on open)
  useEffect(() => {
    if (!isOpen) return;
    setShowPicker(true);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    onFsChange();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) handleExit();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!document.fullscreenElement) {
      if (el && el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const releaseVideo = useCallback((id: string) => {
    const v = videoElsRef.current[id];
    if (v) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {}
      delete videoElsRef.current[id];
    }
  }, []);

  const handleExit = useCallback(() => {
    Object.keys(videoElsRef.current).forEach(releaseVideo);
    setFrames([]);
    setSelectedIds(new Set());
    setActiveUnmutedId(null);
    setShowPicker(true);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose, releaseVideo]);

  const handleOpenSelected = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const margin = 16;
    const topStart = 20;
    const gap = 14;

    setFrames((prev) => {
      const existing = new Set(prev.map((f) => f.id));
      const newEntries = catalog.filter((e) => selectedIds.has(e.id) && !existing.has(e.id));
      if (newEntries.length === 0) return prev;

      // Smart side-by-side shelf layout: zero overlap whenever screen space permits
      const placed = [...prev];
      let cursorX = margin;
      let cursorY = topStart;
      let rowH = 0;
      let overflowPass = 0;

      // If frames already exist, start after the rightmost/bottommost occupied spot
      if (prev.length > 0) {
        const last = prev[prev.length - 1];
        cursorX = last.x + last.w + gap;
        cursorY = last.y;
        rowH = last.h;
      }

      for (const entry of newEntries) {
        const isVid = entry.kind === 'video';
        const w = isVid ? Math.min(300, Math.round(vw * 0.44)) : Math.min(220, Math.round(vw * 0.36));
        const h = isVid ? Math.round(w * 0.62) : Math.round(w * 1.38);

        if (cursorX + w > vw - margin && cursorX > margin) {
          cursorX = margin + overflowPass * 22;
          cursorY += rowH + gap;
          rowH = 0;
        }
        if (cursorY + h > vh - margin && cursorY > topStart) {
          overflowPass++;
          cursorX = margin + (overflowPass % 4) * 26;
          cursorY = topStart + (overflowPass % 4) * 22;
          rowH = 0;
        }

        placed.push({
          id: entry.id,
          item: entry.item,
          kind: entry.kind,
          x: Math.max(margin, Math.min(vw - w - margin, cursorX)),
          y: Math.max(topStart, Math.min(vh - h - margin, cursorY)),
          w,
          h,
          rot: 0,
          zoom: 1,
          speed: 1,
          z: ++zCounterRef.current,
          playing: true,
        });

        cursorX += w + gap;
        if (h > rowH) rowH = h;
      }

      return placed;
    });
    setSelectedIds(new Set());
    setShowPicker(false);
  }, [catalog, selectedIds]);

  const closeFrame = useCallback(
    (id: string) => {
      releaseVideo(id);
      setActiveUnmutedId((prev) => (prev === id ? null : prev));
      setFrames((prev) => {
        const next = prev.filter((f) => f.id !== id);
        if (next.length === 0) setShowPicker(true);
        return next;
      });
    },
    [releaseVideo]
  );

  const bringToFront = useCallback((id: string) => {
    const z = ++zCounterRef.current;
    setFrames((prev) => prev.map((f) => (f.id === id ? { ...f, z } : f)));
  }, []);

  const togglePlay = useCallback((id: string) => {
    setFrames((prev) =>
      prev.map((f) => {
        if (f.id !== id || f.kind !== 'video') return f;
        const nextPlay = !f.playing;
        const v = videoElsRef.current[id];
        if (v) {
          if (nextPlay) v.play().catch(() => {});
          else v.pause();
        }
        return { ...f, playing: nextPlay };
      })
    );
  }, []);

  const cycleSpeed = useCallback((id: string) => {
    const SPEEDS = [0.5, 1, 1.5, 2];
    setFrames((prev) =>
      prev.map((f) => {
        if (f.id !== id || f.kind !== 'video') return f;
        const idx = SPEEDS.indexOf(f.speed);
        const nextSpeed = SPEEDS[(idx + 1) % SPEEDS.length];
        const v = videoElsRef.current[id];
        if (v) v.playbackRate = nextSpeed;
        return { ...f, speed: nextSpeed };
      })
    );
  }, []);

  const toggleMute = useCallback((id: string) => {
    // Only ONE unmuted video allowed at a time; all videos default to muted
    setActiveUnmutedId((prev) => {
      const next = prev === id ? null : id;
      Object.entries(videoElsRef.current).forEach(([vidId, el]) => {
        if (el) el.muted = vidId !== next;
      });
      return next;
    });
  }, []);

  if (!isOpen) return null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[9999] bg-black text-white overflow-hidden select-none"
      style={{ backgroundColor: '#000000' }}
    >
      {/* Step 1: Cached File Picker */}
      {showPicker && (
        <div className="absolute inset-0 z-20 bg-black flex flex-col p-4 sm:p-5 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/15 mb-4">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-white">Select Cached Files</h2>
              <p className="text-[12px] text-white/55">
                All videos start muted in continuous loop. Only 1 video can play sound at once.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {frames.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPicker(false)}
                  className="px-3 py-1.5 text-[12px] font-semibold bg-white/10 border border-white/20 text-white cursor-pointer"
                >
                  Back to Stage ({frames.length})
                </button>
              )}
              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={handleOpenSelected}
                className="px-3.5 py-1.5 text-[12px] font-semibold bg-[#0071e3] border border-[#0071e3] text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Open Selected ({selectedIds.size})
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className={`px-3 py-1.5 text-[12px] font-semibold border cursor-pointer flex items-center gap-1.5 ${
                  isFullscreen
                    ? 'bg-[#0071e3]/20 border-[#0071e3] text-[#38bdf8]'
                    : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                }`}
              >
                <span>{isFullscreen ? '⤡' : '⛶'}</span>
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="px-3 py-1.5 text-[12px] font-semibold bg-white/10 border border-white/20 text-white hover:bg-[#ff3b30] hover:border-[#ff3b30] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          {catalog.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-white/50 text-xs tracking-widest uppercase">
              // NO CACHED FILES YET
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
              {catalog.map(({ id, item, kind }) => {
                const isSel = selectedIds.has(id);
                const thumb =
                  (item as any).thumbnail ||
                  (kind === 'video' ? resolveStaticVideoThumbnail(item) : '') ||
                  item.poster ||
                  getMediaUrl(item.url || '');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(id)) next.delete(id);
                        else next.add(id);
                        return next;
                      });
                    }}
                    className={`relative ${
                      kind === 'video' ? 'aspect-video' : 'aspect-[9/13]'
                    } p-0 overflow-hidden bg-[#111] border-2 cursor-pointer transition-all ${
                      isSel ? 'border-[#38bdf8] shadow-[0_0_0_2px_rgba(56,189,248,0.35)]' : 'border-white/15'
                    }`}
                  >
                    <img src={thumb} alt="" loading="lazy" className="w-full h-full object-cover block" />
                    <span className="absolute top-1.5 left-1.5 text-[9px] font-bold uppercase tracking-wider bg-black/75 text-white px-1.5 py-0.5">
                      {kind}
                    </span>
                    <span
                      className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border ${
                        isSel
                          ? 'bg-[#38bdf8] border-[#38bdf8] text-black'
                          : 'bg-black/60 border-white/60 text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Pure Black Floating Stage */}
      {!showPicker && (
        <div
          onPointerDown={() => wakeStageUi()}
          className="absolute inset-0 bg-black overflow-hidden"
        >
          <div
            className={`fixed top-2.5 right-3 z-[950] flex items-center gap-1.5 transition-opacity duration-300 ${
              stageUiVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowPicker(true);
              }}
              className="px-3 py-1.5 text-[11px] font-semibold bg-black/80 border border-white/25 text-white hover:bg-[#0071e3] cursor-pointer"
            >
              + Add Files
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFullscreen();
              }}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className={`px-3 py-1.5 text-[11px] font-semibold border cursor-pointer ${
                isFullscreen
                  ? 'bg-[#0071e3]/25 border-[#0071e3] text-[#38bdf8]'
                  : 'bg-black/80 border-white/25 text-white hover:bg-[#0071e3]'
              }`}
            >
              {isFullscreen ? '⤡ Exit Full' : '⛶ Fullscreen'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleExit();
              }}
              className="px-3 py-1.5 text-[11px] font-semibold bg-black/80 border border-white/25 text-white hover:bg-[#ff3b30] hover:border-[#ff3b30] cursor-pointer"
            >
              ✕ Exit
            </button>
          </div>

          {frames.map((frame) => {
            const isVid = frame.kind === 'video';
            const isMuted = activeUnmutedId !== frame.id;
            const mediaSrc = isVid
              ? getVideoStreamUrl(frame.item) || getMediaUrl(frame.item.url || '')
              : getMediaUrl(frame.item.url || (frame.item as any).thumbnail || '');

            const showControls = visibleUiIds.has(frame.id) || (isVid && !frame.playing);
            const ctrlCls = showControls
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto';

            const startDragMove = (e: React.PointerEvent<HTMLElement>, allowTapToggle: boolean) => {
              if (allowTapToggle && (e.target as HTMLElement).closest('button')) return;
              e.stopPropagation();
              wakeFrameUi(frame.id);
              bringToFront(frame.id);
              const el = e.currentTarget;
              const sx = e.clientX;
              const sy = e.clientY;
              const ox = frame.x;
              const oy = frame.y;
              let moved = false;
              el.setPointerCapture(e.pointerId);

              const onMove = (ev: PointerEvent) => {
                const dx = ev.clientX - sx;
                const dy = ev.clientY - sy;
                if (Math.hypot(dx, dy) > 4) moved = true;
                setFrames((prev) =>
                  prev.map((f) => (f.id === frame.id ? { ...f, x: ox + dx, y: oy + dy } : f))
                );
              };
              const onUp = (ev: PointerEvent) => {
                el.removeEventListener('pointermove', onMove);
                el.removeEventListener('pointerup', onUp);
                el.removeEventListener('pointercancel', onUp);
                try {
                  el.releasePointerCapture(ev.pointerId);
                } catch {}
                if (allowTapToggle && isVid && !moved) togglePlay(frame.id);
              };
              el.addEventListener('pointermove', onMove);
              el.addEventListener('pointerup', onUp);
              el.addEventListener('pointercancel', onUp);
            };

            const startResize = (e: React.PointerEvent<HTMLElement>) => {
              e.stopPropagation();
              bringToFront(frame.id);
              const el = e.currentTarget;
              const sx = e.clientX;
              const sy = e.clientY;
              const ow = frame.w;
              const oh = frame.h;
              el.setPointerCapture(e.pointerId);

              const onMove = (ev: PointerEvent) => {
                const dw = ev.clientX - sx;
                const dh = ev.clientY - sy;
                setFrames((prev) =>
                  prev.map((f) =>
                    f.id === frame.id
                      ? {
                          ...f,
                          w: Math.max(120, Math.min(window.innerWidth - 16, ow + dw)),
                          h: Math.max(95, Math.min(window.innerHeight - 16, oh + dh)),
                        }
                      : f
                  )
                );
              };
              const onUp = (ev: PointerEvent) => {
                el.removeEventListener('pointermove', onMove);
                el.removeEventListener('pointerup', onUp);
                el.removeEventListener('pointercancel', onUp);
                try {
                  el.releasePointerCapture(ev.pointerId);
                } catch {}
              };
              el.addEventListener('pointermove', onMove);
              el.addEventListener('pointerup', onUp);
              el.addEventListener('pointercancel', onUp);
            };

            return (
              <div
                key={frame.id}
                onPointerDown={(e) => startDragMove(e, true)}
                className="group fixed bg-[#0b0d12] border border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.85)] overflow-hidden"
                style={{
                  left: `${frame.x}px`,
                  top: `${frame.y}px`,
                  width: `${frame.w}px`,
                  height: `${frame.h}px`,
                  zIndex: frame.z,
                  touchAction: 'none',
                }}
              >
                <div className="w-full h-full overflow-hidden flex items-center justify-center">
                  {(() => {
                    const isQuarter = Math.abs(frame.rot) % 180 === 90;
                    const mediaStyle: React.CSSProperties = {
                      width: isQuarter ? `${frame.h}px` : '100%',
                      height: isQuarter ? `${frame.w}px` : '100%',
                      maxWidth: 'none',
                      maxHeight: 'none',
                      flexShrink: 0,
                      transform: `rotate(${frame.rot}deg) scale(${frame.zoom})`,
                      transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                    };
                    return isVid ? (
                      <video
                        ref={(el) => {
                          videoElsRef.current[frame.id] = el;
                          if (el) {
                            el.muted = isMuted;
                            el.playbackRate = frame.speed;
                          }
                        }}
                        src={mediaSrc}
                        autoPlay
                        loop
                        muted={isMuted}
                        playsInline
                        className="object-cover pointer-events-none block"
                        style={mediaStyle}
                      />
                    ) : (
                      <img
                        src={mediaSrc}
                        alt=""
                        draggable={false}
                        className="object-cover pointer-events-none block"
                        style={mediaStyle}
                      />
                    );
                  })()}
                </div>

                {/* Top-Left: Move Handle (auto-hides after 3s, reappears on touch) */}
                <button
                  type="button"
                  onPointerDown={(e) => startDragMove(e, false)}
                  title="Move Frame"
                  className={`absolute top-1 left-1 z-10 w-7 h-7 bg-black/78 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-grab active:cursor-grabbing hover:bg-[#0071e3] transition-opacity duration-200 ${ctrlCls}`}
                >
                  ✥
                </button>

                {/* Top-Right: Rotate 90° (auto-hides after 3s, reappears on touch) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    wakeFrameUi(frame.id);
                    bringToFront(frame.id);
                    setFrames((prev) =>
                      prev.map((f) => {
                        if (f.id !== frame.id) return f;
                        const cx = f.x + f.w / 2;
                        const cy = f.y + f.h / 2;
                        const nw = f.h;
                        const nh = f.w;
                        const vw = window.innerWidth;
                        const vh = window.innerHeight;
                        const nx = Math.max(8, Math.min(vw - nw - 8, cx - nw / 2));
                        const ny = Math.max(8, Math.min(vh - nh - 8, cy - nh / 2));
                        return {
                          ...f,
                          x: nx,
                          y: ny,
                          w: nw,
                          h: nh,
                          rot: f.rot + 90,
                        };
                      })
                    );
                  }}
                  title="Rotate 90°"
                  className={`absolute top-1 right-1 z-10 w-7 h-7 bg-black/78 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-pointer hover:bg-[#0071e3] transition-opacity duration-200 ${ctrlCls}`}
                >
                  ↻
                </button>

                {/* Bottom-Right: Resize Handle (auto-hides after 3s, reappears on touch) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    wakeFrameUi(frame.id);
                    startResize(e);
                  }}
                  title="Drag to Resize"
                  className={`absolute bottom-1 right-1 z-10 w-7 h-7 bg-black/78 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-nwse-resize hover:bg-[#0071e3] transition-opacity duration-200 ${ctrlCls}`}
                >
                  ⤢
                </button>

                {/* Bottom-Left: Media Controls (auto-hides after 3s, reappears on touch or pause) */}
                <div
                  className={`absolute bottom-1 left-1 z-10 flex items-center gap-1 transition-opacity duration-200 ${ctrlCls}`}
                >
                  {isVid ? (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePlay(frame.id);
                        }}
                        title={frame.playing ? 'Pause' : 'Play'}
                        className="w-7 h-7 bg-black/80 border border-white/30 text-white text-[11px] font-bold flex items-center justify-center cursor-pointer hover:bg-[#0071e3]"
                      >
                        {frame.playing ? '❚❚' : '▶'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          wakeFrameUi(frame.id);
                          cycleSpeed(frame.id);
                        }}
                        title="Playback Speed"
                        className={`h-7 px-1.5 border text-[10px] font-bold flex items-center justify-center cursor-pointer ${
                          frame.speed !== 1
                            ? 'bg-[#0071e3] border-[#38bdf8] text-white'
                            : 'bg-black/80 border-white/30 text-white hover:bg-[#0071e3]'
                        }`}
                      >
                        {frame.speed}x
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMute(frame.id);
                        }}
                        title={isMuted ? 'Unmute' : 'Mute'}
                        className={`w-7 h-7 border text-[11px] font-bold flex items-center justify-center cursor-pointer ${
                          !isMuted
                            ? 'bg-[#0071e3] border-[#38bdf8] text-white'
                            : 'bg-black/80 border-white/30 text-white hover:bg-[#0071e3]'
                        }`}
                      >
                        {isMuted ? '🔇' : '🔊'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFrames((prev) =>
                            prev.map((f) =>
                              f.id === frame.id ? { ...f, zoom: Math.max(0.5, f.zoom - 0.25) } : f
                            )
                          );
                        }}
                        title="Zoom Out"
                        className="w-7 h-7 bg-black/80 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-pointer hover:bg-[#0071e3]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFrames((prev) =>
                            prev.map((f) =>
                              f.id === frame.id ? { ...f, zoom: Math.min(3.5, f.zoom + 0.25) } : f
                            )
                          );
                        }}
                        title="Zoom In"
                        className="w-7 h-7 bg-black/80 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-pointer hover:bg-[#0071e3]"
                      >
                        +
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeFrame(frame.id);
                    }}
                    title="Close Frame"
                    className="w-7 h-7 bg-black/80 border border-white/30 text-white text-xs font-bold flex items-center justify-center cursor-pointer hover:bg-[#ff3b30] hover:border-[#ff3b30]"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MultiFileViewer;
