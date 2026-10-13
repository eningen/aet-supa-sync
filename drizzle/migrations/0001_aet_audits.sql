DROP POLICY IF EXISTS "public read runs" ON public.aet_learn_runs;
REVOKE SELECT ON public.aet_learn_runs FROM anon, authenticated;

CREATE TABLE public.aet_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  test_version text NOT NULL,
  status text NOT NULL DEFAULT 'running',
  total_score numeric NOT NULL DEFAULT 0,
  max_score numeric NOT NULL DEFAULT 0,
  accuracy numeric,
  category_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  grading_method text NOT NULL DEFAULT '',
  reliability jsonb NOT NULL DEFAULT '{}'::jsonb,
  gpt_reference jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text
);
CREATE TABLE public.aet_audit_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id uuid NOT NULL REFERENCES public.aet_audits(id) ON DELETE CASCADE,
  problem_id text NOT NULL,
  category text NOT NULL,
  prompt text NOT NULL,
  answer text NOT NULL DEFAULT '',
  expected text NOT NULL DEFAULT '',
  score numeric NOT NULL DEFAULT 0,
  max_score numeric NOT NULL DEFAULT 0,
  status text NOT NULL,
  reason text NOT NULL DEFAULT '',
  exec_result jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX aet_audit_items_audit_idx ON public.aet_audit_items(audit_id);
GRANT ALL ON public.aet_audits TO service_role;
GRANT ALL ON public.aet_audit_items TO service_role;
ALTER TABLE public.aet_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aet_audit_items ENABLE ROW LEVEL SECURITY;