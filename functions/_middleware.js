const REPO_ID = "SARWARFX/stream-directory";

const WALLPAPER_PATH = "Photographs/Favorite/webmedia-serial-33.jpg";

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
  if (pathname === "/_v/w") return WALLPAPER_PATH;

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

function buildOfflineHtml(videoIndex) {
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
    background:#050608;user-select:none;-webkit-user-select:none;
    touch-action:manipulation;
  }
  .marquee{
    position:fixed;inset:0;z-index:1;display:flex;align-items:center;
    overflow:hidden;pointer-events:none;
  }
  .marquee::after{
    content:"";position:fixed;inset:0;pointer-events:none;
    background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0.18) 0%,rgba(0,0,0,0.62) 100%);
  }
  .track{
    display:flex;align-items:center;gap:0;width:max-content;
    will-change:transform;animation:slideRTL 160s linear infinite;
  }
  .track img{
    height:100dvh;width:auto;max-width:none;object-fit:cover;
    border-radius:0;box-shadow:none;display:block;
    opacity:0.42;filter:saturate(0.95) contrast(1.04);pointer-events:none;
  }
  @keyframes slideRTL{
    0%{transform:translate3d(0,0,0)}
    100%{transform:translate3d(-50%,0,0)}
  }
  .stage{
    position:relative;z-index:2;width:100vw;height:100vh;height:100dvh;
    padding:3vh 2.5vw;display:grid;grid-template-columns:1fr 1fr;
    align-items:center;justify-items:center;gap:2vw;overflow:hidden;
  }
  .pane{
    position:relative;width:100%;height:100%;
    display:flex;align-items:center;justify-content:center;
    overflow:hidden;pointer-events:none;
  }
  .pane-image img{
    width:auto;height:auto;max-width:calc(100% - 56px);max-height:88dvh;
    object-fit:contain;display:block;border:none;outline:none;
    border-radius:12px;box-shadow:none;
    pointer-events:none;animation:swayLR 3.8s ease-in-out infinite alternate;
    will-change:transform;
  }
  @keyframes swayLR{
    0%{transform:translateX(-24px)}
    100%{transform:translateX(24px)}
  }
  @keyframes breatheDepth{
    0%{transform:scale(0.92)}
    100%{transform:scale(1.04)}
  }
  .pane-video video{
    display:block;border:none;outline:none;border-radius:12px;box-shadow:none;
    object-fit:contain;pointer-events:none;
  }
  video::-webkit-media-controls,
  video::-webkit-media-controls-enclosure,
  video::-webkit-media-controls-panel,
  video::-webkit-media-controls-overlay-play-button,
  video::-webkit-media-controls-start-playback-button{
    display:none!important;opacity:0!important;-webkit-appearance:none!important;
  }
  @media (orientation:portrait),(max-width:768px){
    .stage{grid-template-columns:1fr;padding:4dvh 4vw;cursor:pointer}
    .pane-image{position:fixed;inset:0;z-index:2;padding:4dvh 4vw;pointer-events:none}
    .pane-image img{
      max-height:86dvh;max-width:calc(92vw - 24px);
      animation:breatheDepth 3.4s ease-in-out infinite alternate;
    }
    .pane-video{
      position:fixed;inset:0;z-index:4;padding:6dvh 5vw;
      opacity:0;pointer-events:none;transition:opacity 0.35s ease;
    }
    .pane-video video{opacity:0.76;pointer-events:none}
    body.mob-video-on .pane-video{opacity:1;pointer-events:none}
  }
  /* Tap-to-Login Notification Overlay (NetworkStatusDialog style) */
  .stage{cursor:pointer}
  .login-overlay{
    position:fixed;inset:0;z-index:60;padding:16px;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,0.45);
    backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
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
    transform:scale(0.96);transition:transform 0.2s ease;
    cursor:default;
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
  .sub{font-size:13.5px;color:#d4d4d4;line-height:1.55;margin:0}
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
  /* Start / Loading Screen (Apple / Linear Light Sweep) */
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
<body>
  <div id="intro" aria-hidden="true"><div class="w">SARWARFX</div></div>
  <div class="marquee" aria-hidden="true">
    <div class="track">${slidesHtml}</div>
  </div>
  <main class="stage">
    <section class="pane pane-image" id="wp-pane">
      <img id="wp-img" src="/_v/w" alt="" draggable="false">
    </section>
    <section class="pane pane-video" id="vid-pane">
      <video id="v" src="/_v/c/${videoIndex}${videoIndex === 12 ? "?v=2" : ""}" autoplay muted playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
    </section>
  </main>
  <div class="login-overlay" id="login-overlay" aria-hidden="true">
    <div class="gate-box" id="gate-box">
      <div class="notif-head">
        <div class="tag"><span class="ping-sq"></span><span>// RESTRICTED ARCHIVE</span></div>
        <button type="button" class="close-x" id="close-login" title="Close">✕</button>
      </div>
      <p class="sub">Authentication required to access the archive. Enter your Gate Key and PIN.</p>
      <form id="gate-login-form">
        <input type="password" id="gate-key-in" class="field" placeholder="ENTER GATE KEY" autocomplete="off" required>
        <input type="password" id="gate-pin-in" class="field" placeholder="ENTER GATE PIN" autocomplete="off" inputmode="numeric" required>
        <div class="err" id="login-err"></div>
        <div class="pin-footer">
          <span class="status-tag">STATUS // LOCKED</span>
          <button type="submit" class="btn" id="verify-btn">VERIFY</button>
        </div>
      </form>
    </div>
  </div>
  <script>
    (function(){
      var intro=document.getElementById("intro");
      var wpImg=document.getElementById("wp-img");
      var v=document.getElementById("v");
      var animDone=false,mediaDone=false,isPortrait=window.matchMedia("(orientation:portrait),(max-width:768px)").matches;
      function tryReveal(){
        if(intro&&animDone&&mediaDone){
          intro.classList.add("done");
          setTimeout(function(){if(intro&&intro.parentNode)intro.parentNode.removeChild(intro);},700);
        }
      }
      function checkMediaReady(){
        var wpReady=!wpImg||wpImg.complete;
        var vidReady=isPortrait||!v||v.readyState>=2;
        if(wpReady&&vidReady){mediaDone=true;tryReveal();}
      }
      setTimeout(function(){animDone=true;tryReveal();},2400);
      setTimeout(function(){animDone=true;mediaDone=true;tryReveal();},4500);
      if(wpImg&&!wpImg.complete){wpImg.addEventListener("load",checkMediaReady);wpImg.addEventListener("error",checkMediaReady);}
      if(v&&!isPortrait){v.addEventListener("canplay",checkMediaReady);v.addEventListener("playing",checkMediaReady);}
      checkMediaReady();

      var vp=document.getElementById("vid-pane");
      var hideTimer=null;
      function updatePlayerSize(){
        if(!v||!vp)return;
        var box=vp.getBoundingClientRect();
        var cs=getComputedStyle(vp);
        var maxW=Math.max(120,box.width-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight));
        var maxH=Math.max(120,box.height-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom));
        var target=(v.videoWidth||16)/(v.videoHeight||9);
        var w=maxW,h=w/target;
        if(h>maxH){h=maxH;w=h*target;}
        v.style.width=Math.round(w)+"px";
        v.style.height=Math.round(h)+"px";
      }
      window.addEventListener("resize",updatePlayerSize);
      var overlay=document.getElementById("login-overlay");
      var gateBox=document.getElementById("gate-box");
      var closeBtn=document.getElementById("close-login");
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
          if(verifyBtn){verifyBtn.disabled=true;verifyBtn.textContent="VERIFYING...";}
          fetch("/_gate/auth",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({gateKey:keyIn?keyIn.value.trim():"",pin:pinIn?pinIn.value.trim():""})
          }).then(function(r){
            if(r.ok){window.location.reload();return;}
            return r.json().catch(function(){return{};}).then(function(d){
              if(errEl)errEl.textContent=d.error||"Invalid Gate Key or PIN.";
              if(verifyBtn){verifyBtn.disabled=false;verifyBtn.textContent="VERIFY";}
            });
          }).catch(function(){
            if(errEl)errEl.textContent="Verification failed.";
            if(verifyBtn){verifyBtn.disabled=false;verifyBtn.textContent="VERIFY";}
          });
        });
      }
      if(!v)return;
      var total=${VIDEO_PATHS.length};
      var current=${videoIndex};
      var switching=false;
      v.muted=true;v.defaultMuted=true;v.controls=false;
      function nextRandom(){
        if(switching)return;
        switching=true;
        var next=current;
        if(total>1){
          while(next===current){next=Math.floor(Math.random()*total);}
        }
        current=next;
        v.src="/_v/c/"+current+(current===12?"?v=2":"");
        v.load();
      }
      v.addEventListener("loadedmetadata",function(){
        switching=false;
        updatePlayerSize();
        if(isFinite(v.duration)&&v.duration>0){
          v.currentTime=v.duration*0.2;
        }
        var p=v.play();if(p&&p.catch)p.catch(function(){});
      });
      v.addEventListener("timeupdate",function(){
        if(!switching&&isFinite(v.duration)&&v.duration>0&&v.currentTime>=v.duration*0.8){
          nextRandom();
        }
      });
      v.addEventListener("ended",nextRandom);
      v.addEventListener("error",nextRandom);
      var p=v.play();if(p&&p.catch)p.catch(function(){});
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

