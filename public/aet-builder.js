// AET 自立開発: 依頼からミニサイト/ゲームを作り(build)、テストで出たエラーから自分で直す(repair)
// 外部AIは使わない。作れる種類はテンプレートにあるもののみ。

const page = (title, css, body, js) => `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui,sans-serif;background:#111827;color:#f3f4f6;display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px;margin:0}button{background:#f0a64a;color:#111;border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer}input{padding:10px;border-radius:8px;border:1px solid #374151;background:#0b0f17;color:#f3f4f6}${css}</style></head><body>
${body}
<script>
${js}
</script></body></html>`;

const TEMPLATES = [
  {
    key: "guess", name: "数当てゲーム", match: /数当て|数字当て|かずあて|guess/i,
    checks: ["#guess", "#go", "#msg"], clicks: [{ fill: ["#guess", "50"], click: "#go", expectChange: "#msg" }],
    make: () => page("数当てゲーム", "#msg{min-height:1.5em}",
      `<h1>🎯 数当てゲーム</h1><p>1〜100の数を当ててね</p><input id="guess" type="number" min="1" max="100"><button id="go">決定</button><p id="msg">スタート!</p><p id="count">0回</p>`,
      `let answer = Math.floor(Math.random() * 100) + 1;
let tries = 0;
document.getElementById("go").addEventListener("click", () => {
  const n = Number(document.getElementById("guess").value);
  tries++;
  document.getElementById("count").textContent = tries + "回";
  const msg = document.getElementById("msg");
  if (!n) msg.textContent = "数を入れてね";
  else if (n < answer) msg.textContent = n + " より大きいよ ⬆️";
  else if (n > answer) msg.textContent = n + " より小さいよ ⬇️";
  else { msg.textContent = "🎉 正解! " + tries + "回で当たり"; answer = Math.floor(Math.random() * 100) + 1; tries = 0; }
});`),
  },
  {
    key: "timer", name: "タイマー", match: /タイマー|ストップウォッチ|timer|stopwatch/i,
    checks: ["#time", "#start", "#reset"], clicks: [{ click: "#start" }, { click: "#reset", expectText: ["#time", "0.0"] }],
    make: () => page("ストップウォッチ", "#time{font-size:56px;font-variant-numeric:tabular-nums}",
      `<h1>⏱️ ストップウォッチ</h1><div id="time">0.0</div><div><button id="start">スタート</button> <button id="reset">リセット</button></div>`,
      `let start = 0, elapsed = 0, timerId = null;
const time = document.getElementById("time");
const show = () => { time.textContent = (elapsed / 1000).toFixed(1); };
document.getElementById("start").addEventListener("click", (e) => {
  if (timerId) { clearInterval(timerId); timerId = null; e.target.textContent = "スタート"; return; }
  start = Date.now() - elapsed;
  timerId = setInterval(() => { elapsed = Date.now() - start; show(); }, 100);
  e.target.textContent = "ストップ";
});
document.getElementById("reset").addEventListener("click", () => {
  clearInterval(timerId); timerId = null; elapsed = 0; show();
  document.getElementById("start").textContent = "スタート";
});`),
  },
  {
    key: "calc", name: "電卓", match: /電卓|計算機|calculator/i,
    checks: ["#disp", "#keys"], clicks: [{ click: "[data-k='7']" }, { click: "[data-k='+']" }, { click: "[data-k='8']" }, { click: "[data-k='=']", expectText: ["#disp", "15"] }],
    make: () => page("電卓", "#disp{width:220px;font-size:32px;text-align:right;background:#0b0f17;padding:10px;border-radius:8px;min-height:40px}#keys{display:grid;grid-template-columns:repeat(4,52px);gap:6px}",
      `<h1>🧮 電卓</h1><div id="disp">0</div><div id="keys"></div>`,
      `const disp = document.getElementById("disp");
let expr = "";
"789/456*123-0C=+".split("").forEach((k) => {
  const b = document.createElement("button");
  b.textContent = k; b.dataset.k = k;
  b.addEventListener("click", () => press(k));
  document.getElementById("keys").appendChild(b);
});
function press(k) {
  if (k === "C") expr = "";
  else if (k === "=") {
    if (!/^[0-9+\\-*/.]+$/.test(expr)) { disp.textContent = "エラー"; expr = ""; return; }
    try { expr = String(Function("return (" + expr + ")")()); } catch { expr = ""; disp.textContent = "エラー"; return; }
  } else expr += k;
  disp.textContent = expr || "0";
}`),
  },
  {
    key: "tictactoe", name: "三目並べ", match: /三目並べ|まるばつ|○×|〇×|tic.?tac.?toe/i,
    checks: ["#board", "#status"], clicks: [{ click: "[data-i='0']", expectChange: "#status" }],
    make: () => page("三目並べ", "#board{display:grid;grid-template-columns:repeat(3,72px);gap:6px}#board button{height:72px;font-size:32px}",
      `<h1>⭕❌ 三目並べ</h1><div id="board"></div><p id="status">⭕ の番</p><button id="again">もう一回</button>`,
      `const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let cells, turn, over;
const board = document.getElementById("board"), status = document.getElementById("status");
function reset() {
  cells = Array(9).fill(""); turn = "⭕"; over = false; board.innerHTML = "";
  cells.forEach((_, i) => { const b = document.createElement("button"); b.dataset.i = i; b.addEventListener("click", () => play(i)); board.appendChild(b); });
  status.textContent = turn + " の番";
}
function play(i) {
  if (over || cells[i]) return;
  cells[i] = turn; board.children[i].textContent = turn;
  if (LINES.some((l) => l.every((j) => cells[j] === turn))) { status.textContent = "🎉 " + turn + " の勝ち!"; over = true; return; }
  if (cells.every(Boolean)) { status.textContent = "引き分け"; over = true; return; }
  turn = turn === "⭕" ? "❌" : "⭕"; status.textContent = turn + " の番";
}
document.getElementById("again").addEventListener("click", reset);
reset();`),
  },
  {
    key: "clicker", name: "クリックゲーム", match: /クリック|連打|clicker/i,
    checks: ["#btn", "#score", "#left"], clicks: [{ click: "#btn", expectText: ["#score", "1"] }],
    make: () => page("クリックゲーム", "#btn{font-size:28px;padding:24px 32px}#score{font-size:40px}",
      `<h1>👆 10秒連打ゲーム</h1><div id="score">0</div><button id="btn">押して!</button><p id="left">押すとスタート</p>`,
      `let score = 0, left = 10, timerId = null;
const scoreEl = document.getElementById("score"), leftEl = document.getElementById("left");
document.getElementById("btn").addEventListener("click", () => {
  if (left <= 0) { score = 0; left = 10; }
  if (!timerId) timerId = setInterval(() => {
    left--; leftEl.textContent = "残り " + left + " 秒";
    if (left <= 0) { clearInterval(timerId); timerId = null; leftEl.textContent = "終了! スコア " + score + "(もう一回押すと再挑戦)"; }
  }, 1000);
  if (left > 0) { score++; scoreEl.textContent = score; }
});`),
  },
  {
    key: "todo", name: "ToDoリスト", match: /todo|やること|タスク|メモ/i,
    checks: ["#txt", "#add", "#list"], clicks: [{ fill: ["#txt", "宿題"], click: "#add", expectChange: "#list" }],
    make: () => page("ToDoリスト", "li{cursor:pointer;margin:4px 0}li.done{text-decoration:line-through;opacity:.5}",
      `<h1>📝 ToDoリスト</h1><div><input id="txt" placeholder="やること"> <button id="add">追加</button></div><ul id="list"></ul>`,
      `const list = document.getElementById("list"), txt = document.getElementById("txt");
document.getElementById("add").addEventListener("click", () => {
  const v = txt.value.trim(); if (!v) return;
  const li = document.createElement("li"); li.textContent = v;
  li.addEventListener("click", () => li.classList.toggle("done"));
  list.appendChild(li); txt.value = "";
});`),
  },
];

