import { useMemo } from 'react';
import { ExtendedUserProfile } from './types';

/**
 * Dev-only list of the seed accounts in the production database.
 * The page cannot read `profiles` as anon (lock_down_profile_pii), so the
 * accounts are listed here. Only emails and roles: the password lives in
 * VITE_SEED_PASSWORD in .env.local and never in the repo.
 */
const SEED_ACCOUNTS: Array<{ email: string; role: ExtendedUserProfile['role']; name: string }> = [
  { email: 'superadmin@sunday.com', role: 'super_admin', name: 'Super Admin' },
  { email: 'admin@sunday.com', role: 'admin', name: 'Admin 1' },
  { email: 'admin2@sunday.com', role: 'admin', name: 'Admin 2' },
  { email: 'lawyer1@sunday.com', role: 'lawyer', name: 'Lawyer 1' },
  { email: 'lawyer2@sunday.com', role: 'lawyer', name: 'Lawyer 2' },
  { email: 'lawyer3@sunday.com', role: 'lawyer', name: 'Lawyer 3' },
  { email: 'agent1@sunday.com', role: 'agent', name: 'Agent 1' },
  { email: 'agent2@sunday.com', role: 'agent', name: 'Agent 2' },
  { email: 'agent3@sunday.com', role: 'agent', name: 'Agent 3' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    email: `user${n}@sunday.com`,
    role: 'user' as ExtendedUserProfile['role'],
    name: `User ${n}`,
  })),
];

export const useTestingUsers = () => {
  const users = useMemo<ExtendedUserProfile[]>(
    () =>
      SEED_ACCOUNTS.map(
        (a) =>
          ({
            id: a.email,
            email: a.email,
            name: a.name,
            full_name: a.name,
            phone: null,
            role: a.role,
            verification_status: null,
            email_confirmed_at: null,
            created_at: '',
            updated_at: '',
            propertiesCount: 0,
            properties: [],
            negotiationsCount: 0,
            activeNegotiations: [],
          }) as unknown as ExtendedUserProfile,
      ),
    [],
  );

  const error = import.meta.env.VITE_SEED_PASSWORD
    ? null
    : 'Falta VITE_SEED_PASSWORD en .env.local (clave de las cuentas seed).';

  return { users, loadingUsers: false, error };
};
