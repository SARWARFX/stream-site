// Live AI Newspaper Aggregator — Free Public RSS/Atom Feeds from Globally Recognized Publishers
// Links directly to the original publisher's website (headline + short excerpt + thumbnail only).

const FEEDS = [
  { source: "TechCrunch", tag: "Tech", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { source: "The Verge", tag: "Tech", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { source: "MIT Tech Review", tag: "Research", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed" },
  { source: "The Guardian", tag: "World", url: "https://www.theguardian.com/technology/artificialintelligenceai/rss" },
  { source: "Wired", tag: "Tech", url: "https://www.wired.com/feed/tag/ai/latest/rss" },
  { source: "Ars Technica", tag: "Tech", url: "https://feeds.arstechnica.com/arstechnica/technology-lab" },
  { source: "BBC News", tag: "World", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
  { source: "OpenAI", tag: "Labs", url: "https://openai.com/news/rss.xml" },
  { source: "Hugging Face", tag: "Labs", url: "https://huggingface.co/blog/feed.xml" },
  { source: "Google DeepMind", tag: "Labs", url: "https://deepmind.google/blog/rss.xml" },
];

function decodeEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtml(html) {
  const unescaped = decodeEntities(String(html || ""));
  return decodeEntities(
    unescaped
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " ")
  );
}

function getTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function getLink(block) {
  const atomAlt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atomAlt) return decodeEntities(atomAlt[1]);
  const atomHref = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atomHref) return decodeEntities(atomHref[1]);
  return decodeEntities(getTag(block, "link"));
}

function getThumb(block, rawDesc, rawContent) {
  const mc = block.match(/<media:(?:content|thumbnail)[^>]*\burl=["']([^"']+)["']/i);
  if (mc && /^https?:\/\//i.test(mc[1])) return decodeEntities(mc[1]);
  const enc = block.match(/<enclosure[^>]*\burl=["']([^"']+)["'][^>]*\btype=["']image\//i) ||
              block.match(/<enclosure[^>]*\btype=["']image\/[^"']*["'][^>]*\burl=["']([^"']+)["']/i);
  if (enc && /^https?:\/\//i.test(enc[1])) return decodeEntities(enc[1]);
  const decoded = decodeEntities(`${rawDesc || ""}\n${rawContent || ""}`);
  const imgTag = decoded.match(/<img[^>]*\bsrc=["'](https?:\/\/[^"']+)["']/i);
  if (imgTag) return decodeEntities(imgTag[1]);
  return "";
}

function parseFeed(xml, feedMeta) {
  const items = [];
  const isAtom = /<entry[\s>]/i.test(xml);
  const blocks = xml.split(isAtom ? /<entry[\s>]/i : /<item[\s>]/i).slice(1, 14);

  for (const rawBlock of blocks) {
    const endIdx = rawBlock.search(isAtom ? /<\/entry>/i : /<\/item>/i);
    const block = endIdx >= 0 ? rawBlock.slice(0, endIdx) : rawBlock;
    const title = stripHtml(getTag(block, "title"));
    const link = getLink(block);
    if (!title || !link || !/^https?:\/\//i.test(link)) continue;

    const rawContent = getTag(block, "content:encoded") || getTag(block, "content");
    const rawDesc =
      getTag(block, "description") ||
      getTag(block, "summary") ||
      rawContent;
    let excerpt = stripHtml(rawDesc);
    if (excerpt.length > 200) excerpt = excerpt.slice(0, 197).replace(/\s+\S*$/, "") + "...";

    const dateRaw =
      getTag(block, "pubDate") ||
      getTag(block, "published") ||
      getTag(block, "updated") ||
      getTag(block, "dc:date");
    const ts = Date.parse(decodeEntities(dateRaw)) || 0;
    // Skip very stale articles (> 14 days old)
    if (ts > 0 && Date.now() - ts > 14 * 24 * 60 * 60 * 1000) continue;
    const thumb = getThumb(block, rawDesc, rawContent);

    // Filter general BBC/Ars feeds lightly so the newspaper stays AI-focused
    if (feedMeta.source === "BBC News" || feedMeta.source === "Ars Technica") {
      const hay = `${title} ${excerpt}`.toLowerCase();
      if (!/\b(ai|artificial intelligence|llm|gpt|gemini|claude|openai|anthropic|deepmind|mistral|nvidia|chip|model|agent|robot|automation|machine learning)\b/.test(hay)) {
        continue;
      }
    }

    items.push({
      title,
      link,
      excerpt,
      thumb,
      source: feedMeta.source,
      tag: feedMeta.tag,
      ts,
    });
  }
  return items;
}

export async function onRequestGet() {
  const settled = await Promise.allSettled(
    FEEDS.map(async (feed) => {
      const res = await fetch(feed.url, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIBriefReader/1.0)",
          Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return [];
      const xml = await res.text();
      return parseFeed(xml, feed);
    })
  );

  const seenLinks = new Set();
  const seenTitles = new Set();
  const articles = [];

  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const art of s.value) {
      const normTitle = art.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seenLinks.has(art.link) || seenTitles.has(normTitle)) continue;
      seenLinks.add(art.link);
      seenTitles.add(normTitle);
      articles.push(art);
    }
  }

  articles.sort((a, b) => (b.ts || 0) - (a.ts || 0));

  return new Response(
    JSON.stringify({
      ok: true,
      updatedAt: Date.now(),
      count: Math.min(articles.length, 60),
      articles: articles.slice(0, 60),
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=900",
      },
    }
  );
}
