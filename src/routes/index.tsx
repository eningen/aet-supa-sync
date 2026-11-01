import { createFileRoute } from "@tanstack/react-router";

const TITLE = "Chat AET | 自作コアと学習知識のチャット";
const DESC = "外部AIに頼らないChat AET。学習した情報を使う会話、検証済み修正の再利用、端末内の記憶に対応。";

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
  { t: "🧠 自作コア", d: "外部AIに頼らず、計算・推論・対応するコードの作成を行います。" },
  { t: "💾 記憶と経験", d: "好みや検証済みの修正をこの端末に記録します。" },
  { t: "🔎 学習知識", d: "集めた情報を出典と一致度を添えてお伝えします。" },
];

function Home() {
  return (
    <div className="min-h-screen bg-muted text-foreground">
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <div className="font-extrabold tracking-[0.1em]">CHAT AET</div>
        <div className="mx-auto my-8 grid h-24 w-24 place-items-center rounded-[30px] bg-primary text-5xl">🤖</div>
        <h1 className="text-4xl font-bold leading-tight sm:text-6xl">Chat AET</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          自作コアで考え、学んだ情報と確認済みの経験を使ってお話しします。
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a className="rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground" href="/chat.html?v=20260906-1">👤 Chat AETを使う</a>
          <a className="rounded-xl border bg-background px-5 py-3 font-bold" href="/dev.html">🛠️ 開発環境</a>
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
      <footer className="px-6 py-8 text-center text-xs text-muted-foreground">Chat AET · 自作推論コア</footer>
    </div>
  );
}
