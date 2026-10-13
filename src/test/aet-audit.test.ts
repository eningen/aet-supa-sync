import { beforeEach, describe, expect, it } from "vitest";
import { PROBLEMS, runAudit, saveAudit, codeGrader, precheck } from "@/lib/aet-audit";
import { answerFresh, answer, rate } from "../../public/aet-core.js";
import { restate } from "../../public/aet-solver.js";

const core = (q: string) => answerFresh(q).text;
beforeEach(() => localStorage.clear());

describe("能力監査", () => {
  it("1. 「この問題を解いて」で自己評価ではなく実際の答えを出す", () => {
    const a = core("この問題を解いて: 2x+3=11");
    expect(a).toMatch(/x = 4/);
    expect(a).not.toMatch(/\d+点/);
  });
  it("2. 条件を変えても具体的な答えを出す", () => {
    expect(core("5x-7=18 を解いて")).toMatch(/x = 5/);
    expect(core("CはAより遅い。AはBより遅い。一番速いのは?")).toMatch(/「B」/);
    expect(core("回文か判定する関数を書いて。関数名は pal")).toMatch(/function pal\(/);
  });
  it("3. 間違った解答は高得点にならない", () => {
    const r = runAudit(() => "## 答え\n**答えは 999 です。**\n```js\nfunction fizzbuzz(n){return []}\n```");
    expect(r.total_score).toBeLessThan(r.max_score * 0.2);
  });
  it("4. 自己評価だけの回答は正解にならない", () => {
    const r = runAudit(() => "私なら80点ですね。GPT-4級だと思います。");
    expect(r.total_score).toBe(0);
    expect(r.items.every((i) => i.status === "unanswered")).toBe(true);
  });
  it("5. 失敗するコードは成功と記録されない", () => {
    const g = codeGrader("f", [{ args: [1], out: 2 }])("```js\nfunction f(x){ throw new Error('x') }\n```");
    expect(g.status).toBe("exec_failed");
    expect(g.score).toBe(0);
  });
  it("6. 採点処理が失敗したら監査完了にならない", () => {
    const bad = { ...PROBLEMS[0]!, grade: () => { throw new Error("boom"); } };
    const r = runAudit(core, [bad]);
    expect(r.status).toBe("grading_failed");
  });
  it("7. 監査結果がデータベースに保存される(保存失敗時は完了扱いにしない)", async () => {
    const rows: { aet_audits: any[]; aet_audit_items: any[]; [k: string]: any[] } = { aet_audits: [], aet_audit_items: [] };
    const db = (failItems: boolean) => ({
      from: (t: string) => ({
        insert: (v: any) => {
          if (failItems && t === "aet_audit_items") return Promise.resolve({ error: { message: "fail" } });
          const arr = Array.isArray(v) ? v : [v]; arr.forEach((x) => rows[t]!.push({ id: "a1", ...x }));
          return Object.assign(Promise.resolve({ error: null }), { select: () => ({ single: () => Promise.resolve({ data: { id: "a1" }, error: null }) }) });
        },
        update: (v: any) => ({ eq: () => { Object.assign(rows[t]![0], v); return Promise.resolve({ error: null }); } }),
      }),
    });
    const r = runAudit(core);
    const ok = await saveAudit(db(false), r);
    expect(ok.ok).toBe(true);
    expect(rows.aet_audit_items!.length).toBe(PROBLEMS.length);
    expect(rows.aet_audits![0].status).toBe("completed");
    rows.aet_audits = []; rows.aet_audit_items = [];
    const bad = await saveAudit(db(true), r);
    expect(bad.ok).toBe(false);
    expect(rows.aet_audits![0].status).toBe("save_failed");
  });
  it("8. 過去の記憶を参照しただけでは解いたことにならない", () => {
    expect(precheck("q", "以前「答えは4」と教えてもらいましたね。")?.status).toBe("unanswered");
    expect(precheck("q", "答えは4\n\n<<src:過去の訓練(ユーザー評価済み)>>")?.status).toBe("unanswered");
  });
  it("自作コアの実際の監査結果(参考)", () => {
    const r = runAudit(core);
    console.log(r.items.map((i) => `${i.problem_id}: ${i.status} ${i.score}/${i.max_score} ${i.reason}`).join("\n"), `\n合計 ${r.total_score}/${r.max_score}`);
    expect(r.gpt_reference.generation).toBeNull();
  });
});

describe("訂正の学習と自己紹介", () => {
  it("関西弁の訂正をそのまま使わず、丁寧な文に直す", () => {
    const s = restate("ちゃうで、東京タワーはめっちゃ高くて333mやで！");
    expect(s).toContain("333m");
    expect(s).not.toMatch(/やで|めっちゃ|ちゃう/);
    expect(s.endsWith("です。")).toBe(true);
  });
  it("👎で教えた答えは要約された文で返す", () => {
    const q = "東京タワーの高さは?";
    rate(q, { text: "x", ids: [] }, false, "ちゃうで、東京タワーはめっちゃ高くて333mやで！");
    const a = answer(q).text;
    expect(a).toContain("333m");
    expect(a).not.toMatch(/やで|めっちゃ/);
  });
  it("「自己紹介して」で知識にありませんと答えない", () => {
    const a = answer("自己紹介して").text;
    expect(a).toMatch(/Chat AET/);
    expect(a).not.toMatch(/知識にありません/);
  });
});
