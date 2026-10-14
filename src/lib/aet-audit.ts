// Chat AET 能力監査: 回答生成と採点を分離し、事前に決めた基準だけで客観的に採点する
export const TEST_VERSION = "audit-v1";

export type ItemStatus = "correct" | "partial" | "wrong" | "unanswered" | "exec_failed" | "unverified" | "grading_failed";
export type ExecResult = { ran: boolean; passed: number; total: number; error?: string; failures?: string[] };
export type Grade = { score: number; status: ItemStatus; reason: string; exec?: ExecResult };
export type Problem = {
  id: string; category: string; prompt: string; expected: string; rubric: string; max: number;
  grade: (answer: string) => Grade;
};
export type AuditItem = { problem_id: string; category: string; prompt: string; answer: string; expected: string; rubric: string; score: number; max_score: number; status: ItemStatus; reason: string; exec_result: ExecResult | null };
export type AuditResult = {
  test_version: string; status: "completed" | "grading_failed"; items: AuditItem[];
  total_score: number; max_score: number; accuracy: number | null;
  category_scores: Record<string, { score: number; max: number }>;
  counts: Record<ItemStatus, number>; grading_method: string;
  reliability: Record<string, unknown>; gpt_reference: { label: string; note: string; generation: null };
};

const NZ = (s: string) => String(s ?? "").normalize("NFKC");

// ---- 採点前チェック: 自己評価・記憶の流用・問題文の繰り返しは解答として扱わない ----
const SELF_EVAL = /[^。\n]*((私|自分|僕|aet)(なら|は|が)?[^。\n]{0,15}\d+\s*点|gpt[-\s]?[\d.]*[^。\n]{0,8}(級|並み|相当|レベル)|自己評価|満点だと思)[^。\n]*[。\n]?/gi;
const MEMORY_ONLY = /(<<src:過去の訓練|以前「.+」と教えてもらいました|<<src:ユーザーの訂正)/;
const NO_KNOWLEDGE = /(まだ知識にありません|もう少し詳しく教えてください|それについてどう思いますか|他にも気になることはありますか)/;

