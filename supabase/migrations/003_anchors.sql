-- ============================================================================
-- Cockpit v3 — repères personnels (règles, ce que je sais de moi, personnes).
-- Idempotent. À exécuter après 002 dans Supabase > SQL Editor.
-- ============================================================================

alter table public.cockpit_settings
  add column if not exists anchors jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
