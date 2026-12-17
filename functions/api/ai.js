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

  const ALL_IDS = ["llama33", "mistral", "llama4", "qwen3"];
  const targets = Array.isArray(body.targets) && body.targets.length
    ? body.targets.filter((t) => ALL_IDS.includes(t))
    : ALL_IDS;
  const histories = body.histories || {};

  const toOpenAiMsgs = (hist, userText) => {
    const msgs = (Array.isArray(hist) ? hist.slice(-10) : []).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    }));
    msgs.push({ role: "user", content: userText || "User sent an attachment." });
    return msgs;
  };

  async function runWorkersModel(modelId, hist, label) {
    if (!env.AI) throw new Error("Workers AI binding missing");
    const plainMsgs = toOpenAiMsgs(hist, prompt);
    const res = await env.AI.run(modelId, { messages: plainMsgs });
    const txt = res?.response || res?.choices?.[0]?.message?.content;
    if (!txt) throw new Error("Empty Workers AI response");
    return { text: String(txt).trim(), provider: label };
  }

  async function runLlama33(hist) {
    return runWorkersModel("@cf/meta/llama-3.3-70b-instruct-fp8-fast", hist, "Llama 3.3");
  }

  async function runMistral(hist) {
    return runWorkersModel("@cf/mistralai/mistral-small-3.1-24b-instruct", hist, "Mistral Small");
  }

  async function runLlama4(hist) {
    return runWorkersModel("@cf/meta/llama-4-scout-17b-16e-instruct", hist, "Llama 4 Scout");
  }

  async function runQwen3(hist) {
    try {
      return await runWorkersModel("@cf/qwen/qwen3-30b-a3b-fp8", hist, "Qwen 3");
    } catch {
      return runWorkersModel("@cf/meta/llama-3.1-8b-instruct-fp8", hist, "Llama 3.1");
    }
  }

  const runners = {
    llama33: runLlama33,
    mistral: runMistral,
    llama4: runLlama4,
    qwen3: runQwen3,
  };
  const settled = await Promise.allSettled(targets.map((id) => runners[id](histories[id] || [])));

  const results = {};
  targets.forEach((id, i) => {
    const s = settled[i];
    if (s.status === "fulfilled") results[id] = { ok: true, text: s.value.text, provider: s.value.provider };
    else results[id] = { ok: false, error: s.reason?.message || "Provider limit reached" };
  });

  return json({ results });
}
