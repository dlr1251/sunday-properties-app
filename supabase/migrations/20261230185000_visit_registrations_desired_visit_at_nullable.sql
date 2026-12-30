-- =============================================================================
-- visit_registrations: desired_visit_at is optional
-- =============================================================================
-- Do NOT apply this from an agent against production. Review, then run the
-- entire file in the SQL editor of project prtyuwdkrrqhtwolcrav
-- (https://supabase.com/dashboard/project/prtyuwdkrrqhtwolcrav/sql/new)
-- or `supabase db push` after that review.
--
-- What this does
-- --------------
-- The public /properties/:key/visita form no longer collects a preferred
-- visit date/time. Existing rows keep their timestamps. New inserts store NULL.
-- =============================================================================

ALTER TABLE public.visit_registrations
  ALTER COLUMN desired_visit_at DROP NOT NULL;

COMMENT ON COLUMN public.visit_registrations.desired_visit_at IS
  'Optional preferred visit time. NULL for public form submissions after 2026-12-30.';
