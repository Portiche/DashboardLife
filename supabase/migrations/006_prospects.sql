-- ============================================================================
-- Cockpit v6 — mini-CRM « Prospects » + bilan hebdo business (euros encaissés,
-- contacts envoyés, rendez-vous obtenus). Idempotent. À exécuter après 005.
-- ============================================================================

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
  history jsonb not null default '[]'::jsonb, -- [{ "date": "YYYY-MM-DD", "status": "contacte" }, …]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_prospects_user_created on public.prospects (user_id, created_at desc);
create index if not exists idx_prospects_user_followup on public.prospects (user_id, next_followup);

-- RLS : chaque utilisateur ne voit que ses prospects
alter table public.prospects enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'prospects' and policyname = 'Solo access prospects'
  ) then
    create policy "Solo access prospects"
      on public.prospects for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- Realtime
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'prospects'
  ) then
    alter publication supabase_realtime add table public.prospects;
  end if;
end $$;

-- Bilan hebdo : chiffres business (null = non saisi / calculé depuis les prospects)
alter table public.weekly_reviews
  add column if not exists cash_in numeric check (cash_in >= 0),
  add column if not exists contacts_sent integer check (contacts_sent >= 0),
  add column if not exists meetings_booked integer check (meetings_booked >= 0);

notify pgrst, 'reload schema';
