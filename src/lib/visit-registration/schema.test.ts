import { describe, expect, it } from 'vitest';

import { bogotaNowParts } from './bogota';
import {
  visitRegistrationFormSchema,
  visitRegistrationRequestSchema,
  visitRegistrationRowFromValues,
} from './schema';

const VALID = {
  firstNames: 'Ana María',
  lastNames: 'Pérez Gómez',
  documentType: 'cedula_ciudadania' as const,
  documentNumber: '1234567890',
  phone: '+57 300 679 1123',
  email: 'ana@example.com',
  sources: ['finca_raiz', 'google'] as Array<'finca_raiz' | 'google'>,
  idealAreaM2: '80',
  idealLocation: 'Laureles',
  idealBedrooms: '3',
  idealBathrooms: '2',
  wantsParking: 'yes' as const,
  wantsStorage: 'indifferent' as const,
  idealDescription: 'Apartamento con luz',
};

describe('visitRegistrationFormSchema', () => {
  it('accepts a complete Colombian lead without a visit slot', () => {
    const parsed = visitRegistrationFormSchema.safeParse(VALID);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.firstNames).toBe('Ana María');
    expect(parsed.data.sources).toEqual(['finca_raiz', 'google']);
    expect(parsed.data.idealAreaM2).toBe(80);
    expect(parsed.data.wantsParking).toBe('yes');
    expect(parsed.data).not.toHaveProperty('desiredDate');
    expect(parsed.data).not.toHaveProperty('desiredTime');
  });

  it('requires names, document, phone, and email', () => {
    const parsed = visitRegistrationFormSchema.safeParse({
      ...VALID,
      firstNames: ' ',
      email: 'no-es-correo',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const paths = parsed.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain('firstNames');
    expect(paths).toContain('email');
    expect(paths).not.toContain('desiredDate');
  });

  it('treats empty optional fields as absent', () => {
    const parsed = visitRegistrationFormSchema.safeParse({
      ...VALID,
      sources: [],
      idealAreaM2: '',
      idealLocation: '',
      wantsParking: '',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.idealAreaM2).toBeUndefined();
    expect(parsed.data.idealLocation).toBeUndefined();
    expect(parsed.data.wantsParking).toBeUndefined();
  });

  it('strips a leftover desiredDate from the payload', () => {
    const parsed = visitRegistrationFormSchema.safeParse({
      ...VALID,
      desiredDate: '2027-06-15',
      desiredTime: '15:30',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).not.toHaveProperty('desiredDate');
    expect(parsed.data).not.toHaveProperty('desiredTime');
  });
});

describe('visitRegistrationRowFromValues', () => {
  it('stores desired_visit_at as null', () => {
    const parsed = visitRegistrationFormSchema.parse(VALID);
    const row = visitRegistrationRowFromValues(
      parsed,
      'e12eac20-05d9-4235-9217-184d12e491b2',
    );
    expect(row.desired_visit_at).toBeNull();
    expect(row.email).toBe('ana@example.com');
    expect(row.ideal_area_m2).toBe(80);
  });
});

describe('visitRegistrationRequestSchema', () => {
  it('requires a property uuid', () => {
    expect(
      visitRegistrationRequestSchema.safeParse({ ...VALID, propertyId: 'brisas-del-estadio' })
        .success,
    ).toBe(false);
    expect(
      visitRegistrationRequestSchema.safeParse({
        ...VALID,
        propertyId: 'e12eac20-05d9-4235-9217-184d12e491b2',
      }).success,
    ).toBe(true);
  });
});

describe('bogotaNowParts', () => {
  it('returns a YYYY-MM-DD date', () => {
    expect(bogotaNowParts().date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
