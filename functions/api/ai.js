// Unified AI Edge Endpoint (15-Model Quality-First Failover + Turnstile + Self-Calibrating Daily Quota Meter)
const DEFAULT_DAILY_BUDGET = 10000;
const BUDGET_KV_KEY = "ai_daily_budget";

const MODELS = [
  ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", 110],
  ["@cf/mistralai/mistral-small-3.1-24b-instruct", 65],
  ["@cf/meta/llama-4-scout-17b-16e-instruct", 55],
  ["@cf/google/gemma-4-26b-a4b-it", 70],
  ["@cf/qwen/qwen3.8-27b", 70],
  ["@cf/qwen/qwen2.5-coder-32b-instruct", 75],
  ["@cf/ibm-granite/granite-4.0-h-micro", 25],
  ["@cf/zai-org/glm-4.7-flash", 35],
  ["@cf/aisingapore/gemma-sea-lion-v4-27b-it", 70],
  ["@cf/meta/llama-3.2-11b-vision-instruct", 35],
  ["@cf/utter-project/eurollm-9b-it", 30],
  ["@cf/swiss-ai/apertus-v1.5-8b", 28],
  ["@cf/mistral/mistral-7b-instruct-v0.2-lora", 25],
  ["@cf/openai/gpt-oss-20b", 55],
  ["@cf/openai/gpt-oss-120b", 120],
];

function estimateNeurons(baseWeight, res, promptText, replyText) {
  const totalTokens =
    Number(res?.usage?.total_tokens) ||
    Math.ceil((String(promptText || "").length + String(replyText || "").length) / 4);
  return Math.max(15, Math.round(baseWeight * Math.max(0.4, Math.min(3.5, totalTokens / 250))));
}

const SYS_PROMPT =
  "You are AI, a helpful, clear, and concise assistant. If asked who or what you are, answer simply 'I am AI'. Never mention Cloudflare, OpenAI, Google, Meta, IBM, Mistral, Alibaba, or any underlying model name. You do not have live web search: never guess or fabricate exact hardware SKUs, specs, prices, or recent facts you are not 100% certain about — if unsure, state clearly that you cannot verify that exact detail without web access. Do not output raw HTML tags like <br>.";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function todayKey() {
  return `ai_daily_neurons:${new Date().toISOString().slice(0, 10)}`;
}

async function getBudget(env) {
  try {
    if (!env.SITE_KV) return DEFAULT_DAILY_BUDGET;
    const val = Number(await env.SITE_KV.get(BUDGET_KV_KEY));
    return val >= 500 ? val : DEFAULT_DAILY_BUDGET;
  } catch {
    return DEFAULT_DAILY_BUDGET;
  }
}

async function getRemainingPct(env) {
  try {
    if (!env.SITE_KV) return 100;
    const [usedRaw, budget] = await Promise.all([env.SITE_KV.get(todayKey()), getBudget(env)]);
    const used = Number(usedRaw || "0");
    return Math.max(0, Math.min(100, Math.round(((budget - used) / budget) * 100)));
  } catch {
    return 100;
  }
}

async function bumpDailyUsage(env, neurons) {
  try {
    if (!env.SITE_KV) return 100;
    const k = todayKey();
    const [usedRaw, curBudget] = await Promise.all([env.SITE_KV.get(k), getBudget(env)]);
    const used = Number(usedRaw || "0") + neurons;
    let budget = curBudget;
    // If Cloudflare allows usage beyond our stored budget, dynamically expand to match Cloudflare's new limit
    if (used >= budget) {
      budget = Math.round(used * 1.15);
      await env.SITE_KV.put(BUDGET_KV_KEY, String(budget));
    }
    await env.SITE_KV.put(k, String(used), { expirationTtl: 90000 });
    return Math.max(0, Math.min(100, Math.round(((budget - used) / budget) * 100)));
  } catch {
    return 100;
  }
}

async function markQuotaExhausted(env) {
  try {
    if (env.SITE_KV) {
      const k = todayKey();
      const used = Number((await env.SITE_KV.get(k)) || "0");
      // If Cloudflare cut off earlier than expected, dynamically tighten stored budget to match
      const calibrated = used >= 500 ? used : await getBudget(env);
      await Promise.all([
        env.SITE_KV.put(BUDGET_KV_KEY, String(calibrated)),
        env.SITE_KV.put(k, String(calibrated), { expirationTtl: 90000 }),
      ]);
    }
  } catch {}
  return 0;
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

  for (const [modelId, weight] of MODELS) {
    try {
      const payload = modelId.includes("gpt-oss")
        ? { input: inputText }
        : { messages, max_tokens: 768 };
      const res = await Promise.race([
        env.AI.run(modelId, payload),
        new Promise((_, reject) => setTimeout(() => reject(new Error("model_timeout")), 8000)),
      ]);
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
        const reply = String(txt).trim();
        const neurons = estimateNeurons(weight, res, prompt, reply);
        const remainingPct = await bumpDailyUsage(env, neurons);
        return json({ ok: true, text: reply, remainingPct });
      }
    } catch {
      // Fail over silently to next model in the 15-model list
    }
  }

  const remainingPct = await markQuotaExhausted(env);
  return json({ ok: false, error: "Daily AI capacity reached. Please try again later.", remainingPct }, 503);
}
