// Multi-AI Edge Endpoint (Public Free-Tier Arena with Automatic Backups + IP Rate Limit)
export async function onRequestPost(context) {
  const { request, env } = context;
  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const prompt = String(body.prompt || "").trim();
  const imageBase64 = body.imageBase64 ? String(body.imageBase64) : "";
  const imageMime = body.imageMime ? String(body.imageMime) : "image/png";
  if (!prompt && !imageBase64) return json({ error: "Empty prompt" }, 400);

  // Server-side Cloudflare Turnstile Verification (Fail-Closed)
  const tsToken = body.turnstileToken;
  const expectedHostnames = new Set(
    String(env.TURNSTILE_HOSTNAMES || "streaming-site.pages.dev,sarwarfx.cfd")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
  );
  if (typeof tsToken !== "string" || tsToken.length === 0 || tsToken.length > 2048 || !env.TURNSTILE_SECRET || expectedHostnames.size === 0) {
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

  // Lightweight Per-IP Rate Limit via KV (45 req / hour)
  try {
    if (env.SITE_KV) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const hourBucket = Math.floor(Date.now() / 3600000);
      const rlKey = `ai_rl:${ip}:${hourBucket}`;
      const cur = Number((await env.SITE_KV.get(rlKey)) || "0");
      if (cur >= 45) return json({ error: "Hourly rate limit reached. Please try again later." }, 429);
      await env.SITE_KV.put(rlKey, String(cur + 1), { expirationTtl: 3700 });
    }
  } catch {}

  const MODEL_MAP = {
    gptoss120: ["@cf/openai/gpt-oss-120b", "GPT-OSS 120B"],
    gptoss20: ["@cf/openai/gpt-oss-20b", "GPT-OSS 20B"],
    deepseekv4: ["@cf/deepseek-ai/deepseek-v4.1-flash-1214", "DeepSeek V4.1"],
    deepseekv4_1017: ["@cf/deepseek-ai/deepseek-v4.1-flash-1017", "DeepSeek V4.1 (1017)"],
    gemma4: ["@cf/google/gemma-4-26b-a4b-it", "Gemma 4 26B"],
    granite4: ["@cf/ibm-granite/granite-4.0-h-micro", "Granite 4.0"],
    llama33: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "Llama 3.3"],
    llama4: ["@cf/meta/llama-4-scout-17b-16e-instruct", "Llama 4 Scout"],
    llama32v: ["@cf/meta/llama-3.2-11b-vision-instruct", "Llama 3.2 Vision"],
    mistral: ["@cf/mistralai/mistral-small-3.1-24b-instruct", "Mistral Small"],
    mistral7b: ["@cf/mistral/mistral-7b-instruct-v0.2-lora", "Mistral 7B"],
    qwen38: ["@cf/qwen/qwen3.8-27b", "Qwen 3.8 27B"],
    qwencoder: ["@cf/qwen/qwen2.5-coder-32b-instruct", "Qwen 2.5 Coder"],
    glm53: ["@cf/zai-org/glm-5.3", "GLM 5.3"],
    glm47: ["@cf/zai-org/glm-4.7-flash", "GLM 4.7 Flash"],
    sealion4: ["@cf/aisingapore/gemma-sea-lion-v4-27b-it", "SEA-LION v4"],
    eurollm: ["@cf/utter-project/eurollm-9b-it", "EuroLLM 9B"],
    apertus: ["@cf/swiss-ai/apertus-v1.5-8b", "Apertus 8B"],
    inkling2: ["@cf/thinkingmachines/inkling-2-small", "Inkling 2"],
  };
  const ALL_IDS = Object.keys(MODEL_MAP);
  const targets = Array.isArray(body.targets) && body.targets.length
    ? body.targets.filter((t) => ALL_IDS.includes(t))
    : ["gptoss120", "deepseekv4", "gemma4", "granite4", "llama33"];
  const histories = body.histories || {};

  const toOpenAiMsgs = (hist, userText) => {
    const msgs = (Array.isArray(hist) ? hist.slice(-10) : []).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    }));
    msgs.push({ role: "user", content: userText || "User sent an attachment." });
    return msgs;
  };

  async function runWorkersModel(id, hist) {
    if (!env.AI) throw new Error("Workers AI binding missing");
    const [modelId, label] = MODEL_MAP[id];
    const plainMsgs = toOpenAiMsgs(hist, prompt);
    const payload = modelId.includes("gpt-oss")
      ? { input: plainMsgs.map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`).join("\n\n") }
      : { messages: plainMsgs };
    const res = await env.AI.run(modelId, payload);
    const txt =
      res?.response ||
      res?.output_text ||
      res?.choices?.[0]?.message?.content ||
      (Array.isArray(res?.output)
        ? res.output.flatMap((o) => (Array.isArray(o?.content) ? o.content : [])).map((c) => c?.text || "").join("")
        : "");
    if (!txt) throw new Error("Empty Workers AI response");
    return { text: String(txt).trim(), provider: label };
  }

  const settled = await Promise.allSettled(targets.map((id) => runWorkersModel(id, histories[id] || [])));

  const results = {};
  targets.forEach((id, i) => {
    const s = settled[i];
    if (s.status === "fulfilled") results[id] = { ok: true, text: s.value.text, provider: s.value.provider };
    else results[id] = { ok: false, error: s.reason?.message || "Provider limit reached" };
  });

  return json({ results });
}
