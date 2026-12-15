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
  "Photographs/2026/webmedia-serial-243.jpg",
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

function buildSlidesHtml() {
  return [0, 1]
    .flatMap(() =>
      SLIDESHOW_PATHS.map(
        (_, i) => `<img src="/_v/p/${i}" alt="" loading="eager" decoding="async" draggable="false">`
      )
    )
    .join("");
}

const SWEEP_FAVICON_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs><path d="M18 10.5C18 7.8 21 6.1 23.3 7.5L53.7 29C55.8 30.2 55.8 33.8 53.7 35L23.3 56.5C21 57.9 18 56.2 18 53.5V10.5Z" fill="url(#s)"/></svg>'
  );

function buildOfflineHtml() {
  const slidesHtml = buildSlidesHtml();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sarwar's Archive</title>
<link id="sv-fav" rel="icon" type="image/svg+xml" href="${SWEEP_FAVICON_DATA_URI}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Science+Gothic:wght@400..800&family=Firjar:wdth,wght@75..125,400..800&display=swap">
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  html,body{
    width:100%;height:100%;height:100dvh;overflow:hidden;
    background:#030407;user-select:none;-webkit-user-select:none;
    touch-action:manipulation;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
  }
  .marquee{
    position:fixed;inset:0;z-index:1;display:flex;align-items:center;
    overflow:hidden;pointer-events:none;opacity:1;
  }
  .track{
    display:flex;align-items:center;gap:0;width:max-content;
    will-change:transform;animation:slideRTL 150s linear infinite;
  }
  .track img{
    height:100dvh;width:auto;max-width:none;object-fit:cover;
    border-radius:0;box-shadow:none;display:block;pointer-events:none;
  }
  @keyframes slideRTL{
    0%{transform:translate3d(0,0,0)}
    100%{transform:translate3d(-50%,0,0)}
  }
  .theater{
    position:relative;z-index:3;width:100vw;height:100dvh;
    padding:0 2vw 0 1.5vw;display:grid;grid-template-columns:1fr 1fr;
    align-items:center;gap:4vw;perspective:950px;perspective-origin:50% 50%;
    pointer-events:none;
  }
  .wall-left{
    position:relative;width:100%;height:96dvh;
    display:flex;align-items:center;justify-content:flex-start;padding-left:7vw;
    transform:rotateY(38deg) translateZ(10px);transform-origin:left center;
    transform-style:preserve-3d;pointer-events:none;
  }
  .wall-left-frame{
    position:relative;width:58.5%;height:92dvh;border-radius:0;overflow:hidden;
    box-shadow:none;border:none;pointer-events:none;
  }
  .wall-left-frame video,
  .wall-left-frame img{
    display:block;width:100%;height:100%;object-fit:fill;pointer-events:none;
  }
  .wall-right{
    position:fixed;top:-35dvh;bottom:-35dvh;right:2vw;width:46vw;height:auto;z-index:3;
    transform:perspective(950px) rotateY(-38deg);transform-origin:right center;
    overflow:hidden;border-radius:0;background:transparent;border:none;box-shadow:none;
    pointer-events:none;
  }
  .reel-track{
    width:78%;margin:0 0 0 auto;display:flex;flex-direction:column;gap:16px;padding:0;
    will-change:transform;animation:reelUp 34s linear infinite;
  }
  @keyframes reelUp{
    0%{transform:translate3d(0,0,0)}
    100%{transform:translate3d(0,-33.333333%,0)}
  }
  .reel-item{
    position:relative;width:100%;aspect-ratio:16 / 9;background:#000;
    border-radius:0;overflow:hidden;border:none;box-shadow:none;flex-shrink:0;
  }
  .reel-item video,
  .reel-item img{
    width:100%;height:100%;object-fit:cover;transform:scale(1.25);display:block;pointer-events:none;
  }
  video::-webkit-media-controls,
  video::-webkit-media-controls-enclosure,
  video::-webkit-media-controls-panel,
  video::-webkit-media-controls-overlay-play-button,
  video::-webkit-media-controls-start-playback-button{
    display:none!important;opacity:0!important;-webkit-appearance:none!important;
  }
  .p-strip{display:none}
  .portrait-bg{display:none}
  @media (orientation:portrait),(max-width:768px){
    .theater,.wall-left,.wall-right,.p-strip{display:none!important}
    .marquee{display:flex;opacity:0.38;z-index:1}
    .portrait-bg{
      display:flex;align-items:center;justify-content:center;
      position:fixed;left:50%;top:50%;transform:translate3d(-50%,-50%,0);z-index:2;
      width:fit-content;height:fit-content;max-width:calc(100vw - 48px);max-height:68dvh;
      border-radius:18px;overflow:hidden;background:transparent;pointer-events:auto;cursor:pointer;
      opacity:0.75;
      border:1px solid rgba(255,255,255,0.18);
      box-shadow:0 24px 60px rgba(0,0,0,0.72);
      will-change:transform;animation:portraitBackForth 8s ease-in-out infinite alternate;
    }
    .portrait-bg img{
      display:block;width:auto;height:auto;max-width:calc(100vw - 48px);max-height:68dvh;
      pointer-events:none;
    }
    @keyframes portraitBackForth{
      0%{transform:translate3d(-50%,-50%,0) scale(0.95)}
      100%{transform:translate3d(-50%,-50%,0) scale(1.06)}
    }
  }
  .login-overlay{
    position:fixed;inset:0;z-index:120;padding:16px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,0.45);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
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
  .devpad-overlay{position:fixed;inset:0;z-index:55;display:none;align-items:flex-end;justify-content:center;padding:16px;background:rgba(0,0,0,0.28)}
  body.devpad-open .devpad-overlay{display:flex}
  .devpad-box{width:100%;max-width:340px;background:rgba(10,14,23,0.84);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);border:1px solid rgba(255,255,255,0.14);padding:12px;display:flex;flex-direction:column;gap:7px;box-shadow:0 24px 60px rgba(0,0,0,0.8)}
  .devpad-head{display:flex;justify-content:space-between;align-items:center;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;color:#64748b;letter-spacing:0.12em;padding:0 2px 2px}
  .devpad-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
  .devpad-k{height:42px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:#e2e8f0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;transition:background 0.12s,border-color 0.12s,transform 0.08s}
  .devpad-k:active{background:rgba(56,189,248,0.22);border-color:rgba(56,189,248,0.65);transform:scale(0.95)}
  .devpad-k.muted{color:#94a3b8;font-size:11px}
  @property --rgb-angle{syntax:"<angle>";inherits:false;initial-value:0deg}
  @keyframes rgbSpin{to{--rgb-angle:360deg}}
  #intro{
    position:fixed;inset:0;z-index:90;background:#000;
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px 20px;
    font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
    transition:opacity 0.65s ease;pointer-events:auto;cursor:pointer;overflow-y:auto;
  }
  #intro.has-results{justify-content:flex-start;padding-top:110px}
  #intro.done{opacity:0;pointer-events:none}
  .veil-top-band{
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;width:100%;
    transition:all 0.42s cubic-bezier(0.22,1,0.36,1);
  }
  #intro .w{
    font-size:clamp(26px,5.5vw,52px);font-weight:700;
    letter-spacing:0.32em;padding-left:0.32em;
    background:linear-gradient(110deg,rgba(255,255,255,0.12) 0%,rgba(255,255,255,0.12) 38%,#fff 50%,#7dd3fc 54%,rgba(255,255,255,0.18) 65%,rgba(255,255,255,0.9) 100%);
    background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
    animation:introSweep 2.4s cubic-bezier(.2,.8,.2,1) forwards,introFade 0.9s ease forwards,livingSweep 6.5s 2.5s ease-in-out infinite alternate;
    transition:all 0.42s cubic-bezier(0.22,1,0.36,1);
  }
  @keyframes introSweep{0%{background-position:120% 0;transform:scale(0.95)}100%{background-position:0% 0;transform:scale(1)}}
  @keyframes introFade{0%{opacity:0}100%{opacity:1}}
  @keyframes livingSweep{0%{background-position:0% 0;filter:drop-shadow(0 0 0 rgba(56,189,248,0))}100%{background-position:55% 0;filter:drop-shadow(0 0 14px rgba(56,189,248,0.45))}}
  .veil-search-wrap{
    width:min(420px,92vw);opacity:0;transform:translateY(8px);pointer-events:none;
    transition:opacity 0.28s ease,transform 0.42s cubic-bezier(0.22,1,0.36,1),width 0.42s cubic-bezier(0.22,1,0.36,1);
  }
  #intro.search-open .veil-search-wrap{opacity:1;transform:translateY(0);pointer-events:auto}
  /* Wide screen scrolled dock: title -> top-left, search -> top-right (portrait never moves) */
  @media (min-width:769px) and (orientation:landscape){
    #intro.is-scrolled .w{
      position:fixed;top:22px;left:28px;z-index:95;
      font-size:20px;letter-spacing:0.22em;padding-left:0.22em;
    }
    #intro.is-scrolled .veil-search-wrap{
      position:fixed;top:16px;right:28px;z-index:95;width:300px;
      opacity:1;transform:translateY(0);pointer-events:auto;
    }
  }
  .veil-search-box{
    display:flex;align-items:center;gap:8px;padding:9px 13px;
    background:#05070c;border:1.5px solid transparent;border-radius:0;
    background-image:linear-gradient(#05070c,#05070c),conic-gradient(from var(--rgb-angle),#ff004c,#ff8a00,#ffe600,#00f59b,#00d4ff,#7c3aed,#ff00c8,#ff004c);
    background-origin:border-box;background-clip:padding-box,border-box;
    animation:rgbSpin 4s linear infinite;
    box-shadow:0 0 20px rgba(56,189,248,0.22),0 0 32px rgba(168,85,247,0.16);
  }
  .veil-search-ico{color:rgba(255,255,255,0.55);font-size:14px;flex-shrink:0}
  .veil-search-inp{
    flex:1;min-width:0;background:transparent;border:none;outline:none;color:#fff;
    font-family:'Firjar','Science Gothic',sans-serif;font-size:13px;font-weight:500;letter-spacing:0.06em;
  }
  .veil-search-inp::placeholder{color:rgba(255,255,255,0.35);font-family:'Firjar','Science Gothic',sans-serif}
  .veil-search-go{
    background:none;border:none;color:#38bdf8;font-family:'Firjar','Science Gothic',sans-serif;
    font-size:12px;font-weight:700;padding:4px 6px;cursor:pointer;
  }
  .veil-search-go:hover{color:#fff}
  .veil-results{
    width:100%;max-width:1280px;display:none;
    grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:8px 4px 36px;
  }
  #intro.has-results .veil-results{display:grid}
  @media (min-width:640px){.veil-results{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}}
  @media (min-width:768px){.veil-results{grid-template-columns:repeat(4,minmax(0,1fr))}}
  @media (min-width:1024px){.veil-results{grid-template-columns:repeat(5,minmax(0,1fr))}}
  .veil-card{position:relative;aspect-ratio:9/16;width:100%;overflow:hidden;background:#080b12;cursor:pointer}
  .veil-card img{width:100%;height:100%;object-fit:cover;display:block;transition:transform 0.45s cubic-bezier(0.22,1,0.36,1)}
  .veil-card:hover img{transform:scale(1.05)}
  .veil-sweep{position:absolute;bottom:0;left:0;right:0;height:2px;background:linear-gradient(90deg,#38bdf8,#a855f7,#ec4899);box-shadow:0 0 12px rgba(168,85,247,0.85);transform:scaleX(0);transform-origin:left;transition:transform 0.3s cubic-bezier(0.22,1,0.36,1)}
  .veil-card:hover .veil-sweep{transform:scaleX(1)}
  /* Real-style ImageViewer overlay for decoy search results */
  .vv-overlay{
    position:fixed;inset:0;z-index:110;background:#020408;display:none;
    align-items:center;justify-content:center;overflow:hidden;user-select:none;
  }
  .vv-overlay.open{display:flex}
  .vv-img{
    max-width:94vw;max-height:88dvh;object-fit:contain;display:block;
    transition:transform 0.22s cubic-bezier(0.16,1,0.3,1);pointer-events:none;
  }
  .vv-tray{
    position:fixed;bottom:20px;left:20px;z-index:115;display:flex;align-items:center;gap:6px;padding:7px 9px;
    background:rgba(0,0,0,0.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
    box-shadow:0 12px 45px rgba(0,0,0,0.55);
  }
  .vv-btn{
    width:34px;height:34px;background:transparent;border:none;color:#cbd5e1;
    font-family:ui-monospace,monospace;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;
  }
  .vv-btn:hover{color:#fff}
  .vv-cnt{color:rgba(255,255,255,0.85);font-family:ui-monospace,monospace;font-size:11px;padding:0 6px}
</style>
</head>
<body>
  <div id="intro">
    <div class="veil-top-band" id="veil-top-band">
      <div class="w">SARWARFX</div>
      <div class="veil-search-wrap" id="veil-search-wrap">
        <form class="veil-search-box" id="veil-search-form">
          <span class="veil-search-ico">&#x2315;</span>
          <input class="veil-search-inp" id="veil-search-inp" type="text" placeholder="Search..." autocomplete="off">
          <button class="veil-search-go" type="submit">&#x2192;</button>
        </form>
      </div>
    </div>
    <div class="veil-results" id="veil-results"></div>
  </div>
  <div class="vv-overlay" id="vv-overlay">
    <img class="vv-img" id="vv-img" alt="">
    <div class="vv-tray" id="vv-tray">
      <button type="button" class="vv-btn" id="vv-prev" title="Previous">&#x2039;</button>
      <span class="vv-cnt" id="vv-cnt">1 / 1</span>
      <button type="button" class="vv-btn" id="vv-next" title="Next">&#x203A;</button>
      <button type="button" class="vv-btn" id="vv-zout" title="Zoom Out (-)">&#x2212;</button>
      <button type="button" class="vv-btn" id="vv-zin" title="Zoom In (+)">+</button>
      <button type="button" class="vv-btn" id="vv-fs" title="Fullscreen (F)">&#x26F6;</button>
      <button type="button" class="vv-btn" id="vv-dl" title="Download">&#x2193;</button>
      <button type="button" class="vv-btn" id="vv-close" title="Close (Esc)">&#x2715;</button>
    </div>
  </div>
  <div class="marquee" aria-hidden="true">
    <div class="track">${slidesHtml}</div>
  </div>
  <div class="portrait-bg" id="portrait-card" aria-hidden="true"><img id="portrait-bg-img" alt="" decoding="async" draggable="false"></div>
  <main class="theater">
    <section class="wall-left">
      <div class="wall-left-frame">
        <video id="wp-vid" data-src="/_v/short" autoplay muted loop playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
      </div>
    </section>
    <section class="wall-right" aria-hidden="true">
      <div class="reel-track" id="reel-track"></div>
    </section>
  </main>
  <div class="devpad-overlay" id="devpad-overlay" aria-hidden="true">
    <div class="devpad-box" id="devpad-box">
      <div class="devpad-head"><span>// INPUT</span><span id="close-devpad" style="cursor:pointer;">&#x2715;</span></div>
      <div class="devpad-grid" id="devpad-grid">
        <button type="button" class="devpad-k" data-k="1">1</button>
        <button type="button" class="devpad-k" data-k="2">2</button>
        <button type="button" class="devpad-k" data-k="3">3</button>
        <button type="button" class="devpad-k" data-k="4">4</button>
        <button type="button" class="devpad-k" data-k="5">5</button>
        <button type="button" class="devpad-k" data-k="6">6</button>
        <button type="button" class="devpad-k" data-k="7">7</button>
        <button type="button" class="devpad-k" data-k="8">8</button>
        <button type="button" class="devpad-k" data-k="9">9</button>
        <button type="button" class="devpad-k" data-k="0">0</button>
        <button type="button" class="devpad-k" data-k="-">-</button>
        <button type="button" class="devpad-k" data-k="_">_</button>
        <button type="button" class="devpad-k" data-k="/">/</button>
        <button type="button" class="devpad-k" data-k=".">.</button>
        <button type="button" class="devpad-k muted" data-k="CLR">CLR</button>
      </div>
    </div>
  </div>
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
      <div id="gate-upload-panel" style="display:none;flex-direction:column;gap:10px;">
        <div class="top-actions">
          <span class="ok-lbl">VAULT // AUTHENTICATED</span>
          <div class="top-btns">
            <button type="button" class="btn-visit" id="visit-site-btn">Visit Site</button>
            <button type="button" class="btn-out" id="gate-signout-local-btn" title="Sign out this browser session only">Sign out this session</button>
            <button type="button" class="btn-out" id="gate-signout-btn" title="Sign out and revoke all signed-in devices">Sign out everywhere</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:#38bdf8;">
          <span>DIRECT UPLOAD</span>
          <button type="button" id="gate-refresh-folders" style="background:none;border:none;color:#38bdf8;font-size:11px;cursor:pointer;">Refresh</button>
        </div>
        <div class="up-row">
          <select id="up-tab-sel" class="up-sel" aria-label="Category"></select>
          <select id="up-page-sel" class="up-sel" aria-label="Folder"></select>
        </div>
        <input type="text" id="up-batch-name" class="field" placeholder="Optional batch rename (e.g. Jacqueline)" style="padding:8px 10px;font-size:11.5px;">
        <label class="up-drop">
          <input type="file" id="up-files-in" multiple accept="image/*,video/*" style="display:none;">
          <span id="up-files-lbl">Tap to select Photos or Videos</span>
        </label>
        <div class="up-meta" id="up-meta" style="display:none;"><span id="up-bytes"></span><span id="up-speed"></span></div>
        <button type="button" class="up-btn" id="up-start-btn" disabled><span class="up-fill" id="up-fill"></span><span class="up-txt" id="up-btn-txt">UPLOAD DIRECTLY TO HUGGING FACE</span></button>
        <div class="up-status" id="up-status"></div>
        <div class="up-results" id="up-results" style="display:none;"></div>
      </div>
    </div>
  </div>
  <script>
    (function(){
      var intro=document.getElementById("intro"),wpVid=document.getElementById("wp-vid"),pImg=document.getElementById("portrait-bg-img");
      (function animateFavicon(){
        var fav=document.getElementById("sv-fav");
        if(!fav)return;
        function lerp(a,b,t){return Math.round(a+(b-a)*t);}
        function rgb(c1,c2,t){return "rgb("+lerp(c1[0],c2[0],t)+","+lerp(c1[1],c2[1],t)+","+lerp(c1[2],c2[2],t)+")";}
        var slate=[148,163,184],white=[255,255,255],cyan=[56,189,248];
        var phase=0;
        setInterval(function(){
          if(document.hidden)return;
          phase=(phase+0.06)%(Math.PI*2);
          var t=(Math.sin(phase)+1)*0.5;
          var cA=rgb(slate,white,t),cB=rgb(white,cyan,t),cC=rgb(cyan,slate,t);
          var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="'+cA+'"/><stop offset="50%" stop-color="'+cB+'"/><stop offset="100%" stop-color="'+cC+'"/></linearGradient></defs><path d="M18 10.5C18 7.8 21 6.1 23.3 7.5L53.7 29C55.8 30.2 55.8 33.8 53.7 35L23.3 56.5C21 57.9 18 56.2 18 53.5V10.5Z" fill="url(#s)"/></svg>';
          fav.href="data:image/svg+xml,"+encodeURIComponent(svg);
        },250);
      })();
      var isPortrait=window.matchMedia("(orientation:portrait),(max-width:768px)").matches;
      var isMobileData=(function(){
        var c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
        if(c){
          if(c.type==="cellular"||c.saveData===true||c.effectiveType==="2g"||c.effectiveType==="slow-2g")return true;
        }
        try{if(window.matchMedia&&window.matchMedia("(prefers-reduced-data: reduce)").matches)return true;}catch(e){}
        return false;
      })();
      var animDone=false,mediaDone=false,wpImg=null;
      function tryReveal(){
        // Stealth veil stays active until login is authenticated; real lock screen waits behind it
      }
      function checkMediaReady(){
        if(isPortrait){
          if(!pImg||pImg.complete){mediaDone=true;tryReveal();}
        }else if(isMobileData){
          if(!wpImg||wpImg.complete){mediaDone=true;tryReveal();}
        }else{
          if(!wpVid||wpVid.readyState>=2){mediaDone=true;tryReveal();}
        }
      }
      setTimeout(function(){animDone=true;tryReveal();},2400);
      setTimeout(function(){animDone=true;mediaDone=true;tryReveal();},4500);
      if(isPortrait){
        if(pImg){
          pImg.addEventListener("load",checkMediaReady);
          pImg.addEventListener("error",checkMediaReady);
          pImg.src="/_v/m";
        }
      }else if(wpVid){
        if(isMobileData){
          wpImg=document.createElement("img");
          wpImg.alt="";wpImg.decoding="async";wpImg.draggable=false;
          wpImg.addEventListener("load",checkMediaReady);
          wpImg.addEventListener("error",checkMediaReady);
          wpImg.src="/_v/short-thumb";
          if(wpVid.parentNode){wpVid.parentNode.replaceChild(wpImg,wpVid);}
        }else{
          wpVid.src=wpVid.getAttribute("data-src")||"/_v/short";
          wpVid.muted=true;wpVid.defaultMuted=true;wpVid.controls=false;
          wpVid.addEventListener("canplay",checkMediaReady);
          wpVid.addEventListener("playing",checkMediaReady);
          var vp=wpVid.play();if(vp&&vp.catch)vp.catch(function(){});
        }
      }
      checkMediaReady();

      var totalClips=${VIDEO_PATHS.length};
      function pickFive(){
        var picks=[],targetCount=Math.min(5,totalClips);
        while(picks.length<targetCount){
          var r=Math.floor(Math.random()*totalClips);
          if(picks.indexOf(r)===-1)picks.push(r);
        }
        return picks.concat(picks,picks);
      }
      function mountVideos(container,itemClass){
        if(!container||totalClips<=0)return;
        if(isMobileData){
          container.innerHTML=pickFive().map(function(idx){
            return '<div class="'+itemClass+'"><img src="/_v/ct/'+idx+'" alt="" loading="eager" decoding="async" draggable="false"></div>';
          }).join("");
          return;
        }
        container.innerHTML=pickFive().map(function(idx){
          return '<div class="'+itemClass+'"><video src="/_v/c/'+idx+(idx===12?"?v=2":"")+'" autoplay muted loop playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video></div>';
        }).join("");
        container.querySelectorAll("video").forEach(function(el){
          el.muted=true;el.defaultMuted=true;el.controls=false;
          el.addEventListener("loadedmetadata",function(){
            if(isFinite(el.duration)&&el.duration>0)el.currentTime=el.duration*0.2;
            var p=el.play();if(p&&p.catch)p.catch(function(){});
          });
        });
      }
      if(!isPortrait){
        mountVideos(document.getElementById("reel-track"),"reel-item");
      }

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
      var devPadOverlay=document.getElementById("devpad-overlay");
      var devPadBox=document.getElementById("devpad-box");
      var closeDevPadBtn=document.getElementById("close-devpad");
      var devPadGrid=document.getElementById("devpad-grid");
      function openDevPad(){
        if(document.body.classList.contains("devpad-open"))return;
        document.body.classList.add("devpad-open");
        if(devPadOverlay)devPadOverlay.setAttribute("aria-hidden","false");
      }
      function closeDevPad(){
        document.body.classList.remove("devpad-open");
        if(devPadOverlay)devPadOverlay.setAttribute("aria-hidden","true");
      }
      if(closeDevPadBtn)closeDevPadBtn.addEventListener("click",function(e){e.stopPropagation();closeDevPad();});
      if(devPadOverlay)devPadOverlay.addEventListener("click",function(e){if(e.target===devPadOverlay){e.stopPropagation();closeDevPad();}});
      if(devPadBox)devPadBox.addEventListener("click",function(e){e.stopPropagation();});
      if(devPadGrid){
        devPadGrid.addEventListener("click",function(e){
          var btn=e.target&&e.target.closest?e.target.closest("[data-k]"):null;
          if(!btn)return;
          var k=btn.getAttribute("data-k");
          if(k==="CLR"){closeDevPad();return;}
          if(k==="/"){closeDevPad();openLogin();}
        });
      }
      var portraitCard=document.getElementById("portrait-card");
      if(portraitCard){
        portraitCard.addEventListener("click",function(e){
          if(!isPortrait)return;
          if(intro&&intro.parentNode&&!intro.classList.contains("done"))return;
          if(document.body.classList.contains("login-open"))return;
          e.stopPropagation();
          if(document.body.classList.contains("devpad-open"))closeDevPad();
          else openDevPad();
        });
      }
      // Stealth Veil Search Box (RGB Border) + Auto-open on typing + Scroll Header + Real-style ImageViewer
      var veilSearchWrap=document.getElementById("veil-search-wrap");
      var veilSearchForm=document.getElementById("veil-search-form");
      var veilSearchInp=document.getElementById("veil-search-inp");
      var veilResults=document.getElementById("veil-results");
      var vvOverlay=document.getElementById("vv-overlay");
      var vvImg=document.getElementById("vv-img");
      var vvCnt=document.getElementById("vv-cnt");
      var vvImgs=[],vvIdx=0,vvScale=1;

      function updateVv(){
        if(!vvImgs.length)return;
        if(vvImg){vvImg.src=vvImgs[vvIdx];vvImg.style.transform="scale("+vvScale+")";}
        if(vvCnt)vvCnt.textContent=(vvIdx+1)+" / "+vvImgs.length;
      }
      function openVv(idx){
        if(!vvOverlay||!vvImgs.length)return;
        vvIdx=idx;vvScale=1;
        vvOverlay.classList.add("open");
        updateVv();
      }
      function closeVv(){
        if(!vvOverlay)return;
        vvOverlay.classList.remove("open");
        vvScale=1;
        if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(function(){});
      }
      var vvPrev=document.getElementById("vv-prev"),vvNext=document.getElementById("vv-next"),vvZin=document.getElementById("vv-zin"),vvZout=document.getElementById("vv-zout"),vvFs=document.getElementById("vv-fs"),vvDl=document.getElementById("vv-dl"),vvClose=document.getElementById("vv-close"),vvTray=document.getElementById("vv-tray");
      if(vvTray)vvTray.addEventListener("click",function(e){e.stopPropagation();});
      if(vvOverlay)vvOverlay.addEventListener("click",function(e){if(e.target===vvOverlay)closeVv();});
      if(vvClose)vvClose.addEventListener("click",closeVv);
      if(vvPrev)vvPrev.addEventListener("click",function(){if(vvIdx>0){vvIdx--;vvScale=1;updateVv();}});
      if(vvNext)vvNext.addEventListener("click",function(){if(vvIdx<vvImgs.length-1){vvIdx++;vvScale=1;updateVv();}});
      if(vvZin)vvZin.addEventListener("click",function(){vvScale=Math.min(4.5,vvScale+0.35);updateVv();});
      if(vvZout)vvZout.addEventListener("click",function(){vvScale=Math.max(1,vvScale-0.35);updateVv();});
      if(vvFs)vvFs.addEventListener("click",function(){
        if(!document.fullscreenElement&&vvOverlay&&vvOverlay.requestFullscreen)vvOverlay.requestFullscreen().catch(function(){});
        else if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(function(){});
      });
      if(vvDl)vvDl.addEventListener("click",function(){
        if(!vvImgs[vvIdx])return;
        var a=document.createElement("a");a.href=vvImgs[vvIdx];a.target="_blank";a.download="image.jpg";a.click();
      });

      if(veilSearchWrap){veilSearchWrap.addEventListener("click",function(e){e.stopPropagation();});}
      if(intro){
        // Clicking outside search box closes it; clicking blank screen when closed opens it
        intro.addEventListener("click",function(e){
          if(document.body.classList.contains("login-open"))return;
          if(e.target&&e.target.closest&&e.target.closest(".veil-card"))return;
          if(intro.classList.contains("search-open")){
            intro.classList.remove("search-open");
            if(veilSearchInp)veilSearchInp.blur();
          }else{
            intro.classList.add("search-open");
            if(veilSearchInp)setTimeout(function(){veilSearchInp.focus();},50);
          }
        });
        // Scroll header docking on wide/landscape screens ONLY (portrait stays fixed)
        intro.addEventListener("scroll",function(){
          if(isPortrait)return;
          if(intro.scrollTop>20)intro.classList.add("is-scrolled");
          else intro.classList.remove("is-scrolled");
        });
      }
      if(veilSearchInp){
        veilSearchInp.addEventListener("input",function(){
          if(veilSearchInp.value==="/"){
            veilSearchInp.value="";
            openLogin();
          }
        });
      }
      if(veilSearchForm){
        veilSearchForm.addEventListener("submit",function(e){
          e.preventDefault();
          e.stopPropagation();
          var q=veilSearchInp?veilSearchInp.value.trim():"";
          if(q==="/"){if(veilSearchInp)veilSearchInp.value="";openLogin();return;}
          if(!q||!veilResults)return;
          var goBtn=veilSearchForm.querySelector(".veil-search-go");
          if(goBtn)goBtn.textContent="...";
          function renderVeilImgs(list){
            vvImgs=list;
            if(vvImgs.length){
              veilResults.innerHTML=vvImgs.map(function(src,idx){
                return '<div class="veil-card" data-vidx="'+idx+'"><img src="'+src+'" alt="" loading="lazy" decoding="async"><div class="veil-sweep"></div></div>';
              }).join("");
              veilResults.querySelectorAll("[data-vidx]").forEach(function(card){
                card.addEventListener("click",function(ev){
                  ev.stopPropagation();
                  openVv(parseInt(card.getAttribute("data-vidx"),10)||0);
                });
              });
              intro.classList.add("has-results");
            }else{
              veilResults.innerHTML="";
              intro.classList.remove("has-results");
            }
          }
          function fetchOpenverse(){
            return fetch("https://api.openverse.org/v1/images/?q="+encodeURIComponent(q)+"&page_size=20")
              .then(function(r){return r.json();})
              .then(function(d){
                var res=d&&Array.isArray(d.results)?d.results:[];
                return res.map(function(it){return it.thumbnail||it.url;}).filter(Boolean).slice(0,30);
              }).catch(function(){return [];});
          }
          fetch("https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch="+encodeURIComponent(q)+"&gsrlimit=30&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json&origin=*")
            .then(function(r){return r.json();})
            .then(function(data){
              var pages=data&&data.query&&data.query.pages?Object.keys(data.query.pages).map(function(k){return data.query.pages[k];}):[];
              var list=pages.map(function(p){return p.imageinfo&&p.imageinfo[0]&&(p.imageinfo[0].thumburl||p.imageinfo[0].url);}).filter(Boolean).slice(0,30);
              if(list.length)return list;
              return fetchOpenverse();
            })
            .catch(function(){return fetchOpenverse();})
            .then(function(finalList){
              renderVeilImgs(finalList||[]);
              if(goBtn)goBtn.innerHTML="&#x2192;";
            });
        });
      }

      document.addEventListener("keydown",function(e){
        if(vvOverlay&&vvOverlay.classList.contains("open")){
          if(e.key==="Escape"){e.preventDefault();closeVv();}
          else if(e.key==="ArrowRight"&&vvIdx<vvImgs.length-1){vvIdx++;vvScale=1;updateVv();}
          else if(e.key==="ArrowLeft"&&vvIdx>0){vvIdx--;vvScale=1;updateVv();}
          else if(e.key==="+"||e.key==="="){e.preventDefault();vvScale=Math.min(4.5,vvScale+0.35);updateVv();}
          else if(e.key==="-"||e.key==="_"){e.preventDefault();vvScale=Math.max(1,vvScale-0.35);updateVv();}
          else if(e.key==="f"||e.key==="F"){e.preventDefault();if(vvFs)vvFs.click();}
          return;
        }
        if(e.key==="Escape"&&document.body.classList.contains("login-open")){
          closeLogin();
          return;
        }
        var t=e.target;
        var inInput=t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable);
        if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!inInput){
          e.preventDefault();
          openLogin();
          return;
        }
        // Waiting for input: typing any printable character opens search box & captures keystroke
        if(!inInput&&!document.body.classList.contains("login-open")&&intro&&!intro.classList.contains("done")&&e.key&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
          e.preventDefault();
          intro.classList.add("search-open");
          if(veilSearchInp){
            veilSearchInp.focus();
            veilSearchInp.value+=e.key;
          }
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
        if(intro)intro.classList.add("done");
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
      if(upStartBtn)upStartBtn.addEventListener("click",function(){
        if(isUploading||!selectedFiles.length)return;
        var LIMIT_200MB=200*1024*1024;
        var isVideoOrShortFolder=tabSel.value==="Video Clips"||tabSel.value==="Shorts";
        var largeVideo=selectedFiles.some(function(f){
          var isVid=(f.type&&f.type.indexOf("video/")===0)||/\\.(mp4|mov|mkv|webm|avi|m4v|3gp)$/i.test(f.name||"")||isVideoOrShortFolder;
          return isVid&&f.size>LIMIT_200MB;
        });
        if(isMobileData&&largeVideo){
          var proceed=window.confirm("You are on mobile data and selected a video/short larger than 200 MB. You should upload it later when connected to Wi-Fi.\\n\\nDo you still want to upload now?");
          if(!proceed)return;
        }
        isUploading=true;upStartBtn.disabled=true;upStartBtn.className="up-btn busy";
        upBtnTxt.textContent="HASHING...";upMeta.style.display="none";upResults.style.display="none";upResults.innerHTML="";
        var folder=tabSel.value+"/"+pageSel.value;
        var base=(batchIn.value||"").trim();
        upStatus.textContent="Checking existing files in "+folder+"...";
        fetch("/_gate/folders?folder="+encodeURIComponent(folder),{cache:"no-store",headers:authHeaders()})
          .then(function(r){if(!r.ok)throw new Error("Folders HTTP "+r.status);return r.json();})
          .then(function(fd){
            var used={};
            (fd.items||[]).forEach(function(it){if(it.path)used[it.path.split("/").pop().toLowerCase()]=1;});
            var planned=[],counter=1;
            selectedFiles.forEach(function(f){
              var dot=f.name.lastIndexOf("."),stem=dot>0?f.name.slice(0,dot):f.name,ext=dot>0?f.name.slice(dot):"";
              var cand;
              if(base){
                while(used[(base+" "+counter+ext).toLowerCase()])counter++;
                cand=base+" "+counter+ext;counter++;
              }else{
                cand=f.name;
                if(used[cand.toLowerCase()]){var n=2;while(used[(stem+" ("+n+")"+ext).toLowerCase()])n++;cand=stem+" ("+n+")"+ext;}
              }
              used[cand.toLowerCase()]=1;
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
            showUploadPanel();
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
  if (PUBLIC_PWA_PATHS.has(url.pathname)) {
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
