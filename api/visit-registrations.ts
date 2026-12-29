import { clientIpFromHeaders, isTurnstileRequired, verifyTurnstileToken } from '../src/lib/sunny/turnstile';
import { logPublicSupabaseError } from '../src/lib/publicSupabase';
import { sendVisitRegistrationEmail } from '../src/lib/visit-registration/email';
import {
  fetchPublishedListingForVisit,
  insertVisitRegistrationRow,
} from '../src/lib/visit-registration/insert';
import {
  fieldErrorsFromZod,
  visitRegistrationRequestSchema,
  visitRegistrationRowFromValues,
} from '../src/lib/visit-registration/schema';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export async function POST(
  request: Request,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<Response> {
  let raw: unknown = null;
  try {
    raw = await request.json();
  } catch {
    return jsonResponse(400, { ok: false, error: 'invalid_json' });
  }

  const parsed = visitRegistrationRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonResponse(400, {
      ok: false,
      error: 'invalid_body',
      fields: fieldErrorsFromZod(parsed.error),
    });
  }

  const values = parsed.data;
  if (values.website?.trim()) {
    return jsonResponse(200, { ok: true });
  }

  if (isTurnstileRequired(env)) {
    const ip = clientIpFromHeaders(request.headers);
    const ok = await verifyTurnstileToken(values.turnstileToken, ip, env);
    if (!ok) {
      return jsonResponse(403, {
        ok: false,
        error: 'turnstile_failed',
        fields: { turnstileToken: 'Confirma que no eres un robot para continuar.' },
      });
    }
  }

  const listing = await fetchPublishedListingForVisit(values.propertyId, env);
  if (!listing) {
    return jsonResponse(404, {
      ok: false,
      error: 'property_not_found',
      fields: { form: 'Esta propiedad no está disponible para registrar una visita.' },
    });
  }

  const row = visitRegistrationRowFromValues(values, listing.id);
  if (!row) {
    return jsonResponse(400, {
      ok: false,
      error: 'invalid_body',
      fields: { desiredDate: 'La fecha y hora de la visita no son válidas' },
    });
  }

  try {
    const inserted = await insertVisitRegistrationRow(row, env);
    if (inserted.ok === false) {
      const status = inserted.error === 'forbidden' ? 403 : 503;
      return jsonResponse(status, { ok: false, error: inserted.error });
    }
  } catch (error) {
    logPublicSupabaseError('visit-registration-api', error);
    return jsonResponse(503, { ok: false, error: 'insert_failed' });
  }

  const emailed = await sendVisitRegistrationEmail(row, listing, env);
  if (emailed.ok === false) {
    logPublicSupabaseError('visit-registration-email', new Error(emailed.error), {
      error: emailed.error,
    });
  }

  return jsonResponse(200, { ok: true });
}
