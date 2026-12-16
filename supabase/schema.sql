-- ============================================================================
-- Life & Execution Cockpit — Schéma SQL Supabase (PostgreSQL + RLS + Realtime)
-- ============================================================================
-- Exécutez ce script dans Supabase > SQL Editor > New query.
-- Usage solo sécurisé : chaque table est isolée par `user_id` via Row Level Security.

create extension if not exists "pgcrypto";

-- 1. Paramètres globaux du cockpit (1 ligne par utilisateur)
create table if not exists public.cockpit_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  active_phase_id text not null default 'phase-1',
  phases jsonb not null default '[]'::jsonb,
  finance_initial_balance numeric not null default 0,
  finance_milestones jsonb not null default '[]'::jsonb,
  habits jsonb not null default '[]'::jsonb,
  timer_default_minutes integer not null default 45,
  vision text not null default '',
  anchors jsonb not null default '{}'::jsonb,
  compass jsonb not null default '{}'::jsonb,
  integrations jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Sas anti-impulsion (délai de refroidissement 48h)
create table if not exists public.impulse_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null,
  category text not null default 'Autre',
  amount numeric,
  created_at timestamptz not null default now(),
  unlock_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'validated', 'abandoned')),
  resolved_at timestamptz,
  note text not null default ''
);

-- 3. Mouvements financiers (entrées / sorties)
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric not null check (amount >= 0),
  category text not null default 'Autre',
  note text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Journal quotidien (Sommeil, Énergie, Habitudes, Règle 1-1-1, Radar Mental)
create table if not exists public.daily_logs (
  id text primary key, -- format: "<user_id>_YYYY-MM-DD" ou composite logique côté client
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  bedtime text not null default '',
  sleep_hours numeric,
  energy integer check (energy between 1 and 10),
  habits_completed jsonb not null default '{}'::jsonb,
  intention text not null default '',
  action_cash text not null default '',
  action_cash_done boolean not null default false,
  project_block text not null default '',
  project_block_done boolean not null default false,
  project_block_minutes integer not null default 0,
  deliverable text not null default '',
  deliverable_done boolean not null default false,
  mood integer check (mood between 1 and 10),
  clarity integer check (clarity between 1 and 10),
  stress integer check (stress between 1 and 10),
  q_acted_for_self boolean,
  q_contacted_loved_one boolean,
  q_aligned_with_plan boolean,
  win text not null default '',
  gratitude text not null default '',
  evening_note text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- 5. Projets (limite visuelle de 2 projets actifs en avant)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  progress integer not null default 0 check (progress between 0 and 100),
  next_step text not null default '',
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Bilan hebdomadaire (1 ajustement par semaine)
create table if not exists public.weekly_reviews (
  id text primary key, -- format: "<user_id>_YYYY-Www"
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  week_key text not null,
  adjustment text not null default '',
  wins text not null default '',
  lessons text not null default '',
  rating integer check (rating between 1 and 10),
  cash_in numeric check (cash_in >= 0),
  contacts_sent integer check (contacts_sent >= 0),
  meetings_booked integer check (meetings_booked >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, week_key)
);

-- 7. Prospects (mini-CRM du plan business)
create table if not exists public.prospects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  agency text not null,
  contact text not null default '',
  city text not null default '',
  channel text not null default 'reseau'
    check (channel in ('reseau', 'terrain', 'linkedin', 'email')),
  status text not null default 'a_contacter'
    check (status in ('a_contacter', 'contacte', 'relance', 'rdv', 'signe', 'perdu')),
  last_contact_date date,
  next_followup date,
  note text not null default '',
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index utiles
create index if not exists idx_finance_transactions_user_date on public.finance_transactions (user_id, date desc);
create index if not exists idx_daily_logs_user_date on public.daily_logs (user_id, date desc);
create index if not exists idx_impulse_decisions_user_created on public.impulse_decisions (user_id, created_at desc);
create index if not exists idx_prospects_user_created on public.prospects (user_id, created_at desc);
create index if not exists idx_prospects_user_followup on public.prospects (user_id, next_followup);

-- ============================================================================
-- Row Level Security (RLS) — Chaque utilisateur n'accède qu'à ses données
-- ============================================================================
alter table public.cockpit_settings enable row level security;
alter table public.impulse_decisions enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.daily_logs enable row level security;
alter table public.projects enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.prospects enable row level security;

create policy "Solo access cockpit_settings"
  on public.cockpit_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access impulse_decisions"
  on public.impulse_decisions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access finance_transactions"
  on public.finance_transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access daily_logs"
  on public.daily_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access projects"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access weekly_reviews"
  on public.weekly_reviews for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Solo access prospects"
  on public.prospects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- Activation du Temps Réel (Supabase Realtime)
-- ============================================================================
alter publication supabase_realtime add table public.cockpit_settings;
alter publication supabase_realtime add table public.impulse_decisions;
alter publication supabase_realtime add table public.finance_transactions;
alter publication supabase_realtime add table public.daily_logs;
alter publication supabase_realtime add table public.projects;
alter publication supabase_realtime add table public.weekly_reviews;
alter publication supabase_realtime add table public.prospects;
