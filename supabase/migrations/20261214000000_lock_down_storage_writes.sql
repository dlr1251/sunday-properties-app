-- =============================================================================
-- Lock down Storage writes (update/delete) and admin RPCs
-- =============================================================================
-- Problem
-- -------
-- supabase/fix/final-storage-fix.sql created, in production:
--   storage_auth_update  ON storage.objects FOR UPDATE TO authenticated USING (true)
--   storage_auth_delete  ON storage.objects FOR DELETE TO authenticated USING (true)
-- so any registered user can overwrite or delete any object in any bucket
-- (listing photos, property-docs, profile-docs). The Supabase security
-- advisor also flags create_admin_user() and handle_new_user() as
-- SECURITY DEFINER functions that anon/authenticated can call via /rest/v1/rpc.
--
-- Fix
-- ---
-- 1. Drop every UPDATE/DELETE policy on storage.objects that applies to
--    anon, authenticated or PUBLIC (listed by the precheck below).
-- 2. Recreate UPDATE/DELETE for authenticated as: the uploader
--    (storage.objects.owner_id, set by Storage on upload) OR a platform
--    admin (profiles.role in admin, super_admin via
--    private.current_profile_role(), see 20261006000000).
--    Upload paths used by the app keep working: PropertyUploadWizard
--    (property-photos), usePropertyUpload (property-images, property-docs
--    with upsert) all act on objects the same user uploaded.
--    service_role (scripts/upload-listing-photos.mjs) bypasses RLS.
-- 3. REVOKE EXECUTE on create_admin_user / handle_new_user from
--    PUBLIC, anon, authenticated. handle_new_user keeps running as the
--    auth.users trigger: trigger firing does not check EXECUTE.
--
-- INSERT and SELECT policies are not touched here.
--
-- How to apply
-- ------------
-- Do NOT apply from an agent. Run the PRECHECK in the SQL editor of project
-- prtyuwdkrrqhtwolcrav, confirm the policies it lists are the open ones,
-- then run this file (or `supabase db push` after review). Then run the
-- VERIFY query at the bottom.
--
-- PRECHECK (read-only):
--   SELECT policyname, cmd, roles, qual
--   FROM pg_policies
--   WHERE schemaname = 'storage' AND tablename = 'objects'
--   ORDER BY cmd, policyname;
-- =============================================================================

BEGIN;

-- 1. Drop open UPDATE/DELETE policies on storage.objects --------------------
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('UPDATE', 'DELETE')
      AND (roles && ARRAY['public', 'anon', 'authenticated']::name[])
  LOOP
    RAISE NOTICE 'dropping storage.objects policy %', p.policyname;
    EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
  END LOOP;
END
$$;

-- 2. Owner-or-admin UPDATE/DELETE --------------------------------------------
CREATE POLICY "storage_owner_or_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())::text
    OR (SELECT private.current_profile_role()) IN ('admin', 'super_admin')
  )
  WITH CHECK (
    owner_id = (SELECT auth.uid())::text
    OR (SELECT private.current_profile_role()) IN ('admin', 'super_admin')
  );

CREATE POLICY "storage_owner_or_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())::text
    OR (SELECT private.current_profile_role()) IN ('admin', 'super_admin')
  );

-- 3. Admin RPCs no longer callable from the API ------------------------------
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('create_admin_user', 'handle_new_user')
  LOOP
    RAISE NOTICE 'revoking EXECUTE on %', f.sig;
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END
$$;

COMMIT;

-- VERIFY (read-only), expect only the two new policies for UPDATE/DELETE
-- and has_function_privilege = false for anon/authenticated:
--   SELECT policyname, cmd, roles FROM pg_policies
--   WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd IN ('UPDATE','DELETE');
--   SELECT p.oid::regprocedure,
--          has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
--          has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE n.nspname = 'public' AND p.proname IN ('create_admin_user','handle_new_user');
