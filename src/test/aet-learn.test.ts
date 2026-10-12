import { describe, expect, it } from "vitest";
import { clusterItems, confidenceOf } from "@/lib/aet-learn";

describe("AET learning confidence", () => {
  it("3 of 5 sites agreeing gives 60%", () => {
    expect(confidenceOf(3, 9)).toEqual({ agree: 3, total: 5, confidence: 60 });
  });
  it("a story reported by only one site is not accepted", () => {
    const c = clusterItems([
      { title: "新作ゲームが発売決定", publisher: "A", link: "", category: "ゲーム" },
      { title: "全然違う天気の話題です", publisher: "B", link: "", category: "ゲーム" },
    ]);
    expect(c.every((x) => !x.accepted)).toBe(true);
  });
  it("the same story from two different sites is accepted", () => {
    const c = clusterItems([
      { title: "東京で大雨警報が発表", publisher: "A", link: "", category: "ニュース" },
      { title: "東京で大雨警報が発表される", publisher: "B", link: "", category: "ニュース" },
    ]);
    expect(c[0]!.accepted).toBe(true);
    expect(c[0]!.agree).toBe(2);
  });
});
