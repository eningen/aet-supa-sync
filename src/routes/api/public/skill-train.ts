import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { validateSkills } from '@/lib/aet-skill-training';

export const Route = createFileRoute('/api/public/skill-train')({
  server: { handlers: { POST: async ({ request }) => {
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    const rows = validateSkills();
    if (!rows.length) return Response.json({ error: 'No validated skills' }, { status: 500 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('aet_skills').upsert(rows);
    return Response.json({ validated: rows.length, error: error?.message }, { status: error ? 500 : 200 });
  } } },
});