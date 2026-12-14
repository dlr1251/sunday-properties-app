-- =============================================================================
-- Free visits (visit_price = 0)
-- =============================================================================
-- Daniel (2026-12-14): visits cost $0 for now and are booked through the
-- site. The app skips the Stripe step when VISIT_PAYMENT_AMOUNT is 0, but
-- the CHECK constraints (visit_price > 0) would reject the insert.
--
-- Allows 0, sets the listing default to 0 and moves current listings to 0.
-- Does not touch existing visit rows. To charge again, set a positive
-- visit_price and VISIT_PAYMENT_AMOUNT in src/services/stripe.ts.
--
-- Apply by hand in the SQL editor of prtyuwdkrrqhtwolcrav, then VERIFY.
-- =============================================================================

BEGIN;

ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_visit_price_check;
ALTER TABLE public.properties
  ADD CONSTRAINT properties_visit_price_check CHECK (visit_price >= 0);
ALTER TABLE public.properties ALTER COLUMN visit_price SET DEFAULT 0;

ALTER TABLE public.visits DROP CONSTRAINT IF EXISTS visits_visit_price_check;
ALTER TABLE public.visits
  ADD CONSTRAINT visits_visit_price_check CHECK (visit_price >= 0);

UPDATE public.properties SET visit_price = 0, updated_at = now() WHERE visit_price <> 0;

COMMIT;

-- VERIFY (read-only):
--   SELECT conrelid::regclass, pg_get_constraintdef(oid) FROM pg_constraint
--   WHERE conname IN ('properties_visit_price_check','visits_visit_price_check');
--   SELECT visit_price, count(*) FROM public.properties GROUP BY 1;
