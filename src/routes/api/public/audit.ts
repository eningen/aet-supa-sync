import { createFileRoute } from "@tanstack/react-router";
import { runAudit, saveAudit } from "@/lib/aet-audit";
import { answerFresh } from "../../../../public/aet-core.js";

export const Route = createFileRoute("/api/public/audit")({
  server: {
    handlers: {
      // 最新の監査結果(公開してよい採点データのみ)
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: audits, error } = await supabaseAdmin.from("aet_audits").select("*").order("created_at", { ascending: false }).limit(10);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        const latest = audits?.[0];
        const { data: items } = latest
          ? await supabaseAdmin.from("aet_audit_items").select("*").eq("audit_id", latest.id).order("created_at")
          : { data: [] };
        return Response.json({ audits, items });
      },
      // 監査を実行して保存(連打防止: 30秒に1回)
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: recent } = await supabaseAdmin.from("aet_audits").select("id").gte("created_at", new Date(Date.now() - 30_000).toISOString()).limit(1);
        if (recent?.length) return Response.json({ error: "30秒以内に監査が実行されています。少し待ってください。" }, { status: 429 });
        const result = runAudit((q) => answerFresh(q).text);
        const saved = await saveAudit(supabaseAdmin, result);
        return Response.json({ ...result, id: saved.id, saved: saved.ok, save_error: saved.error, completed: saved.ok && result.status === "completed" }, { status: saved.id ? 200 : 500 });
      },
    },
  },
});
