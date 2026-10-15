// 自動訓練: 毎回ちがう問題を作り、答えを客観的に採点して「種類ごとの正解率(経験)」を更新する
import { codeGrader, conclusion, numeric, type Grade, type Problem } from "@/lib/aet-audit";

export type TypedProblem = Problem & { type: string };
export type Experience = Record<string, { attempts: number; correct: number }>;

/** 再現できる乱数(シード付き) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
}
const int = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)]!;
const shuffle = <T,>(r: () => number, xs: T[]) => xs.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const NAMES = ["太郎", "花子", "健太", "美咲", "翔太", "陽菜"];
const FN = ["isPrime", "checkPrime", "primeTest", "isSosu"];
const P = (type: string, i: number, category: string, prompt: string, expected: string, grade: (a: string) => Grade): TypedProblem =>
  ({ id: `${type}-${i}`, type, category, prompt, expected, rubric: "自動生成問題・正解は計算で確定", max: 10, grade });

const GEN: ((r: () => number, i: number) => TypedProblem)[] = [
  (r, i) => { const a = int(r, 2, 30), b = int(r, 2, 30), c = int(r, 2, 9), d = int(r, 1, 20);
    return P("arith", i, "数学", `(${a}+${b})×${c}-${d} を計算して`, String((a + b) * c - d), numeric((a + b) * c - d)); },
  (r, i) => { const x = int(r, -9, 20), a = int(r, 2, 9), b = int(r, 1, 30);
    return P("linear", i, "数学", `${a}x+${b}=${a * x + b} を解いて`, `x = ${x}`, numeric(x)); },
  (r, i) => { const s = int(r, 1, 9), geo = r() < 0.5, d = int(r, 2, geo ? 3 : 9);
    const xs = Array.from({ length: 5 }, (_, k) => (geo ? s * d ** k : s + d * k));
    return P("sequence", i, "数学", `数列 ${xs.slice(0, 4).join(", ")} の次の数は?`, String(xs[4]), numeric(xs[4]!)); },
  (r, i) => { const ns = shuffle(r, NAMES).slice(0, int(r, 3, 4)); const fast = r() < 0.5;
    const facts = shuffle(r, ns.slice(0, -1).map((n, k) => `${n}は${ns[k + 1]}より速い。`));
    const ans = fast ? ns[0]! : ns.at(-1)!;
    return P("order", i, "論理推論", `${facts.join("")}一番${fast ? "速い" : "遅い"}のは誰?`, ans,
      conclusion(new RegExp(ans), ns.filter((n) => n !== ans).map((n) => new RegExp(n)))); },
  (r, i) => { const [A, B] = pick(r, [["犬", "動物"], ["バラ", "植物"], ["鉄", "金属"], ["鳩", "鳥"]]); const x = pick(r, ["ポチ", "アオ", "ミナ"]);
    return P("syllogism", i, "論理推論", `すべての${A}は${B}である。${x}は${A}である。${x}は${B}ですか?`, "はい", conclusion(/はい/, [/言えません|いいえ/])); },
  (r, i) => { const fn = pick(r, FN);
    return P("code", i, "プログラミング", `素数か判定する関数を書いて。関数名は ${fn}`, `${fn} が正しく判定する`,
      codeGrader(fn, [{ args: [2], out: true }, { args: [1], out: false }, { args: [int(r, 3, 9) * 2], out: false }, { args: [97], out: true }])); },
  (r, i) => { const xs = Array.from({ length: int(r, 2, 5) }, () => int(r, 1, 50));
    return P("debug", i, "デバッグ", "このコードのバグを直して\n```js\nfunction total(arr) {\n  let sum = 0;\n  for (let i = 0; i <= arr.length; i++) sum += arr[i];\n  return sum;\n}\n```",
      "total が正しい合計を返す", codeGrader("total", [{ args: [xs], out: xs.reduce((a, b) => a + b, 0) }, { args: [[]], out: 0 }])); },
];

export const TYPES = ["arith", "linear", "sequence", "order", "syllogism", "code", "debug"];

/** 種類をまんべんなく含む n 問を作る。focus を渡すと半分をその種類に集中させる */
export function generateProblems(seed: number, n: number, focus?: string): TypedProblem[] {
  const r = rng(seed);
  const fi = focus ? TYPES.indexOf(focus) : -1;
  return Array.from({ length: n }, (_, i) => {
    const g = fi >= 0 && i % 2 === 1 ? fi : i % GEN.length;
    return GEN[g]!(r, i);
  });
}

/** 自分で目標を決める: 一番正解率が低い種類(未経験は50%扱い)。全部90%以上なら目標なし */
export function chooseGoal(exp: Experience): { type: string | null; rate: number; reason: string } {
  let best: string | null = null, low = 2;
  for (const t of TYPES) {
    const e = exp[t];
    const rate = e && e.attempts > 0 ? e.correct / e.attempts : 0.5;
    if (rate < low) { low = rate; best = t; }
  }
  if (low >= 0.9) return { type: null, rate: low, reason: "全分野が90%以上のため、まんべんなく復習" };
  return { type: best, rate: low, reason: `正解率が一番低い「${best}」(${Math.round(low * 100)}%)を重点訓練` };
}

/** 経験の更新: 古い結果ほど薄める(直近の実力を重視) */
export function updateExperience(old: Experience, results: { type: string; correct: boolean }[], decay = 0.9): Experience {
  const out: Experience = {};
  for (const [k, v] of Object.entries(old)) out[k] = { attempts: v.attempts * decay, correct: v.correct * decay };
  for (const x of results) {
    const e = (out[x.type] ??= { attempts: 0, correct: 0 });
    e.attempts += 1; if (x.correct) e.correct += 1;
  }
  for (const v of Object.values(out)) { v.attempts = Math.round(v.attempts * 100) / 100; v.correct = Math.round(v.correct * 100) / 100; }
  return out;
}

/** 経験監査用: 答えの正しさ(7点)+経験が回答に反映されているか(3点) */
export function withExperienceCheck(p: TypedProblem): TypedProblem {
  return { ...p, rubric: "正解(7点)+訓練実績が回答に表示されている(3点)", grade: (a: string) => {
    const g = p.grade(a); const ok = g.status === "correct"; const used = /訓練実績/.test(a);
    return { score: (ok ? 7 : 0) + (used ? 3 : 0), status: ok && used ? "correct" : ok || used ? "partial" : "wrong",
      reason: `${g.reason} / 経験の反映: ${used ? "あり" : "なし"}`, ...(g.exec ? { exec: g.exec } : {}) };
  } };
}

/** 予測(経験の正解率)と実際の正誤のずれ。0に近いほど経験が正確 */
export function brier(pairs: { p: number; y: boolean }[]) {
  return pairs.length ? Math.round((pairs.reduce((a, x) => a + (x.p - (x.y ? 1 : 0)) ** 2, 0) / pairs.length) * 1000) / 1000 : null;
}
