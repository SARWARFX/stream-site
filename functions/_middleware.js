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
  "Video Clips/Older/Clip (19).mp4",
  "Video Clips/Older/webmedia-serial-357.mp4",
  "Video Clips/Older/satals.mp4",
  "Video Clips/Older/webmedia-serial-359.mp4",
];

function isSiteHidden(rawValue) {
  if (!rawValue || typeof rawValue !== "string") return false;
  const trimmed = rawValue.trim().toLowerCase();
  if (trimmed === "hidden" || trimmed === "true") return true;
  return /^\s*status\s*=\s*hidden\b/im.test(rawValue);
}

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

const RED_FAVICON_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="r" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff3b5c"/><stop offset="100%" stop-color="#dc2626"/></linearGradient></defs><path d="M18 10.5C18 7.8 21 6.1 23.3 7.5L53.7 29C55.8 30.2 55.8 33.8 53.7 35L23.3 56.5C21 57.9 18 56.2 18 53.5V10.5Z" fill="url(#r)"/></svg>'
  );

function buildOfflineHtml() {
  const slidesHtml = buildSlidesHtml();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Restricted Archive</title>
<link rel="icon" type="image/svg+xml" href="${RED_FAVICON_DATA_URI}">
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
    cursor:pointer;
  }
  .wall-left{
    position:relative;width:100%;height:96dvh;
    display:flex;align-items:center;justify-content:flex-start;padding-left:7vw;
    transform:rotateY(38deg) translateZ(10px);transform-origin:left center;
    transform-style:preserve-3d;pointer-events:none;
  }
  .wall-left-frame{
    position:relative;width:58.5%;height:92dvh;border-radius:0;overflow:hidden;
    box-shadow:none;border:none;pointer-events:auto;cursor:pointer;
  }
  .wall-left-frame video{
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
  .reel-item video{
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
      position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;
      width:fit-content;height:fit-content;max-width:calc(100vw - 36px);max-height:68dvh;
      border-radius:18px;overflow:hidden;background:#030407;pointer-events:none;
      border:1px solid rgba(255,255,255,0.18);
      box-shadow:0 24px 60px rgba(0,0,0,0.72);
    }
    .portrait-bg img{
      display:block;width:auto;height:auto;max-width:calc(100vw - 36px);max-height:68dvh;
      pointer-events:none;
      will-change:transform;animation:portraitKenBurns 18s ease-in-out infinite alternate;
    }
    @keyframes portraitKenBurns{
      0%{transform:scale(1.02) translate3d(-1.5%,-0.8%,0)}
      100%{transform:scale(1.07) translate3d(1.5%,0.8%,0)}
    }
  }
  .login-overlay{
    position:fixed;inset:0;z-index:60;padding:16px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,0.22);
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
    font-size:14px;letter-spacing:0.12em;outline:none;
  }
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
  #intro{
    position:fixed;inset:0;z-index:90;background:#000;
    display:flex;align-items:center;justify-content:center;
    font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
    transition:opacity 0.65s ease;pointer-events:auto;
  }
  #intro.done{opacity:0;pointer-events:none}
  #intro .w{
    font-size:clamp(28px,6vw,58px);font-weight:700;
    letter-spacing:0.32em;padding-left:0.32em;
    background:linear-gradient(110deg,rgba(255,255,255,0.12) 0%,rgba(255,255,255,0.12) 38%,#fff 50%,#7dd3fc 54%,rgba(255,255,255,0.18) 65%,rgba(255,255,255,0.9) 100%);
    background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
    animation:introSweep 2.4s cubic-bezier(.2,.8,.2,1) forwards,introFade 0.9s ease forwards;
  }
  @keyframes introSweep{0%{background-position:120% 0;transform:scale(0.95)}100%{background-position:0% 0;transform:scale(1)}}
  @keyframes introFade{0%{opacity:0}100%{opacity:1}}