async function signGateToken(secret, expMs) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(String(expMs)));
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${expMs}.${hex}`;
}

async function verifyGateToken(secret, token) {
  if (!token || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expMs = Number(token.slice(0, dot));
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  const expected = await signGateToken(secret, expMs);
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

function renderGatePage({ unlocked, isHidden, errorMsg = "" }) {
  const slidesHtml = buildSlidesHtml();
  const statusClass = isHidden ? "status-line is-locked" : "status-line";
  const statusText = isHidden ? "STATE: HIDDEN [503]" : "STATE: OPEN [200 OK]";
  const nextAction = isHidden ? "open" : "hidden";
  const btnClass = isHidden ? "btn" : "btn btn-lock";
  const btnLabel = isHidden ? "EXEC: UNLOCK_SITE()" : "EXEC: LOCK_SITE()";

  const openOnLoad = unlocked || Boolean(errorMsg);
  const bodyClass = openOnLoad ? ' class="notif-open"' : "";
  const gateBox = unlocked
    ? `<div class="gate-box is-ctrl">
        <div class="notif-head">
          <div class="tag"><span class="ping-sq${isHidden ? " is-red" : " is-green"}"></span><span class="desk-only">SYS://VAULT_GATE :: OK</span><span class="mob-only">// ARCHIVE CONTROL</span></div>
          <button type="button" class="close-x mob-only" id="close-notif" title="Close Notification">✕</button>
        </div>
        <h1 class="desk-only">&gt; NODE_VISIBILITY</h1>
        <p class="sub"><span class="desk-only">Instant SITE_KV toggle.</span><span class="mob-only">${isHidden ? "The archive is currently hidden behind the restricted showcase. Tap below to unlock immediately." : "The website is currently live and accessible to visitors. Tap below to lock it immediately."}</span></p>
        <div class="ctrl-footer">
          <div class="${statusClass}"><span class="desk-only">${statusText}</span><span class="mob-only">${isHidden ? "STATUS // HIDDEN" : "STATUS // OPEN"}</span></div>
          <form method="POST">
            <input type="hidden" name="action" value="${nextAction}">
            <button type="submit" class="${btnClass}">
              <span class="desk-only">${btnLabel}</span>
              <span class="mob-only">${isHidden ? "UNLOCK" : "LOCK"}</span>
            </button>
          </form>
        </div>
        <form method="POST" class="desk-only">
          <input type="hidden" name="action" value="logout">
          <button type="submit" class="btn btn-ghost">[ LOCK_SESSION ]</button>
        </form>
      </div>`
    : `<div class="gate-box is-pin">
        <div class="notif-head">
          <div class="tag"><span class="ping-sq is-red"></span><span class="desk-only">SYS://VAULT_GATE</span><span class="mob-only">// RESTRICTED ARCHIVE</span></div>
          <button type="button" class="close-x mob-only" id="close-notif" title="Close Notification">✕</button>
        </div>
        <h1 class="desk-only">&gt; AUTH_REQUIRED</h1>
        <p class="sub"><span class="desk-only">Enter clearance PIN.</span><span class="mob-only">Authentication required to modify live vault visibility. Enter clearance PIN.</span></p>
        <form method="POST">
          <input type="password" name="pin" class="field" placeholder="_enter_pin" autocomplete="off" inputmode="numeric" required>
          <div class="err">${errorMsg}</div>
          <div class="pin-footer">
            <span class="mob-only status-tag">STATUS // LOCKED</span>
            <button type="submit" class="btn">
              <span class="desk-only">[ AUTHENTICATE ]</span>
              <span class="mob-only">VERIFY</span>
            </button>
          </div>
        </form>
      </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>SYS://KEY</title>
