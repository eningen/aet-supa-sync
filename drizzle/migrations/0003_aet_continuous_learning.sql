-- Chat AET continuous-learning layer.
-- Adds a central learning profile and experience index so training results
-- can be evaluated, reused, and used to choose the next weak area.

create table if not exists public.aet_learning_profile (
  id boolean primary key default true check (id),
  calculation_score numeric(5,2) not null default 0,
  coding_score numeric(5,2) not null default 0,
  code_reasoning_score numeric(5,2) not null default 0,
  language_score numeric(5,2) not null default 0,
  knowledge_score numeric(5,2) not null default 0,
  overall_score numeric(5,2) not null default 0,
  weakest_domain text not null default 'calculation',
  training_cycles bigint not null default 0,
  last_updated_at timestamptz not null default now()
);

insert into public.aet_learning_profile(id) values(true)
on conflict (id) do nothing;

create table if not exists public.aet_learning_experience_index (
  id uuid primary key default gen_random_uuid(),
  domain text not null,
  source_table text not null,
  source_id uuid not null,
  success boolean not null default false,
  score integer not null default 0 check (score between 0 and 100),
  diagnosis text,
  correction text,
  pattern text,
  used_count integer not null default 0,
  success_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(source_table, source_id)
);

create index if not exists idx_aet_learning_experience_index_domain_score
  on public.aet_learning_experience_index(domain, score desc, success desc);

create or replace function public.aet_refresh_learning_profile()
returns public.aet_learning_profile
language plpgsql
security definer
set search_path = public
as $$
declare
  c numeric := coalesce((select avg(score)::numeric from public.aet_calculation_training_runs where score is not null),0);
  cd numeric := coalesce((select avg(score)::numeric from public.aet_coding_training_runs where score is not null),0);
  cr numeric := coalesce((select avg(score)::numeric from public.aet_code_reasoning_training_runs where score is not null),0);
  l numeric := coalesce((select avg(score)::numeric from public.aet_language_understanding_runs where score is not null),0);
  k numeric := coalesce((select avg(confidence)::numeric from public.aet_knowledge where status='active'),0);
  o numeric;
  w text;
  cycles bigint;
begin
  o := round(((c+cd+cr+l+k)/5)::numeric,2);
  w := case least(c,cd,cr,l,k)
    when c then 'calculation'
    when cd then 'coding'
    when cr then 'code_reasoning'
    when l then 'language'
    else 'knowledge'
  end;
  cycles := (select count(*) from public.aet_calculation_training_runs)
          + (select count(*) from public.aet_coding_training_runs)
          + (select count(*) from public.aet_code_reasoning_training_runs)
          + (select count(*) from public.aet_language_understanding_runs);
  update public.aet_learning_profile
  set calculation_score=round(c,2), coding_score=round(cd,2),
      code_reasoning_score=round(cr,2), language_score=round(l,2),
      knowledge_score=round(k,2), overall_score=o, weakest_domain=w,
      training_cycles=cycles, last_updated_at=now()
  where id=true;
  return (select p from public.aet_learning_profile p where id=true);
end;
$$;

create or replace function public.aet_next_learning_domain()
returns text
language sql
security definer
set search_path = public
as $$
  select weakest_domain from public.aet_learning_profile where id=true;
$$;

create or replace view public.aet_learning_dashboard as
select p.*,
  coalesce((select count(*) from public.aet_learning_experience_index e where e.success),0) as verified_experiences,
  coalesce((select count(*) from public.aet_learning_experience_index e where not e.success),0) as failed_experiences,
  coalesce((select count(*) from public.aet_knowledge where status='active'),0) as verified_knowledge
from public.aet_learning_profile p
where p.id=true;