</style>
</head>
<body class="login-open">
  <div id="intro" aria-hidden="true"><div class="w">SARWARFX</div></div>
  <div class="marquee" aria-hidden="true">
    <div class="track">${slidesHtml}</div>
  </div>
  <div class="portrait-bg" aria-hidden="true"><img id="portrait-bg-img" alt="" decoding="async" draggable="false"></div>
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
  <div class="login-overlay" id="vault-overlay" aria-hidden="false">
    <div class="gate-box" id="gate-box">
      <div class="notif-head">
        <div class="tag"><span class="ping-sq"></span><span>// RESTRICTED ARCHIVE</span></div>
        <button type="button" class="close-x" id="close-vault" title="Close">&#x2715;</button>
      </div>
      <form id="gate-login-form">
        <input type="password" id="gate-key-in" class="field" placeholder="Key" autocomplete="off" required>
        <input type="password" id="gate-pin-in" class="field" placeholder="PIN" autocomplete="off" inputmode="numeric" required>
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
      var intro=document.getElementById("intro"),wpVid=document.getElementById("wp-vid"),pImg=document.getElementById("portrait-bg-img");
      var isPortrait=window.matchMedia("(orientation:portrait),(max-width:768px)").matches;
      var animDone=false,mediaDone=false;
      function tryReveal(){
        if(intro&&animDone&&mediaDone){
          intro.classList.add("done");
          setTimeout(function(){if(intro&&intro.parentNode)intro.parentNode.removeChild(intro);},700);
        }
      }
      function checkMediaReady(){
        if(isPortrait){
          if(!pImg||pImg.complete){mediaDone=true;tryReveal();}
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
        wpVid.src=wpVid.getAttribute("data-src")||"/_v/short";
        wpVid.muted=true;wpVid.defaultMuted=true;wpVid.controls=false;
        wpVid.addEventListener("canplay",checkMediaReady);
        wpVid.addEventListener("playing",checkMediaReady);
        var vp=wpVid.play();if(vp&&vp.catch)vp.catch(function(){});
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
      document.addEventListener("click",function(e){
        if(intro&&intro.parentNode&&!intro.classList.contains("done"))return;
        if(document.body.classList.contains("login-open"))return;
        if(gateBox&&gateBox.contains(e.target))return;
        openLogin();
      });
      if(closeBtn)closeBtn.addEventListener("click",function(e){e.stopPropagation();closeLogin();});
      if(overlay)overlay.addEventListener("click",function(e){if(e.target===overlay){e.stopPropagation();closeLogin();}});
      if(gateBox)gateBox.addEventListener("click",function(e){e.stopPropagation();});

      if(loginForm){
        loginForm.addEventListener("submit",function(e){
          e.preventDefault();
          if(errEl)errEl.textContent="";
          verifyBtn.disabled=true;verifyBtn.textContent="VERIFYING...";
          fetch("/_gate/auth",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({gateKey:keyIn.value.trim(),pin:pinIn.value.trim()})
          }).then(function(r){
            if(!r.ok)throw new Error("Access denied.");
            return r.json();
          }).then(function(d){
            if(d&&d.token){try{sessionStorage.setItem("__sg_tab_token",d.token);}catch(ex){}}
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

async function getSiteVisibilityState(env) {
  if (env.SITE_KV) {
    try {
      const kvValue = await env.SITE_KV.get("HIDE_THE_SITE");
      if (kvValue !== null && kvValue !== "") {
        const trimmed = kvValue.trim();
        if (trimmed.startsWith("{")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed && parsed.status === "hidden") {
              return { isHidden: true, expiresAt: null };
            }
            if (parsed && parsed.status === "open") {
              const exp = Number(parsed.expiresAt);
              if (Number.isFinite(exp) && exp > 0) {
                if (Date.now() >= exp) {
                  return { isHidden: true, expiresAt: null };
                }
                return { isHidden: false, expiresAt: exp };
              }
              return { isHidden: false, expiresAt: null };
            }
          } catch (_) {
            // Fall through to plain-string check
          }
        }
        return { isHidden: isSiteHidden(kvValue), expiresAt: null };
      }
    } catch (_) {
      // Fall back to environment variable if KV read fails
    }
  }
  return { isHidden: isSiteHidden(env.HIDE_THE_SITE), expiresAt: null };
}

async function checkSiteHidden(env) {
  const { isHidden } = await getSiteVisibilityState(env);
  return isHidden;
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
  const secretPin = typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "";
  if (!secretPin) return false;
  const authHeader = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = (match ? match[1].trim() : "") || getCookie(request, "__sg_auth");
  if (!token) return false;
  const epoch = await getGateEpoch(env);
  return verifyGateToken(secretPin, token, epoch);
}

async function handleGateApi(request, env, pathname) {
  const secretPin = typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "";
  const cookieName = "__sg_auth";
  const authenticated = await isGateAuthenticated(request, env);

  if (pathname === "/_gate/status" && request.method === "GET") {
    return jsonRes({ authenticated });
  }

  if (pathname === "/_gate/auth" && request.method === "POST") {
    if (!secretPin) return jsonRes({ error: "Gate PIN not configured" }, 500);
    const body = await request.json().catch(() => ({}));
    const pin = String(body.pin || "").trim();
    const submittedKey = normalizeGatePath(String(body.gateKey || ""));
    const expectedKey = normalizeGatePath(env.GATE_PATH);
    const keyValid = !expectedKey || (Boolean(submittedKey) && timingSafeEqual(submittedKey, expectedKey));
    const pinValid = Boolean(pin) && timingSafeEqual(pin, secretPin);
    if (!keyValid || !pinValid) {
      return jsonRes({ error: "Access denied" }, 403);
    }
    const expMs = Date.now() + 12 * 60 * 60 * 1000;
    const epoch = await getGateEpoch(env);
    const signed = await signGateToken(secretPin, expMs, epoch);
    return jsonRes(
      { ok: true, authenticated: true, token: signed },
      200,
      { "Set-Cookie": `${cookieName}=${signed}; Path=/; HttpOnly; Secure; SameSite=Strict` }
    );
  }

  if (!authenticated) {
    return jsonRes({ error: "Unauthorized" }, 401);
  }

  if (pathname === "/_gate/logout" && request.method === "POST") {
    let globalRevoked = false;
    if (env.SITE_KV) {
      await env.SITE_KV.put("GATE_EPOCH", String(Date.now()));
      globalRevoked = true;
    }
    return jsonRes(
      {
        ok: true,
        authenticated: false,
        globalRevoked,
        message: globalRevoked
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

  if (pathname === "/_gate/folders" && request.method === "GET") {
    const url = new URL(request.url);
    const folder = url.searchParams.get("folder") || "";
    const encoded = folder
      ? "/" + folder.split("/").filter(Boolean).map(encodeURIComponent).join("/")
      : "";
    let nextUrl = `https://huggingface.co/api/datasets/${REPO_ID}/tree/main${encoded}?recursive=${folder ? "false" : "true"}&limit=1000`;
    const allItems = [];
    while (nextUrl) {
      const r = await fetch(nextUrl, { headers: hfHeaders });
      if (!r.ok) return jsonRes({ error: `HF tree HTTP ${r.status}` }, r.status);
      const data = await r.json();
      if (Array.isArray(data)) allItems.push(...data);
      const link = r.headers.get("Link") || "";
      const m = /<([^>]+)>;\s*rel="next"/i.exec(link);
      nextUrl = m ? m[1] : "";
    }
    return jsonRes({ items: allItems });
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
    const summary = String(body.summary || `Upload ${files.length} file(s) via Site Control`);
    const ndjson = [
      JSON.stringify({ key: "header", value: { summary } }),
      ...files.map((f) =>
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
    return jsonRes({ ok: true, result });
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

  // Always serve the wallpaper, slideshow images, and gate portrait videos
  if (url.pathname.startsWith("/_v/")) {
    const imagePath = resolveHiddenAssetPath(url.pathname);
    if (imagePath) {
      return withSecurityHeaders(await proxyHiddenAsset(context.request, context.env, imagePath));
    }
  }

  // Require authentication for everything except /_gate/* and /_v/*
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