<link rel="icon" type="image/svg+xml" href="${RED_FAVICON_DATA_URI}">
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  html,body{
    width:100%;height:100%;height:100dvh;overflow:hidden;
    background:#050608;color:#e2e8f0;
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
    user-select:none;-webkit-user-select:none;touch-action:manipulation;
  }
  .marquee{position:fixed;inset:0;z-index:1;display:flex;align-items:center;overflow:hidden;pointer-events:none}
  .marquee::after{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0.22) 0%,rgba(0,0,0,0.68) 100%)}
  .track{display:flex;align-items:center;gap:0;width:max-content;will-change:transform;animation:slideRTL 160s linear infinite}
  .track img{height:100dvh;width:auto;max-width:none;object-fit:cover;border-radius:0;box-shadow:none;display:block;opacity:0.42;filter:saturate(0.95) contrast(1.04);pointer-events:none}
  @keyframes slideRTL{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}
  .stage{position:relative;z-index:2;width:100vw;height:100vh;height:100dvh;padding:3vh 2.5vw;display:grid;grid-template-columns:1fr 1fr;align-items:center;justify-items:center;gap:2vw;overflow:hidden}
  .pane{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
  .pane-image{pointer-events:none}
  .pane-image img{width:auto;height:auto;max-width:calc(100% - 56px);max-height:88dvh;object-fit:contain;display:block;border:none;outline:none;border-radius:12px;box-shadow:none;pointer-events:auto;cursor:pointer;animation:swayLR 3.8s ease-in-out infinite alternate;will-change:transform}
  @keyframes swayLR{0%{transform:translateX(-24px)}100%{transform:translateX(24px)}}
  @keyframes breatheDepth{0%{transform:scale(0.92)}100%{transform:scale(1.04)}}
  .desk-slot{
    position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
    will-change:transform;backface-visibility:hidden;-webkit-backface-visibility:hidden;
    transition:transform 340ms cubic-bezier(0.25,1,0.5,1);
  }
  .desk-slot-gate{transform:translate3d(0,0,0);pointer-events:auto}
  .desk-slot-v1{transform:translate3d(0,calc(100vh + 18px),0);pointer-events:none}
  .desk-slot-v2{transform:translate3d(0,calc(200vh + 36px),0);pointer-events:none}
  body.desk-s1 .desk-slot-gate{transform:translate3d(0,calc(-100vh - 18px),0);pointer-events:none}
  body.desk-s1 .desk-slot-v1{transform:translate3d(0,0,0);pointer-events:auto}
  body.desk-s1 .desk-slot-v2{transform:translate3d(0,calc(100vh + 18px),0);pointer-events:none}
  body.desk-s2 .desk-slot-gate{transform:translate3d(0,calc(-200vh - 36px),0);pointer-events:none}
  body.desk-s2 .desk-slot-v1{transform:translate3d(0,calc(-100vh - 18px),0);pointer-events:none}
  body.desk-s2 .desk-slot-v2{transform:translate3d(0,0,0);pointer-events:auto}
  .desk-slot-v1 video{width:auto;height:auto;max-width:100%;max-height:88dvh;object-fit:contain;display:block;border:none;outline:none;border-radius:12px;cursor:pointer;pointer-events:auto}
  .desk-slot-v2 video{width:auto;height:auto;max-width:78%;max-height:62dvh;object-fit:contain;display:block;border:none;outline:none;border-radius:12px;cursor:pointer;pointer-events:auto}
  .gate-box{width:100%;max-width:390px;background:rgba(5,8,13,0.78);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(0,255,136,0.32);border-radius:10px;padding:28px 24px;color:#d1fae5}
  .tag{font-size:11px;letter-spacing:0.14em;color:#00ff88;margin-bottom:10px;text-transform:uppercase}
  h1{font-size:18px;font-weight:700;color:#f8fafc;margin-bottom:6px}
  .sub{font-size:12px;color:#94a3b8;line-height:1.5;margin-bottom:18px}
  .field{width:100%;padding:13px 14px;border-radius:8px;border:1px solid rgba(0,255,136,0.35);background:rgba(2,6,10,0.85);color:#00ff88;font-family:inherit;font-size:15px;letter-spacing:0.16em;outline:none;margin-bottom:10px}
  .field::placeholder{color:rgba(148,163,184,0.65);letter-spacing:0.04em}
  .field:focus{border-color:#00ff88}
  .btn{width:100%;padding:13px 16px;border-radius:8px;border:1px solid #00ff88;background:rgba(0,255,136,0.14);color:#00ff88;font-family:inherit;font-size:13.5px;font-weight:700;letter-spacing:0.08em;cursor:pointer;transition:background 0.2s ease,color 0.2s ease}
  .btn:hover{background:#00ff88;color:#030706}
  .btn-lock{border-color:#ff4d6d;background:rgba(255,77,109,0.14);color:#ff8fa3}
  .btn-lock:hover{background:#ff4d6d;color:#fff}
  .btn-ghost{margin-top:10px;border-color:rgba(255,255,255,0.2);background:transparent;color:#cbd5e1;font-weight:500;font-size:12px;padding:10px}
  .btn-ghost:hover{background:rgba(255,255,255,0.1);color:#fff}
  .status-line{font-size:12.5px;font-weight:700;letter-spacing:0.06em;margin-bottom:16px;padding:10px 12px;border-radius:6px;border:1px solid rgba(0,255,136,0.3);background:rgba(0,255,136,0.08);color:#00ff88}
  .status-line.is-locked{border-color:rgba(255,77,109,0.4);background:rgba(255,77,109,0.1);color:#ff8fa3}
  .err{font-size:11.5px;color:#ff4d6d;min-height:16px;margin-bottom:10px}
  .mob-only,.ping-sq,.close-x,.mob-video-slot{display:none}
  .notif-head{display:flex;align-items:center;justify-content:space-between}
  video::-webkit-media-controls,
  video::-webkit-media-controls-enclosure,
  video::-webkit-media-controls-panel,
  video::-webkit-media-controls-overlay-play-button,
  video::-webkit-media-controls-start-playback-button{
    display:none!important;opacity:0!important;-webkit-appearance:none!important;
  }
  @media (orientation:portrait),(max-width:768px){
    .desk-only,.desk-slot-v1,.desk-slot-v2{display:none!important}
    .desk-slot-gate{position:relative;inset:auto;transform:none!important;width:100%}
    .mob-only{display:inline-flex}
    .stage{grid-template-columns:1fr;padding:4dvh 4vw}
    .pane-image{position:fixed;inset:0;z-index:2;padding:4dvh 4vw;pointer-events:auto;cursor:pointer}
    .pane-image img{max-height:86dvh;max-width:calc(92vw - 24px);animation:breatheDepth 3.4s ease-in-out infinite alternate}
    .pane-gate{
      position:fixed;inset:0;z-index:50;padding:16px;
      background:rgba(0,0,0,0.45);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
      opacity:0;pointer-events:none;transition:opacity 0.2s ease;
    }
    body.notif-open .pane-gate{opacity:1;pointer-events:auto}
    .gate-box{
      font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
      max-width:420px;padding:24px;border-radius:0;border:none;outline:none;color:#fff;
      background:rgba(10,14,23,0.58);
      backdrop-filter:blur(32px) saturate(190%);-webkit-backdrop-filter:blur(32px) saturate(190%);
      box-shadow:0 30px 80px rgba(0,0,0,0.75),0 0 1px rgba(255,255,255,0.2) inset;
      display:flex;flex-direction:column;gap:14px;
      transform:scale(0.96);transition:transform 0.2s ease;
    }
    body.notif-open .gate-box{transform:scale(1)}
    .notif-head{display:flex;align-items:center;justify-content:space-between}
    .tag{
      font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      font-size:12px;font-weight:700;letter-spacing:0.02em;margin:0;
      display:flex;align-items:center;gap:9px;color:#ef4444;
    }
    .gate-box.is-ctrl .tag:has(.is-green){color:#22c55e}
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
    .sub{font-size:13.5px;color:#d4d4d4;line-height:1.55;margin:0}
    .field{
      border-radius:0;border:1px solid rgba(255,255,255,0.16);
      background:rgba(3,5,8,0.55);color:#fff;padding:12px 14px;margin-bottom:8px;
    }
    .field:focus{border-color:rgba(255,255,255,0.45)}
    .err{margin-bottom:8px;color:#f87171}
    .pin-footer,.ctrl-footer{
      background:rgba(3,5,8,0.45);padding:10px 12px;
      font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      font-size:11px;display:flex;align-items:center;justify-content:space-between;gap:10px;
    }
    .status-tag{font-weight:700;color:#ef4444}
    .status-line{background:transparent;border:none;padding:0;margin:0;font-size:11px;color:#22c55e}
    .status-line.is-locked{color:#ef4444}
    .btn{
      width:auto;border-radius:0;border:none;padding:8px 16px;
      font-size:11.5px;letter-spacing:0.06em;background:#f8fafc;color:#050608;
    }
    .gate-box.is-ctrl .btn{background:#22c55e;color:#031107}
    .gate-box.is-ctrl .btn-lock{background:#ef4444;color:#fff}
    .gate-box{position:relative;z-index:2}
    .mob-video-slot{
      display:flex;position:fixed;left:16px;right:16px;
      margin:0 auto;width:auto;max-width:min(calc(100% - 32px),calc(20dvh * 16 / 9));
      aspect-ratio:16 / 9;max-height:20dvh;
      background:#000;border-radius:12px;overflow:hidden;
      opacity:0.76;justify-content:center;align-items:center;
      pointer-events:none;z-index:1;
    }
    .mob-video-slot video{width:100%;height:100%;object-fit:contain;display:block;border:none;outline:none;pointer-events:none}
    .mob-video-top{top:6.5dvh}
    .mob-video-bottom{bottom:6.5dvh}
  }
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
<body${bodyClass}>
  ${openOnLoad ? "" : '<div id="intro" aria-hidden="true"><div class="w">SARWARFX</div></div>'}
  <div class="marquee" aria-hidden="true"><div class="track">${slidesHtml}</div></div>
  <main class="stage">
    <section class="pane pane-image" id="wp-pane"><img id="wp-img" src="/_v/w" alt="" draggable="false"></section>
    <section class="pane pane-gate" id="gate-backdrop">
      <div class="mob-video-slot mob-video-top">
        <video id="v-top" autoplay muted playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
      </div>
      <div class="desk-slot desk-slot-gate">${gateBox}</div>
      <div class="desk-slot desk-slot-v1">
        <video id="desk-v1" preload="auto" muted playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
      </div>
      <div class="desk-slot desk-slot-v2">
        <video id="desk-v2" preload="auto" muted playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
      </div>
      <div class="mob-video-slot mob-video-bottom">
        <video id="v-bot" autoplay muted playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" controlslist="nodownload nofullscreen noremoteplayback"></video>
      </div>
    </section>
  </main>
  <script>
    (function(){
      var intro=document.getElementById("intro"),wpImg=document.getElementById("wp-img");
      if(intro){
        var animDone=false,mediaDone=false;
        function tryReveal(){if(intro&&animDone&&mediaDone){intro.classList.add("done");setTimeout(function(){if(intro&&intro.parentNode)intro.parentNode.removeChild(intro);},700);}}
        function checkReady(){if(!wpImg||wpImg.complete){mediaDone=true;tryReveal();}}
        setTimeout(function(){animDone=true;tryReveal();},2400);
        setTimeout(function(){animDone=true;mediaDone=true;tryReveal();},4000);
        if(wpImg&&!wpImg.complete){wpImg.addEventListener("load",checkReady);wpImg.addEventListener("error",checkReady);}
        checkReady();
      }
      var vTop=document.getElementById("v-top"),vBot=document.getElementById("v-bot");
      function setupGateVideo(el,url){
        if(!el)return;
        el.muted=true;el.defaultMuted=true;el.controls=false;
        el.defaultPlaybackRate=0.75;el.playbackRate=0.75;
        el.src=url;
        el.addEventListener("loadedmetadata",function(){
          el.playbackRate=0.75;
          if(isFinite(el.duration)&&el.duration>0)el.currentTime=el.duration*0.2;
        });
        el.addEventListener("play",function(){el.playbackRate=0.75;});
        el.addEventListener("timeupdate",function(){
          if(isFinite(el.duration)&&el.duration>0&&el.currentTime>=el.duration*0.8){
            el.currentTime=el.duration*0.2;
          }
        });
      }
      setupGateVideo(vTop,"/_v/c/12?v=2");
      setupGateVideo(vBot,"/_v/c/8");
      var deskV1=document.getElementById("desk-v1"),deskV2=document.getElementById("desk-v2");
      setupGateVideo(deskV1,"/_v/c/8");
      setupGateVideo(deskV2,"/_v/c/12?v=2");
      var deskStage=0;
      function restartPlay(el){
        if(!el)return;
        if(isFinite(el.duration)&&el.duration>0)el.currentTime=el.duration*0.2;
        el.playbackRate=0.75;
        var p=el.play();if(p&&p.catch)p.catch(function(){});
      }
      function setDeskStage(next){
        deskStage=next;
        document.body.classList.remove("desk-s1","desk-s2");
        if(deskStage===1){
          document.body.classList.add("desk-s1");
          if(deskV2)deskV2.pause();
          restartPlay(deskV1);
        }else if(deskStage===2){
          document.body.classList.add("desk-s2");
          if(deskV1)deskV1.pause();
          restartPlay(deskV2);
        }else{
          if(deskV1)deskV1.pause();
          if(deskV2)deskV2.pause();
        }
      }
      if(deskV1)deskV1.addEventListener("click",function(e){e.stopPropagation();setDeskStage(2);});
      if(deskV2)deskV2.addEventListener("click",function(e){e.stopPropagation();setDeskStage(1);});
      function playGateVideos(){
        if(vTop){var p1=vTop.play();if(p1&&p1.catch)p1.catch(function(){});}
        if(vBot){var p2=vBot.play();if(p2&&p2.catch)p2.catch(function(){});}
      }
      function pauseGateVideos(){
        if(vTop)vTop.pause();
        if(vBot)vBot.pause();
      }
      if(document.body.classList.contains("notif-open"))playGateVideos();
      var wp=document.getElementById("wp-pane"),bd=document.getElementById("gate-backdrop"),cx=document.getElementById("close-notif");
      function isMob(){return window.matchMedia("(orientation:portrait),(max-width:768px)").matches;}
      if(wpImg){
        wpImg.addEventListener("click",function(e){
          e.stopPropagation();
          if(isMob()){document.body.classList.add("notif-open");playGateVideos();}
          else{setDeskStage(deskStage===0?1:0);}
        });
      }
      document.addEventListener("click",function(e){
        if(!isMob())return;
        if(document.body.classList.contains("notif-open"))return;
        if(e.target===cx)return;
        document.body.classList.add("notif-open");
        playGateVideos();
      });
      if(cx)cx.addEventListener("click",function(e){e.stopPropagation();document.body.classList.remove("notif-open");pauseGateVideos();});
      if(bd)bd.addEventListener("click",function(e){if(e.target===bd&&isMob()){e.stopPropagation();document.body.classList.remove("notif-open");pauseGateVideos();}});
    })();
  </script>
</body>
</html>`;
}

async function handleSecretGate(request, env) {
  const secretPin = typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "";
  if (!secretPin) {
    return new Response("Gate PIN not configured", { status: 500 });
  }

  const cookieName = "__sg_auth";
  const token = getCookie(request, cookieName);
  let unlocked = await verifyGateToken(secretPin, token);
  let setCookieHeader = "";
  let errorMsg = "";

  if (request.method === "POST") {
    const form = await request.formData();
    const action = String(form.get("action") || "");
    const submittedPin = String(form.get("pin") || "").trim();

    if (action === "logout") {
      unlocked = false;
      setCookieHeader = `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
    } else if (!unlocked && submittedPin) {
      if (timingSafeEqual(submittedPin, secretPin)) {
        const expMs = Date.now() + 24 * 60 * 60 * 1000;
        const signed = await signGateToken(secretPin, expMs);
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/",
            "Set-Cookie": `${cookieName}=${signed}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`,
            "Cache-Control": "no-store",
          },
        });
      } else {
        errorMsg = "Incorrect PIN.";
      }
    } else if (unlocked && (action === "open" || action === "hidden")) {
      if (env.SITE_KV) {
        await env.SITE_KV.put("HIDE_THE_SITE", action);
      } else {
        errorMsg = "SITE_KV binding is not connected.";
      }
    }
  }

  const isHidden = await checkSiteHidden(env);
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
  if (setCookieHeader) {
    headers.set("Set-Cookie", setCookieHeader);
  }

  return new Response(renderGatePage({ unlocked, isHidden, errorMsg }), {
    status: errorMsg === "Incorrect PIN." ? 403 : 200,
    headers,
  });
}

async function checkSiteHidden(env) {
  if (env.SITE_KV) {
    try {
      const kvValue = await env.SITE_KV.get("HIDE_THE_SITE");
      if (kvValue !== null && kvValue !== "") {
        return isSiteHidden(kvValue);
      }
    } catch (_) {
      // Fall back to environment variable if KV read fails
    }
  }
  return isSiteHidden(env.HIDE_THE_SITE);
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
  const token = getCookie(request, "__sg_auth");
  return verifyGateToken(secretPin, token);
}

async function handleGateApi(request, env, pathname) {
  const secretPin = typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "";
  const cookieName = "__sg_auth";
  const authenticated = await isGateAuthenticated(request, env);

  if (pathname === "/_gate/status" && request.method === "GET") {
    const isHidden = await checkSiteHidden(env);
    return jsonRes({ authenticated, isHidden });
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
      return jsonRes({ error: "Invalid Gate Key or PIN" }, 403);
    }
    const expMs = Date.now() + 24 * 60 * 60 * 1000;
    const signed = await signGateToken(secretPin, expMs);
    return jsonRes(
      { ok: true, authenticated: true },
      200,
      { "Set-Cookie": `${cookieName}=${signed}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400` }
    );
  }

  if (!authenticated) {
    return jsonRes({ error: "Unauthorized" }, 401);
  }

  if (pathname === "/_gate/visibility" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    if (action === "logout") {
      return jsonRes(
        { ok: true, authenticated: false },
        200,
        { "Set-Cookie": `${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` }
      );
    }
    if (action === "open" || action === "hidden") {
      if (!env.SITE_KV) return jsonRes({ error: "SITE_KV not bound" }, 500);
      await env.SITE_KV.put("HIDE_THE_SITE", action);
      return jsonRes({ ok: true, isHidden: action === "hidden" });
    }
    return jsonRes({ error: "Invalid action" }, 400);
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
    const treeUrl = `https://huggingface.co/api/datasets/${REPO_ID}/tree/main${encoded}?recursive=${folder ? "false" : "true"}`;
    const r = await fetch(treeUrl, { headers: hfHeaders });
    if (!r.ok) return jsonRes({ error: `HF tree HTTP ${r.status}` }, r.status);
    const data = await r.json();
    return jsonRes({ items: data });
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

export async function onRequest(context) {
  const url = new URL(context.request.url);

  if (url.pathname.startsWith("/_gate/")) {
    return handleGateApi(context.request, context.env, url.pathname);
  }

  // Always serve the wallpaper, slideshow images, and gate portrait videos in both open & hidden states
  if (
    url.pathname === "/_v/w" ||
    url.pathname.startsWith("/_v/p/") ||
    url.pathname === "/_v/c/8" ||
    url.pathname === "/_v/c/12"
  ) {
    const imagePath = resolveHiddenAssetPath(url.pathname);
    if (imagePath) {
      return proxyHiddenAsset(context.request, context.env, imagePath);
    }
  }

  if (await checkSiteHidden(context.env)) {
    // Allow authenticated owner ("Unlocked Only For Me") to bypass the locked screen
    if (await isGateAuthenticated(context.request, context.env)) {
      return context.next();
    }

    const assetPath = resolveHiddenAssetPath(url.pathname);
    if (assetPath) {
      return proxyHiddenAsset(context.request, context.env, assetPath);
    }

    const chosenIndex = Math.floor(Math.random() * VIDEO_PATHS.length);
    return new Response(buildOfflineHtml(chosenIndex), {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return context.next();
}
