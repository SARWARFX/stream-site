const REPO_ID = "SARWARFX/stream-directory";
const PUBLIC_CATEGORIES = ["Video Clips", "Photographs", "Shorts"];
const ADMIN_CATEGORIES = ["Video Clips", "Photographs", "Shorts", "bandhobiz"];

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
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

async function isAuthorizedAdmin(request, env) {
  const secretPin = typeof env.GATE_PIN === "string" ? env.GATE_PIN.trim() : "";
  if (!secretPin) return false;
  const authHeader = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match ? match[1].trim() : "";
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, tokenEpoch] = parts;
  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  let currentEpoch = "0";
  if (env.SITE_KV) {
    try {
      const v = await env.SITE_KV.get("GATE_EPOCH");
      if (v) currentEpoch = String(v).trim();
    } catch (_) {}
  }
  if (tokenEpoch !== currentEpoch) return false;
  const expected = await signGateToken(secretPin, expMs, tokenEpoch);
  return timingSafeEqual(token, expected);
}

async function fetchPaginatedCategory(category, headers) {
  const baseUrl = `https://huggingface.co/api/datasets/${REPO_ID}/tree/main/${encodeURIComponent(category)}?recursive=true&expand=true`;
  let allItems = [];
  let nextUrl = baseUrl;

  while (nextUrl) {
    const res = await fetch(nextUrl, { headers });
    if (!res.ok) {
      throw new Error(`Catalog upstream error (${category}): ${res.status}`);
    }
    const items = await res.json();
    allItems = allItems.concat(items);

    const linkHeader = res.headers.get("link") || res.headers.get("Link");
    if (linkHeader) {
      const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/);
      nextUrl = match ? match[1] : null;
    } else {
      nextUrl = null;
    }
  }

  return allItems;
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const headers = {
    Accept: "application/json",
  };
  if (env.HF_TOKEN) {
    headers["Authorization"] = `Bearer ${env.HF_TOKEN}`;
  }

  try {
    const isAdmin = await isAuthorizedAdmin(request, env);
    const categoriesToFetch = isAdmin ? ADMIN_CATEGORIES : PUBLIC_CATEGORIES;
    const results = await Promise.all(
      categoriesToFetch.map((category) => fetchPaginatedCategory(category, headers))
    );
    const items = results.flat();

    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Failed to load catalog" }),
      {
        status: 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