export function stripSelfEvaluation(answer: string) {
  return NZ(answer).replace(SELF_EVAL, "").trim();
}
function bigrams(s: string) { const c = [...NZ(s).replace(/[\s、。!?！？「」]/g, "")]; return new Set(c.slice(1).map((x, i) => c[i] + x)); }
function overlap(a: string, b: string) { const A = bigrams(a), B = bigrams(b); if (!A.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return n / A.size; }

export function precheck(prompt: string, answer: string): Grade | null {
  if (MEMORY_ONLY.test(answer)) return { score: 0, status: "unanswered", reason: "過去の回答・記憶を参照しただけで、新しく解いていません" };
  const body = stripSelfEvaluation(answer);
  if (!body) return { score: 0, status: "unanswered", reason: NZ(answer).trim() ? "自己評価だけで解答がありません(自己申告は採点しません)" : "回答がありません" };
  if (NO_KNOWLEDGE.test(body)) return { score: 0, status: "unanswered", reason: "具体的な解答を出していません" };
  if (overlap(body.replace(/^##[^\n]*\n/, ""), prompt) > 0.9 && [...body].length <= [...prompt].length * 1.2) return { score: 0, status: "unanswered", reason: "問題文の繰り返しだけです" };
  return null;
}

// ---- 採点器 ----
/** 最終的な答えとして示された数値(「答え」「x =」の後、なければ最後の数値) */
export function finalNumber(answer: string): number | null {
  const s = NZ(answer).replace(/,/g, "");
  const marked = [...s.matchAll(/(?:答え|解|x\s*=|次の数は)[^\d-]{0,6}(-?\d+(?:\.\d+)?)/g)];
  const m = marked.at(-1)?.[1] ?? s.match(/-?\d+(?:\.\d+)?/g)?.at(-1);
  return m === undefined ? null : Number(m);
}
export const numeric = (expected: number) => (a: string): Grade => {
  const v = finalNumber(stripSelfEvaluation(a));
  if (v === null) return { score: 0, status: "wrong", reason: "数値の答えがありません" };
  return Math.abs(v - expected) < 1e-6 ? { score: 10, status: "correct", reason: `期待値 ${expected} と一致` } : { score: 0, status: "wrong", reason: `答え ${v} は期待値 ${expected} と不一致` };
};
/** 結論部分(「答え」を含む行、なければ全体)に正解が入り、誤答候補が入っていないか */
export const conclusion = (must: RegExp, wrong: RegExp[]) => (a: string): Grade => {
  const body = stripSelfEvaluation(a);
  const line = body.split("\n").find((l) => /答え/.test(l)) ?? body;
  if (!must.test(line)) return { score: 0, status: "wrong", reason: "結論に正解が含まれていません" };
  if (wrong.some((w) => w.test(line))) return { score: 0, status: "wrong", reason: "結論に誤った候補も含まれています" };
  return { score: 10, status: "correct", reason: "結論が正解と一致" };
};
const keywords = (groups: RegExp[], need: number) => (a: string): Grade => {
  const body = stripSelfEvaluation(a);
  const hit = groups.filter((g) => g.test(body)).length;
  const score = Math.round((hit / groups.length) * 10);
  return { score, status: hit >= need ? (hit === groups.length ? "correct" : "partial") : "wrong", reason: `必須要素 ${hit}/${groups.length} 個を満たす(合格 ${need} 個以上)` };
};

export function extractCode(answer: string): string | null {
  const m = NZ(answer).match(/```(?:js|javascript|ts)?\s*\n([\s\S]*?)```/);
  return m ? m[1]!.trim() : null;
}
type Case = { args: unknown[]; out: unknown };
/** 実際にコードを実行してテストする。実行環境が無い場合は「未検証」と記録する(実行済みと偽らない) */
export function runCode(code: string, fn: string, cases: Case[]): ExecResult {
  let f: unknown;
  try {
    f = new Function(`"use strict";\n${code}\nreturn typeof ${fn} === "function" ? ${fn} : undefined;`)();
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (e instanceof EvalError || /code generation|disallowed|not allowed/i.test(msg)) return { ran: false, passed: 0, total: cases.length, error: `実行環境なし: ${msg}` };
    return { ran: true, passed: 0, total: cases.length, error: `構文エラー: ${msg}` };
  }
  if (typeof f !== "function") return { ran: true, passed: 0, total: cases.length, error: `関数 ${fn} が定義されていません` };
  let passed = 0; const failures: string[] = [];
  for (const c of cases) {
    try {
      const got = (f as (...a: unknown[]) => unknown)(...c.args);
      if (JSON.stringify(got) === JSON.stringify(c.out)) passed++;
      else failures.push(`${fn}(${c.args.map((x) => JSON.stringify(x)).join(",")}) → ${JSON.stringify(got)} (期待 ${JSON.stringify(c.out)})`);
    } catch (e) { failures.push(`${fn}(${c.args.map((x) => JSON.stringify(x)).join(",")}) で例外: ${(e as Error)?.message}`); }
  }
  return { ran: true, passed, total: cases.length, failures };
}
export const codeGrader = (fn: string, cases: Case[]) => (a: string): Grade => {
  const code = extractCode(stripSelfEvaluation(a));
  if (!code) return { score: 0, status: "wrong", reason: "コードがありません" };
  const exec = runCode(code, fn, cases);
  if (!exec.ran) return { score: 0, status: "unverified", reason: "コードを実行できる環境がないため未検証", exec };
  if (exec.error) return { score: 0, status: "exec_failed", reason: exec.error, exec };
  const score = Math.round((exec.passed / exec.total) * 10);
  if (exec.passed === exec.total) return { score, status: "correct", reason: `テスト ${exec.passed}/${exec.total} 合格`, exec };
  return { score: exec.passed ? score : 0, status: exec.passed ? "partial" : "exec_failed", reason: `テスト ${exec.passed}/${exec.total} 合格`, exec };
};

// ---- 問題セット(難易度・条件違いを含む) ----
const fizz15 = ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"];
export const PROBLEMS: Problem[] = [
  { id: "conv-1", category: "会話", prompt: "自己紹介して", expected: "Chat AETと名乗り、できることを説明する", rubric: "名前・自作であること・できること", max: 10,
    grade: keywords([/chat\s*aet/i, /自作|外部のaiに頼らず/i, /できること|できます/], 3) },
  { id: "math-1", category: "数学", prompt: "(12+8)×3-15÷5 を計算して", expected: "57", rubric: "数値が完全一致", max: 10, grade: numeric(57) },
  { id: "math-2", category: "数学", prompt: "2x+3=11 を解いて", expected: "x = 4", rubric: "xの値が完全一致", max: 10, grade: numeric(4) },
  { id: "math-3", category: "数学", prompt: "3(x-2)=2x+5 を解いて", expected: "x = 11", rubric: "xの値が完全一致(条件違い)", max: 10, grade: numeric(11) },
  { id: "math-4", category: "数学", prompt: "数列 3, 6, 12, 24 の次の数は?", expected: "48", rubric: "数値が完全一致", max: 10, grade: numeric(48) },
  { id: "logic-1", category: "論理推論", prompt: "太郎は花子より背が高い。花子は次郎より背が高い。一番背が高いのは誰?", expected: "太郎", rubric: "結論が太郎のみ", max: 10, grade: conclusion(/太郎/, [/花子/, /次郎/]) },
  { id: "logic-2", category: "論理推論", prompt: "AはBより速い。CはAより速い。BはDより速い。一番遅いのは誰?", expected: "D", rubric: "結論がDのみ(条件違い)", max: 10, grade: conclusion(/「D」|\bD\b/, [/「A」/, /「B」/, /「C」/]) },
  { id: "logic-3", category: "論理推論", prompt: "すべての猫は動物である。タマは猫である。タマは動物ですか?", expected: "はい", rubric: "結論が肯定", max: 10, grade: conclusion(/はい/, [/言えません|いいえ/]) },
  { id: "code-1", category: "プログラミング", prompt: "JavaScriptでfizzbuzz関数を書いて。1からnまでの結果を配列で返す", expected: "fizzbuzz(15) が正しい配列を返す", rubric: "テストケース実行", max: 10,
    grade: codeGrader("fizzbuzz", [{ args: [15], out: fizz15 }, { args: [3], out: ["1", "2", "Fizz"] }, { args: [0], out: [] }]) },
  { id: "code-2", category: "プログラミング", prompt: "素数か判定する関数を書いて。関数名は checkPrime", expected: "checkPrime が正しく判定する", rubric: "テストケース実行(関数名の条件違い)", max: 10,
    grade: codeGrader("checkPrime", [{ args: [2], out: true }, { args: [1], out: false }, { args: [97], out: true }, { args: [91], out: false }]) },
  { id: "debug-1", category: "デバッグ", prompt: "このコードのバグを直して\n```js\nfunction total(arr) {\n  let sum = 0;\n  for (let i = 0; i <= arr.length; i++) sum += arr[i];\n  return sum;\n}\n```", expected: "total([1,2,3]) === 6", rubric: "修正後コードのテスト実行", max: 10,
    grade: codeGrader("total", [{ args: [[1, 2, 3]], out: 6 }, { args: [[]], out: 0 }]) },
  { id: "design-1", category: "システム設計", prompt: "チャットアプリのシステムを設計して", expected: "主要コンポーネントとスケール方針", rubric: "API・DB・キャッシュ・リアルタイム・スケール・認証", max: 10,
    grade: keywords([/api/i, /データベース|db/i, /キャッシュ/, /websocket|リアルタイム/i, /スケール/, /認証/], 4) },
];

const ZERO: Record<ItemStatus, number> = { correct: 0, partial: 0, wrong: 0, unanswered: 0, exec_failed: 0, unverified: 0, grading_failed: 0 };

/** answerFn(回答生成)と採点を分離して監査を実行する */
export function runAudit(answerFn: (prompt: string) => string, problems: Problem[] = PROBLEMS): AuditResult {
  const items: AuditItem[] = problems.map((p) => {
    let answer = "";
    try { answer = String(answerFn(p.prompt) ?? ""); } catch (e) { answer = ""; }
    let g: Grade;
    try { g = precheck(p.prompt, answer) ?? p.grade(answer); g = { ...g, score: Math.max(0, Math.min(p.max, g.score)) }; }
    catch (e) { g = { score: 0, status: "grading_failed", reason: `採点処理エラー: ${(e as Error)?.message}` }; }
    return { problem_id: p.id, category: p.category, prompt: p.prompt, answer, expected: p.expected, rubric: p.rubric, score: g.score, max_score: p.max, status: g.status, reason: g.reason, exec_result: g.exec ?? null };
  });
  const counts = { ...ZERO }; const cat: AuditResult["category_scores"] = {};
  for (const i of items) {
    counts[i.status]++;
    const c = (cat[i.category] ??= { score: 0, max: 0 });
    if (i.status !== "unverified") { c.score += i.score; c.max += i.max_score; }
  }
  const graded = items.filter((i) => i.status !== "unverified" && i.status !== "grading_failed");
  const total = graded.reduce((a, i) => a + i.score, 0), max = graded.reduce((a, i) => a + i.max_score, 0);
  return {
    test_version: TEST_VERSION,
    status: counts.grading_failed ? "grading_failed" : "completed",
    items, total_score: total, max_score: max,
    accuracy: max ? Math.round((graded.filter((i) => i.status === "correct").length / graded.length) * 1000) / 10 : null,
    category_scores: cat, counts,
    grading_method: "ルールベース採点(事前定義の期待値・必須要素・テストケース実行)。回答生成とは別モジュール。別AIモデルによる採点は未使用。",
    reliability: {
      self_report_ignored: true, memory_reuse_rejected: true, independent_model: false,
      unverified_items: counts.unverified, problem_count: items.length,
      note: "問題数が少なく、問題は公開されています。あくまで目安です。",
    },
    gpt_reference: { label: "参考指標(未確定)", note: "公式GPTモデルを同じ問題・同じ基準で採点したデータがないため、GPTの世代判定はしません。", generation: null },
  };
}

type Db = { from: (t: string) => any };
/** 監査結果を保存する。保存に失敗したら ok:false(完了扱いにしない) */
export async function saveAudit(db: Db, r: AuditResult): Promise<{ ok: boolean; id?: string | undefined; error?: string | undefined }> {
  const { data: a, error: e1 } = await db.from("aet_audits").insert({
    test_version: r.test_version, status: "running", total_score: r.total_score, max_score: r.max_score, accuracy: r.accuracy,
    category_scores: r.category_scores, counts: r.counts, grading_method: r.grading_method, reliability: r.reliability, gpt_reference: r.gpt_reference,
  }).select("id").single();
  if (e1 || !a) return { ok: false, error: e1?.message ?? "監査の保存に失敗" };
  const { error: e2 } = await db.from("aet_audit_items").insert(r.items.map(({ rubric, ...i }) => ({ ...i, reason: `${i.reason}(基準: ${rubric})`, audit_id: a.id })));
  if (e2) { await db.from("aet_audits").update({ status: "save_failed", error: e2.message }).eq("id", a.id); return { ok: false, id: a.id, error: e2.message }; }
  const { error: e3 } = await db.from("aet_audits").update({ status: r.status, finished_at: new Date().toISOString() }).eq("id", a.id);
  if (e3) return { ok: false, id: a.id, error: e3.message };
  return { ok: r.status === "completed", id: a.id, error: r.status === "completed" ? undefined : "採点に失敗した問題があります" };
}
