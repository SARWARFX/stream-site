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

  const ALL_IDS = ["gemini", "groq", "deepseek", "cf", "sambanova", "github", "mistral", "hf"];
  const targets = Array.isArray(body.targets) && body.targets.length
    ? body.targets.filter((t) => ALL_IDS.includes(t))
    : ["gemini", "groq", "deepseek", "cf"];
  const histories = body.histories || {};

  const toOpenAiMsgs = (hist, userText, imgB64, mime) => {
    const msgs = (Array.isArray(hist) ? hist.slice(-10) : []).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    }));
    if (imgB64) {
      msgs.push({
        role: "user",
        content: [
          { type: "text", text: userText || "Analyze this image." },
          { type: "image_url", image_url: { url: `data:${mime};base64,${imgB64}` } },
        ],
      });
    } else {
      msgs.push({ role: "user", content: userText });
    }
    return msgs;
  };

  async function callOpenAiCompat(url, key, model, messages, extraHeaders = {}) {
    if (!key) throw new Error("API key not configured");
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "SARWARFX-AI-Arena/1.0",
        Authorization: `Bearer ${key}`,
        ...extraHeaders,
      },
      body: JSON.stringify({ model, messages, max_tokens: 1024, temperature: 0.7 }),
    });
    const raw = await res.text().catch(() => "");
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}${raw ? ": " + raw.slice(0, 140) : ""}`);
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`Non-JSON (${res.status}): ${raw.slice(0, 80)}`);
    }
    const out = data?.choices?.[0]?.message?.content;
    if (!out) throw new Error("Empty response");
    return String(out).trim();
  }

  async function runWorkersModel(modelId, hist, label) {
    if (!env.AI) throw new Error("Workers AI binding missing");
    const plainMsgs = toOpenAiMsgs(hist, prompt || "User sent an attachment.", "", "");
    const res = await env.AI.run(modelId, { messages: plainMsgs });
    const txt = res?.response || res?.choices?.[0]?.message?.content;
    if (!txt) throw new Error("Empty Workers AI response");
    return { text: String(txt).trim(), provider: label };
  }

  async function runGemini(hist) {
    const key = (env.GEMINI_API_KEY || "").trim();
    if (!key) throw new Error("GEMINI_API_KEY missing in env");
    const contents = (Array.isArray(hist) ? hist.slice(-10) : []).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }],
    }));
    const parts = [];
    if (prompt) parts.push({ text: prompt });
    if (imageBase64) parts.push({ inlineData: { mimeType: imageMime, data: imageBase64 } });
    contents.push({ role: "user", parts });

    let lastErr = "Gemini request failed";
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents }),
        }
      );
      const raw = await r.text().catch(() => "");
      if (r.ok) {
        try {
          const d = JSON.parse(raw);
          const txt = d?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
          if (txt) return { text: txt, provider: model === "gemini-2.5-flash" ? "Gemini 2.5 Flash" : "Gemini 2.0 Flash" };
        } catch {}
      }
      lastErr = `Gemini (${model}) HTTP ${r.status}: ${raw.slice(0, 140)}`;
    }
    throw new Error(lastErr);
  }

  async function runGroq(hist) {
    const key = (env.GROQ_API_KEY || "").trim();
    if (!key) throw new Error("GROQ_API_KEY missing in env");
    const msgs = toOpenAiMsgs(hist, prompt, imageBase64, imageMime);
    const model = imageBase64 ? "meta-llama/llama-4-scout-17b-16e-instruct" : "llama-3.3-70b-versatile";
    const text = await callOpenAiCompat("https://api.groq.com/openai/v1/chat/completions", key, model, msgs);
    return { text, provider: "Groq Llama" };
  }

  async function runDeepSeek(hist) {
    const key = (env.OPENROUTER_API_KEY || "").trim();
    if (key) {
      const msgs = toOpenAiMsgs(hist, prompt, imageBase64, imageMime);
      const orHeaders = { "HTTP-Referer": "https://streaming-site.pages.dev", "X-Title": "SARWARFX AI Arena" };
      const orModels = imageBase64 ? ["google/gemma-3-27b-it:free"] : ["deepseek/deepseek-r1:free", "openrouter/free"];
      let lastErr = "OpenRouter failed";
      for (const m of orModels) {
        try {
          const text = await callOpenAiCompat("https://openrouter.ai/api/v1/chat/completions", key, m, msgs, orHeaders);
          return { text, provider: m.includes("deepseek") ? "DeepSeek R1" : "OpenRouter Free" };
        } catch (e) {
          lastErr = `OpenRouter (${m}): ${e.message}`;
        }
      }
      throw new Error(lastErr);
    }
    return runWorkersModel("@cf/qwen/qwq-32b", hist, "QwQ 32B (Cloudflare)");
  }

  async function runCloudflare(hist) {
    return runWorkersModel("@cf/meta/llama-3.3-70b-instruct-fp8-fast", hist, "Cloudflare");
  }

  async function runSambaNova(hist) {
    const key = (env.SAMBANOVA_API_KEY || "").trim();
    if (!key) throw new Error("SAMBANOVA_API_KEY missing in env");
    const plainMsgs = toOpenAiMsgs(hist, prompt || "User sent an attachment.", "", "");
    const text = await callOpenAiCompat("https://api.sambanova.ai/v1/chat/completions", key, "Meta-Llama-3.3-70B-Instruct", plainMsgs);
    return { text, provider: "SambaNova" };
  }

  async function runGithub(hist) {
    const key = (env.GITHUB_TOKEN || "").trim();
    if (!key) throw new Error("GITHUB_TOKEN missing in env");
    const ghMsgs = toOpenAiMsgs(hist, prompt, imageBase64, imageMime);
    const text = await callOpenAiCompat("https://models.github.ai/inference/chat/completions", key, "openai/gpt-4o-mini", ghMsgs);
    return { text, provider: "GitHub GPT-4o" };
  }

  async function runMistral(hist) {
    return runWorkersModel("@cf/mistralai/mistral-small-3.1-24b-instruct", hist, "Mistral Small (Cloudflare)");
  }

  async function runHf(hist) {
    return runWorkersModel("@cf/meta/llama-4-scout-17b-16e-instruct", hist, "Llama 4 Scout (Cloudflare)");
  }

  const runners = {
    gemini: runGemini,
    groq: runGroq,
    deepseek: runDeepSeek,
    cf: runCloudflare,
    sambanova: runSambaNova,
    github: runGithub,
    mistral: runMistral,
    hf: runHf,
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
