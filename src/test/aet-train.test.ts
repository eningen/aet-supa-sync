import { describe, expect, it } from "vitest";
import { generateProblems, updateExperience, withExperienceCheck } from "@/lib/aet-train";
import { runAudit } from "@/lib/aet-audit";
import { answer, answerFresh } from "../../public/aet-core.js";

describe("AET auto training", () => {
  it("each run makes different problems", () => {
    expect(generateProblems(1, 7).map((p) => p.prompt)).not.toEqual(generateProblems(2, 7).map((p) => p.prompt));
  });
  it("experience counts correct and wrong answers", () => {
    const e = updateExperience({}, [{ type: "arith", correct: true }, { type: "arith", correct: false }]);
    expect(e['arith']).toEqual({ attempts: 2, correct: 1 });
  });
  it("older results fade by 10% each run", () => {
    expect(updateExperience({ arith: { attempts: 10, correct: 10 } }, [])['arith']).toEqual({ attempts: 9, correct: 9 });
  });
  it("answers with experience show the training record, fresh answers do not", () => {
    const exp = { arith: { attempts: 10, correct: 9 } };
    expect(answer("(3+4)×2-1 を計算して", [], [], { experience: exp }).text).toMatch(/訓練実績/);
    expect(answerFresh("(3+4)×2-1 を計算して").text).not.toMatch(/訓練実績/);
  });
  it("a wrong answer cannot score full marks in the experience audit", () => {
    const [p] = generateProblems(5, 1);
    const r = runAudit(() => "## 答え\n答え: 999999\n### 📈 訓練実績", [withExperienceCheck(p!)]);
    expect(r.items[0]!.score).toBe(3);
  });
  it("the solver actually solves most generated problems", () => {
    const ps = generateProblems(42, 28);
    const r = runAudit((q) => answerFresh(q).text, ps);
    console.log(r.items.filter((i) => i.status !== "correct").map((i) => `${i.problem_id}: ${i.reason}`));
    expect(r.counts.correct).toBeGreaterThan(14);
  });
});

import { chooseGoal } from "@/lib/aet-train";
describe("AET self-chosen goal", () => {
  it("picks the weakest type as its goal", () => {
    const all = Object.fromEntries(["arith","linear","sequence","order","syllogism","code","debug"].map((t) => [t, { attempts: 10, correct: 10 }]));
    expect(chooseGoal({ ...all, debug: { attempts: 10, correct: 3 } }).type).toBe("debug");
  });
  it("has no goal when every type is 90% or better", () => {
    const all = Object.fromEntries(["arith","linear","sequence","order","syllogism","code","debug"].map((t) => [t, { attempts: 10, correct: 9 }]));
    expect(chooseGoal(all).type).toBeNull();
  });
  it("half of the training goes to the goal type", () => {
    expect(generateProblems(1, 28, "order").filter((p) => p.type === "order").length).toBeGreaterThanOrEqual(14);
  });
});
