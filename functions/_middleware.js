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
  @property --rgb-angle{syntax:"<angle>";inherits:false;initial-value:0deg}
  @keyframes rgbSpin{to{--rgb-angle:360deg}}
  #intro{
    position:fixed;inset:0;z-index:90;
    background:radial-gradient(circle at 50% 0%,#ffffff 0%,#f5f5f7 65%,#eceef2 100%);
    color:#1d1d1f;
    display:flex;flex-direction:column;align-items:center;justify-content:flex-start;
    padding:14px 16px 84px;
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Inter",system-ui,sans-serif;
    transition:opacity 0.65s ease;pointer-events:auto;cursor:pointer;overflow:hidden;
  }
  #intro.done{opacity:0;pointer-events:none}
  .w-wrap{
    position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:93;
    pointer-events:none;
    transition:transform .28s cubic-bezier(.7,0,.3,1),opacity .22s ease;
  }
  #intro.search-open .w-wrap,#intro.has-results .w-wrap{
    transform:translate(-50%,-50%) scaleX(0.22) scaleY(0.4);opacity:0;
  }
  #intro .w{
    font-size:clamp(26px,5.5vw,52px);font-weight:700;
    letter-spacing:0.32em;padding-left:0.32em;white-space:nowrap;
    background:linear-gradient(110deg,rgba(29,29,31,0.22) 0%,rgba(29,29,31,0.22) 38%,#1d1d1f 50%,#0071e3 54%,rgba(29,29,31,0.25) 65%,#1d1d1f 100%);
    background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
    animation:introSweep 2.4s cubic-bezier(.2,.8,.2,1) forwards,introFade 0.9s ease forwards,livingSweep 6.5s 2.5s ease-in-out infinite alternate;
    transition:letter-spacing .28s cubic-bezier(.7,0,.3,1);
  }
  #intro.search-open .w,#intro.has-results .w{
    letter-spacing:-0.05em;
  }
  .veil-brand-corner{
    position:fixed;right:24px;bottom:18px;z-index:116;
    font-size:clamp(26px,5.5vw,52px);font-weight:700;
    letter-spacing:0.32em;padding-left:0.32em;white-space:nowrap;
    background:linear-gradient(110deg,rgba(255,255,255,0.12) 0%,rgba(255,255,255,0.12) 38%,#fff 50%,#7dd3fc 54%,rgba(255,255,255,0.18) 65%,rgba(255,255,255,0.9) 100%);
    background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
    animation:livingSweep 6.5s ease-in-out infinite alternate;
    transform:translateX(130%);opacity:0;pointer-events:none;
    transition:transform .62s cubic-bezier(.22,1,.36,1),opacity .45s ease;
  }
  .vv-overlay.open .veil-brand-corner{
    transform:translateX(0);opacity:1;pointer-events:auto;cursor:pointer;
  }
  @keyframes introSweep{0%{background-position:120% 0;transform:scale(0.95)}100%{background-position:0% 0;transform:scale(1)}}
  @keyframes introFade{0%{opacity:0}100%{opacity:1}}
  @keyframes livingSweep{0%{background-position:0% 0;filter:drop-shadow(0 0 0 rgba(56,189,248,0))}100%{background-position:55% 0;filter:drop-shadow(0 0 14px rgba(56,189,248,0.45))}}
  .veil-search-wrap{
    position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) scaleX(0.18) scaleY(0.35);
    width:min(580px,calc(100vw - 28px));opacity:0;pointer-events:none;z-index:95;
    transition:transform .54s cubic-bezier(.16,1,.3,1),opacity .22s ease,top .56s cubic-bezier(.16,1,.3,1),width .52s cubic-bezier(.16,1,.3,1);
  }
  #intro.search-open .veil-search-wrap{
    opacity:1;transform:translate(-50%,-50%) scaleX(1) scaleY(1);pointer-events:auto;
  }
  #intro.has-results .veil-search-wrap{
    top:calc(100dvh - 14px);left:50%;transform:translate(-50%,-100%) scale(1);
    width:min(580px,calc(100vw - 28px));opacity:1;pointer-events:auto;
  }
  .veil-search-box{
    position:relative;display:flex;align-items:center;gap:8px;padding:11px 14px;
    background:rgba(255,255,255,0.92);backdrop-filter:blur(24px);border-radius:0;overflow:hidden;
    box-shadow:0 12px 40px rgba(0,0,0,0.09),0 2px 10px rgba(0,113,227,0.08);
  }
  .veil-search-box::before{
    content:"";position:absolute;inset:0;padding:1.5px;pointer-events:none;border-radius:0;
    background:conic-gradient(from var(--rgb-angle),#38bdf8,#818cf8,#ec4899,#f59e0b,#38bdf8);
    opacity:0.78;animation:rgbSpin 6s linear infinite;
    -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
    -webkit-mask-composite:xor;
    mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
    mask-composite:exclude;
  }
  .veil-search-ico{color:#0071e3;flex-shrink:0;position:relative;z-index:2;display:block}
  .veil-search-inp{
    flex:1;min-width:0;background:transparent;border:none;outline:none;color:#1d1d1f;
    position:relative;z-index:2;font-size:15px;font-weight:500;
  }
  .veil-search-inp::placeholder{color:#86868b}
  .veil-search-go{
    width:30px;height:30px;background:none;border:none;color:#0071e3;opacity:0.85;
    padding:0;cursor:pointer;position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;
    transition:opacity .15s,background .15s,transform .15s;border-radius:0;
  }
  .veil-search-go:hover{opacity:1;background:rgba(0,113,227,0.08);transform:scale(1.05)}
  @keyframes s1Aura{0%{box-shadow:0 0 18px rgba(56,189,248,0.28)}100%{box-shadow:0 0 36px rgba(56,189,248,0.75),0 0 54px rgba(168,85,247,0.45)}}
  .veil-search-box.s1.searching::before{animation:rgbSpin 0.65s linear infinite}
  .veil-search-box.s1.searching{animation:s1Aura 0.7s ease-in-out infinite alternate}
  @keyframes s2Sweep{0%{transform:translateX(-110%)}100%{transform:translateX(120%)}}
  .veil-search-box.s2.searching::after{
    content:"";position:absolute;inset:1.5px;z-index:1;pointer-events:none;
    background:linear-gradient(90deg,transparent 0%,rgba(56,189,248,0.3) 45%,rgba(168,85,247,0.25) 60%,transparent 100%);
    animation:s2Sweep 1.05s ease-in-out infinite;
  }
  .veil-search-box.s2.searching::before{animation:rgbSpin 1.1s linear infinite}
  @keyframes s3Edge{0%{left:-35%}100%{left:100%}}
  .veil-search-box.s3.searching::after{
    content:"";position:absolute;bottom:0;height:2.5px;width:40%;z-index:3;pointer-events:none;
    background:linear-gradient(90deg,transparent,#38bdf8,#fff,#a855f7,transparent);
    box-shadow:0 0 14px #38bdf8;animation:s3Edge 0.95s ease-in-out infinite alternate;
  }
  .veil-eq{display:inline-flex;align-items:center;gap:2.5px;height:14px}
  .veil-eq i{display:block;width:2.5px;height:5px;background:#38bdf8;animation:veilEqP 0.6s ease-in-out infinite alternate}
  .veil-eq i:nth-child(2){animation-delay:.15s}
  .veil-eq i:nth-child(3){animation-delay:.3s}
  @keyframes veilEqP{0%{height:4px;opacity:0.45}100%{height:14px;opacity:1}}
  .veil-search-box.s4.searching::before{animation:rgbSpin 1.2s linear infinite}
  .veil-search-box.s4.searching{box-shadow:0 0 30px rgba(56,189,248,0.5)}
  /* Apple-Style White 4-Column Minimalist Arena (Box Corners, Active 8-Model Switcher) */
  @keyframes colEnter{0%{opacity:0;transform:translateY(24px) scale(0.97)}100%{opacity:1;transform:translateY(0) scale(1)}}
  @keyframes msgPop{0%{opacity:0;transform:translateY(8px) scale(0.98)}100%{opacity:1;transform:translateY(0) scale(1)}}
  #intro.has-results{justify-content:flex-start;padding:14px 16px 82px;overflow:hidden}
  .ai-ico{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;background:none;border:none;color:#0071e3;opacity:0.85;cursor:pointer;flex-shrink:0;position:relative;z-index:2;transition:opacity .15s,background .15s,transform .15s;border-radius:0}
  .ai-ico:hover{opacity:1;background:rgba(0,113,227,0.08);transform:scale(1.05)}
  @keyframes micPulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,0.45)}50%{box-shadow:0 0 0 7px rgba(239,68,68,0)}}
  .ai-ico.rec{color:#ef4444;opacity:1;animation:micPulse 1.2s infinite}
  .ai-att-strip{display:none;flex-wrap:wrap;gap:6px;padding:6px 10px;background:rgba(245,245,247,0.95);border-bottom:1px solid rgba(0,0,0,0.06);position:relative;z-index:2}
  .ai-att-strip.has{display:flex}
  .ai-att-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 7px;background:rgba(0,113,227,0.08);border:1px solid rgba(0,113,227,0.22);font-size:11px;color:#1d1d1f}
  .ai-att-chip img{width:22px;height:22px;object-fit:cover;display:block}
  .ai-att-chip button{background:none;border:none;color:#6e6e73;cursor:pointer;font-size:12px;line-height:1}
  .ai-tabs{display:none;width:100%;max-width:1440px;gap:8px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none;flex-shrink:0}
  .ai-tabs::-webkit-scrollbar{display:none}
  .ai-tab{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.82);border:1px solid rgba(0,0,0,0.08);border-radius:0;color:#6e6e73;font-size:12px;font-weight:600;padding:6px 12px;cursor:pointer;white-space:nowrap}
  .ai-tab.active{color:#1d1d1f;border-color:#0071e3;background:#fff;box-shadow:0 4px 12px rgba(0,113,227,0.12)}
  .ai-arena{width:100%;max-width:1620px;flex:1;min-height:0;display:none;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
  #intro.has-results .ai-arena{display:grid}
  .arena-side-brand{position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:96;display:none;flex-direction:column;align-items:center;gap:14px;pointer-events:none;user-select:none}
  #intro.has-results .arena-side-brand{display:flex;animation:introFade .6s ease forwards}
  .arena-side-brand .asb-line{width:2px;height:96px;background:linear-gradient(180deg,transparent,rgba(0,113,227,0.58),transparent)}
  .arena-side-brand .asb-dot{width:8px;height:8px;background:#0071e3}
  .arena-side-brand .asb-txt{writing-mode:vertical-rl;transform:rotate(180deg);font-size:38px;font-weight:700;letter-spacing:0.42em;padding-top:0.42em;background:linear-gradient(180deg,#1d1d1f 0%,#0071e3 55%,#1d1d1f 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
  @media (max-width:1199px){
    .arena-side-brand{right:8px;gap:11px}
    .arena-side-brand .asb-line{width:1.5px;height:64px}
    .arena-side-brand .asb-dot{width:6px;height:6px}
    .arena-side-brand .asb-txt{font-size:26px;letter-spacing:0.36em;padding-top:0.36em}
  }
  @media (orientation:portrait),(max-width:1099px){
    #intro.has-results .ai-tabs{display:flex}
    #intro.has-results .ai-arena{grid-template-columns:1fr}
    .arena-side-brand{right:5px;gap:8px}
    .arena-side-brand .asb-line{width:1px;height:38px}
    .arena-side-brand .asb-dot{width:4.5px;height:4.5px}
    .arena-side-brand .asb-txt{font-size:16px;letter-spacing:0.3em;padding-top:0.3em}
    .ai-col{display:none !important}
    .ai-col.mob-active{display:flex !important}
  }
  .ai-col{position:relative;display:flex;flex-direction:column;min-height:0;background:rgba(255,255,255,0.84);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:1px solid rgba(0,0,0,0.07);border-radius:0;box-shadow:0 10px 34px rgba(0,0,0,0.05),0 1px 3px rgba(0,0,0,0.03);opacity:0}
  #intro.has-results .ai-col{animation:colEnter .52s cubic-bezier(.16,1,.3,1) var(--d,0ms) forwards}
  .ai-hdr{position:relative;padding:11px 13px;border-bottom:1px solid rgba(0,0,0,0.06);display:flex;align-items:center;justify-content:space-between}
  .creator-logo{display:inline-flex;align-items:center;justify-content:center;opacity:0.88;flex-shrink:0}
  .model-pick{display:inline-flex;align-items:center;gap:8px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:13.5px;font-weight:600;color:#1d1d1f;padding:3px 6px;border-radius:0;transition:background .15s}
  .model-pick:hover{background:rgba(0,0,0,0.04)}
  .model-menu{position:absolute;top:46px;left:10px;right:10px;z-index:60;background:rgba(255,255,255,0.98);backdrop-filter:blur(24px);border:1px solid rgba(0,0,0,0.08);border-radius:0;padding:6px;box-shadow:0 18px 45px rgba(0,0,0,0.14);display:none;flex-direction:column;gap:2px;max-height:320px;overflow-y:auto}
  .model-menu.open{display:flex;animation:msgPop .16s ease forwards}
  .m-opt{display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;border:none;background:transparent;border-radius:0;cursor:pointer;font-family:inherit;font-size:12.5px;font-weight:500;color:#1d1d1f;text-align:left;transition:background .12s}
  .m-opt:hover{background:rgba(0,113,227,0.08)}
  .ai-feed{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:rgba(0,0,0,0.14) transparent}
  .ai-msg{font-size:13px;line-height:1.5;padding:9px 13px;max-width:92%;white-space:pre-wrap;word-break:break-word;user-select:text;border-radius:0;animation:msgPop .26s cubic-bezier(.16,1,.3,1) forwards}
  .ai-msg.user{align-self:flex-end;background:#0071e3;color:#fff}
  .ai-msg.bot{align-self:flex-start;background:#f2f2f7;color:#1d1d1f}
  .ai-msg.err{border-left:2px solid #ef4444;background:#fef2f2;color:#b91c1c}
  .ai-msg-img{max-width:160px;max-height:120px;object-fit:cover;display:block;margin-top:5px;border:1px solid rgba(0,0,0,0.1)}
  .ai-input-bar{border-top:1px solid rgba(0,0,0,0.06);padding:8px 10px;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.6)}
  .ai-input-bar input{flex:1;background:transparent;border:none;outline:none;color:#1d1d1f;font-size:13px;min-width:0}
  .ai-input-bar input::placeholder{color:#86868b}
  /* All-results scrollable viewer (horizontal on widescreen, vertical on portrait) */
  .vv-overlay{
    position:fixed;inset:0;z-index:110;background:rgba(2,4,8,0.94);display:none;
    align-items:center;justify-content:flex-start;padding:24px 32px;
    overflow-x:auto;overflow-y:hidden;user-select:none;
  }
  .vv-overlay.open{display:flex}
  .vv-close-top{
    position:fixed;top:16px;right:16px;z-index:116;width:38px;height:38px;
    background:transparent;border:none;outline:none;
    color:#cbd5e1;font-size:20px;line-height:1;cursor:pointer;
    display:flex;align-items:center;justify-content:center;transition:color .15s;
  }
  .vv-close-top:hover{color:#fff}
  .vv-grid{
    display:flex;flex-direction:row;align-items:center;gap:16px;
    width:max-content;height:86dvh;pointer-events:none;
  }
  .vv-grid img{
    flex:0 0 auto;height:82dvh;width:auto;max-width:78vw;
    object-fit:contain;display:block;pointer-events:auto;
    box-shadow:0 16px 48px rgba(0,0,0,0.7);
  }
  @media (orientation:portrait),(max-width:768px){
    .vv-overlay{
      overflow-x:hidden;overflow-y:auto;align-items:flex-start;justify-content:center;
      padding:56px 14px 28px;
    }
    .vv-grid{flex-direction:column;align-items:center;gap:14px;width:100%;height:auto}
    .vv-grid img{width:100%;max-width:94vw;height:auto;max-height:78dvh}
  }
</style>
</head>
<body>
  <div id="intro">
    <div class="w-wrap"><div class="w">SARWARFX</div></div>
    <div class="arena-side-brand" aria-hidden="true"><span class="asb-line"></span><span class="asb-dot"></span><span class="asb-txt">SARWARFX</span><span class="asb-dot"></span><span class="asb-line"></span></div>
    <div class="ai-tabs" id="ai-tabs"></div>
    <div class="ai-arena" id="ai-arena"></div>
    <div class="veil-search-wrap" id="veil-search-wrap">
      <form class="veil-search-box" id="veil-search-form" style="flex-direction:column;align-items:stretch;gap:0">
        <div class="ai-att-strip" id="att-master"></div>
        <div style="display:flex;align-items:center;gap:8px;width:100%;position:relative;z-index:2">
          <input class="veil-search-inp" id="veil-search-inp" type="text" placeholder="Ask a question" autocomplete="off">
          <input id="file-master" type="file" accept="image/*" style="display:none">
          <button type="button" class="ai-ico" id="att-btn-master" title="Attach"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg></button>
          <button type="button" class="ai-ico" id="mic-master" title="Voice"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/></svg></button>
          <button class="veil-search-go" type="submit" title="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button>
        </div>
      </form>
    </div>
  </div>
  <div id="cf-turnstile-box" style="position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:12000;"></div>
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTsLoad" async defer></script>
  <div class="vv-overlay" id="vv-overlay">
    <button type="button" class="vv-close-top" id="vv-close" title="Close (Esc)" aria-label="Close">&#x2715;</button>
    <div class="vv-grid" id="vv-grid"></div>
    <div class="veil-brand-corner" id="veil-brand-corner">SARWARFX</div>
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
      // Stealth Veil Search Box (RGB Border) + Auto-open on typing + Scroll Header + Real-style ImageViewer
      var veilSearchWrap=document.getElementById("veil-search-wrap");
      var veilSearchForm=document.getElementById("veil-search-form");
      var veilSearchInp=document.getElementById("veil-search-inp");
      var veilResults=document.getElementById("veil-results");
      var OPENAI_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10a37f" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>';
      var DEEPSEEK_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 13c2.5-4.5 7-6 11.5-4.5 2.5.8 4.2 2.5 4.5 4.5-1.8-1-4-.8-5.5.5-2 1.8-5.5 2.2-8.5.5L4 13z" fill="#4f46e5"/><circle cx="15" cy="11" r="1.3" fill="#fff"/></svg>';
      var GOOGLE_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 2C12.4 7.5 16.5 11.6 22 12C16.5 12.4 12.4 16.5 12 22C11.6 16.5 7.5 12.4 2 12C7.5 11.6 11.6 7.5 12 2Z" fill="#1a73e8"/></svg>';
      var META_LOGO='<svg width="20" height="14" viewBox="0 0 28 18" fill="none"><path d="M8.5 3.5C5.2 3.5 2.5 6.8 2.5 10.2C2.5 12.8 4.1 14.5 6.2 14.5C8.5 14.5 10.4 12.1 14 7.6C17.6 12.1 19.5 14.5 21.8 14.5C23.9 14.5 25.5 12.8 25.5 10.2C25.5 6.8 22.8 3.5 19.5 3.5C17.2 3.5 15.5 5.4 14 7.6C12.5 5.4 10.8 3.5 8.5 3.5Z" stroke="#0668E1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var MISTRAL_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="4" height="4" fill="#FA520F"/><rect x="17" y="4" width="4" height="4" fill="#FA520F"/><rect x="3" y="10" width="8" height="4" fill="#F24E1E"/><rect x="13" y="10" width="8" height="4" fill="#F24E1E"/><rect x="3" y="16" width="18" height="4" fill="#D93814"/></svg>';
      var IBM_LOGO='<svg width="26" height="12" viewBox="0 0 52 22" fill="#0F62FE"><rect x="1" y="2" width="10" height="2.2"/><rect x="1" y="6" width="10" height="2.2"/><rect x="3.5" y="10" width="5" height="2.2"/><rect x="3.5" y="14" width="5" height="2.2"/><rect x="1" y="18" width="10" height="2.2"/><rect x="14" y="2" width="14" height="2.2"/><rect x="14" y="6" width="14" height="2.2"/><rect x="16" y="10" width="11" height="2.2"/><rect x="16" y="14" width="11" height="2.2"/><rect x="14" y="18" width="14" height="2.2"/><rect x="31" y="2" width="6" height="2.2"/><rect x="44" y="2" width="6" height="2.2"/><rect x="31" y="6" width="8" height="2.2"/><rect x="42" y="6" width="8" height="2.2"/><rect x="33" y="10" width="15" height="2.2"/><rect x="33" y="14" width="15" height="2.2"/><rect x="31" y="18" width="6" height="2.2"/><rect x="44" y="18" width="6" height="2.2"/></svg>';
      var QWEN_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><polygon points="12,3 21,8 21,16 12,21 3,16 3,8" stroke="#7c3aed" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="#7c3aed"/></svg>';
      var ZAI_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 6h14L5 18h14" stroke="#0ea5e9" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var LAB_LOGO='<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="4" y="4" width="16" height="16" stroke="#64748b" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#64748b"/></svg>';
      var MODELS=[
        {id:"gptoss120",name:"GPT-OSS 120B",maker:"OpenAI",makerLogo:OPENAI_LOGO,logo:OPENAI_LOGO},
        {id:"deepseekv4",name:"DeepSeek V4.1",maker:"DeepSeek",makerLogo:DEEPSEEK_LOGO,logo:DEEPSEEK_LOGO},
        {id:"gemma4",name:"Gemma 4 26B",maker:"Google",makerLogo:GOOGLE_LOGO,logo:GOOGLE_LOGO},
        {id:"granite4",name:"Granite 4.0",maker:"IBM",makerLogo:IBM_LOGO,logo:IBM_LOGO},
        {id:"llama33",name:"Llama 3.3",maker:"Meta",makerLogo:META_LOGO,logo:META_LOGO},
        {id:"gptoss20",name:"GPT-OSS 20B",maker:"OpenAI",makerLogo:OPENAI_LOGO,logo:OPENAI_LOGO},
        {id:"deepseekv4_1017",name:"DeepSeek (1017)",maker:"DeepSeek",makerLogo:DEEPSEEK_LOGO,logo:DEEPSEEK_LOGO},
        {id:"llama4",name:"Llama 4 Scout",maker:"Meta",makerLogo:META_LOGO,logo:META_LOGO},
        {id:"llama32v",name:"Llama 3.2 Vision",maker:"Meta",makerLogo:META_LOGO,logo:META_LOGO},
        {id:"mistral",name:"Mistral Small",maker:"Mistral AI",makerLogo:MISTRAL_LOGO,logo:MISTRAL_LOGO},
        {id:"mistral7b",name:"Mistral 7B LoRA",maker:"Mistral AI",makerLogo:MISTRAL_LOGO,logo:MISTRAL_LOGO},
        {id:"qwen38",name:"Qwen 3.8 27B",maker:"Alibaba",makerLogo:QWEN_LOGO,logo:QWEN_LOGO},
        {id:"qwencoder",name:"Qwen 2.5 Coder",maker:"Alibaba",makerLogo:QWEN_LOGO,logo:QWEN_LOGO},
        {id:"glm53",name:"GLM 5.3",maker:"Z.ai",makerLogo:ZAI_LOGO,logo:ZAI_LOGO},
        {id:"glm47",name:"GLM 4.7 Flash",maker:"Z.ai",makerLogo:ZAI_LOGO,logo:ZAI_LOGO},
        {id:"sealion4",name:"SEA-LION v4",maker:"AI Singapore",makerLogo:LAB_LOGO,logo:LAB_LOGO},
        {id:"eurollm",name:"EuroLLM 9B",maker:"Utter Project",makerLogo:LAB_LOGO,logo:LAB_LOGO},
        {id:"apertus",name:"Apertus 8B",maker:"Swiss AI",makerLogo:LAB_LOGO,logo:LAB_LOGO},
        {id:"inkling2",name:"Inkling 2",maker:"Thinking Machines",makerLogo:LAB_LOGO,logo:LAB_LOGO}
      ];
      var slots=["gptoss120","deepseekv4","gemma4","granite4","llama33"];
      var aiHistories=[[],[],[],[],[]];
      var aiAtts={master:null,0:null,1:null,2:null,3:null,4:null};
      var activeMobAi=0,activeRec=null,vvOverlay=null;
      var tsToken="",tsWidgetId=null,tsWaiters=[];
      window.onTsLoad=function(){
        if(!window.turnstile||tsWidgetId!==null)return;
        tsWidgetId=window.turnstile.render("#cf-turnstile-box",{
          sitekey:"0x4AAAAAAG0oEd7bDOWJCxod",
          action:"ai_chat",
          appearance:"interaction-only",
          theme:"light",
          callback:function(t){
            tsToken=t;
            var w=tsWaiters.splice(0);
            w.forEach(function(fn){fn(t);});
          },
          "expired-callback":function(){
            tsToken="";
            if(window.turnstile&&tsWidgetId!==null)window.turnstile.reset(tsWidgetId);
          },
          "error-callback":function(){tsToken="";}
        });
      };
      function getTsToken(cb){
        if(tsToken){
          var tok=tsToken;
          tsToken="";
          if(window.turnstile&&tsWidgetId!==null)setTimeout(function(){window.turnstile.reset(tsWidgetId);},50);
          cb(tok);
          return;
        }
        var done=false;
        var timer=setTimeout(function(){if(!done){done=true;cb("");}},4500);
        tsWaiters.push(function(t){
          if(done)return;
          done=true;clearTimeout(timer);
          tsToken="";
          if(window.turnstile&&tsWidgetId!==null)setTimeout(function(){window.turnstile.reset(tsWidgetId);},50);
          cb(t);
        });
      }
      var aiTabsEl=document.getElementById("ai-tabs"),aiArenaEl=document.getElementById("ai-arena");
      function getM(id){return MODELS.find(function(m){return m.id===id;})||MODELS[0];}

      function renderAiAtt(key){
        var el=document.getElementById("att-"+key);
        if(!el)return;
        var a=aiAtts[key];
        el.classList.toggle("has",!!a);
        el.innerHTML=a?('<span class="ai-att-chip"><img src="'+a.dataUrl+'" alt=""><span>'+a.name+'</span><button type="button" data-clear-att="'+key+'">&times;</button></span>'):"";
        var clr=el.querySelector("[data-clear-att]");
        if(clr)clr.addEventListener("click",function(ev){ev.stopPropagation();aiAtts[key]=null;renderAiAtt(key);});
      }
      function readImgFile(file,key){
        if(!file||!file.type||file.type.indexOf("image/")!==0)return;
        var r=new FileReader();
        r.onload=function(){
          var res=String(r.result||"");
          var b64=res.indexOf(",")>=0?res.split(",")[1]:"";
          aiAtts[key]={name:file.name||"Screenshot.png",mime:file.type||"image/png",base64:b64,dataUrl:res};
          renderAiAtt(key);
        };
        r.readAsDataURL(file);
      }
      function bindPasteAndFile(inp,fileIn,attBtn,key){
        if(inp)inp.addEventListener("paste",function(ev){
          var items=(ev.clipboardData&&ev.clipboardData.items)||[];
          for(var i=0;i<items.length;i++){
            if(items[i].type&&items[i].type.indexOf("image/")===0){
              var f=items[i].getAsFile();
              if(f){ev.preventDefault();readImgFile(f,key);break;}
            }
          }
        });
        if(attBtn&&fileIn)attBtn.addEventListener("click",function(ev){ev.stopPropagation();fileIn.click();});
        if(fileIn)fileIn.addEventListener("change",function(){if(fileIn.files&&fileIn.files[0])readImgFile(fileIn.files[0],key);fileIn.value="";});
      }
      function bindMic(btn,inp){
        if(!btn||!inp)return;
        btn.addEventListener("click",function(ev){
          ev.stopPropagation();
          var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
          if(!SR){alert("Speech-to-text works in Chrome / Edge / Android / Safari.");return;}
          if(activeRec){activeRec.stop();return;}
          var rec=new SR();rec.lang="en-US";rec.interimResults=true;
          activeRec=rec;btn.classList.add("rec");
          var base=inp.value?inp.value+" ":"";
          rec.onresult=function(e){
            var tr=Array.prototype.map.call(e.results,function(r){return r[0].transcript;}).join("");
            inp.value=base+tr;
          };
          rec.onend=rec.onerror=function(){btn.classList.remove("rec");activeRec=null;};
          rec.start();
        });
      }

      function renderTabs(){
        if(!aiTabsEl)return;
        aiTabsEl.innerHTML=slots.map(function(mid,i){
          var m=getM(mid);
          return '<button type="button" class="ai-tab '+(i===activeMobAi?'active':'')+'" data-aitab="'+i+'">'+m.logo+'<span>'+m.name+'</span></button>';
        }).join("");
        aiTabsEl.querySelectorAll(".ai-tab").forEach(function(b){
          b.addEventListener("click",function(ev){
            ev.stopPropagation();
            activeMobAi=parseInt(b.getAttribute("data-aitab"),10)||0;
            renderTabs();
            if(aiArenaEl)aiArenaEl.querySelectorAll(".ai-col").forEach(function(c,ix){c.classList.toggle("mob-active",ix===activeMobAi);});
          });
        });
      }
      function renderColHdr(sIdx){
        var hdr=document.getElementById("hdr-"+sIdx);
        if(!hdr)return;
        var m=getM(slots[sIdx]);
        var avail=MODELS.filter(function(opt){return slots.indexOf(opt.id)===-1;});
        hdr.innerHTML='<button type="button" class="model-pick" data-pick="'+sIdx+'"><span>'+m.name+'</span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#86868b" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg></button>'+
          '<span class="creator-logo" title="Created by '+m.maker+'">'+m.makerLogo+'</span>'+
          '<div class="model-menu" id="menu-'+sIdx+'">'+
            avail.map(function(opt){return '<button type="button" class="m-opt" data-slot="'+sIdx+'" data-mid="'+opt.id+'">'+opt.logo+'<span>'+opt.name+'</span></button>';}).join("")+
          '</div>';
        hdr.querySelector("[data-pick]").addEventListener("click",function(ev){
          ev.stopPropagation();
          var menu=document.getElementById("menu-"+sIdx);
          var wasOpen=menu.classList.contains("open");
          document.querySelectorAll(".model-menu").forEach(function(x){x.classList.remove("open");});
          if(!wasOpen)menu.classList.add("open");
        });
        hdr.querySelectorAll(".m-opt").forEach(function(btn){
          btn.addEventListener("click",function(ev){
            ev.stopPropagation();
            slots[sIdx]=btn.getAttribute("data-mid");
            document.querySelectorAll(".model-menu").forEach(function(x){x.classList.remove("open");});
            slots.forEach(function(_,k){renderColHdr(k);});
            renderTabs();
          });
        });
      }
      document.addEventListener("click",function(){document.querySelectorAll(".model-menu").forEach(function(x){x.classList.remove("open");});});

      if(aiTabsEl&&aiArenaEl){
        aiArenaEl.innerHTML=slots.map(function(_,i){
          return '<div class="ai-col '+(i===0?'mob-active':'')+'" id="col-'+i+'" style="--d:'+(80+i*70)+'ms">'+
            '<div class="ai-hdr" id="hdr-'+i+'"></div>'+
            '<div class="ai-feed" id="feed-'+i+'"></div>'+
            '<div class="ai-att-strip" id="att-'+i+'"></div>'+
            '<form class="ai-input-bar" id="form-'+i+'">'+
              '<input id="in-'+i+'" type="text" placeholder="Reply..." autocomplete="off">'+
              '<input id="file-'+i+'" type="file" accept="image/*" style="display:none">'+
              '<button type="button" class="ai-ico" id="attbtn-'+i+'" title="Attach"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg></button>'+
              '<button type="button" class="ai-ico" id="mic-'+i+'" title="Voice"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/></svg></button>'+
              '<button type="submit" class="ai-ico" title="Send"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button>'+
            '</form></div>';
        }).join("");
        slots.forEach(function(_,i){
          renderColHdr(i);
          var f=document.getElementById("form-"+i),inp=document.getElementById("in-"+i);
          bindPasteAndFile(inp,document.getElementById("file-"+i),document.getElementById("attbtn-"+i),i);
          bindMic(document.getElementById("mic-"+i),inp);
          if(f)f.addEventListener("submit",function(ev){
            ev.preventDefault();ev.stopPropagation();
            var txt=inp?inp.value.trim():"",att=aiAtts[i];
            if(!txt&&!att)return;
            inp.value="";aiAtts[i]=null;renderAiAtt(i);
            sendToSlots([i],txt,att);
          });
        });
        renderTabs();
      }
      bindPasteAndFile(veilSearchInp,document.getElementById("file-master"),document.getElementById("att-btn-master"),"master");
      bindMic(document.getElementById("mic-master"),veilSearchInp);

      function escHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
      function appendAiMsg(sIdx,role,text,att,isErr){
        var feed=document.getElementById("feed-"+sIdx);
        if(!feed)return;
        var div=document.createElement("div");
        div.className="ai-msg "+role+(isErr?" err":"");
        var imgH=att&&att.dataUrl?'<img class="ai-msg-img" src="'+att.dataUrl+'" alt="">':"";
        div.innerHTML=escHtml(text)+imgH;
        feed.appendChild(div);
        feed.scrollTop=feed.scrollHeight;
        return div;
      }

      function sendToSlots(slotIndices,txt,att){
        intro.classList.add("has-results");
        var loaders={},targets=[],histSnap={};
        slotIndices.forEach(function(sIdx){
          var mid=slots[sIdx];
          targets.push(mid);
          histSnap[mid]=aiHistories[sIdx].slice(-8);
          appendAiMsg(sIdx,"user",txt||"(Screenshot)",att,false);
          loaders[sIdx]=appendAiMsg(sIdx,"bot","...",null,false);
        });
        getTsToken(function(tok){
          fetch("/api/ai",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({
              prompt:txt,
              imageBase64:att?att.base64:"",
              imageMime:att?att.mime:"image/png",
              targets:targets,
              histories:histSnap,
              turnstileToken:tok
            })
          }).then(function(r){return r.json();})
            .then(function(d){
              if(d&&d.error){
                slotIndices.forEach(function(sIdx){if(loaders[sIdx]){loaders[sIdx].classList.add("err");loaders[sIdx].textContent=d.error;}});
                return;
              }
              var res=(d&&d.results)||{};
              slotIndices.forEach(function(sIdx){
                var mid=slots[sIdx],r=res[mid],el=loaders[sIdx];
                if(r&&r.ok){
                  aiHistories[sIdx].push({role:"user",content:txt||"Analyze image"});
                  aiHistories[sIdx].push({role:"assistant",content:r.text});
                  if(el)el.textContent=r.text;
                }else{
                  if(el){el.classList.add("err");el.textContent=(r&&r.error)||"Limit reached";}
                }
              });
            }).catch(function(err){
              slotIndices.forEach(function(sIdx){if(loaders[sIdx]){loaders[sIdx].classList.add("err");loaders[sIdx].textContent=(err&&err.message)||"Network error";}});
            });
        });
      }

      if(veilSearchWrap){veilSearchWrap.addEventListener("click",function(e){e.stopPropagation();});}
      if(intro){
        intro.addEventListener("click",function(e){
          if(document.body.classList.contains("login-open"))return;
          if(e.target&&e.target.closest&&(e.target.closest(".ai-col")||e.target.closest(".ai-tabs")))return;
          if(intro.classList.contains("has-results"))return;
          if(intro.classList.contains("search-open")){
            intro.classList.remove("search-open");
            if(veilSearchInp)veilSearchInp.blur();
          }else{
            intro.classList.add("search-open");
            if(veilSearchInp)setTimeout(function(){veilSearchInp.focus();},140);
          }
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
          var q=veilSearchInp?veilSearchInp.value.trim():"",att=aiAtts.master;
          if(q==="/"){if(veilSearchInp)veilSearchInp.value="";openLogin();return;}
          if(!q&&!att)return;
          if(veilSearchInp)veilSearchInp.value="";
          aiAtts.master=null;renderAiAtt("master");
          sendToSlots([0,1,2,3,4],q,att);
        });
      }

      document.addEventListener("keydown",function(e){
        if(vvOverlay&&vvOverlay.classList.contains("open")){
          if(e.key==="Escape"){e.preventDefault();closeVv();}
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
          if(document.body.classList.contains("login-open"))closeLogin();
          else openLogin();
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
