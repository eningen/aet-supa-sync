CREATE TABLE public.aet_experience (
  type text PRIMARY KEY,
  attempts numeric NOT NULL DEFAULT 0,
  correct numeric NOT NULL DEFAULT 0,
  recent_failures jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.aet_experience TO anon, authenticated;
GRANT ALL ON public.aet_experience TO service_role;
ALTER TABLE public.aet_experience ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read experience" ON public.aet_experience FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.aet_train_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  attempted integer NOT NULL DEFAULT 0,
  correct integer NOT NULL DEFAULT 0,
  audit_id uuid,
  note text
);
GRANT ALL ON public.aet_train_runs TO service_role;
ALTER TABLE public.aet_train_runs ENABLE ROW LEVEL SECURITY;