export const BUILDABLE = TEMPLATES.map((t) => t.name);

/** 依頼から計画とHTMLを作る。作れない時は null */
export function build(request) {
  const t = TEMPLATES.find((x) => x.match.test(String(request || "")));
  if (!t) return null;
  return {
    key: t.key, name: t.name, html: t.make(), checks: t.checks, clicks: t.clicks,
    plan: [`作るもの: ${t.name}`, `必要な部品: ${t.checks.join(", ")}`, `操作テスト: ${t.clicks.length}件`, "テストに合格するまで自動で直す(最大5回)"],
  };
}

const js = (html) => (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] ?? "";
const setJs = (html, code) => html.replace(/<script>[\s\S]*?<\/script>/, `<script>${code}</script>`);

/** カッコの数の不足を数える(文字列・コメントは無視) */
export function missingBrackets(code) {
  const st = []; const pair = { ")": "(", "}": "{", "]": "[" };
  let q = null;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "/" && code[i + 1] === "/") { while (i < code.length && code[i] !== "\n") i++; continue; }
    if ("({[".includes(c)) st.push(c);
    else if (pair[c] && st.at(-1) === pair[c]) st.pop();
  }
  return st.reverse().map((c) => ({ "(": ")", "{": "}", "[": "]" })[c]).join("");
}

/**
 * テスト結果のエラーから直す。直せたら {html, fixes}、直せなければ null
 * 対応: カッコ不足 / 未定義の変数 / 存在しないid / null参照 / 部品不足(テンプレートから補充)
 */
export function repair(html, errors, buildInfo) {
  let code = js(html), body = html; const fixes = [];
  for (const e of errors) {
    let m;
    if (/SyntaxError|Unexpected end|missing \)|Unexpected token/.test(e)) {
      const add = missingBrackets(code);
      if (add) { code += "\n" + add.split("").map((c) => (c === ")" ? ")" : c)).join(""); fixes.push(`閉じカッコ「${add}」を補った`); }
    } else if ((m = e.match(/(\w+) is not defined/))) {
      const name = m[1];
      if (!new RegExp(`\\b(let|const|var|function)\\s+${name}\\b`).test(code)) { code = `let ${name} = 0;\n` + code; fixes.push(`未定義の変数 ${name} を宣言した`); }
    } else if ((m = e.match(/部品がありません: #([\w-]+)/))) {
      const id = m[1];
      if (!new RegExp(`id="${id}"`).test(body)) { body = body.replace("<script>", `<div id="${id}"></div>\n<script>`); fixes.push(`足りない部品 #${id} を追加した`); }
    } else if (/Cannot read properties of null|null is not an object/.test(e)) {
      const ids = [...code.matchAll(/getElementById\("([\w-]+)"\)/g)].map((x) => x[1]).filter((id) => !body.includes(`id="${id}"`));
      for (const id of new Set(ids)) { body = body.replace("<script>", `<div id="${id}"></div>\n<script>`); fixes.push(`存在しないid #${id} の部品を追加した`); }
    }
  }
  // それでも直らない時の最終手段: 動作確認済みの設計図から作り直す
  if (!fixes.length && buildInfo) {
    const fresh = build(buildInfo.name);
    if (fresh && fresh.html !== html) return { html: fresh.html, fixes: ["自力で原因を特定できず、動作確認済みの設計図から作り直した"] };
  }
  if (!fixes.length) return null;
  return { html: setJs(body, code), fixes };
}
