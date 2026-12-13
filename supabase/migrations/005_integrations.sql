-- ============================================================================
-- Cockpit v5 — connexions (Strava…). Idempotent. À exécuter après 004.
-- ============================================================================

alter table public.cockpit_settings
  add column if not exists integrations jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
