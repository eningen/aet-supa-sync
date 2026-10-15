import { createFileRoute } from "@tanstack/react-router";
import { runAudit, saveAudit } from "@/lib/aet-audit";
import { brier, chooseGoal, generateProblems, updateExperience, withExperienceCheck, type Experience } from "@/lib/aet-train";
import { answer, answerFresh } from "../../../../public/aet-core.js";

const TRAIN_N = 28;
const AUDIT_N = 14;

export const Route = createFileRoute("/api/public/train")({
  server: {
    handlers: {
      // 10分ごと: ①新しい問題で訓練 → 経験を更新 → ②別の新しい問題で「経験を活かせているか」監査
      POST: async ({ request }) => {
        if (!request.headers.get("authorization")?.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: recent } = await supabaseAdmin.from("aet_train_runs").select("id").gte("started_at", new Date(Date.now() - 8 * 60_000).toISOString()).limit(1);
        if (recent?.length) return Response.json({ skipped: true });
        const { data: run, error: runErr } = await supabaseAdmin.from("aet_train_runs").insert({}).select("id").single();
        if (runErr || !run) return Response.json({ error: runErr?.message }, { status: 500 });

        // ① 経験から自分で目標(弱点)を決め、そこを重点的に訓練
        const { data: rows } = await supabaseAdmin.from("aet_experience").select("*");
        const old: Experience = Object.fromEntries((rows ?? []).map((r) => [r.type, { attempts: Number(r.attempts), correct: Number(r.correct) }]));
        const goal = chooseGoal(old);
        const seed = Date.now();
        const train = generateProblems(seed, TRAIN_N, goal.type ?? undefined);
        const tr = runAudit((q) => answerFresh(q).text, train);
        const results = tr.items.map((it, i) => ({ type: train[i]!.type, correct: it.status === "correct", prompt: it.prompt, reason: it.reason }));
        const exp = updateExperience(old, results);
        const now = new Date().toISOString();
        const { error: expErr } = await supabaseAdmin.from("aet_experience").upsert(Object.entries(exp).map(([type, v]) => ({
          type, attempts: v.attempts, correct: v.correct, updated_at: now,
          recent_failures: results.filter((x) => x.type === type && !x.correct).slice(0, 3).map((x) => ({ prompt: x.prompt.slice(0, 200), reason: x.reason.slice(0, 200) })),
        })), { onConflict: "type" });

        // ② 経験監査(訓練と別の問題・経験を渡して回答)
        const auditP = generateProblems(seed ^ 0x5bd1e995, AUDIT_N);
        const au = runAudit((q) => answer(q, [], [], { experience: exp }).text, auditP.map(withExperienceCheck));
        au.test_version = "experience-audit-v1";
        const pairs = au.items.map((it, i) => { const e = exp[auditP[i]!.type]; return { p: e ? e.correct / e.attempts : 0.5, y: /期待値.*と一致|結論が正解|テスト.*合格|全.*通過/.test(it.reason) || it.score >= 7 }; });
        au.reliability = { ...au.reliability, experience_applied: au.items.filter((i) => /経験の反映: あり/.test(i.reason)).length, calibration_brier: brier(pairs),
          note: "訓練とは別に新しく作った問題で採点。経験=種類ごとの正解率。経験は解き方そのものではなく、回答の信頼度表示と注意喚起に使われます。" };
        const saved = await saveAudit(supabaseAdmin, au);

        const correct = results.filter((x) => x.correct).length;
        await supabaseAdmin.from("aet_train_runs").update({
          finished_at: new Date().toISOString(), attempted: results.length, correct, audit_id: saved.id ?? null,
          note: [`目標: ${goal.reason}`, expErr?.message, saved.ok ? "" : `監査保存: ${saved.error}`].filter(Boolean).join(" / ") || null,
        }).eq("id", run.id);
        return Response.json({ goal, trained: results.length, correct, experience: exp, audit: { id: saved.id, saved: saved.ok, score: au.total_score, max: au.max_score, accuracy: au.accuracy, brier: au.reliability['calibration_brier'] } }, { status: expErr || !saved.id ? 500 : 200 });
      },
    },
  },
});
