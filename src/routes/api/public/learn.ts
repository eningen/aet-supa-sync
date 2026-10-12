import { createFileRoute } from "@tanstack/react-router";
import { clusterItems, fingerprint, parseRss, type FeedItem } from "@/lib/aet-learn";

const gn = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ja&gl=JP&ceid=JP:ja`;

const FEEDS: { category: string; url: string; publisher: string }[] = [
  { category: "ニュース", url: "https://www3.nhk.or.jp/rss/news/cat0.xml", publisher: "NHK" },
  { category: "ニュース", url: "https://news.yahoo.co.jp/rss/topics/top-picks.xml", publisher: "Yahoo!ニュース" },
  { category: "ニュース", url: gn("ニュース 速報"), publisher: "Googleニュース" },
  { category: "社会", url: gn("社会 事件 政治"), publisher: "Googleニュース" },
  { category: "家庭", url: gn("暮らし 家計 子育て 料理"), publisher: "Googleニュース" },
  { category: "YouTube", url: gn("YouTuber 配信者 VTuber"), publisher: "Googleニュース" },
  { category: "SNS", url: gn("X Instagram TikTok SNS 話題"), publisher: "Googleニュース" },
  { category: "ゲーム", url: gn("人気ゲーム 新作 アップデート"), publisher: "Googleニュース" },
  { category: "ゲーム", url: "https://www.4gamer.net/rss/index.xml", publisher: "4Gamer" },
  { category: "流行", url: gn("流行 トレンド 話題 ブーム"), publisher: "Googleニュース" },
];

const CITIES = [
  { name: "東京", lat: 35.68, lon: 139.76 },
  { name: "大阪", lat: 34.69, lon: 135.5 },
  { name: "札幌", lat: 43.06, lon: 141.35 },
  { name: "福岡", lat: 33.59, lon: 130.4 },
];
const WMO: Record<number, string> = { 0: "快晴☀️", 1: "晴れ🌤️", 2: "晴れ時々くもり⛅", 3: "くもり☁️", 45: "霧🌫️", 48: "霧🌫️", 51: "霧雨🌦️", 53: "霧雨🌦️", 55: "霧雨🌦️", 61: "小雨🌧️", 63: "雨🌧️", 65: "大雨🌧️", 71: "小雪🌨️", 73: "雪🌨️", 75: "大雪❄️", 80: "にわか雨🌦️", 81: "にわか雨🌦️", 82: "激しいにわか雨⛈️", 95: "雷雨⛈️" };

async function getText(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": "ChatAET-Learner/1.0" } });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.text();
}

export const Route = createFileRoute("/api/public/learn")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!request.headers.get("authorization")?.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // 同時実行防止: 8分以内の実行があればスキップ
        const { data: recent } = await supabaseAdmin
          .from("aet_learn_runs").select("id").gte("started_at", new Date(Date.now() - 8 * 60_000).toISOString()).limit(1);
        if (recent?.length) return Response.json({ skipped: true });
        const { data: run, error: runErr } = await supabaseAdmin.from("aet_learn_runs").insert({}).select("id").single();
        if (runErr || !run) return Response.json({ error: runErr?.message }, { status: 500 });

        const items: FeedItem[] = [];
        const errors: string[] = [];
        for (let i = 0; i < FEEDS.length; i += 5) {
          const chunk = FEEDS.slice(i, i + 5);
          const res = await Promise.allSettled(chunk.map((f) => getText(f.url)));
          res.forEach((r, j) => {
            if (r.status === "fulfilled") items.push(...parseRss(r.value, chunk[j]!.category, chunk[j]!.publisher).slice(0, 40));
            else errors.push(chunk[j]!.url.slice(0, 60));
          });
        }
        const clusters = clusterItems(items);
        const now = new Date().toISOString();
        const rows = clusters.map((c) => ({
          fingerprint: fingerprint(c), category: c.category, title: c.title,
          summary: c.sources.map((s) => `${s.publisher}: ${s.title}`).join("\n").slice(0, 1500),
          terms: c.terms, sources: c.sources.slice(0, 5), agree_count: c.agree, total_sources: c.total,
          confidence: c.confidence, accepted: c.accepted, updated_at: now,
        }));

        // 天気(気象データの公式予報)
        try {
          const lat = CITIES.map((c) => c.lat).join(","), lon = CITIES.map((c) => c.lon).join(",");
          const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=2`)).json();
          const list = Array.isArray(w) ? w : [w];
          list.forEach((d: any, i: number) => {
            const c = CITIES[i]; if (!c) return;
            const day = (k: number) => `${WMO[d.daily.weather_code[k]] ?? "—"} 最高${d.daily.temperature_2m_max[k]}℃/最低${d.daily.temperature_2m_min[k]}℃ 降水${d.daily.precipitation_probability_max[k]}%`;
            const terms = [...new Set([c.name, "天気", "天気予報", "気温", "今日", "明日"].flatMap((t) => [...t].length > 1 ? [t, ...Array.from({ length: [...t].length - 1 }, (_, k) => [...t].slice(k, k + 2).join(""))] : [t]))];
            rows.push({
              fingerprint: `天気:${c.name}`, category: "天気", title: `${c.name}の天気`,
              summary: `今日: ${day(0)}\n明日: ${day(1)}`, terms, sources: [{ publisher: "Open-Meteo(気象予報データ)", title: `${c.name}の予報`, link: "https://open-meteo.com" }],
              agree_count: 1, total_sources: 1, confidence: 100, accepted: true, updated_at: now,
            });
          });
        } catch { errors.push("weather"); }

        const { error } = await supabaseAdmin.from("aet_knowledge").upsert(rows, { onConflict: "fingerprint" });
        // 古い未採用の候補は掃除
        await supabaseAdmin.from("aet_knowledge").delete().eq("accepted", false).lt("updated_at", new Date(Date.now() - 2 * 86400_000).toISOString());
        const accepted = rows.filter((r) => r.accepted).length;
        await supabaseAdmin.from("aet_learn_runs").update({
          finished_at: new Date().toISOString(), items_seen: items.length, accepted, rejected: rows.length - accepted,
          note: [error?.message, errors.length ? `失敗: ${errors.join(", ")}` : ""].filter(Boolean).join(" / ") || null,
        }).eq("id", run.id);
        return Response.json({ items: items.length, accepted, rejected: rows.length - accepted, errors, dbError: error?.message ?? null });
      },
    },
  },
});
