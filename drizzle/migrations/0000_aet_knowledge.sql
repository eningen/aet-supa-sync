CREATE TABLE public.aet_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text NOT NULL UNIQUE,
  category text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  terms text[] NOT NULL DEFAULT '{}',
  sources jsonb NOT NULL DEFAULT '[]',
  agree_count int NOT NULL DEFAULT 1,
  total_sources int NOT NULL DEFAULT 1,
  confidence int NOT NULL DEFAULT 0,
  accepted boolean NOT NULL DEFAULT false,
  feedback_score int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.aet_knowledge TO anon, authenticated;
GRANT ALL ON public.aet_knowledge TO service_role;
ALTER TABLE public.aet_knowledge ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read accepted knowledge" ON public.aet_knowledge FOR SELECT TO anon, authenticated USING (accepted = true);
CREATE INDEX aet_knowledge_updated_idx ON public.aet_knowledge (updated_at DESC);

CREATE TABLE public.aet_learn_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  items_seen int NOT NULL DEFAULT 0,
  accepted int NOT NULL DEFAULT 0,
  rejected int NOT NULL DEFAULT 0,
  note text
);
GRANT SELECT ON public.aet_learn_runs TO anon, authenticated;
GRANT ALL ON public.aet_learn_runs TO service_role;
ALTER TABLE public.aet_learn_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read runs" ON public.aet_learn_runs FOR SELECT TO anon, authenticated USING (true);

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;