-- =============================================================================
-- Public visit registrations (anonymous lead form)
-- =============================================================================
-- Do NOT apply this from an agent against production. Review, then run the
-- entire file in the SQL editor of project prtyuwdkrrqhtwolcrav
-- (https://supabase.com/dashboard/project/prtyuwdkrrqhtwolcrav/sql/new)
-- or `supabase db push` after that review.
--
-- What this does
-- --------------
-- New table public.visit_registrations for the shareable /properties/:key/visita
-- form. Logged-in calendar booking (public.visits / visit_requests) is unchanged.
--
-- Role           SELECT                         INSERT
-- anon           deny                           published listings only
-- authenticated  admin / super_admin            published listings only
-- service_role   all (bypasses RLS)
--
-- Anon has INSERT, never SELECT. INSERT ... RETURNING from the anon key will
-- fail; the public form posts to /api/visit-registrations which inserts
-- without returning the row, then emails daniel@luquelaw.co.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.visit_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  property_id uuid NOT NULL REFERENCES public.properties (id) ON DELETE RESTRICT,
  first_names text NOT NULL,
  last_names text NOT NULL,
  document_type text NOT NULL
    CHECK (document_type IN (
      'cedula_ciudadania',
      'cedula_extranjeria',
      'pasaporte'
    )),
  document_number text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  desired_visit_at timestamptz NOT NULL,
  sources text[] NOT NULL DEFAULT '{}'::text[],
  ideal_area_m2 numeric(8, 2),
  ideal_location text,
  ideal_bedrooms integer,
  ideal_bathrooms numeric(4, 1),
  wants_parking text
    CHECK (wants_parking IS NULL OR wants_parking IN ('yes', 'no', 'indifferent')),
  wants_storage text
    CHECK (wants_storage IS NULL OR wants_storage IN ('yes', 'no', 'indifferent')),
  ideal_description text,
  locale text NOT NULL DEFAULT 'es'
    CHECK (locale IN ('es', 'en'))
);

COMMENT ON TABLE public.visit_registrations IS
  'Anonymous visit-registration leads from /properties/:key/visita. Anon may INSERT only; never SELECT.';

CREATE INDEX IF NOT EXISTS visit_registrations_property_id_idx
  ON public.visit_registrations (property_id);

CREATE INDEX IF NOT EXISTS visit_registrations_created_at_idx
  ON public.visit_registrations (created_at DESC);

ALTER TABLE public.visit_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_registrations FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.visit_registrations FROM PUBLIC;
REVOKE ALL ON TABLE public.visit_registrations FROM anon;
REVOKE ALL ON TABLE public.visit_registrations FROM authenticated;

GRANT INSERT ON TABLE public.visit_registrations TO anon;
GRANT INSERT ON TABLE public.visit_registrations TO authenticated;
GRANT SELECT ON TABLE public.visit_registrations TO authenticated;
GRANT ALL ON TABLE public.visit_registrations TO service_role;

DROP POLICY IF EXISTS visit_registrations_anon_insert ON public.visit_registrations;
CREATE POLICY visit_registrations_anon_insert
  ON public.visit_registrations
  FOR INSERT
  TO anon
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.status = 'published'
    )
  );

DROP POLICY IF EXISTS visit_registrations_authenticated_insert ON public.visit_registrations;
CREATE POLICY visit_registrations_authenticated_insert
  ON public.visit_registrations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.status = 'published'
    )
  );

DROP POLICY IF EXISTS visit_registrations_admin_select ON public.visit_registrations;
CREATE POLICY visit_registrations_admin_select
  ON public.visit_registrations
  FOR SELECT
  TO authenticated
  USING (private.current_profile_role() IN ('admin', 'super_admin'));
