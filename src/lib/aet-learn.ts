// AET自動学習: 外部AIを使わず、複数サイトの一致度から信頼度を判定する純粋ロジック
export type FeedItem = { title: string; publisher: string; link: string; category: string };
export type Cluster = {
  category: string;
  title: string;
  terms: string[];
  sources: { publisher: string; title: string; link: string }[];
  agree: number;
  total: number;
  confidence: number;
  accepted: boolean;
};

export const MAX_DENOMINATOR = 5; // 1話題あたり最大5サイトで照合
export const ACCEPT_CONFIDENCE = 40; // 2/5サイト以上で一致したら知識に登録
export const SIMILARITY = 0.28;

const norm = (s: string) => s.normalize("NFKC").toLowerCase();

/** 日本語は2文字ずつ、英数字は単語単位に分割 */
export function tokenize(text: string): string[] {
  const t = norm(text).replace(/[「」『』【】()（）\[\]、。,.!?！？:：・"'“”…\-—|]/g, " ");
  const out = new Set<string>();
  for (const w of t.split(/\s+/).filter(Boolean)) {
    if (/^[a-z0-9]+$/.test(w)) {
      if (w.length > 1) out.add(w);
      continue;
    }
    const chars = [...w];
    for (let i = 0; i < chars.length - 1; i++) out.add(chars[i]! + chars[i + 1]!);
  }
  return [...out];
}

export function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  let inter = 0;
  for (const x of a) if (sb.has(x)) inter++;
  return inter / (a.length + b.length - inter);
}

/** 信頼度% = 一致したサイト数 / 照合したサイト数 */
export function confidenceOf(agree: number, categoryPublishers: number) {
  const total = Math.max(1, Math.min(MAX_DENOMINATOR, categoryPublishers));
  const a = Math.min(agree, total);
  return { agree: a, total, confidence: Math.round((a / total) * 100) };
}

export function clusterItems(items: FeedItem[]): Cluster[] {
  const byCat = new Map<string, FeedItem[]>();
  for (const it of items) byCat.set(it.category, [...(byCat.get(it.category) ?? []), it]);
  const result: Cluster[] = [];
  for (const [category, list] of byCat) {
    const pubs = new Set(list.map((i) => i.publisher)).size;
    const groups: { terms: string[]; items: FeedItem[] }[] = [];
    for (const it of list) {
      const terms = tokenize(it.title);
      const g = groups.find((g) => jaccard(g.terms, terms) >= SIMILARITY);
      if (g) g.items.push(it);
      else groups.push({ terms, items: [it] });
    }
    for (const g of groups) {
      const uniq = new Map<string, FeedItem>();
      for (const i of g.items) if (!uniq.has(i.publisher)) uniq.set(i.publisher, i);
      const c = confidenceOf(uniq.size, pubs);
      result.push({
        category,
        title: g.items[0]!.title,
        terms: g.terms.slice(0, 40),
        sources: [...uniq.values()].map((i) => ({ publisher: i.publisher, title: i.title, link: i.link })),
        ...c,
        accepted: c.confidence >= ACCEPT_CONFIDENCE && uniq.size >= 2,
      });
    }
  }
  return result;
}

/** RSSを正規表現で解析(サーバーにDOMが無いため) */
export function parseRss(xml: string, category: string, fallbackPublisher: string): FeedItem[] {
  const dec = (s: string) =>
    s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, "").trim();
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)) {
    const block = m[0];
    let title = dec(block.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "");
    const link = dec(block.match(/<link[^>]*>([\s\S]*?)<\/link>/)?.[1] ?? block.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? "");
    let publisher = dec(block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "") || fallbackPublisher;
    const suffix = title.match(/\s+-\s+([^-]+)$/);
    if (suffix) {
      if (publisher === fallbackPublisher) publisher = suffix[1]!.trim();
      title = title.slice(0, suffix.index).trim();
    }
    if (title) items.push({ title, publisher, link, category });
  }
  return items;
}

export function fingerprint(c: Pick<Cluster, "category" | "terms">) {
  return c.category + ":" + [...c.terms].sort().slice(0, 12).join("");
}
