import { getSupabasePublicConfig, logPublicSupabaseError } from '../publicSupabase';
import { SITE_ORIGIN } from '../siteOrigin';
import { propertyPath } from '../../utils/propertyPath';
import type { VisitRegistrationRow } from './schema';

export type PublishedListingForVisit = {
  id: string;
  slug: string | null;
  title: string | null;
  status: string | null;
};

function firstNonEmpty(values: Array<string | undefined>): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function listingPublicUrl(listing: Pick<PublishedListingForVisit, 'id' | 'slug'>): string {
  return `${SITE_ORIGIN}${propertyPath(listing)}`;
}

export async function fetchPublishedListingForVisit(
  propertyId: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<PublishedListingForVisit | null> {
  const config = getSupabasePublicConfig(env);
  const params = new URLSearchParams();
  params.set('select', 'id,slug,title,status');
  params.set('status', 'eq.published');
  params.set('limit', '1');
  params.set('id', `eq.${propertyId}`);

  const response = await fetch(`${config.url}/rest/v1/properties?${params.toString()}`, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    logPublicSupabaseError('visit-registration', new Error(`listing lookup failed ${response.status}`), {
      status: response.status,
      url: config.url,
    });
    return null;
  }

  const rows = (await response.json()) as PublishedListingForVisit[];
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const listing = rows[0];
  if (listing.status !== 'published') return null;
  return listing;
}

export async function insertVisitRegistrationRow(
  row: VisitRegistrationRow,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const config = getSupabasePublicConfig(env);
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.from('visit_registrations').insert(row);
  if (error) {
    logPublicSupabaseError('visit-registration', error, { url: config.url });
    const code = typeof error.code === 'string' ? error.code : '';
    if (code === '42501' || /row-level security/i.test(error.message || '')) {
      return { ok: false, error: 'forbidden' };
    }
    return { ok: false, error: 'insert_failed' };
  }
  return { ok: true };
}

export function resendFromAddress(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return firstNonEmpty([env.RESEND_FROM_EMAIL, 'Sunday Properties <noreply@sundayproperties.co>']);
}

export function notifyEmail(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return firstNonEmpty([env.VISIT_REGISTRATION_NOTIFY_EMAIL, 'daniel@luquelaw.co']);
}
