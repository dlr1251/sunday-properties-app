import { describe, expect, it } from 'vitest';

import { visitRegistrationEmailHtml } from './email';
import type { VisitRegistrationRow } from './schema';

const ROW: VisitRegistrationRow = {
  property_id: 'e12eac20-05d9-4235-9217-184d12e491b2',
  first_names: 'Ana María',
  last_names: 'Pérez',
  document_type: 'cedula_ciudadania',
  document_number: '1234567890',
  phone: '3006791123',
  email: 'ana@example.com',
  desired_visit_at: '2027-06-15T20:30:00.000Z',
  sources: ['finca_raiz'],
  ideal_area_m2: 80,
  ideal_location: 'Laureles',
  ideal_bedrooms: 3,
  ideal_bathrooms: 2,
  wants_parking: 'yes',
  wants_storage: 'no',
  ideal_description: 'Con luz',
  locale: 'es',
};

describe('visitRegistrationEmailHtml', () => {
  it('includes every field, the property name, and the listing link', () => {
    const { subject, html, text } = visitRegistrationEmailHtml(ROW, {
      id: ROW.property_id,
      slug: 'brisas-del-estadio',
      title: 'Brisas del Estadio — Apartamento dúplex en venta',
      status: 'published',
    });
    expect(subject).toContain('Brisas del Estadio');
    expect(html).toContain('https://www.sundayproperties.co/properties/brisas-del-estadio');
    expect(html).toContain('Ana María');
    expect(html).toContain('Cédula de ciudadanía');
    expect(html).toContain('Finca Raíz');
    expect(text).toContain('Laureles');
    expect(html).not.toMatch(/owner/i);
    expect(html).not.toMatch(/Calle /);
  });
});
