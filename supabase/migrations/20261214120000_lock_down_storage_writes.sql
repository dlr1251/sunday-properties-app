-- =============================================================================
-- Lock down Storage writes (update/delete) and admin RPCs
-- =============================================================================
-- Problem
-- -------
-- supabase/fix/final-storage-fix.sql created, in production:
--   storage_auth_update  ON storage.objects FOR UPDATE TO authenticated USING (true)
--   storage_auth_delete  ON storage.objects FOR DELETE TO authenticated USING (true)
-- so any registered user can overwrite or delete any object in any bucket
-- (listing photos, property-docs, profile-docs). Older FOR ALL policies on
-- storage.objects would keep that hole if we only dropped UPDATE/DELETE.
-- The Supabase security advisor also flags create_admin_user() and
-- handle_new_user() as SECURITY DEFINER functions that anon/authenticated
-- can call via /rest/v1/rpc.
--
-- Fix
-- ---
-- 1. Drop every UPDATE, DELETE, or ALL policy on storage.objects that
--    applies to anon, authenticated or PUBLIC (listed by the precheck).
-- 2. Recreate UPDATE/DELETE for authenticated as: the uploader
--    (storage.objects.owner uuid or owner_id text, set by Storage on
--    upload) OR a platform admin (profiles.role in admin, super_admin via
--    private.current_profile_role(), see 20261006000000).
--    Upload paths used by the app keep working: PropertyUploadWizard
--    (property-photos), usePropertyUpload (property-images, property-docs
--    with upsert) all act on objects the same user uploaded. Avatar,
--    profile-docs, attachments, evidence, verification-documents uploads
--    are INSERT (untouched) with unique timestamped paths.
--    service_role (scripts/upload-listing-photos.mjs) bypasses RLS.
-- 3. If dropping FOR ALL left authenticated with no INSERT policy, restore
--    the previous open INSERT so new uploads still work.
-- 4. REVOKE EXECUTE on create_admin_user / handle_new_user from
--    PUBLIC, anon, authenticated. handle_new_user keeps running as the
--    auth.users trigger: trigger firing does not check EXECUTE.
--
-- SELECT policies are not touched. INSERT is only recreated if none remains.
--
-- Version 20261214120000 sits after 20261214010000_free_visits.sql (already
-- on main). Apply by hand; merging this file does not change production.
--
-- How to apply
-- ------------
-- Do NOT apply from an agent. Run the PRECHECK in the SQL editor of project
-- prtyuwdkrrqhtwolcrav, confirm the policies it lists are the open ones,
-- then run this file. Then run the VERIFY query at the bottom.
--
-- PRECHECK (read-only):
--   SELECT policyname, cmd, roles, qual
--   FROM pg_policies
--   WHERE schemaname = 'storage' AND tablename = 'objects'
--   ORDER BY cmd, policyname;
--   SELECT n.nspname, p.proname
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE p.proname = 'current_profile_role';
--   -- expect private.current_profile_role from 20261006000000
-- =============================================================================

BEGIN;

-- 1. Drop open UPDATE/DELETE/ALL policies on storage.objects ---------------
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('UPDATE', 'DELETE', 'ALL')
      AND (roles && ARRAY['public', 'anon', 'authenticated']::name[])
  LOOP
    RAISE NOTICE 'dropping storage.objects policy %', p.policyname;
    EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
  END LOOP;
END
$$;

-- If a FOR ALL drop removed INSERT, restore the previous open INSERT.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('INSERT', 'ALL')
      AND (roles && ARRAY['public', 'anon', 'authenticated']::name[])
  ) THEN
    RAISE NOTICE 'restoring storage_auth_insert after dropping FOR ALL policies';
    CREATE POLICY "storage_auth_insert"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;
END
$$;

-- 2. Owner-or-admin UPDATE/DELETE --------------------------------------------
DROP POLICY IF EXISTS "storage_owner_or_admin_update" ON storage.objects;
CREATE POLICY "storage_owner_or_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    owner = (SELECT auth.uid())
    OR owner_id = (SELECT auth.uid())::text
    OR (SELECT private.current_profile_role()) IN ('admin', 'super_admin')
  )
  WITH CHECK (
    owner = (SELECT auth.uid())
    OR owner_id = (SELECT auth.uid())::text
    OR (SELECT private.current_profile_role()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "storage_owner_or_admin_delete" ON storage.objects;
CREATE POLICY "storage_owner_or_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    owner = (SELECT auth.uid())
    OR owner_id = (SELECT auth.uid())::text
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
--   WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd IN ('UPDATE','DELETE','ALL','INSERT');
--   SELECT p.oid::regprocedure,
--          has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
--          has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE n.nspname = 'public' AND p.proname IN ('create_admin_user','handle_new_user');
