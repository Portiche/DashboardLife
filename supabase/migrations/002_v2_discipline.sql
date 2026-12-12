-- ============================================================================
-- Cockpit v2 — nouveaux champs (intention, victoire, gratitude, vision,
-- échéance projet, bilan hebdo enrichi).
-- À exécuter une fois dans Supabase > SQL Editor si votre base a été créée
-- avec l'ancien schema.sql. Idempotent : peut être relancé sans risque.
-- ============================================================================

alter table public.cockpit_settings
  add column if not exists vision text not null default '';

alter table public.daily_logs
  add column if not exists intention text not null default '',
  add column if not exists win text not null default '',
  add column if not exists gratitude text not null default '';

alter table public.projects
  add column if not exists deadline date;

alter table public.weekly_reviews
  add column if not exists wins text not null default '',
  add column if not exists lessons text not null default '',
  add column if not exists rating integer check (rating between 1 and 10);

-- Recharge le cache de schéma de l'API PostgREST
notify pgrst, 'reload schema';
