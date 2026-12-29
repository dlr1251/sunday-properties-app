import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './visit-registrations';

const fetchPublishedListingForVisit = vi.hoisted(() => vi.fn());
const insertVisitRegistrationRow = vi.hoisted(() => vi.fn());
const sendVisitRegistrationEmail = vi.hoisted(() => vi.fn());
const verifyTurnstileToken = vi.hoisted(() => vi.fn());
const isTurnstileRequired = vi.hoisted(() => vi.fn());

vi.mock('../src/lib/visit-registration/insert', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/visit-registration/insert')>();
  return {
    ...actual,
    fetchPublishedListingForVisit,
    insertVisitRegistrationRow,
  };
});

vi.mock('../src/lib/visit-registration/email', () => ({
  sendVisitRegistrationEmail,
}));

vi.mock('../src/lib/sunny/turnstile', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/sunny/turnstile')>();
  return {
    ...actual,
    verifyTurnstileToken,
    isTurnstileRequired,
  };
});

const PROPERTY_ID = 'e12eac20-05d9-4235-9217-184d12e491b2';

const VALID_BODY = {
  firstNames: 'Ana María',
  lastNames: 'Pérez Gómez',
  documentType: 'cedula_ciudadania',
  documentNumber: '1234567890',
  phone: '+57 300 679 1123',
  email: 'ana@example.com',
  desiredDate: '2027-06-15',
  desiredTime: '15:30',
  sources: ['finca_raiz'],
  propertyId: PROPERTY_ID,
};

function request(body: unknown = VALID_BODY) {
  return new Request('https://www.sundayproperties.co/api/visit-registrations', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/visit-registrations', () => {
  afterEach(() => {
    fetchPublishedListingForVisit.mockReset();
    insertVisitRegistrationRow.mockReset();
    sendVisitRegistrationEmail.mockReset();
    verifyTurnstileToken.mockReset();
    isTurnstileRequired.mockReset();
    vi.restoreAllMocks();
  });

  it('rejects an invalid body with Spanish field errors', async () => {
    isTurnstileRequired.mockReturnValue(false);
    const response = await POST(request({ ...VALID_BODY, email: 'nope', firstNames: '' }));
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.ok).toBe(false);
    expect(json.fields.email).toMatch(/correo/i);
    expect(insertVisitRegistrationRow).not.toHaveBeenCalled();
  });

  it('swallows honeypot submissions without inserting', async () => {
    isTurnstileRequired.mockReturnValue(false);
    const response = await POST(request({ ...VALID_BODY, website: 'https://spam.test' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(insertVisitRegistrationRow).not.toHaveBeenCalled();
    expect(sendVisitRegistrationEmail).not.toHaveBeenCalled();
  });

  it('inserts and emails a valid lead', async () => {
    isTurnstileRequired.mockReturnValue(false);
    fetchPublishedListingForVisit.mockResolvedValue({
      id: PROPERTY_ID,
      slug: 'brisas-del-estadio',
      title: 'Brisas del Estadio — Apartamento dúplex en venta',
      status: 'published',
    });
    insertVisitRegistrationRow.mockResolvedValue({ ok: true });
    sendVisitRegistrationEmail.mockResolvedValue({ ok: true });

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(insertVisitRegistrationRow).toHaveBeenCalledOnce();
    expect(sendVisitRegistrationEmail).toHaveBeenCalledOnce();
    const [row, listing] = sendVisitRegistrationEmail.mock.calls[0];
    expect(row.email).toBe('ana@example.com');
    expect(listing.slug).toBe('brisas-del-estadio');
  });

  it('still returns ok if email delivery fails after insert', async () => {
    isTurnstileRequired.mockReturnValue(false);
    fetchPublishedListingForVisit.mockResolvedValue({
      id: PROPERTY_ID,
      slug: 'brisas-del-estadio',
      title: 'Brisas del Estadio',
      status: 'published',
    });
    insertVisitRegistrationRow.mockResolvedValue({ ok: true });
    sendVisitRegistrationEmail.mockResolvedValue({ ok: false, error: 'email_not_configured' });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(JSON.stringify(spy.mock.calls)).not.toContain('ana@example.com');
  });
});
