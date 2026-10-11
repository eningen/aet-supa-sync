import { createFileRoute } from "@tanstack/react-router";

const TITLE = "Chat AET | 6つのAIを統合";
const DESC = "Chat AET - 6つのAIを統合した、あなたと一緒に成長するAI";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const cards = [
  { t: "🧠 6モデル統合", d: "Qwen・GPT-OSS・DeepSeek・Llama・Mistral・Geminiの強みを連携し、最終回答をChat AETとして1つにまとめます。" },
  { t: "💾 長期記憶", d: "ログインユーザーごとに重要な記憶と自己評価の学習記録を保存し、次の回答の文脈として再利用します。" },
  { t: "🔎 最新情報", d: "検索・天気などの外部情報機能と画像入力にも対応します。" },
];

function Home() {
  return (
    <div className="min-h-screen bg-muted text-foreground">
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <div className="font-extrabold tracking-[0.1em]">CHAT AET</div>
        <div className="mx-auto my-8 grid h-24 w-24 place-items-center rounded-[30px] bg-primary text-5xl">🤖</div>
        <h1 className="text-4xl font-bold leading-tight sm:text-6xl">6つのAIを統合。<br />ひとつの相棒へ。</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Qwen・GPT-OSS・DeepSeek・Llama・Mistral・Geminiの6つのAIを連携し、それぞれの得意分野を活かして1つのChat AETとして回答します。
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a className="rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground" href="/chat.html?v=20260906-1">👤 Chat AETを使う</a>
          <a className="rounded-xl border bg-background px-5 py-3 font-bold" href="/image.html">🎨 AI画像を作る</a>
          <a className="rounded-xl border bg-background px-5 py-3 font-bold" href="/auth.html">📧 新規登録・ログイン</a>
        </div>
      </section>
      <section className="bg-background px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-bold">Chat AET</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {cards.map((c) => (
              <div key={c.t} className="rounded-2xl border p-5 text-left">
                <h3 className="font-bold">{c.t}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{c.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <footer className="px-6 py-8 text-center text-xs text-muted-foreground">Chat AET · 6-Model Integrated AI</footer>
    </div>
  );
}
