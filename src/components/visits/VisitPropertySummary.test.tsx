/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '../../i18n/config';
import { VisitPropertySummary } from './VisitPropertySummary';

vi.mock('@/components/maps/PropertyDetailMap', () => ({
  PropertyDetailMap: () => <div data-testid="visit-map">map</div>,
}));
vi.mock('maplibre-gl', () => ({ default: {} }));

afterEach(() => cleanup());

const BRISAS = {
  id: 'e12eac20-05d9-4235-9217-184d12e491b2',
  slug: 'brisas-del-estadio',
  title: 'Brisas del Estadio — Apartamento dúplex en venta',
  neighborhood: 'Estadio',
  city: 'Medellín',
  listing_type: 'sale' as const,
  price: 390_000_000,
  property_type: 'apartment',
  area: 45.54,
  bedrooms: 1,
  bathrooms: 2,
  parking: 1,
  admin_fee: 250_000,
  features: ['Gimnasio', 'Portería'],
  images: ['https://cdn.example/brisas.webp'],
  virtual_tour: 'https://tour.example/brisas',
  coordinates: { lat: 6.25, lng: -75.57 },
};

describe('VisitPropertySummary', () => {
  it('shows price, zone, amenities, sheet, and tour without address or owner', () => {
    const { container } = render(
      <MemoryRouter>
        <VisitPropertySummary
          property={{
            ...BRISAS,
            // leftover private fields must never render
            address: 'Calle 50 No. 12-34',
            owner_name: 'Juan Propietario',
          } as typeof BRISAS}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('visit-property-summary')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Brisas del Estadio/ })).toBeTruthy();
    expect(screen.getByText(/Estadio, Medellín/)).toBeTruthy();
    expect(screen.getByText(/Gimnasio/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /tour virtual/i })).toHaveAttribute(
      'href',
      'https://tour.example/brisas',
    );
    expect(screen.getByRole('link', { name: /Ver la propiedad|View the property/i })).toHaveAttribute(
      'href',
      '/properties/brisas-del-estadio',
    );
    expect(container.textContent).not.toMatch(/Calle 50/);
    expect(container.textContent).not.toMatch(/Juan Propietario/);
    expect(container.textContent).not.toMatch(/12-34/);
  });

  it('falls back to the listing page when there is no virtual tour', () => {
    render(
      <MemoryRouter>
        <VisitPropertySummary property={{ ...BRISAS, virtual_tour: null }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Ver la propiedad|View the property/i })).toHaveAttribute(
      'href',
      '/properties/brisas-del-estadio',
    );
  });
});
