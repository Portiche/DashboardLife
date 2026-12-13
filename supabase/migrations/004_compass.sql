-- ============================================================================
-- Cockpit v4 — le cap : mission datée, engagements chiffrés, lettre du futur,
-- point de départ et ligne de vie. Idempotent. À exécuter après 003.
-- ============================================================================

alter table public.cockpit_settings
  add column if not exists compass jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
