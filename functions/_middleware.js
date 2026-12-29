const REPO_ID = "SARWARFX/stream-directory";

const WALLPAPER_PATH = "Shorts/Older/INDEX_84.mp4";
const PORTRAIT_BG_PATH = "Photographs/Favorite/webmedia-serial-33.jpg";

const SLIDESHOW_PATHS = [
  "Photographs/Favorite/webmedia-serial-36.jpg",
  "Photographs/Favorite/webmedia-serial-31.jpg",
  "Photographs/Favorite/Akhi1.jpeg",
  "Photographs/2027/file- 24.jpg",
  "Photographs/2027/file- 18.jpg",
  "Photographs/2027/Kriti2.jpg",
  "Photographs/2027/kar.jpg",
  "Photographs/2027/jacq (9).jpg",
  "Photographs/2027/jacq (1).jpg",
  "Photographs/2027/TSMOU (2).jpg",
  "Photographs/2027/TSMOU (1).jpg",
  "Photographs/2026/Priyanka Chopra.jpg",
  "Photographs/2026/webmedia-serial-242.jpeg",
  "Photographs/2026/webmedia-serial-215.png",
  "Photographs/2026/webmedia-serial-205.jpg",
  "Photographs/2026/webmedia-serial-200.jpg",
  "Photographs/2026/webmedia-serial-189.jpg",
  "Photographs/2026/webmedia-serial-188.jpg",
  "Photographs/2026/webmedia-serial-179.jpg",
  "Photographs/2025/images.webp",
  "Photographs/2026/article.jpg",
  "Photographs/2025/webmedia-serial-162.jpeg",
  "Photographs/2025/webmedia-serial-160.jpeg",
  "Photographs/2025/webmedia-serial-152.webp",
  "Photographs/2025/webmedia-serial-134.jpg",
  "Photographs/2025/webmedia-serial-119.jpg",
  "Photographs/2025/webmedia-serial-88.jpg",
  "Photographs/2025/webmedia-serial-83.jpeg",
  "Photographs/2025/webmedia-serial-78.jpeg",
  "Photographs/Older/Capturey.PNG",
];

const VIDEO_PATHS = [
  "Video Clips/Favorite/webmedia-serial-496.mp4",
  "Video Clips/Favorite/webmedia-serial-476.mp4",
  "Video Clips/Favorite/webmedia-serial-467.mp4",
  "Video Clips/Favorite/webmedia-serial-462.mp4",
  "Video Clips/Favorite/webmedia-serial-458.mp4",
  "Video Clips/Favorite/webmedia-serial-463.mp4",
  "Video Clips/Favorite/webmedia-serial-450.mp4",
  "Video Clips/Favorite/webmedia-serial-449.mp4",
  "Video Clips/Favorite/webmedia-serial-445.mp4",
  "Video Clips/Favorite/webmedia-serial-443.mp4",
  "Video Clips/Favorite/webmedia-serial-442.mp4",
  "Video Clips/Favorite/webmedia-serial-437.mp4",
  "Video Clips/Favorite/Neela Mami4.mp4",
  "Video Clips/Favorite/Konika anty.mp4",
  "Video Clips/Favorite/beauty& Sarwar 2.mp4",
  "Video Clips/Favorite/batch_progress_converter2.mp4",
  "Video Clips/2027/Sarwar&Tanzila.mp4",
  "Video Clips/2027/webmedia-serial-426.mp4",
  "Video Clips/2025/file- 10.mp4",
  "Video Clips/Older/Clip (23).mp4",
  "Video Clips/Older/Sarwar&Neela mami.mp4",
  "Video Clips/Older/webmedia-serial-357.mp4",
  "Video Clips/Older/satals.mp4",
  "Video Clips/Older/webmedia-serial-359.mp4",
];

async function proxyHiddenAsset(request, env, assetPath) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const encodedPath = assetPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const cacheBust = assetPath === "Video Clips/Favorite/Neela Mami4.mp4" ? "?v=fbba978" : "";
  const hfUrl = `https://huggingface.co/datasets/${REPO_ID}/resolve/main/${encodedPath}${cacheBust}`;

  const forwardHeaders = new Headers();
  const range = request.headers.get("Range");
  if (range) forwardHeaders.set("Range", range);
  if (env.HF_TOKEN) forwardHeaders.set("Authorization", `Bearer ${env.HF_TOKEN}`);

  const hfRes = await fetch(hfUrl, {
    method: request.method,
    headers: forwardHeaders,
    redirect: "follow",
    cf: {
      cacheEverything: true,
      cacheTtl: 31536000,
    },
  });

  const headers = new Headers(hfRes.headers);
  for (const key of [...headers.keys()]) {
    const lower = key.toLowerCase();
    if (
      lower.startsWith("x-hf-") ||
      lower.startsWith("x-linked-") ||
      lower === "x-repo-commit" ||
      lower === "x-xet-hash" ||
      lower === "x-request-id" ||
      lower === "set-cookie"
    ) {
      headers.delete(key);
    }
  }
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=86400");

  return new Response(hfRes.body, {
    status: hfRes.status,
    statusText: hfRes.statusText,
    headers,
  });
}

let cachedThumbManifest = null;
let cachedThumbManifestAt = 0;

async function getThumbManifest(env) {
  const now = Date.now();
  if (cachedThumbManifest && now - cachedThumbManifestAt < 300000) {
    return cachedThumbManifest;
  }
  try {
    const headers = new Headers();
    if (env.HF_TOKEN) headers.set("Authorization", `Bearer ${env.HF_TOKEN}`);
    const res = await fetch(`https://huggingface.co/datasets/${REPO_ID}/resolve/main/thumbnails.json`, {
      headers,
      redirect: "follow",
      cf: { cacheEverything: true, cacheTtl: 3600 },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === "object") {
        cachedThumbManifest = data;
        cachedThumbManifestAt = now;
        return data;
      }
    }
  } catch {}
  return cachedThumbManifest || {};
}

async function resolveVideoThumbnailPath(env, videoPath, fallbackPhotoIdx = 0) {
  const manifest = await getThumbManifest(env);
  if (manifest && typeof manifest === "object") {
    if (typeof manifest[videoPath] === "string" && manifest[videoPath]) {
      return manifest[videoPath].replace(/^\/+/, "");
    }
    const targetLower = videoPath.replace(/\\/g, "/").toLowerCase();
    const targetStem = (targetLower.split("/").pop() || "").replace(/\.[^/.]+$/, "");
    for (const [k, v] of Object.entries(manifest)) {
      if (typeof v !== "string" || !v) continue;
      const kLower = k.replace(/\\/g, "/").toLowerCase();
      if (kLower === targetLower) return v.replace(/^\/+/, "");
      const kStem = (kLower.split("/").pop() || "").replace(/\.[^/.]+$/, "");
      if (targetStem && kStem === targetStem) return v.replace(/^\/+/, "");
    }
  }
  return SLIDESHOW_PATHS[Math.abs(fallbackPhotoIdx) % SLIDESHOW_PATHS.length];
}

function resolveHiddenAssetPath(pathname) {
  if (pathname === "/_v/w" || pathname === "/_v/short") return WALLPAPER_PATH;
  if (pathname === "/_v/m") return PORTRAIT_BG_PATH;

  const photoMatch = /^\/_v\/p\/(\d+)$/.exec(pathname);
  if (photoMatch) {
    const idx = Number(photoMatch[1]);
    if (Number.isInteger(idx) && idx >= 0 && idx < SLIDESHOW_PATHS.length) {
      return SLIDESHOW_PATHS[idx];
    }
  }

  const clipMatch = /^\/_v\/c\/(\d+)$/.exec(pathname);
  if (clipMatch) {
    const idx = Number(clipMatch[1]);
    if (Number.isInteger(idx) && idx >= 0 && idx < VIDEO_PATHS.length) {
      return VIDEO_PATHS[idx];
    }
  }

  return null;
}

function buildOfflineHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sarwar's Archive</title>
<link id="dynamic-favicon" rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Science+Gothic:wght@400..800&family=Firjar:wdth,wght@75..125,400..800&display=swap">
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  html,body{
    width:100%;height:100%;height:100dvh;overflow:hidden;
    background:#030407;user-select:none;-webkit-user-select:none;
    touch-action:manipulation;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
  }
  html,#intro{scrollbar-width:thin;scrollbar-color:rgba(56,189,248,0.38) #05080e}
  ::-webkit-scrollbar{width:7px;height:7px}
  ::-webkit-scrollbar-track{background:#05080e}
  ::-webkit-scrollbar-thumb{background:rgba(56,189,248,0.28);border-radius:0;border:1px solid rgba(56,189,248,0.14)}
  ::-webkit-scrollbar-thumb:hover{background:rgba(56,189,248,0.55);border-color:rgba(56,189,248,0.45)}
  ::-webkit-scrollbar-thumb:active{background:#38bdf8}
  ::-webkit-scrollbar-corner{background:#05080e}
  .login-overlay{
    position:fixed;inset:0;z-index:120;padding:16px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,0.45);
    opacity:0;pointer-events:none;transition:opacity 0.2s ease;
  }
  body.login-open .login-overlay{opacity:1;pointer-events:auto}
  .gate-box{
    width:100%;max-width:420px;padding:24px;border-radius:0;border:none;outline:none;color:#fff;
    font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
    background:rgba(10,14,23,0.58);
    backdrop-filter:blur(32px) saturate(190%);-webkit-backdrop-filter:blur(32px) saturate(190%);
    box-shadow:0 30px 80px rgba(0,0,0,0.75),0 0 1px rgba(255,255,255,0.2) inset;
    display:flex;flex-direction:column;gap:14px;
    transform:scale(0.96);transition:transform 0.2s ease;cursor:default;
  }
  body.login-open .gate-box{transform:scale(1)}
  .notif-head{display:flex;align-items:center;justify-content:space-between}
  .tag{
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    font-size:12px;font-weight:700;letter-spacing:0.02em;margin:0;
    display:flex;align-items:center;gap:9px;color:#ef4444;
  }
  .ping-sq{
    display:inline-block;width:9px;height:9px;flex-shrink:0;
    background:currentColor;box-shadow:0 0 8px currentColor;
    animation:pulseSq 1.4s ease-in-out infinite;
  }
  @keyframes pulseSq{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.45;transform:scale(0.85)}}
  .close-x{
    display:flex;align-items:center;justify-content:center;width:28px;height:28px;
    background:transparent;border:none;outline:none;border-radius:0;
    color:rgba(255,255,255,0.55);font-family:monospace;font-size:16px;cursor:pointer;
  }
  .close-x:hover{color:#fff}
  .field{
    width:100%;border-radius:0;border:1px solid rgba(255,255,255,0.16);
    background:rgba(3,5,8,0.55);color:#fff;padding:12px 14px;margin-bottom:8px;
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    font-size:13px;line-height:1.5;letter-spacing:0.1em;outline:none;
  }
  #gate-key-in{-webkit-text-security:disc}
  .field::placeholder{color:rgba(148,163,184,0.65);letter-spacing:0.06em}
  .field:focus{border-color:rgba(255,255,255,0.45)}
  .err{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;color:#f87171;min-height:16px;margin-bottom:8px}
  .pin-footer{
    background:rgba(3,5,8,0.45);padding:10px 12px;
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:10px;
  }
  .status-tag{font-weight:700;color:#ef4444}
  .btn{
    width:auto;border-radius:0;border:none;padding:8px 16px;
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    font-size:11.5px;font-weight:700;letter-spacing:0.06em;
    background:#f8fafc;color:#050608;cursor:pointer;transition:opacity 0.15s ease;
  }
  .btn:hover{opacity:0.9}
  .btn:disabled{opacity:0.55;cursor:wait}
  .stay-row{
    display:flex;align-items:center;gap:8px;cursor:pointer;
    font-size:12px;color:rgba(255,255,255,0.78);user-select:none;
  }
  .stay-row input{
    width:14px;height:14px;accent-color:#38bdf8;cursor:pointer;margin:0;
  }
  .gate-box.wide{max-width:480px}
  .top-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.1)}
  .top-actions .ok-lbl{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;font-weight:700;color:#34d399;letter-spacing:0.06em}
  .top-btns{display:flex;gap:6px}
  .btn-visit{padding:6px 11px;background:#38bdf8;color:#05080e;border:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;font-weight:700;cursor:pointer;text-transform:uppercase}
  .btn-out{padding:6px 10px;background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.4);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;font-weight:700;cursor:pointer;text-transform:uppercase}
  .up-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .up-sel{width:100%;padding:8px 10px;background:rgba(0,0,0,0.65);border:1px solid rgba(255,255,255,0.15);color:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;outline:none}
  .up-drop{display:block;padding:12px;border:1px dashed rgba(56,189,248,0.45);text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;color:#cbd5e1;cursor:pointer}
  .up-btn{position:relative;width:100%;height:38px;overflow:hidden;border:1px solid #38bdf8;background:#38bdf8;color:#05080e;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;font-weight:700;text-transform:uppercase;cursor:pointer;display:flex;align-items:center;justify-content:center}
  .up-btn:disabled{opacity:0.45;cursor:not-allowed}
  .up-btn.busy{background:#0b1220;border-color:rgba(255,255,255,0.18);color:#fff;cursor:wait}
  .up-btn.done{background:#10b981;border-color:#10b981;color:#05080e}
  .up-fill{position:absolute;left:0;top:0;bottom:0;width:0%;background:linear-gradient(90deg,#0284c7,#38bdf8);transition:width 0.15s linear}
  .up-txt{position:relative;z-index:2;padding:0 8px}
  .up-meta{display:flex;justify-content:space-between;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:#94a3b8}
  .up-status{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#cbd5e1;word-break:break-word}
  .up-results{display:flex;flex-direction:column;gap:6px;max-height:130px;overflow-y:auto;border-top:1px solid rgba(255,255,255,0.1);padding-top:8px}
  .up-res-item{background:rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.1);padding:7px 9px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;display:flex;flex-direction:column;gap:3px}
  .up-res-item a{color:#38bdf8;text-decoration:none}
  .up-res-item a:hover{text-decoration:underline}
  /* === AI Photo Studio (Public Landing Page — Apple Light) === */
  .ps-app{
    position:fixed;inset:0;z-index:90;
    display:flex;flex-direction:column;height:100dvh;width:100%;
    background:#f5f5f7;color:#1d1d1f;
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Segoe UI",Roboto,sans-serif;
    -webkit-font-smoothing:antialiased;overflow:hidden;
  }
  .ps-topbar{
    height:52px;flex-shrink:0;
    background:rgba(255,255,255,0.9);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
    border-bottom:1px solid rgba(0,0,0,0.09);
    display:flex;align-items:center;justify-content:space-between;
    padding:0 12px;gap:8px;z-index:20;
  }
  .ps-top-l,.ps-top-r{display:flex;align-items:center;gap:6px}
  .ps-brand{font-size:13px;font-weight:700;letter-spacing:-0.01em;margin-right:4px;display:flex;align-items:center;gap:6px;cursor:default}
  .ps-dot{width:8px;height:8px;border-radius:50%;background:#0071e3}
  .ps-btn{
    height:32px;padding:0 10px;border:1px solid rgba(0,0,0,0.09);
    background:#fff;color:#1d1d1f;font-family:inherit;font-size:12px;font-weight:600;
    border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;
    transition:background .15s,border-color .15s,color .15s,opacity .15s;white-space:nowrap;
  }
  .ps-btn:hover:not(:disabled){background:#ebebef}
  .ps-btn:disabled{opacity:0.4;cursor:not-allowed}
  .ps-btn-pri{background:#0071e3;border-color:#0071e3;color:#fff}
  .ps-btn-pri:hover:not(:disabled){background:#0077ed}
  .ps-btn-act{background:rgba(0,113,227,0.1);border-color:#0071e3;color:#0071e3}
  .ps-btn-ico{width:32px;padding:0;font-size:14px}
  @keyframes psPulseRec{0%,100%{box-shadow:0 0 0 0 rgba(255,59,48,.55)}50%{box-shadow:0 0 0 6px rgba(255,59,48,0)}}
  .ps-btn-rec{background:#ff3b30!important;border-color:#ff3b30!important;color:#fff!important;animation:psPulseRec 1.1s infinite}
  .ps-workspace{flex:1;display:flex;min-height:0;overflow:hidden}
  .ps-stage-wrap{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0;position:relative;background:#ebebf0}
  .ps-stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:16px;touch-action:none}
  .ps-canvas-box{
    position:relative;display:inline-flex;align-items:center;justify-content:center;
    box-shadow:0 18px 48px rgba(0,0,0,0.16);border-radius:6px;overflow:hidden;
    max-width:100%;max-height:100%;
    background-image:linear-gradient(45deg,#d8d8de 25%,transparent 25%),linear-gradient(-45deg,#d8d8de 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d8d8de 75%),linear-gradient(-45deg,transparent 75%,#d8d8de 75%);
    background-size:18px 18px;background-position:0 0,0 9px,9px -9px,-9px 0;background-color:#f4f4f7;
  }
  .ps-canvas-box canvas{display:block;max-width:100%;max-height:100%;width:auto;height:auto;user-select:none;-webkit-user-drag:none}
  #psBeforeCanvas,#psMaskCanvas{position:absolute;inset:0;width:100%;height:100%}
  #psBeforeCanvas{pointer-events:none;z-index:2}
  #psMaskCanvas{pointer-events:none;z-index:4;opacity:0.72}
  #psMaskCanvas.drawing{pointer-events:auto;cursor:crosshair}
  .ps-crop-ov{position:absolute;inset:0;z-index:8;display:none}
  .ps-crop-ov.active{display:block}
  .ps-crop-rect{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,0.48),0 0 0 1px rgba(0,0,0,0.4) inset;cursor:move;touch-action:none}
  .ps-crop-grid{
    position:absolute;inset:0;pointer-events:none;
    background:
      linear-gradient(to right,rgba(255,255,255,.45) 1px,transparent 1px) 33.33% 0/33.33% 100% no-repeat,
      linear-gradient(to right,rgba(255,255,255,.45) 1px,transparent 1px) 66.66% 0/33.33% 100% no-repeat,
      linear-gradient(to bottom,rgba(255,255,255,.45) 1px,transparent 1px) 0 33.33%/100% 33.33% no-repeat,
      linear-gradient(to bottom,rgba(255,255,255,.45) 1px,transparent 1px) 0 66.66%/100% 33.33% no-repeat;
  }
  .ps-crop-h{position:absolute;width:16px;height:16px;background:#fff;border:2px solid #0071e3;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.3);touch-action:none}
  .ps-crop-h.nw{left:-8px;top:-8px;cursor:nwse-resize}
  .ps-crop-h.ne{right:-8px;top:-8px;cursor:nesw-resize}
  .ps-crop-h.sw{left:-8px;bottom:-8px;cursor:nesw-resize}
  .ps-crop-h.se{right:-8px;bottom:-8px;cursor:nwse-resize}
  .ps-crop-bar{
    position:absolute;bottom:14px;left:50%;transform:translateX(-50%);
    background:rgba(255,255,255,0.94);backdrop-filter:blur(12px);
    padding:6px 8px;border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,0.22);
    display:none;align-items:center;gap:6px;z-index:16;
  }
  .ps-crop-bar.active{display:flex}
  .ps-split-line{position:absolute;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 8px rgba(0,0,0,.45);cursor:ew-resize;z-index:7;display:none}
  .ps-split-h{
    position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
    width:28px;height:28px;border-radius:50%;background:#fff;color:#1d1d1f;
    box-shadow:0 2px 10px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;
  }
  .ps-badge{
    position:absolute;top:10px;padding:3px 8px;font-size:10px;font-weight:700;
    letter-spacing:0.06em;text-transform:uppercase;background:rgba(0,0,0,0.55);color:#fff;border-radius:4px;pointer-events:none;z-index:6;display:none;
  }
  .ps-badge.l{left:10px}.ps-badge.r{right:10px}
  .ps-toast{
    position:absolute;top:12px;left:50%;transform:translateX(-50%);
    background:rgba(29,29,31,0.88);color:#fff;font-size:12px;font-weight:500;
    padding:6px 12px;border-radius:999px;pointer-events:none;opacity:0;transition:opacity .25s;z-index:18;max-width:90%;text-align:center;
  }
  .ps-toast.show{opacity:1}
  .ps-insight{
    padding:6px 12px;background:rgba(0,113,227,0.07);border-top:1px solid rgba(0,113,227,0.16);
    font-size:11.5px;color:#1d1d1f;display:none;align-items:center;justify-content:space-between;gap:8px;
  }
  .ps-insight.show{display:flex}
  .ps-insight strong{color:#0071e3}
  .ps-ai-bar{flex-shrink:0;background:#fff;border-top:1px solid rgba(0,0,0,0.09);padding:8px 10px;display:flex;align-items:center;gap:6px}
  .ps-inp-wrap{
    flex:1;display:flex;align-items:center;background:#f5f5f7;border:1px solid rgba(0,0,0,0.09);
    border-radius:10px;padding:0 5px 0 10px;height:38px;gap:4px;transition:border-color .15s,box-shadow .15s;
  }
  .ps-inp-wrap:focus-within{border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,0.12);background:#fff}
  .ps-inp{
    flex:1;border:0;outline:0;background:transparent;font-family:inherit;font-size:13px;color:#1d1d1f;min-width:0;
    user-select:text;-webkit-user-select:text;
  }
  .ps-inp::placeholder{color:#6e6e73}
  .ps-panel{width:316px;flex-shrink:0;background:#fff;border-left:1px solid rgba(0,0,0,0.09);display:flex;flex-direction:column;min-height:0}
  .ps-tabs{display:grid;grid-template-columns:repeat(6,1fr);border-bottom:1px solid rgba(0,0,0,0.09);flex-shrink:0}
  .ps-tab{
    height:42px;border:0;background:transparent;font-family:inherit;font-size:10.5px;font-weight:600;
    color:#6e6e73;cursor:pointer;position:relative;padding:0 2px;transition:color .15s;
  }
  .ps-tab.active{color:#0071e3}
  .ps-tab.active::after{content:"";position:absolute;left:6px;right:6px;bottom:0;height:2px;background:#0071e3;border-radius:2px 2px 0 0}
  .ps-body{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:12px}
  .ps-pane{display:none;flex-direction:column;gap:12px}
  .ps-pane.active{display:flex}
  .ps-sl-row{display:flex;flex-direction:column;gap:5px}
  .ps-sl-head{display:flex;justify-content:space-between;font-size:12px;font-weight:500}
  .ps-sl-head .val{color:#6e6e73;font-variant-numeric:tabular-nums;font-size:11.5px}
  .ps-app input[type="range"]{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:999px;background:#dcdce1;outline:none;cursor:pointer}
  .ps-app input[type="range"]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;border:1px solid rgba(0,0,0,.18);box-shadow:0 2px 6px rgba(0,0,0,.18);cursor:pointer}
  .ps-presets{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
  .ps-preset{padding:10px 8px;border:1px solid rgba(0,0,0,0.09);border-radius:9px;background:#f5f5f7;font-size:12px;font-weight:600;color:#1d1d1f;cursor:pointer;text-align:center}
  .ps-preset:hover{background:#ebebef}
  .ps-preset.active{border-color:#0071e3;background:rgba(0,113,227,0.08);color:#0071e3}
  .ps-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
  .ps-swatches{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .ps-swatch{width:28px;height:28px;border-radius:50%;border:2px solid rgba(0,0,0,.14);cursor:pointer;padding:0}
  .ps-swatch.active{border-color:#0071e3;box-shadow:0 0 0 2px rgba(0,113,227,.3)}
  .ps-lbl{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6e6e73;margin-bottom:-4px}
  .ps-toggle{display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:600;padding:8px 10px;background:#f5f5f7;border-radius:9px}
  .ps-txt-in{width:100%;height:34px;border:1px solid rgba(0,0,0,0.09);border-radius:8px;padding:0 10px;font-family:inherit;font-size:12.5px;outline:none;user-select:text;-webkit-user-select:text}
  .ps-txt-in:focus{border-color:#0071e3}
  .ps-note{font-size:11px;color:#6e6e73;line-height:1.45;background:#f5f5f7;padding:8px 10px;border-radius:8px}
  .ps-tag-free{display:inline-block;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#0071e3;background:rgba(0,113,227,0.1);padding:2px 6px;border-radius:4px;margin-left:4px}
  .ps-modal-bg{position:fixed;inset:0;background:rgba(0,0,0,0.42);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;z-index:115;padding:16px}
  .ps-modal-bg.open{display:flex}
  .ps-modal{width:100%;max-width:340px;background:#fff;border-radius:14px;padding:18px;box-shadow:0 24px 64px rgba(0,0,0,0.22);display:flex;flex-direction:column;gap:12px;color:#1d1d1f}
  .ps-modal h3{margin:0;font-size:15px}
  .ps-modal-act{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
  @media (max-width:860px){
    .ps-brand .ps-lbl-txt{display:none}
    .ps-workspace{flex-direction:column}
    .ps-panel{width:100%;height:265px;border-left:0;border-top:1px solid rgba(0,0,0,0.09)}
    .ps-stage{padding:10px}
    .ps-btn .ps-bl{display:none}
    .ps-ai-bar{padding:6px 8px;gap:5px}
  }
</style>
</head>
<body>
  <div class="ps-app" id="ps-app">
    <header class="ps-topbar">
      <div class="ps-top-l">
        <div class="ps-brand"><span class="ps-dot"></span><span class="ps-lbl-txt">AI Photo Studio</span></div>
        <button type="button" class="ps-btn" id="psOpenBtn" title="Open Photo from Device">📁 <span class="ps-bl">Open</span></button>
        <input type="file" id="psFileIn" accept="image/*" hidden>
        <button type="button" class="ps-btn" id="psSampleBtn" title="Load Built-In Sample">🖼 <span class="ps-bl">Sample</span></button>
      </div>
      <div class="ps-top-r">
        <button type="button" class="ps-btn" id="psCompareBtn" title="Before / After Split">◧ <span class="ps-bl">Compare</span></button>
        <button type="button" class="ps-btn ps-btn-ico" id="psUndoBtn" title="Undo" disabled>↶</button>
        <button type="button" class="ps-btn ps-btn-ico" id="psRedoBtn" title="Redo" disabled>↷</button>
        <button type="button" class="ps-btn ps-btn-ico" id="psResetBtn" title="Reset All">↺</button>
        <button type="button" class="ps-btn ps-btn-pri" id="psExportBtn">↓ <span class="ps-bl">Export</span></button>
      </div>
    </header>
    <div class="ps-workspace">
      <div class="ps-stage-wrap">
        <div class="ps-stage" id="psStage">
          <div class="ps-toast" id="psToast"></div>
          <div class="ps-canvas-box" id="psCanvasBox">
            <canvas id="psEditCanvas"></canvas>
            <canvas id="psBeforeCanvas"></canvas>
            <canvas id="psMaskCanvas"></canvas>
            <div class="ps-crop-ov" id="psCropOv">
              <div class="ps-crop-rect" id="psCropRect">
                <div class="ps-crop-grid"></div>
                <div class="ps-crop-h nw" data-h="nw"></div>
                <div class="ps-crop-h ne" data-h="ne"></div>
                <div class="ps-crop-h sw" data-h="sw"></div>
                <div class="ps-crop-h se" data-h="se"></div>
              </div>
            </div>
            <div class="ps-badge l" id="psBadgeB">Before</div>
            <div class="ps-badge r" id="psBadgeA">After</div>
            <div class="ps-split-line" id="psSplitLine"><div class="ps-split-h">↔</div></div>
          </div>
          <div class="ps-crop-bar" id="psCropBar">
            <button type="button" class="ps-btn ps-btn-pri" id="psApplyCropBtn">✓ Apply Crop</button>
            <button type="button" class="ps-btn" id="psCancelCropBtn">Cancel</button>
          </div>
        </div>
        <div class="ps-insight" id="psInsight">
          <span id="psInsightTxt"></span>
          <button type="button" class="ps-btn" id="psInsightOk" style="height:24px;padding:0 8px;font-size:11px">OK</button>
        </div>
        <div class="ps-ai-bar">
          <div class="ps-inp-wrap">
            <input type="text" class="ps-inp" id="psAiPrompt" autocomplete="off" placeholder='Describe or speak: "warm sunset", "blur background", "crop square", "make B&amp;W"...'>
            <button type="button" class="ps-btn ps-btn-ico" id="psMicBtn" title="Voice Command (Speech-to-Text)" style="width:28px;height:28px;border:0;background:transparent">🎤</button>
            <button type="button" class="ps-btn ps-btn-pri" id="psAiApplyBtn" style="height:28px;padding:0 10px;border-radius:7px">Apply</button>
          </div>
          <button type="button" class="ps-btn ps-btn-act" id="psAiVisionBtn" title="Analyze image &amp; auto-enhance">✨ <span class="ps-bl">AI Vision</span></button>
        </div>
      </div>
      <aside class="ps-panel">
        <nav class="ps-tabs">
          <button type="button" class="ps-tab active" data-tab="adjust">Adjust</button>
          <button type="button" class="ps-tab" data-tab="crop">Crop</button>
          <button type="button" class="ps-tab" data-tab="erase">Erase</button>
          <button type="button" class="ps-tab" data-tab="bg">BG</button>
          <button type="button" class="ps-tab" data-tab="presets">Looks</button>
          <button type="button" class="ps-tab" data-tab="watermark">Mark</button>
        </nav>
        <div class="ps-body">
          <div class="ps-pane active" id="psPane-adjust"></div>
          <div class="ps-pane" id="psPane-crop">
            <div class="ps-lbl">Interactive Crop</div>
            <button type="button" class="ps-btn ps-btn-pri" id="psToggleCropBtn" style="width:100%">✂ Open Drag-to-Crop Box</button>
            <div class="ps-lbl" style="margin-top:4px">Aspect Ratio</div>
            <div class="ps-chips" id="psAspectGrid"></div>
            <div class="ps-lbl" style="margin-top:4px">Orientation</div>
            <div class="ps-chips">
              <button type="button" class="ps-btn" id="psRotLBtn">↺ 90°</button>
              <button type="button" class="ps-btn" id="psRotRBtn">↻ 90°</button>
              <button type="button" class="ps-btn" id="psFlipHBtn">⇄ Flip H</button>
            </div>
            <div class="ps-chips">
              <button type="button" class="ps-btn" id="psFlipVBtn">⇅ Flip V</button>
            </div>
            <div class="ps-note">Drag corners or box directly on the photo, then hit <strong>Apply Crop</strong>. Full Undo/Redo supported.</div>
          </div>
          <div class="ps-pane" id="psPane-erase">
            <div class="ps-lbl">Object &amp; Text Remover <span class="ps-tag-free">Free</span></div>
            <button type="button" class="ps-btn" id="psToggleBrushBtn" style="width:100%">🖌 Start Painting Mask</button>
            <div class="ps-sl-row">
              <div class="ps-sl-head"><span>Brush Size</span><span class="val" id="psBrushVal">28px</span></div>
              <input type="range" id="psBrushSize" min="8" max="80" value="28">
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="ps-btn ps-btn-pri" id="psRunEraseBtn" style="flex:1">Remove Marked</button>
              <button type="button" class="ps-btn" id="psClearMaskBtn">Clear</button>
            </div>
            <div class="ps-note">Paint red over unwanted text, watermarks, dust, or small objects, then click <strong>Remove Marked</strong> to heal locally in your browser.</div>
          </div>
          <div class="ps-pane" id="psPane-bg">
            <div class="ps-lbl">Background Studio <span class="ps-tag-free">Local</span></div>
            <div class="ps-presets">
              <button type="button" class="ps-preset active" data-bg="original">Original</button>
              <button type="button" class="ps-preset" data-bg="transparent">Remove (PNG)</button>
              <button type="button" class="ps-preset" data-bg="blur">Portrait Blur</button>
              <button type="button" class="ps-preset" data-bg="color">Solid Color</button>
            </div>
            <button type="button" class="ps-btn" id="psUploadBgBtn" style="width:100%">🖼 Upload Custom Background</button>
            <input type="file" id="psBgFileIn" accept="image/*" hidden>
            <div class="ps-sl-row" id="psBgBlurRow" style="display:none">
              <div class="ps-sl-head"><span>Blur Strength</span><span class="val" id="psBgBlurVal">14px</span></div>
              <input type="range" id="psBgBlur" min="4" max="32" value="14">
            </div>
            <div id="psBgColorRow" style="display:none">
              <div class="ps-lbl" style="margin-bottom:6px">Backdrop Color</div>
              <div class="ps-swatches">
                <button type="button" class="ps-swatch active" data-c="#ffffff" style="background:#ffffff"></button>
                <button type="button" class="ps-swatch" data-c="#1d1d1f" style="background:#1d1d1f"></button>
                <button type="button" class="ps-swatch" data-c="#f5f5f7" style="background:#f5f5f7"></button>
                <button type="button" class="ps-swatch" data-c="#0071e3" style="background:#0071e3"></button>
                <button type="button" class="ps-swatch" data-c="#f7e7ce" style="background:#f7e7ce"></button>
                <button type="button" class="ps-swatch" data-c="#e6f0ea" style="background:#e6f0ea"></button>
                <input type="color" id="psBgColorPick" value="#0071e3" style="width:28px;height:28px;border:0;padding:0;background:none;cursor:pointer">
              </div>
            </div>
            <div class="ps-note">Runs completely locally in your browser. Photos are never uploaded to our archive directory.</div>
          </div>
          <div class="ps-pane" id="psPane-presets">
            <div class="ps-lbl">One-Tap Looks</div>
            <div class="ps-presets" id="psPresetsGrid"></div>
          </div>
          <div class="ps-pane" id="psPane-watermark">
            <label class="ps-toggle"><span>Add Watermark</span><input type="checkbox" id="psWmEn"></label>
            <div class="ps-sl-row">
              <div class="ps-sl-head"><span>Text</span></div>
              <input type="text" class="ps-txt-in" id="psWmText" value="SARWARFX" maxlength="32">
            </div>
            <div class="ps-lbl">Style</div>
            <div class="ps-chips" style="grid-template-columns:1fr 1fr">
              <button type="button" class="ps-btn ps-btn-act" id="psWmMist">Mist Strip</button>
              <button type="button" class="ps-btn" id="psWmMin">Minimal</button>
            </div>
            <div class="ps-lbl">Position</div>
            <div class="ps-chips" id="psWmPosGrid"></div>
            <div class="ps-sl-row">
              <div class="ps-sl-head"><span>Opacity</span><span class="val" id="psWmOpVal">75%</span></div>
              <input type="range" id="psWmOp" min="15" max="100" value="75">
            </div>
            <div class="ps-sl-row">
              <div class="ps-sl-head"><span>Size</span><span class="val" id="psWmSzVal">22</span></div>
              <input type="range" id="psWmSz" min="12" max="54" value="22">
            </div>
            <div class="ps-note">Optional and <strong>OFF by default</strong> — leave unchecked to download a clean photo.</div>
          </div>
        </div>
      </aside>
    </div>
  </div>
  <div class="ps-modal-bg" id="psExportModal">
    <div class="ps-modal">
      <h3>Export Photo (Local Only)</h3>
      <div class="ps-lbl">Format</div>
      <div class="ps-chips">
        <button type="button" class="ps-btn ps-btn-act" data-fmt="image/jpeg">JPG</button>
        <button type="button" class="ps-btn" data-fmt="image/png">PNG</button>
        <button type="button" class="ps-btn" data-fmt="image/webp">WebP</button>
      </div>
      <div class="ps-sl-row" id="psQualRow">
        <div class="ps-sl-head"><span>Quality</span><span class="val" id="psQualVal">92%</span></div>
        <input type="range" id="psQual" min="50" max="100" value="92">
      </div>
      <div class="ps-note">Use <strong>PNG</strong> to keep transparency when background is removed. Nothing is uploaded anywhere.</div>
      <div class="ps-modal-act">
        <button type="button" class="ps-btn" id="psCancelExp">Cancel</button>
        <button type="button" class="ps-btn ps-btn-pri" id="psConfirmExp">Download</button>
      </div>
    </div>
  </div>
  <div id="cf-turnstile-box" style="position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:12000;pointer-events:none;"></div>
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTsLoad" async defer></script>
  <div class="login-overlay" id="vault-overlay" aria-hidden="true">
    <div class="gate-box" id="gate-box">
      <div class="notif-head">
        <div class="tag"><span class="ping-sq"></span><span>// RESTRICTED ARCHIVE</span></div>
        <button type="button" class="close-x" id="close-vault" title="Close">&#x2715;</button>
      </div>
      <form id="gate-login-form" autocomplete="on">
        <input type="text" id="gate-key-in" name="username" class="field" placeholder="Enter gate_key_1" autocomplete="username" autocapitalize="none" spellcheck="false" required>
        <input type="password" id="gate-pin-in" name="password" class="field" placeholder="Enter gate_key_2" autocomplete="current-password" inputmode="numeric" required>
        <label class="stay-row">
          <input type="checkbox" id="stay-logged-in">
          <span>Stay logged in for 7 days</span>
        </label>
        <div class="err" id="login-err"></div>
        <div class="pin-footer">
          <span class="status-tag">STATUS // LOCKED</span>
          <button type="submit" class="btn" id="verify-btn">AUTHENTICATE</button>
        </div>
      </form>
    </div>
  </div>
  <script>
    (function(){
      var intro=document.getElementById("intro");
      var isPortrait=window.matchMedia("(orientation:portrait),(max-width:768px)").matches;
      var overlay=document.getElementById("vault-overlay");
      var gateBox=document.getElementById("gate-box");
      var closeBtn=document.getElementById("close-vault");
      var loginForm=document.getElementById("gate-login-form");
      var keyIn=document.getElementById("gate-key-in");
      var pinIn=document.getElementById("gate-pin-in");
      var stayIn=document.getElementById("stay-logged-in");
      var errEl=document.getElementById("login-err");
      var verifyBtn=document.getElementById("verify-btn");

      function openLogin(){
        if(document.body.classList.contains("login-open"))return;
        document.body.classList.add("login-open");
        if(overlay)overlay.setAttribute("aria-hidden","false");
        if(errEl)errEl.textContent="";
        setTimeout(function(){if(keyIn)keyIn.focus();},60);
      }
      function closeLogin(){
        document.body.classList.remove("login-open");
        if(overlay)overlay.setAttribute("aria-hidden","true");
      }
      // Turnstile bootstrap (kept intact for auth/future AI endpoints)
      var tsToken="",tsWidgetId=null,tsWaiters=[];
      window.onTsLoad=function(){
        if(!window.turnstile||!document.getElementById("cf-turnstile-box"))return;
        try{
          tsWidgetId=window.turnstile.render("#cf-turnstile-box",{
            sitekey:"0x4AAAAAAFLuP_lV4L7J7n-H",
            theme:"light",
            size:"invisible",
            action:"ai_chat",
            callback:function(t){tsToken=t;var w=tsWaiters.splice(0);w.forEach(function(fn){fn(t);});},
            "expired-callback":function(){tsToken="";},
            "error-callback":function(){tsToken="";}
          });
        }catch(ex){}
      };

      // === AI Photo Studio v2 (100% Local-First Editor) ===
      (function initPhotoStudio(){
        var DEFAULTS={brightness:0,contrast:0,exposure:0,saturation:0,temperature:0,fade:0,vignette:0,blur:0,rotation:0,flipH:false,flipV:false,bgMode:"original",bgBlur:14,bgColor:"#ffffff",wmEnabled:false,wmText:"SARWARFX",wmStyle:"mist",wmPos:"br",wmOpacity:75,wmSize:22};
        var SLIDERS=[
          {key:"exposure",label:"Exposure",min:-100,max:100},
          {key:"brightness",label:"Brightness",min:-100,max:100},
          {key:"contrast",label:"Contrast",min:-100,max:100},
          {key:"saturation",label:"Saturation",min:-100,max:100},
          {key:"temperature",label:"Warmth",min:-100,max:100},
          {key:"fade",label:"Fade",min:0,max:100},
          {key:"vignette",label:"Vignette",min:0,max:100},
          {key:"blur",label:"Blur",min:0,max:20}
        ];
        var PRESETS=[
          {id:"original",name:"Original",vals:{brightness:0,contrast:0,exposure:0,saturation:0,temperature:0,fade:0,vignette:0,blur:0}},
          {id:"vivid",name:"Apple Vivid",vals:{brightness:6,contrast:18,exposure:6,saturation:24,temperature:4,fade:0,vignette:8,blur:0}},
          {id:"golden",name:"Golden Hour",vals:{brightness:8,contrast:12,exposure:8,saturation:18,temperature:48,fade:8,vignette:18,blur:0}},
          {id:"noir",name:"Noir B&W",vals:{brightness:-4,contrast:38,exposure:4,saturation:-100,temperature:0,fade:10,vignette:35,blur:0}},
          {id:"film",name:"Film 35mm",vals:{brightness:4,contrast:8,exposure:2,saturation:-14,temperature:22,fade:26,vignette:24,blur:0}},
          {id:"cool",name:"Cool Matte",vals:{brightness:2,contrast:10,exposure:0,saturation:-18,temperature:-36,fade:20,vignette:14,blur:0}},
          {id:"soft",name:"Soft Portrait",vals:{brightness:12,contrast:-6,exposure:10,saturation:6,temperature:10,fade:14,vignette:12,blur:1}},
          {id:"punch",name:"High Contrast",vals:{brightness:-2,contrast:42,exposure:4,saturation:16,temperature:-4,fade:0,vignette:22,blur:0}}
        ];
        var ASPECTS=[
          {id:"free",label:"Free",ratio:null},{id:"1:1",label:"1:1",ratio:1},{id:"4:5",label:"4:5",ratio:0.8},
          {id:"9:16",label:"9:16",ratio:9/16},{id:"16:9",label:"16:9",ratio:16/9},{id:"4:3",label:"4:3",ratio:4/3}
        ];
        var WM_POS=[{id:"tl",label:"TL"},{id:"tr",label:"TR"},{id:"center",label:"Center"},{id:"bl",label:"BL"},{id:"br",label:"BR"}];
        function $(id){return document.getElementById(id);}
        var st=Object.assign({},DEFAULTS),srcImg=null,customBg=null,hist=[],hIdx=-1,cmpOn=false,splitPct=50,expFmt="image/jpeg",tTimer=null;
        var cropMode=false,cropRatio=null,cropBox={x:0.1,y:0.1,w:0.8,h:0.8},cropDrag=null;
        var brushMode=false,brushSize=28,painting=false,hasMask=false,dragSplit=false;
        var editC=$("psEditCanvas"),befC=$("psBeforeCanvas"),mskC=$("psMaskCanvas");
        var ctx=editC.getContext("2d"),bCtx=befC.getContext("2d"),mCtx=mskC.getContext("2d");

        function toast(m){var el=$("psToast");el.textContent=m;el.classList.add("show");clearTimeout(tTimer);tTimer=setTimeout(function(){el.classList.remove("show");},2400);}
        function insight(t,d){$("psInsightTxt").innerHTML="<strong>"+t+":</strong> "+d;$("psInsight").classList.add("show");}
        function snap(){return {state:Object.assign({},st),src:srcImg?srcImg.src:null};}
        function pushH(){hist=hist.slice(0,hIdx+1);hist.push(snap());if(hist.length>25)hist.shift();hIdx=hist.length-1;syncH();}
        function syncH(){$("psUndoBtn").disabled=hIdx<=0;$("psRedoBtn").disabled=hIdx>=hist.length-1;}
        function restoreH(s){
          st=Object.assign({},s.state);syncC();
          if(s.src&&(!srcImg||srcImg.src!==s.src)){var im=new Image();im.onload=function(){srcImg=im;render();};im.src=s.src;}else render();
        }
        function syncC(){
          SLIDERS.forEach(function(s){var el=$("psSl-"+s.key),vl=$("psVal-"+s.key);if(el)el.value=st[s.key];if(vl)vl.textContent=st[s.key];});
          $("psWmEn").checked=st.wmEnabled;$("psWmText").value=st.wmText;
          $("psWmOp").value=st.wmOpacity;$("psWmOpVal").textContent=st.wmOpacity+"%";
          $("psWmSz").value=st.wmSize;$("psWmSzVal").textContent=st.wmSize;
          $("psWmMist").classList.toggle("ps-btn-act",st.wmStyle==="mist");
          $("psWmMin").classList.toggle("ps-btn-act",st.wmStyle==="minimal");
          $("psBgBlur").value=st.bgBlur;$("psBgBlurVal").textContent=st.bgBlur+"px";
          $("psBgBlurRow").style.display=st.bgMode==="blur"?"flex":"none";
          $("psBgColorRow").style.display=st.bgMode==="color"?"block":"none";
          document.querySelectorAll("#psPane-bg [data-bg]").forEach(function(b){b.classList.toggle("active",b.dataset.bg===st.bgMode);});
        }
        function buildUI(){
          var adj=$("psPane-adjust");
          SLIDERS.forEach(function(s){
            var r=document.createElement("div");r.className="ps-sl-row";
            r.innerHTML='<div class="ps-sl-head"><span>'+s.label+'</span><span class="val" id="psVal-'+s.key+'">0</span></div><input type="range" id="psSl-'+s.key+'" min="'+s.min+'" max="'+s.max+'" value="'+st[s.key]+'">';
            adj.appendChild(r);
            var inp=r.querySelector("input");
            inp.addEventListener("input",function(){st[s.key]=Number(inp.value);$("psVal-"+s.key).textContent=st[s.key];render();});
            inp.addEventListener("change",pushH);
            r.addEventListener("dblclick",function(){st[s.key]=DEFAULTS[s.key];syncC();render();pushH();});
          });
          var pg=$("psPresetsGrid");
          PRESETS.forEach(function(p){
            var b=document.createElement("button");b.type="button";b.className="ps-preset"+(p.id==="original"?" active":"");b.textContent=p.name;
            b.addEventListener("click",function(){Object.assign(st,p.vals);pg.querySelectorAll(".ps-preset").forEach(function(c){c.classList.remove("active");});b.classList.add("active");syncC();render();pushH();toast("Look: "+p.name);});
            pg.appendChild(b);
          });
          var ag=$("psAspectGrid");
          ASPECTS.forEach(function(a){
            var b=document.createElement("button");b.type="button";b.className="ps-btn"+(a.id==="free"?" ps-btn-act":"");b.textContent=a.label;
            b.addEventListener("click",function(){cropRatio=a.ratio;ag.querySelectorAll("button").forEach(function(x){x.classList.remove("ps-btn-act");});b.classList.add("ps-btn-act");if(!cropMode)enterCrop();if(cropRatio)applyRatio();});
            ag.appendChild(b);
          });
          var wg=$("psWmPosGrid");
          WM_POS.forEach(function(p){
            var b=document.createElement("button");b.type="button";b.className="ps-btn"+(p.id===st.wmPos?" ps-btn-act":"");b.textContent=p.label;
            b.addEventListener("click",function(){st.wmPos=p.id;wg.querySelectorAll("button").forEach(function(x){x.classList.remove("ps-btn-act");});b.classList.add("ps-btn-act");render();pushH();});
            wg.appendChild(b);
          });
          document.querySelectorAll(".ps-tab").forEach(function(tb){
            tb.addEventListener("click",function(){
              document.querySelectorAll(".ps-tab").forEach(function(x){x.classList.remove("active");});
              document.querySelectorAll(".ps-pane").forEach(function(x){x.classList.remove("active");});
              tb.classList.add("active");$("psPane-"+tb.dataset.tab).classList.add("active");
              if(tb.dataset.tab!=="crop"&&cropMode)exitCrop();
              if(tb.dataset.tab!=="erase"&&brushMode)setBrush(false);
            });
          });
        }
        function loadSample(){
          var c=document.createElement("canvas");c.width=1200;c.height=850;var g=c.getContext("2d");
          var sky=g.createLinearGradient(0,0,0,520);sky.addColorStop(0,"#1e3c72");sky.addColorStop(0.55,"#6a85b6");sky.addColorStop(1,"#f6b384");
          g.fillStyle=sky;g.fillRect(0,0,1200,850);
          var sun=g.createRadialGradient(840,360,15,840,360,260);sun.addColorStop(0,"rgba(255,244,214,0.95)");sun.addColorStop(0.25,"rgba(255,198,132,0.55)");sun.addColorStop(1,"rgba(255,198,132,0)");
          g.fillStyle=sun;g.fillRect(0,0,1200,850);
          g.fillStyle="#3d4f6d";g.beginPath();g.moveTo(0,540);g.lineTo(220,390);g.lineTo(440,480);g.lineTo(660,340);g.lineTo(900,470);g.lineTo(1080,400);g.lineTo(1200,460);g.lineTo(1200,850);g.lineTo(0,850);g.closePath();g.fill();
          g.fillStyle="#1f2937";g.beginPath();g.ellipse(600,740,195,220,0,0,Math.PI*2);g.fill();
          g.fillStyle="#e0ac8c";g.beginPath();g.ellipse(600,430,96,118,0,0,Math.PI*2);g.fill();
          g.fillStyle="#18181b";g.beginPath();g.arc(600,395,102,Math.PI*1.02,Math.PI*1.98);g.fill();
          g.font="bold 34px monospace";g.fillStyle="rgba(255,120,60,0.9)";g.fillText("2026/12/29 SAMPLE",40,70);
          var im=new Image();im.onload=function(){srcImg=im;st=Object.assign({},DEFAULTS);hist=[];hIdx=-1;syncC();render();pushH();};im.src=c.toDataURL("image/jpeg",0.95);
        }
        function subjMask(w,h){
          var mc=document.createElement("canvas");mc.width=w;mc.height=h;var m=mc.getContext("2d");
          var rg=m.createRadialGradient(w*0.5,h*0.54,Math.min(w,h)*0.16,w*0.5,h*0.54,Math.min(w,h)*0.44);
          rg.addColorStop(0,"rgba(255,255,255,1)");rg.addColorStop(0.75,"rgba(255,255,255,1)");rg.addColorStop(1,"rgba(255,255,255,0)");
          m.fillStyle=rg;m.fillRect(0,0,w,h);return mc;
        }
        function drawWm(c,w,h){
          var txt=st.wmText.trim(),fs=Math.round((st.wmSize/900)*Math.max(w,h)),pad=Math.round(fs*1.15);
          c.save();c.font="700 "+fs+"px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif";c.textBaseline="middle";
          var tw=c.measureText(txt).width,x=w-tw-pad,y=h-pad;
          if(st.wmPos==="tl"){x=pad;y=pad;}else if(st.wmPos==="tr"){x=w-tw-pad;y=pad;}else if(st.wmPos==="bl"){x=pad;y=h-pad;}else if(st.wmPos==="center"){x=(w-tw)/2;y=h/2;}
          var a=st.wmOpacity/100;
          if(st.wmStyle==="mist"){
            var mx=x-fs*1.4,mw=tw+fs*2.8,gr=c.createLinearGradient(mx,y,mx+mw,y);
            gr.addColorStop(0,"rgba(0,0,0,0)");gr.addColorStop(0.5,"rgba(0,0,0,"+(a*0.48)+")");gr.addColorStop(1,"rgba(0,0,0,0)");
            c.fillStyle=gr;c.fillRect(mx,y-fs*0.9,mw,fs*1.8);
          }
          c.fillStyle="rgba(255,255,255,"+a+")";c.shadowColor="rgba(0,0,0,0.45)";c.shadowBlur=Math.max(2,fs*0.2);c.fillText(txt,x,y);c.restore();
        }
        function drawT(tc,tCtx,fx,maxD){
          if(!srcImg)return;
          var q=Math.abs(st.rotation)%180===90,bw=q?srcImg.height:srcImg.width,bh=q?srcImg.width:srcImg.height;
          var sc=Math.min(1,(maxD||1280)/Math.max(bw,bh)),ow=Math.max(1,Math.round(bw*sc)),oh=Math.max(1,Math.round(bh*sc));
          tc.width=ow;tc.height=oh;tCtx.save();tCtx.clearRect(0,0,ow,oh);
          function dS(c,f){
            c.save();if(f)c.filter=f;c.translate(ow/2,oh/2);
            if(st.flipH||st.flipV)c.scale(st.flipH?-1:1,st.flipV?-1:1);
            c.rotate(st.rotation*Math.PI/180);
            c.drawImage(srcImg,-(srcImg.width*sc)/2,-(srcImg.height*sc)/2,srcImg.width*sc,srcImg.height*sc);c.restore();
          }
          var fs=fx?"brightness("+Math.max(10,100+st.brightness+st.exposure*0.55)+"%) contrast("+Math.max(10,100+st.contrast)+"%) saturate("+Math.max(0,100+st.saturation)+"%) blur("+st.blur+"px)":"";
          if(fx&&st.bgMode!=="original"){
            if(st.bgMode==="blur")dS(tCtx,"blur("+st.bgBlur+"px) "+fs);
            else if(st.bgMode==="color"){tCtx.fillStyle=st.bgColor;tCtx.fillRect(0,0,ow,oh);}
            else if(st.bgMode==="custom"&&customBg){
              var sr=customBg.width/customBg.height,tr=ow/oh,dw=ow,dh=oh,dx=0,dy=0;
              if(sr>tr){dw=oh*sr;dx=(ow-dw)/2;}else{dh=ow/sr;dy=(oh-dh)/2;}
              tCtx.drawImage(customBg,dx,dy,dw,dh);
            }
            var sj=document.createElement("canvas");sj.width=ow;sj.height=oh;var sC=sj.getContext("2d");
            dS(sC,fs);sC.globalCompositeOperation="destination-in";sC.drawImage(subjMask(ow,oh),0,0);tCtx.drawImage(sj,0,0);
          }else dS(tCtx,fs);
          tCtx.restore();if(!fx)return;
          if(st.temperature!==0){tCtx.save();var t=st.temperature/100;tCtx.fillStyle=t>0?"rgba(255,162,66,"+(t*0.24)+")":"rgba(64,156,255,"+(-t*0.24)+")";tCtx.globalCompositeOperation="soft-light";tCtx.fillRect(0,0,ow,oh);tCtx.restore();}
          if(st.fade>0){tCtx.save();tCtx.fillStyle="rgba(240,238,234,"+((st.fade/100)*0.34)+")";tCtx.globalCompositeOperation="lighten";tCtx.fillRect(0,0,ow,oh);tCtx.restore();}
          if(st.vignette>0){tCtx.save();var rad=Math.hypot(ow,oh)*0.56,rg=tCtx.createRadialGradient(ow/2,oh/2,rad*0.42,ow/2,oh/2,rad);rg.addColorStop(0,"rgba(0,0,0,0)");rg.addColorStop(1,"rgba(0,0,0,"+((st.vignette/100)*0.72)+")");tCtx.fillStyle=rg;tCtx.fillRect(0,0,ow,oh);tCtx.restore();}
          if(st.wmEnabled&&st.wmText.trim())drawWm(tCtx,ow,oh);
        }
        function updateSplit(){
          var show=cmpOn&&!cropMode&&!brushMode;
          befC.style.display=show?"block":"none";$("psSplitLine").style.display=show?"block":"none";
          $("psBadgeB").style.display=show?"block":"none";$("psBadgeA").style.display=show?"block":"none";
          if(show){befC.style.clipPath="inset(0 "+(100-splitPct)+"% 0 0)";$("psSplitLine").style.left=splitPct+"%";}
        }
        function render(){
          drawT(editC,ctx,true,1280);drawT(befC,bCtx,false,1280);
          if(mskC.width!==editC.width||mskC.height!==editC.height){mskC.width=editC.width;mskC.height=editC.height;hasMask=false;}
          updateSplit();if(cropMode)renderCrop();
        }
        $("psSplitLine").addEventListener("pointerdown",function(e){dragSplit=true;$("psSplitLine").setPointerCapture(e.pointerId);});
        window.addEventListener("pointermove",function(e){
          if(dragSplit){var rc=$("psCanvasBox").getBoundingClientRect();splitPct=Math.max(2,Math.min(98,((e.clientX-rc.left)/rc.width)*100));updateSplit();}
          if(cropDrag){
            var rc2=$("psCanvasBox").getBoundingClientRect(),dx=(e.clientX-cropDrag.sx)/rc2.width,dy=(e.clientY-cropDrag.sy)/rc2.height;
            var x=cropDrag.s.x,y=cropDrag.s.y,w=cropDrag.s.w,h=cropDrag.s.h;
            if(cropDrag.m==="move"){x=Math.max(0,Math.min(1-w,x+dx));y=Math.max(0,Math.min(1-h,y+dy));}
            else{
              if(cropDrag.m.indexOf("e")>=0)w=Math.max(0.1,Math.min(1-x,w+dx));
              if(cropDrag.m.indexOf("s")>=0)h=Math.max(0.1,Math.min(1-y,h+dy));
              if(cropDrag.m.indexOf("w")>=0){var nx=Math.max(0,Math.min(x+w-0.1,x+dx));w+=x-nx;x=nx;}
              if(cropDrag.m.indexOf("n")>=0){var ny=Math.max(0,Math.min(y+h-0.1,y+dy));h+=y-ny;y=ny;}
            }
            cropBox={x:x,y:y,w:w,h:h};renderCrop();
          }
        });
        window.addEventListener("pointerup",function(){dragSplit=false;cropDrag=null;painting=false;});

        function renderCrop(){var r=$("psCropRect");r.style.left=(cropBox.x*100)+"%";r.style.top=(cropBox.y*100)+"%";r.style.width=(cropBox.w*100)+"%";r.style.height=(cropBox.h*100)+"%";}
        function enterCrop(){cropMode=true;cmpOn=false;$("psCompareBtn").classList.remove("ps-btn-act");updateSplit();$("psCropOv").classList.add("active");$("psCropBar").classList.add("active");$("psToggleCropBtn").textContent="✕ Cancel Crop";cropBox={x:0.1,y:0.1,w:0.8,h:0.8};if(cropRatio)applyRatio();renderCrop();}
        function exitCrop(){cropMode=false;$("psCropOv").classList.remove("active");$("psCropBar").classList.remove("active");$("psToggleCropBtn").textContent="✂ Open Drag-to-Crop Box";updateSplit();}
        function applyRatio(){if(!cropRatio||!editC.width)return;var cr=editC.width/editC.height,w=0.8,h=(w*cr)/cropRatio;if(h>0.85){h=0.85;w=(h*cropRatio)/cr;}cropBox={x:(1-w)/2,y:(1-h)/2,w:w,h:h};renderCrop();}
        $("psCropRect").addEventListener("pointerdown",function(e){e.stopPropagation();cropDrag={m:e.target.dataset.h||"move",sx:e.clientX,sy:e.clientY,s:Object.assign({},cropBox)};$("psCropRect").setPointerCapture(e.pointerId);});
        $("psToggleCropBtn").addEventListener("click",function(){cropMode?exitCrop():enterCrop();});
        $("psCancelCropBtn").addEventListener("click",exitCrop);
        $("psApplyCropBtn").addEventListener("click",function(){
          if(!srcImg)return;var tmp=document.createElement("canvas");drawT(tmp,tmp.getContext("2d"),false,2400);
          var sx=Math.round(cropBox.x*tmp.width),sy=Math.round(cropBox.y*tmp.height),sw=Math.max(10,Math.round(cropBox.w*tmp.width)),sh=Math.max(10,Math.round(cropBox.h*tmp.height));
          var out=document.createElement("canvas");out.width=sw;out.height=sh;out.getContext("2d").drawImage(tmp,sx,sy,sw,sh,0,0,sw,sh);
          var im=new Image();im.onload=function(){srcImg=im;st.rotation=0;st.flipH=false;st.flipV=false;exitCrop();render();pushH();toast("Cropped to "+sw+"×"+sh);};im.src=out.toDataURL("image/png");
        });

        function setBrush(on){brushMode=on;mskC.classList.toggle("drawing",on);$("psToggleBrushBtn").classList.toggle("ps-btn-act",on);$("psToggleBrushBtn").textContent=on?"✓ Painting Active (Drag on Photo)":"🖌 Start Painting Mask";if(on){cmpOn=false;$("psCompareBtn").classList.remove("ps-btn-act");}updateSplit();}
        $("psToggleBrushBtn").addEventListener("click",function(){setBrush(!brushMode);});
        $("psBrushSize").addEventListener("input",function(e){brushSize=Number(e.target.value);$("psBrushVal").textContent=brushSize+"px";});
        function paintAt(e){var rc=mskC.getBoundingClientRect(),x=((e.clientX-rc.left)/rc.width)*mskC.width,y=((e.clientY-rc.top)/rc.height)*mskC.height,r=(brushSize/rc.width)*mskC.width*0.5;mCtx.fillStyle="rgba(255,59,48,0.85)";mCtx.beginPath();mCtx.arc(x,y,Math.max(4,r),0,Math.PI*2);mCtx.fill();hasMask=true;}
        mskC.addEventListener("pointerdown",function(e){if(!brushMode)return;painting=true;mskC.setPointerCapture(e.pointerId);paintAt(e);});
        mskC.addEventListener("pointermove",function(e){if(painting&&brushMode)paintAt(e);});
        $("psClearMaskBtn").addEventListener("click",function(){mCtx.clearRect(0,0,mskC.width,mskC.height);hasMask=false;});
        $("psRunEraseBtn").addEventListener("click",function(){
          if(!srcImg||!hasMask)return toast("Paint over an object or text first!");
          toast("Removing marked area...");
          setTimeout(function(){
            var wk=document.createElement("canvas");drawT(wk,wk.getContext("2d"),false,1000);
            var w=wk.width,h=wk.height,wc=wk.getContext("2d"),id=wc.getImageData(0,0,w,h),d=id.data;
            var ms=document.createElement("canvas");ms.width=w;ms.height=h;ms.getContext("2d").drawImage(mskC,0,0,w,h);
            var md=ms.getContext("2d").getImageData(0,0,w,h).data,hole=new Uint8Array(w*h),hi=[];
            for(var i=0;i<w*h;i++){if(md[i*4+3]>20){hole[i]=1;hi.push(i);}}
            var dirs=[-1,1,-w,w,-w-1,-w+1,w-1,w+1];
            for(var p=0;p<36;p++){
              for(var k=0;k<hi.length;k++){
                var idx=hi[k],x=idx%w,r=0,g=0,b=0,cnt=0;
                for(var j=0;j<8;j++){
                  var ni=idx+dirs[j];if(ni<0||ni>=w*h)continue;
                  if(Math.abs((ni%w)-x)>1)continue;
                  if(!hole[ni]||p>2){var o=ni*4;r+=d[o];g+=d[o+1];b+=d[o+2];cnt++;}
                }
                if(cnt>0){var o2=idx*4;d[o2]=r/cnt;d[o2+1]=g/cnt;d[o2+2]=b/cnt;d[o2+3]=255;if(p===0&&cnt>=3)hole[idx]=0;}
              }
            }
            wc.putImageData(id,0,0);
            var im=new Image();im.onload=function(){srcImg=im;st.rotation=0;st.flipH=false;st.flipV=false;mCtx.clearRect(0,0,mskC.width,mskC.height);hasMask=false;render();pushH();insight("Object Removed","Marked area healed locally in your browser.");};im.src=wk.toDataURL("image/png");
          },30);
        });

        document.querySelectorAll("#psPane-bg [data-bg]").forEach(function(b){
          b.addEventListener("click",function(){st.bgMode=b.dataset.bg;syncC();render();pushH();if(st.bgMode==="transparent")toast("Export as PNG to preserve transparency!");});
        });
        $("psBgBlur").addEventListener("input",function(e){st.bgBlur=Number(e.target.value);$("psBgBlurVal").textContent=st.bgBlur+"px";render();});
        document.querySelectorAll(".ps-swatch").forEach(function(sw){sw.addEventListener("click",function(){document.querySelectorAll(".ps-swatch").forEach(function(x){x.classList.remove("active");});sw.classList.add("active");st.bgColor=sw.dataset.c;render();pushH();});});
        $("psBgColorPick").addEventListener("input",function(e){st.bgColor=e.target.value;render();});
        $("psUploadBgBtn").addEventListener("click",function(){$("psBgFileIn").click();});
        $("psBgFileIn").addEventListener("change",function(e){
          var f=e.target.files&&e.target.files[0];if(!f)return;var fr=new FileReader();
          fr.onload=function(){var im=new Image();im.onload=function(){customBg=im;st.bgMode="custom";syncC();render();pushH();toast("Custom background applied!");};im.src=fr.result;};fr.readAsDataURL(f);
        });

        function runVision(){
          if(!srcImg)return;var pr=document.createElement("canvas");pr.width=64;pr.height=64;var pc=pr.getContext("2d");pc.drawImage(srcImg,0,0,64,64);
          var d=pc.getImageData(0,0,64,64).data,rs=0,bs=0,ls=0,n=d.length/4;
          for(var i=0;i<d.length;i+=4){rs+=d[i];bs+=d[i+2];ls+=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];}
          var al=ls/n,ex=Math.round(Math.max(-22,Math.min(28,(132-al)*0.45))),tp=Math.round(Math.max(-26,Math.min(26,(bs/n-rs/n)*0.4)));
          st.exposure=ex;st.brightness=Math.round(ex*0.35);st.contrast=14;st.saturation=12;st.temperature=tp;st.vignette=10;
          syncC();render();pushH();insight("AI Vision Auto-Fix","Brightness "+Math.round(al)+"/255 — auto-balanced exposure, warmth & clarity.");
        }
        var aiPrompt=$("psAiPrompt");
        function applyAi(){
          var raw=aiPrompt.value.trim();if(!raw)return;
          if(raw==="/"){aiPrompt.value="";openLogin();return;}
          var q=raw.toLowerCase(),m=[];
          if(/warm|golden|sunset|amber/.test(q)){st.temperature=Math.min(100,st.temperature+36);m.push("Warmth +36");}
          if(/cool|cold|blue|winter/.test(q)){st.temperature=Math.max(-100,st.temperature-36);m.push("Cooler -36");}
          if(/bright|light|lift|expose/.test(q)){st.exposure=Math.min(100,st.exposure+24);m.push("Exposure +24");}
          if(/dark|moody|dim/.test(q)){st.exposure=Math.max(-100,st.exposure-20);st.vignette=Math.min(100,st.vignette+25);m.push("Moody");}
          if(/b&w|black|white|mono|noir/.test(q)){st.saturation=-100;st.contrast=32;m.push("B&W Noir");}
          if(/vintage|film|retro|fade/.test(q)){st.fade=28;st.temperature=18;st.saturation=-16;m.push("Vintage Film");}
          if(/vivid|pop|vibrant|crisp|punch/.test(q)){st.contrast=22;st.saturation=24;m.push("Vivid");}
          if(/blur.*background|portrait blur|bokeh/.test(q)){st.bgMode="blur";m.push("Portrait Blur");}
          if(/remove.*background|transparent|cutout/.test(q)){st.bgMode="transparent";m.push("BG Removed");}
          if(/clean|fix|auto/.test(q)){runVision();aiPrompt.value="";return;}
          if(/crop/.test(q)){
            if(/square|1:1/.test(q))cropRatio=1;else if(/portrait|4:5/.test(q))cropRatio=0.8;else if(/story|reel|9:16/.test(q))cropRatio=9/16;else if(/wide|16:9/.test(q))cropRatio=16/9;
            document.querySelector('.ps-tab[data-tab="crop"]').click();enterCrop();if(cropRatio)applyRatio();m.push("Crop opened");
          }
          if(/watermark/.test(q)){st.wmEnabled=!/remove|hide|no |off/.test(q);m.push(st.wmEnabled?"Watermark ON":"Watermark OFF");}
          if(!m.length){st.contrast=12;st.saturation=10;st.brightness=5;m.push("Subtle Enhance");}
          syncC();render();pushH();insight("AI Applied",'"'+raw+'" → '+m.join(", ")+".");aiPrompt.value="";
        }

        // Smart "/" login box trigger:
        // Only opens login when the input box was empty (single "/") — keeps "/" usable inside normal text!
        aiPrompt.addEventListener("input",function(){
          if(aiPrompt.value==="/"){
            aiPrompt.value="";
            aiPrompt.blur();
            openLogin();
          }
        });
        aiPrompt.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();applyAi();}});
        $("psAiApplyBtn").addEventListener("click",applyAi);
        $("psAiVisionBtn").addEventListener("click",runVision);
        $("psInsightOk").addEventListener("click",function(){$("psInsight").classList.remove("show");});

        var SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition,rec=null,listening=false;
        $("psMicBtn").addEventListener("click",function(){
          if(!SpeechRec)return toast("Voice input requires Chrome, Edge, or Safari.");
          if(listening&&rec){rec.stop();return;}
          rec=new SpeechRec();rec.lang="en-US";rec.interimResults=true;
          rec.onstart=function(){listening=true;$("psMicBtn").classList.add("ps-btn-rec");toast("Listening... speak your edit");};
          rec.onresult=function(ev){var t=Array.from(ev.results).map(function(r){return r[0].transcript;}).join("");aiPrompt.value=t;if(ev.results[ev.results.length-1].isFinal)applyAi();};
          rec.onerror=function(){toast("Could not hear voice. Try again.");};
          rec.onend=function(){listening=false;$("psMicBtn").classList.remove("ps-btn-rec");};
          rec.start();
        });

        $("psOpenBtn").addEventListener("click",function(){$("psFileIn").click();});
        $("psFileIn").addEventListener("change",function(e){
          var f=e.target.files&&e.target.files[0];if(!f)return;var fr=new FileReader();
          fr.onload=function(){var im=new Image();im.onload=function(){srcImg=im;st=Object.assign({},DEFAULTS);hist=[];hIdx=-1;syncC();render();pushH();toast("Loaded locally: "+f.name);};im.src=fr.result;};fr.readAsDataURL(f);
        });
        $("psSampleBtn").addEventListener("click",loadSample);
        $("psCompareBtn").addEventListener("click",function(){cmpOn=!cmpOn;$("psCompareBtn").classList.toggle("ps-btn-act",cmpOn);updateSplit();});
        $("psUndoBtn").addEventListener("click",function(){if(hIdx>0){hIdx--;restoreH(hist[hIdx]);syncH();}});
        $("psRedoBtn").addEventListener("click",function(){if(hIdx<hist.length-1){hIdx++;restoreH(hist[hIdx]);syncH();}});
        $("psResetBtn").addEventListener("click",function(){st=Object.assign({},DEFAULTS);syncC();render();pushH();toast("Reset");});
        $("psRotLBtn").addEventListener("click",function(){st.rotation-=90;render();pushH();});
        $("psRotRBtn").addEventListener("click",function(){st.rotation+=90;render();pushH();});
        $("psFlipHBtn").addEventListener("click",function(){st.flipH=!st.flipH;render();pushH();});
        $("psFlipVBtn").addEventListener("click",function(){st.flipV=!st.flipV;render();pushH();});
        $("psWmEn").addEventListener("change",function(e){st.wmEnabled=e.target.checked;render();pushH();});
        $("psWmText").addEventListener("input",function(e){st.wmText=e.target.value;render();});
        $("psWmOp").addEventListener("input",function(e){st.wmOpacity=Number(e.target.value);$("psWmOpVal").textContent=st.wmOpacity+"%";render();});
        $("psWmSz").addEventListener("input",function(e){st.wmSize=Number(e.target.value);$("psWmSzVal").textContent=st.wmSize;render();});
        $("psWmMist").addEventListener("click",function(){st.wmStyle="mist";syncC();render();pushH();});
        $("psWmMin").addEventListener("click",function(){st.wmStyle="minimal";syncC();render();pushH();});

        $("psExportBtn").addEventListener("click",function(){$("psExportModal").classList.add("open");});
        $("psCancelExp").addEventListener("click",function(){$("psExportModal").classList.remove("open");});
        document.querySelectorAll("#psExportModal [data-fmt]").forEach(function(b){
          b.addEventListener("click",function(){
            expFmt=b.dataset.fmt;
            document.querySelectorAll("#psExportModal [data-fmt]").forEach(function(x){x.classList.remove("ps-btn-act");});
            b.classList.add("ps-btn-act");
            $("psQualRow").style.display=expFmt==="image/png"?"none":"flex";
          });
        });
        $("psQual").addEventListener("input",function(e){$("psQualVal").textContent=e.target.value+"%";});
        $("psConfirmExp").addEventListener("click",function(){
          if(!srcImg)return;var out=document.createElement("canvas");drawT(out,out.getContext("2d"),true,4096);
          var ext=expFmt==="image/png"?"png":expFmt==="image/webp"?"webp":"jpg";
          var a=document.createElement("a");a.download="edited-photo."+ext;a.href=out.toDataURL(expFmt,Number($("psQual").value)/100);a.click();
          $("psExportModal").classList.remove("open");toast("Downloaded edited-photo."+ext);
        });

        buildUI();syncC();loadSample();
      })();

      // Global "/" login box shortcut (when not typing inside any input) + Escape close
      document.addEventListener("keydown",function(e){
        if(e.key==="Escape"){
          if(document.body.classList.contains("login-open")){closeLogin();return;}
          var em=document.getElementById("psExportModal");if(em&&em.classList.contains("open"))em.classList.remove("open");
          return;
        }
        var t=e.target;
        var inInput=t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable);
        if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!inInput){
          e.preventDefault();
          if(document.body.classList.contains("login-open"))closeLogin();
          else openLogin();
        }
      });
      if(closeBtn)closeBtn.addEventListener("click",function(e){e.stopPropagation();closeLogin();});
      if(overlay)overlay.addEventListener("click",function(e){if(e.target===overlay){e.stopPropagation();closeLogin();}});
      if(gateBox)gateBox.addEventListener("click",function(e){e.stopPropagation();});

      var gateToken="";
      try{gateToken=sessionStorage.getItem("__sg_tab_token")||"";}catch(ex){}
      var uploadPanel=document.getElementById("gate-upload-panel");
      var visitBtn=document.getElementById("visit-site-btn");
      var signOutLocalBtn=document.getElementById("gate-signout-local-btn");
      var signOutBtn=document.getElementById("gate-signout-btn");
      var tabSel=document.getElementById("up-tab-sel");
      var pageSel=document.getElementById("up-page-sel");
      var refreshFoldersBtn=document.getElementById("gate-refresh-folders");
      var batchIn=document.getElementById("up-batch-name");
      var filesIn=document.getElementById("up-files-in");
      var filesLbl=document.getElementById("up-files-lbl");
      var upMeta=document.getElementById("up-meta");
      var upBytes=document.getElementById("up-bytes");
      var upSpeed=document.getElementById("up-speed");
      var upStartBtn=document.getElementById("up-start-btn");
      var upFill=document.getElementById("up-fill");
      var upBtnTxt=document.getElementById("up-btn-txt");
      var upStatus=document.getElementById("up-status");
      var upResults=document.getElementById("up-results");

      var DEFAULT_FOLDERS=["Photographs/2027","Photographs/Favorite","Photographs/2026","Video Clips/2027","Video Clips/Favorite","Shorts/2027"];
      var folderList=DEFAULT_FOLDERS.slice();
      var selectedFiles=[];
      var isUploading=false;

      function authHeaders(){return gateToken?{"Authorization":"Bearer "+gateToken}:{};}
      function sortPages(arr){
        return arr.slice().sort(function(a,b){
          var ay=/^\\d{4}$/.test(a)?Number(a):null,by=/^\\d{4}$/.test(b)?Number(b):null;
          if(ay!==null&&by!==null)return by-ay;
          if(ay!==null)return -1;
          if(by!==null)return 1;
          return a.localeCompare(b);
        });
      }
      function renderFolderDropdowns(preferred){
        var map={};
        folderList.forEach(function(f){
          var parts=f.split("/").filter(Boolean);
          if(parts.length<2)return;
          var t=parts[0],p=parts.slice(1).join("/");
          if(!map[t])map[t]=[];
          if(map[t].indexOf(p)===-1)map[t].push(p);
        });
        var tabs=Object.keys(map).sort();
        var curTab=preferred?preferred.split("/")[0]:(tabSel.value||tabs[0]||"");
        if(tabs.indexOf(curTab)===-1)curTab=tabs[0]||"";
        tabSel.innerHTML=tabs.map(function(t){return '<option value="'+t+'">'+t+'</option>';}).join("");
        tabSel.value=curTab;
        var pages=sortPages(map[curTab]||[]);
        var curPage=preferred?preferred.split("/").slice(1).join("/"):(pageSel.value||pages[0]||"");
        if(pages.indexOf(curPage)===-1)curPage=pages[0]||"";
        pageSel.innerHTML=pages.map(function(p){return '<option value="'+p+'">'+p+'</option>';}).join("");
        pageSel.value=curPage;
      }
      function loadFolders(){
        fetch("/_gate/folders",{cache:"no-store",headers:authHeaders()})
          .then(function(r){return r.ok?r.json():null;})
          .then(function(d){
            if(!d||!Array.isArray(d.items))return;
            var dirs=[];
            d.items.forEach(function(it){
              if(it.type==="directory"&&it.path&&!/^Thumbnails(?:\\/|$)/i.test(it.path)){
                var parts=it.path.split("/").filter(Boolean);
                if(parts.length>=2)dirs.push(parts.slice(0,2).join("/"));
              }
            });
            if(dirs.length){
              folderList=Array.from(new Set(dirs)).sort();
              renderFolderDropdowns();
            }
          }).catch(function(){});
      }
      function showUploadPanel(){
        if(loginForm)loginForm.style.display="none";
        if(uploadPanel)uploadPanel.style.display="flex";
        if(gateBox)gateBox.classList.add("wide");
        renderFolderDropdowns(DEFAULT_FOLDERS[0]);
        loadFolders();
      }
      function showLoginPanel(){
        if(intro)intro.classList.remove("done","search-open","has-results");
        if(veilSearchInp)veilSearchInp.value="";
        if(veilResults)veilResults.innerHTML="";
        if(uploadPanel)uploadPanel.style.display="none";
        if(loginForm)loginForm.style.display="block";
        if(gateBox)gateBox.classList.remove("wide");
        if(verifyBtn){verifyBtn.disabled=false;verifyBtn.textContent="AUTHENTICATE";}
        if(pinIn)pinIn.value="";
      }
      if(tabSel)tabSel.addEventListener("change",function(){renderFolderDropdowns(tabSel.value+"/");});
      if(refreshFoldersBtn)refreshFoldersBtn.addEventListener("click",loadFolders);
      if(visitBtn)visitBtn.addEventListener("click",function(){window.location.reload();});
      if(signOutLocalBtn)signOutLocalBtn.addEventListener("click",function(){
        fetch("/_gate/logout?scope=local",{method:"POST",headers:authHeaders()}).catch(function(){}).finally(function(){
          gateToken="";
          try{sessionStorage.removeItem("__sg_tab_token");}catch(ex){}
          showLoginPanel();
        });
      });
      if(signOutBtn)signOutBtn.addEventListener("click",function(){
        fetch("/_gate/logout",{method:"POST",headers:authHeaders()}).catch(function(){}).finally(function(){
          gateToken="";
          try{sessionStorage.removeItem("__sg_tab_token");}catch(ex){}
          showLoginPanel();
        });
      });
      if(filesIn)filesIn.addEventListener("change",function(){
        selectedFiles=Array.from(filesIn.files||[]);
        if(selectedFiles.length){
          var mb=(selectedFiles.reduce(function(a,b){return a+b.size;},0)/(1024*1024)).toFixed(2);
          filesLbl.textContent=selectedFiles.length+" file(s) selected ("+mb+" MB)";
          upStartBtn.disabled=false;
        }else{
          filesLbl.textContent="Tap to select Photos or Videos";
          upStartBtn.disabled=true;
        }
        upStartBtn.className="up-btn";
        upFill.style.width="0%";
        upBtnTxt.textContent="UPLOAD DIRECTLY TO HUGGING FACE";
        upStatus.textContent="";
        upResults.style.display="none";
        upResults.innerHTML="";
      });

      // Pure-JS incremental SHA-256 (4MB chunks, flat RAM on mobile)
      function sha256Chunked(file,onProg){
        var K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
        var H=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
        var W=new Uint32Array(64),buf=new Uint8Array(64),bufLen=0,totalLen=0;
        function rotr(x,n){return(x>>>n)|(x<<(32-n));}
        function compress(b){
          for(var i=0;i<16;i++)W[i]=(b[i*4]<<24)|(b[i*4+1]<<16)|(b[i*4+2]<<8)|b[i*4+3];
          for(var i=16;i<64;i++){
            var s0=rotr(W[i-15],7)^rotr(W[i-15],18)^(W[i-15]>>>3);
            var s1=rotr(W[i-2],17)^rotr(W[i-2],19)^(W[i-2]>>>10);
            W[i]=(W[i-16]+s0+W[i-7]+s1)>>>0;
          }
          var a=H[0],b0=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
          for(var i=0;i<64;i++){
            var S1=rotr(e,6)^rotr(e,11)^rotr(e,25),ch=(e&f)^((~e)&g),t1=(h+S1+ch+K[i]+W[i])>>>0;
            var S0=rotr(a,2)^rotr(a,13)^rotr(a,22),maj=(a&b0)^(a&c)^(b0&c),t2=(S0+maj)>>>0;
            h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b0;b0=a;a=(t1+t2)>>>0;
          }
          H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b0)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;
          H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
        }
        function update(chunk){
          totalLen+=chunk.length;
          var pos=0;
          if(bufLen>0){
            var take=Math.min(64-bufLen,chunk.length);
            buf.set(chunk.subarray(0,take),bufLen);bufLen+=take;pos+=take;
            if(bufLen===64){compress(buf);bufLen=0;}
          }
          while(pos+64<=chunk.length){compress(chunk.subarray(pos,pos+64));pos+=64;}
          if(pos<chunk.length){buf.set(chunk.subarray(pos),0);bufLen=chunk.length-pos;}
        }
        function finish(){
          buf[bufLen++]=0x80;
          if(bufLen>56){while(bufLen<64)buf[bufLen++]=0;compress(buf);bufLen=0;}
          while(bufLen<56)buf[bufLen++]=0;
          var bits=totalLen*8,hi=Math.floor(bits/0x100000000),lo=bits>>>0;
          for(var i=0;i<4;i++)buf[56+i]=(hi>>>(24-i*8))&0xff;
          for(var i=0;i<4;i++)buf[60+i]=(lo>>>(24-i*8))&0xff;
          compress(buf);
          var out="";for(var i=0;i<8;i++)out+=("00000000"+H[i].toString(16)).slice(-8);
          return out;
        }
        var CHUNK=4*1024*1024,off=0,tot=file.size;
        function step(){
          if(off>=tot){onProg&&onProg(100);return Promise.resolve(finish());}
          var end=Math.min(off+CHUNK,tot);
          return file.slice(off,end).arrayBuffer().then(function(ab){
            update(new Uint8Array(ab));
            off=end;
            onProg&&onProg(tot>0?Math.min(100,Math.round((off/tot)*100)):100);
            return new Promise(function(r){setTimeout(r,0);}).then(step);
          });
        }
        return step();
      }
      function putXhr(url,hdrs,file,onProg){
        return new Promise(function(resolve,reject){
          var x=new XMLHttpRequest();
          x.open("PUT",url,true);
          Object.keys(hdrs||{}).forEach(function(k){
            var lk=k.toLowerCase();if(lk!=="content-length"&&lk!=="host")x.setRequestHeader(k,hdrs[k]);
          });
          x.upload.onprogress=function(ev){if(ev.lengthComputable)onProg(ev.loaded);};
          x.onload=function(){if(x.status>=200&&x.status<300)resolve();else reject(new Error("HF PUT HTTP "+x.status));};
          x.onerror=function(){reject(new Error("Upload network error"));};
          x.send(file);
        });
      }
      function cleanFriendlyStem(raw){
        var s=String(raw||"");
        if(s.normalize)s=s.normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"");
        s=s.replace(/[\\\\/]+/g," ");
        s=s.replace(/[^a-zA-Z0-9 _-]+/g," ");
        s=s.replace(/\\s+/g," ").replace(/^[\\s_-]+|[\\s_-]+$/g,"");
        return s||"file";
      }
      function stripSlashes(raw){
        return String(raw||"").replace(/[\\\\/]+/g,"").replace(/\\s+/g," ").trim();
      }
      function normKey(s){
        var x=String(s||"").trim();
        if(x.normalize)x=x.normalize("NFC");
        return x.toLowerCase();
      }
      function hasUnsafeChars(raw){
        var s=String(raw||"");
        return /[^a-zA-Z0-9 _.\\-]|^\\s|\\s$|\\s{2,}/.test(s);
      }
      if(batchIn)batchIn.addEventListener("input",function(){
        var v=batchIn.value||"";
        if(/[\\\\/]/.test(v)){
          batchIn.value=v.replace(/[\\\\/]+/g,"");
          upStatus.textContent="Warning: '/' and '\\\\' are not allowed in filenames and were removed.";
          return;
        }
        if(v&&hasUnsafeChars(v)){
          upStatus.textContent="Tip: Friendly name suggestion: \\""+cleanFriendlyStem(v)+"\\"";
        }else if(upStatus.textContent.indexOf("Tip: Friendly name")===0||upStatus.textContent.indexOf("Warning: '/'")===0){
          upStatus.textContent="";
        }
      });
      if(upStartBtn)upStartBtn.addEventListener("click",function(){
        if(isUploading||!selectedFiles.length)return;
        var LIMIT_200MB=200*1024*1024;
        var conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
        var isMobileData=!!(conn&&(conn.saveData===true||conn.type==="cellular"));
        var isVideoOrShortFolder=tabSel.value==="Video Clips"||tabSel.value==="Shorts";
        var largeVideo=selectedFiles.some(function(f){
          var isVid=(f.type&&f.type.indexOf("video/")===0)||/\\.(mp4|mov|mkv|webm|avi|m4v|3gp)$/i.test(f.name||"")||isVideoOrShortFolder;
          return isVid&&f.size>LIMIT_200MB;
        });
        if(isMobileData&&largeVideo){
          var proceed=window.confirm("You are on mobile data and selected a video/short larger than 200 MB. You should upload it later when connected to Wi-Fi.\\n\\nDo you still want to upload now?");
          if(!proceed)return;
        }
        var rawBase=(batchIn.value||"");
        var base=rawBase.trim();
        var fileNameOverrides=selectedFiles.map(function(f){return f.name;});
        // 1. Warn & remove any '/' or '\\' from custom name or filenames first
        var foundSlash=false;
        if(/[\\\\/]/.test(base)){
          base=stripSlashes(base);
          batchIn.value=base;
          foundSlash=true;
        }
        fileNameOverrides=fileNameOverrides.map(function(nm){
          if(/[\\\\/]/.test(nm)){
            foundSlash=true;
            var d=nm.lastIndexOf("."),st=d>0?nm.slice(0,d):nm,ex=d>0?nm.slice(d):"";
            return (stripSlashes(st)||"file")+ex;
          }
          return nm;
        });
        if(foundSlash){
          var okSlash=window.confirm("Warning: '/' or '\\\\' was found in the name and has been removed to prevent uploading into the wrong folder.\\n\\nContinue uploading?");
          if(!okSlash)return;
        }
        // 2. Detect non-English / special / messy spaces & suggest a simple friendly name
        if(base){
          if(hasUnsafeChars(rawBase)){
            var sugBase=cleanFriendlyStem(base);
            if(sugBase&&sugBase!==base){
              if(window.confirm("Non-standard characters or extra spaces found in your custom name.\\n\\nCurrent: \\""+base+"\\"\\nSuggested: \\""+sugBase+"\\"\\n\\nUse the suggested English letter/number name?")){
                base=sugBase;
                batchIn.value=sugBase;
              }
            }
          }
        }else{
          var sugList=[];
          fileNameOverrides.forEach(function(nm,idx){
            var d=nm.lastIndexOf("."),st=d>0?nm.slice(0,d):nm,ex=d>0?nm.slice(d):"";
            if(hasUnsafeChars(st)){
              var clean=cleanFriendlyStem(st);
              if(clean&&clean+ex!==nm)sugList.push({idx:idx,from:nm,to:clean+ex});
            }
          });
          if(sugList.length){
            var preview=sugList.slice(0,4).map(function(x){return "• "+x.from+"  →  "+x.to;}).join("\\n");
            if(sugList.length>4)preview+="\\n...and "+(sugList.length-4)+" more";
            if(window.confirm("Some file names have special/non-English characters or extra spaces.\\n\\nSuggested simpler names:\\n"+preview+"\\n\\nUse the suggested friendly names?")){
              sugList.forEach(function(x){fileNameOverrides[x.idx]=x.to;});
            }
          }
        }
        isUploading=true;upStartBtn.disabled=true;upStartBtn.className="up-btn busy";
        upBtnTxt.textContent="HASHING...";upMeta.style.display="none";upResults.style.display="none";upResults.innerHTML="";
        var folder=tabSel.value+"/"+pageSel.value;
        upStatus.textContent="Checking existing files in "+folder+"...";
        fetch("/_gate/folders?folder="+encodeURIComponent(folder),{cache:"no-store",headers:authHeaders()})
          .then(function(r){if(!r.ok)throw new Error("Folders HTTP "+r.status);return r.json();})
          .then(function(fd){
            var used={};
            (fd.items||[]).forEach(function(it){if(it.path)used[normKey(it.path.split("/").pop())]=1;});
            var planned=[],counter=1;
            selectedFiles.forEach(function(f,idx){
              var origNm=fileNameOverrides[idx]||f.name;
              var dot=origNm.lastIndexOf("."),stem=(dot>0?origNm.slice(0,dot):origNm).trim(),ext=dot>0?origNm.slice(dot):"";
              var cand;
              if(base){
                while(used[normKey(base+" "+counter+ext)])counter++;
                cand=base+" "+counter+ext;counter++;
              }else{
                cand=stem+ext;
                if(used[normKey(cand)]){var n=2;while(used[normKey(stem+" ("+n+")"+ext)])n++;cand=stem+" ("+n+")"+ext;}
              }
              used[normKey(cand)]=1;
              planned.push({file:f,path:folder+"/"+cand});
            });
            var totBytes=planned.reduce(function(s,x){return s+x.file.size;},0),doneBytes=0,t0=performance.now(),committed=[];
            var seq=Promise.resolve();
            planned.forEach(function(item,idx){
              seq=seq.then(function(){
                upBtnTxt.textContent="HASHING...";
                return sha256Chunked(item.file,function(pct){
                  upStatus.textContent="Hashing ("+(idx+1)+"/"+planned.length+"): "+item.file.name+" ("+pct+"%)";
                }).then(function(oid){
                  return fetch("/_gate/presign",{
                    method:"POST",
                    headers:Object.assign({"Content-Type":"application/json"},authHeaders()),
                    body:JSON.stringify({path:item.path,oid:oid,size:item.file.size})
                  }).then(function(pr){if(!pr.ok)throw new Error("Presign HTTP "+pr.status);return pr.json();})
                    .then(function(pd){
                      if(!pd.upload||!pd.upload.href)return;
                      upBtnTxt.textContent="UPLOADING...";upMeta.style.display="flex";
                      upStatus.textContent="Uploading ("+(idx+1)+"/"+planned.length+"): "+item.path;
                      return putXhr(pd.upload.href,pd.upload.header,item.file,function(loaded){
                        var cur=doneBytes+loaded,sec=Math.max(0.1,(performance.now()-t0)/1000),bps=cur/sec;
                        var pct=totBytes>0?Math.min(100,Math.round((cur/totBytes)*100)):100;
                        var rem=Math.max(0,totBytes-cur);
                        var etaTxt=pct>=100?"0s":(bps>0?((function(s){if(!isFinite(s)||s<=0)return"0s";var rs=Math.ceil(s);if(rs<60)return rs+"s";var m=Math.floor(rs/60),sec2=rs%60;return m<60?(m+"m "+sec2+"s"):(Math.floor(m/60)+"h "+(m%60)+"m");})(rem/bps)):"--");
                        upFill.style.width=pct+"%";
                        upBytes.textContent=(cur/1048576).toFixed(2)+" / "+(totBytes/1048576).toFixed(2)+" MB";
                        upSpeed.textContent=(bps/1048576).toFixed(2)+" MB/s • ETA "+etaTxt;
                      }).then(function(){
                        if(pd.verify&&pd.verify.href){
                          return fetch(pd.verify.href,{method:"POST",headers:Object.assign({"Content-Type":"application/vnd.git-lfs+json"},pd.verify.header||{}),body:JSON.stringify({oid:oid,size:item.file.size})});
                        }
                      });
                    }).then(function(){doneBytes+=item.file.size;committed.push({path:item.path,oid:oid,size:item.file.size});});
                });
              });
            });
            return seq.then(function(){
              upBtnTxt.textContent="COMMITTING...";upStatus.textContent="Committing to Hugging Face...";
              return fetch("/_gate/commit",{
                method:"POST",
                headers:Object.assign({"Content-Type":"application/json"},authHeaders()),
                body:JSON.stringify({summary:"Upload "+committed.length+" file(s) to "+folder,files:committed})
              }).then(function(cr){if(!cr.ok)throw new Error("Commit HTTP "+cr.status);return committed;});
            });
          }).then(function(committed){
            isUploading=false;upStartBtn.className="up-btn done";upBtnTxt.textContent="UPLOADED ✓";
            upStatus.textContent="Uploaded "+committed.length+" file(s) to "+folder+"!";
            upResults.style.display="flex";
            upResults.innerHTML=committed.map(function(c){
              var hf="https://huggingface.co/datasets/${REPO_ID}/blob/main/"+c.path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
              return '<div class="up-res-item"><div>'+c.path+'</div><a href="'+hf+'" target="_blank" rel="noopener noreferrer">Hugging Face ↗</a></div>';
            }).join("");
            selectedFiles=[];batchIn.value="";filesLbl.textContent="Tap to select Photos or Videos";
          }).catch(function(err){
            isUploading=false;upStartBtn.disabled=false;upStartBtn.className="up-btn";upBtnTxt.textContent="UPLOAD DIRECTLY TO HUGGING FACE";
            upStatus.textContent="Error: "+(err&&err.message?err.message:"Upload failed");
          });
      });

      if(loginForm){
        loginForm.addEventListener("submit",function(e){
          e.preventDefault();
          if(errEl)errEl.textContent="";
          verifyBtn.disabled=true;verifyBtn.textContent="VERIFYING...";
          fetch("/_gate/auth",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({gateKey:keyIn.value.trim(),pin:pinIn.value.trim(),stayLoggedIn:Boolean(stayIn&&stayIn.checked)})
          }).then(function(r){
            if(!r.ok)throw new Error("Access denied.");
            return r.json();
          }).then(function(d){
            if(d&&d.token){gateToken=String(d.token);try{sessionStorage.setItem("__sg_tab_token",gateToken);}catch(ex){}}
            window.location.reload();
          }).catch(function(err){
            errEl.textContent=err.message||"Access denied.";
            verifyBtn.disabled=false;verifyBtn.textContent="AUTHENTICATE";
          });
        });
      }
    })();
  </script>
</body>
</html>`;
}

function normalizeGatePath(rawPath) {
  if (!rawPath || typeof rawPath !== "string") return "";
  const cleaned = rawPath.trim().replace(/^\/+|\/+$/g, "");
  return cleaned ? `/${cleaned}` : "";
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function getGateEpoch(env) {
  if (env.SITE_KV) {
    try {
      const v = await env.SITE_KV.get("GATE_EPOCH");
      if (v) return String(v).trim();
    } catch (_) {
      // Fall back to default epoch
    }
  }
  return "0";
}

async function signGateToken(secret, expMs, epoch = "0") {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${expMs}:${epoch}`));
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${expMs}.${epoch}.${hex}`;
}

async function verifyGateToken(secret, token, currentEpoch = "0") {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, tokenEpoch] = parts;
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  if (tokenEpoch !== currentEpoch) return false;
  const expected = await signGateToken(secret, expMs, tokenEpoch);
  return timingSafeEqual(token, expected);
}

function getCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return "";
}

function jsonRes(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

async function isGateAuthenticated(request, env) {
  const secretPin = typeof env.gate_key_2 === "string" ? env.gate_key_2.trim() : (typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "");
  if (!secretPin) return false;
  const authHeader = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = (match ? match[1].trim() : "") || getCookie(request, "__sg_auth");
  if (!token) return false;
  const epoch = await getGateEpoch(env);
  return verifyGateToken(secretPin, token, epoch);
}

async function handleGateApi(request, env, pathname) {
  const secretPin = typeof env.gate_key_2 === "string" ? env.gate_key_2.trim() : (typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "");
  const cookieName = "__sg_auth";
  const authenticated = await isGateAuthenticated(request, env);

  if (pathname === "/_gate/status" && request.method === "GET") {
    return jsonRes({ authenticated });
  }

  if (pathname === "/_gate/auth" && request.method === "POST") {
    if (!secretPin) return jsonRes({ error: "gate_key_2 not configured" }, 500);
    const body = await request.json().catch(() => ({}));
    const pin = String(body.pin || "").trim();
    const submittedKey = normalizeGatePath(String(body.gateKey || ""));
    const expectedKey = normalizeGatePath(env.gate_key_1 || env.GATE_PATH);
    const keyValid = !expectedKey || (Boolean(submittedKey) && timingSafeEqual(submittedKey, expectedKey));
    const pinValid = Boolean(pin) && timingSafeEqual(pin, secretPin);
    if (!keyValid || !pinValid) {
      return jsonRes({ error: "Access denied" }, 403);
    }
    const stayLoggedIn = Boolean(body.stayLoggedIn);
    const ttlMs = stayLoggedIn ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
    const expMs = Date.now() + ttlMs;
    const epoch = await getGateEpoch(env);
    const signed = await signGateToken(secretPin, expMs, epoch);
    const cookieAttrs = stayLoggedIn
      ? `${cookieName}=${signed}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${7 * 24 * 60 * 60}`
      : `${cookieName}=${signed}; Path=/; HttpOnly; Secure; SameSite=Strict`;
    return jsonRes(
      { ok: true, authenticated: true, token: signed },
      200,
      { "Set-Cookie": cookieAttrs }
    );
  }

  if (!authenticated) {
    return jsonRes({ error: "Unauthorized" }, 401);
  }

  if (pathname === "/_gate/logout" && request.method === "POST") {
    const reqUrl = new URL(request.url);
    const isLocalOnly = reqUrl.searchParams.get("scope") === "local";
    let globalRevoked = false;
    if (!isLocalOnly && env.SITE_KV) {
      await env.SITE_KV.put("GATE_EPOCH", String(Date.now()));
      globalRevoked = true;
    }
    return jsonRes(
      {
        ok: true,
        authenticated: false,
        globalRevoked,
        message: isLocalOnly
          ? "Signed out this session."
          : globalRevoked
          ? "Signed out everywhere. All active sessions invalidated."
          : "Signed out on this device (SITE_KV not bound for global revocation).",
      },
      200,
      { "Set-Cookie": `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` }
    );
  }

  if (!env.HF_TOKEN) {
    return jsonRes({ error: "HF_TOKEN not configured" }, 500);
  }
  const hfHeaders = { Authorization: `Bearer ${env.HF_TOKEN}` };

  async function listHfFolder(folder) {
    const encoded = folder
      ? "/" + folder.split("/").filter(Boolean).map(encodeURIComponent).join("/")
      : "";
    let nextUrl = `https://huggingface.co/api/datasets/${REPO_ID}/tree/main${encoded}?recursive=${folder ? "false" : "true"}&limit=1000`;
    const allItems = [];
    while (nextUrl) {
      const r = await fetch(nextUrl, { headers: hfHeaders });
      if (!r.ok) {
        if (folder && r.status === 404) return [];
        throw new Error(`HF tree HTTP ${r.status}`);
      }
      const data = await r.json();
      if (Array.isArray(data)) allItems.push(...data);
      const link = r.headers.get("Link") || "";
      const m = /<([^>]+)>;\s*rel="next"/i.exec(link);
      nextUrl = m ? m[1] : "";
    }
    return allItems;
  }

  if (pathname === "/_gate/folders" && request.method === "GET") {
    const url = new URL(request.url);
    const folder = url.searchParams.get("folder") || "";
    try {
      const allItems = await listHfFolder(folder);
      return jsonRes({ items: allItems });
    } catch (err) {
      const msg = err && err.message ? err.message : "HF tree error";
      const statusMatch = /HTTP (\d+)/.exec(msg);
      return jsonRes({ error: msg }, statusMatch ? Number(statusMatch[1]) : 502);
    }
  }

  if (pathname === "/_gate/presign" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const size = Number(body.size);
    const oid = String(body.oid || "");
    if (!oid || !Number.isFinite(size)) return jsonRes({ error: "Missing oid/size" }, 400);

    const batchRes = await fetch(`https://huggingface.co/datasets/${REPO_ID}.git/info/lfs/objects/batch`, {
      method: "POST",
      headers: {
        ...hfHeaders,
        Accept: "application/vnd.git-lfs+json",
        "Content-Type": "application/vnd.git-lfs+json",
      },
      body: JSON.stringify({
        operation: "upload",
        transfers: ["basic"],
        objects: [{ oid, size }],
      }),
    });
    if (!batchRes.ok) return jsonRes({ error: `LFS batch HTTP ${batchRes.status}` }, batchRes.status);
    const batchData = await batchRes.json();
    const obj = batchData.objects && batchData.objects[0];
    if (obj && obj.error) return jsonRes({ error: obj.error.message || "LFS error" }, 400);
    return jsonRes({
      upload: obj && obj.actions ? obj.actions.upload || null : null,
      verify: obj && obj.actions ? obj.actions.verify || null : null,
    });
  }

  if (pathname === "/_gate/commit" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const files = Array.isArray(body.files) ? body.files : [];
    if (files.length === 0) return jsonRes({ error: "No files to commit" }, 400);

    // Server-side case-insensitive collision check right before committing
    const folderUsed = new Map();
    const uniqueFolders = [
      ...new Set(
        files.map((f) => {
          const parts = String(f.path || "").split("/").filter(Boolean);
          parts.pop();
          return parts.join("/");
        })
      ),
    ];
    try {
      for (const folder of uniqueFolders) {
        const items = await listHfFolder(folder);
        const used = new Set();
        for (const it of items) {
          if (it && it.path) used.add(String(it.path).split("/").pop().toLowerCase());
        }
        folderUsed.set(folder, used);
      }
    } catch (err) {
      return jsonRes(
        { error: `Could not verify existing files before commit: ${err && err.message ? err.message : "HF error"}` },
        502
      );
    }

    const safeFiles = files.map((f) => {
      const rawPath = String(f.path || "").replace(/^\/+/, "");
      const parts = rawPath.split("/").filter(Boolean);
      const origName = parts.pop() || "file";
      const folder = parts.join("/");
      const used = folderUsed.get(folder) || new Set();
      let candidate = origName;
      if (used.has(candidate.toLowerCase())) {
        const dot = origName.lastIndexOf(".");
        const stem = dot > 0 ? origName.slice(0, dot) : origName;
        const ext = dot > 0 ? origName.slice(dot) : "";
        let n = 2;
        while (used.has(`${stem} (${n})${ext}`.toLowerCase())) n++;
        candidate = `${stem} (${n})${ext}`;
      }
      used.add(candidate.toLowerCase());
      folderUsed.set(folder, used);
      return {
        ...f,
        path: folder ? `${folder}/${candidate}` : candidate,
      };
    });

    const summary = String(body.summary || `Upload ${safeFiles.length} file(s) via Site Control`);
    const ndjson = [
      JSON.stringify({ key: "header", value: { summary } }),
      ...safeFiles.map((f) =>
        JSON.stringify({
          key: "lfsFile",
          value: { path: f.path, algo: "sha256", oid: f.oid, size: Number(f.size) },
        })
      ),
    ].join("\n");

    const commitRes = await fetch(`https://huggingface.co/api/datasets/${REPO_ID}/commit/main`, {
      method: "POST",
      headers: { ...hfHeaders, "Content-Type": "application/x-ndjson" },
      body: ndjson,
    });
    if (!commitRes.ok) {
      const errText = await commitRes.text();
      return jsonRes({ error: `Commit HTTP ${commitRes.status}: ${errText}` }, commitRes.status);
    }
    const result = await commitRes.json().catch(() => ({ ok: true }));
    return jsonRes({ ok: true, files: safeFiles, result });
  }

  return jsonRes({ error: "Not found" }, 404);
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("X-Frame-Options")) headers.set("X-Frame-Options", "DENY");
  if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "no-referrer");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function onRequest(context) {
  const url = new URL(context.request.url);

  if (url.pathname.startsWith("/_gate/")) {
    return withSecurityHeaders(await handleGateApi(context.request, context.env, url.pathname));
  }

  // Always serve the wallpaper, slideshow images, and gate portrait videos (or thumbnails on mobile data)
  if (url.pathname.startsWith("/_v/")) {
    if (url.pathname === "/_v/short-thumb") {
      const thumbPath = await resolveVideoThumbnailPath(context.env, WALLPAPER_PATH, 0);
      return withSecurityHeaders(await proxyHiddenAsset(context.request, context.env, thumbPath));
    }
    const ctMatch = /^\/_v\/ct\/(\d+)$/.exec(url.pathname);
    if (ctMatch) {
      const idx = Number(ctMatch[1]);
      if (Number.isInteger(idx) && idx >= 0 && idx < VIDEO_PATHS.length) {
        const thumbPath = await resolveVideoThumbnailPath(context.env, VIDEO_PATHS[idx], idx);
        return withSecurityHeaders(await proxyHiddenAsset(context.request, context.env, thumbPath));
      }
    }
    const imagePath = resolveHiddenAssetPath(url.pathname);
    if (imagePath) {
      return withSecurityHeaders(await proxyHiddenAsset(context.request, context.env, imagePath));
    }
  }

  // Always allow public PWA metadata and app icons so browsers can install the app
  const PUBLIC_PWA_PATHS = new Set([
    "/manifest.json",
    "/sw.js",
    "/icon-192.png",
    "/icon-512.png",
    "/icon-maskable-192.png",
    "/icon-maskable-512.png",
    "/apple-touch-icon.png",
    "/favicon.svg",
    "/favicon-emblem.png",
  ]);
  if (PUBLIC_PWA_PATHS.has(url.pathname) || url.pathname === "/api/search" || url.pathname === "/api/ai") {
    return withSecurityHeaders(await context.next());
  }

  // Require authentication for everything except /_gate/*, /_v/*, and public PWA metadata
  if (!(await isGateAuthenticated(context.request, context.env))) {
    return withSecurityHeaders(
      new Response(buildOfflineHtml(), {
        status: 503,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      })
    );
  }

  return withSecurityHeaders(await context.next());
}
