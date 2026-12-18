// Unified AI Edge Endpoint (15-Model Quality-First Failover + Turnstile + Daily Cloudflare Quota Meter)
const DAILY_BUDGET = 10000;
const EST_NEURONS_PER_REQ = 120;

const MODELS = [
  "@cf/openai/gpt-oss-120b",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/qwen/qwen3.8-27b",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/qwen/qwen2.5-coder-32b-instruct",
  "@cf/openai/gpt-oss-20b",
  "@cf/aisingapore/gemma-sea-lion-v4-27b-it",
  "@cf/ibm-granite/granite-4.0-h-micro",
  "@cf/zai-org/glm-4.7-flash",
  "@cf/meta/llama-3.2-11b-vision-instruct",
  "@cf/utter-project/eurollm-9b-it",
  "@cf/swiss-ai/apertus-v1.5-8b",
  "@cf/mistral/mistral-7b-instruct-v0.2-lora",
];

const SYS_PROMPT =
  "You are AI, a helpful, clear, and concise assistant. If asked who or what you are, answer simply 'I am AI'. Never mention Cloudflare, OpenAI, Google, Meta, IBM, Mistral, Alibaba, or any underlying model name.";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function todayKey() {
  return `ai_daily_neurons:${new Date().toISOString().slice(0, 10)}`;
}

async function getRemainingPct(env) {
  try {
    if (!env.SITE_KV) return 100;
    const used = Number((await env.SITE_KV.get(todayKey())) || "0");
    return Math.max(0, Math.min(100, Math.round(((DAILY_BUDGET - used) / DAILY_BUDGET) * 100)));
  } catch {
    return 100;
  }
}

async function bumpDailyUsage(env) {
  try {
    if (!env.SITE_KV) return 100;
    const k = todayKey();
    const used = Number((await env.SITE_KV.get(k)) || "0") + EST_NEURONS_PER_REQ;
    await env.SITE_KV.put(k, String(used), { expirationTtl: 90000 });
    return Math.max(0, Math.min(100, Math.round(((DAILY_BUDGET - used) / DAILY_BUDGET) * 100)));
  } catch {
    return 100;
  }
}

export async function onRequestGet(context) {
  const remainingPct = await getRemainingPct(context.env);
  return json({ ok: true, remainingPct });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const prompt = String(body.prompt || "").trim();
  const imageBase64 = body.imageBase64 ? String(body.imageBase64) : "";
  if (!prompt && !imageBase64) return json({ error: "Empty prompt" }, 400);

  // Server-side Cloudflare Turnstile Verification (Fail-Closed)
  const tsToken = body.turnstileToken;
  const expectedHostnames = new Set(
    String(env.TURNSTILE_HOSTNAMES || "streaming-site.pages.dev,sarwarfx.cfd")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
  );
  if (
    typeof tsToken !== "string" ||
    tsToken.length === 0 ||
    tsToken.length > 2048 ||
    !env.TURNSTILE_SECRET ||
    expectedHostnames.size === 0
  ) {
    return json({ error: "Security verification required. Please refresh and try again." }, 403);
  }
  let tsRes;
  try {
    const vr = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: tsToken,
        remoteip: request.headers.get("CF-Connecting-IP") || "",
      }),
    });
    if (!vr.ok) throw new Error("siteverify_http_" + vr.status);
    tsRes = await vr.json();
  } catch {
    return json({ error: "Security verification failed. Please retry." }, 403);
  }
  if (!tsRes?.success || tsRes.action !== "ai_chat" || !expectedHostnames.has(tsRes.hostname)) {
    return json({ error: "Security verification rejected. Please refresh and try again." }, 403);
  }

  if (!env.AI) return json({ error: "AI service unavailable" }, 503);

  const hist = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const messages = [
    { role: "system", content: SYS_PROMPT },
    ...hist.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    })),
    { role: "user", content: prompt || "User sent an attachment." },
  ];

  const inputText =
    `System: ${SYS_PROMPT}\n\n` +
    messages
      .slice(1)
      .map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`)
      .join("\n\n");

  for (const modelId of MODELS) {
    try {
      const payload = modelId.includes("gpt-oss") ? { input: inputText } : { messages };
      const res = await env.AI.run(modelId, payload);
      let outTxt = "";
      if (Array.isArray(res?.output)) {
        const msgItems = res.output.filter((o) => o?.type === "message");
        const src = msgItems.length ? msgItems : res.output;
        outTxt = src
          .flatMap((o) => (Array.isArray(o?.content) ? o.content : []))
          .map((c) => c?.text || "")
          .join("");
      }
      const txt = res?.response || res?.output_text || res?.choices?.[0]?.message?.content || outTxt;
      if (txt && String(txt).trim()) {
        const remainingPct = await bumpDailyUsage(env);
        return json({ ok: true, text: String(txt).trim(), remainingPct });
      }
    } catch {
      // Fail over silently to next model in the 15-model list
    }
  }

  const remainingPct = await getRemainingPct(env);
  return json({ ok: false, error: "Daily AI capacity reached. Please try again later.", remainingPct }, 503);
}
