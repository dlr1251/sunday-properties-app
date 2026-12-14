-- =============================================================================
-- One-off ops script: lock the seed accounts (@sunday.com)
-- =============================================================================
-- supabase/fix/seed-production-complete.sql created test users in production
-- with the password 'Test123456!', which is in this public repo and in the
-- README (admin@, admin2@, superadmin@ have admin roles).
--
-- This script does NOT delete users, profiles or properties. It:
--   1. bans every @sunday.com auth user (banned_until = 'infinity'), so
--      they cannot sign in or refresh a session;
--   2. replaces their password with a random bcrypt hash nobody knows;
--   3. revokes their existing refresh tokens / sessions.
--
-- Not a migration on purpose: it changes rows, not schema. Run it by hand
-- in the SQL editor of project prtyuwdkrrqhtwolcrav, after the PRECHECK.
-- To unban one account later:
--   UPDATE auth.users SET banned_until = NULL WHERE email = '...';
--   (and set a new password from the dashboard).
-- =============================================================================

-- PRECHECK (read-only): which accounts, their role, last sign-in, and how
-- many properties each one owns (listings stay published after the ban).
--   SELECT u.email, pr.role, u.last_sign_in_at, u.banned_until,
--          (SELECT count(*) FROM public.properties p WHERE p.owner_id = u.id) AS properties
--   FROM auth.users u
--   LEFT JOIN public.profiles pr ON pr.id = u.id
--   WHERE u.email ILIKE '%@sunday.com'
--   ORDER BY pr.role, u.email;

BEGIN;

UPDATE auth.users
SET banned_until       = 'infinity',
    encrypted_password = extensions.crypt(gen_random_uuid()::text || clock_timestamp()::text,
                                          extensions.gen_salt('bf')),
    updated_at         = now()
WHERE email ILIKE '%@sunday.com';

DELETE FROM auth.refresh_tokens
WHERE user_id::text IN (SELECT id::text FROM auth.users WHERE email ILIKE '%@sunday.com');

DELETE FROM auth.sessions
WHERE user_id::text IN (SELECT id::text FROM auth.users WHERE email ILIKE '%@sunday.com');

COMMIT;

-- VERIFY: every row should show banned_until = infinity.
--   SELECT email, banned_until FROM auth.users WHERE email ILIKE '%@sunday.com';
