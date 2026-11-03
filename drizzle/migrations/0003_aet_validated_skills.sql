CREATE TABLE public.aet_skills (
 id text PRIMARY KEY,
 version integer NOT NULL DEFAULT 1,
 evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
 validated boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.aet_skills TO anon, authenticated;
GRANT ALL ON public.aet_skills TO service_role;
ALTER TABLE public.aet_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read validated skills" ON public.aet_skills FOR SELECT TO anon, authenticated USING (validated = true);