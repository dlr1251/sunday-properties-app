/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '../../i18n/config';
import { PublicVisitRegistrationForm } from './PublicVisitRegistrationForm';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('PublicVisitRegistrationForm', () => {
  it('shows Spanish validation errors when required fields are empty', async () => {
    render(
      <PublicVisitRegistrationForm
        propertyId="e12eac20-05d9-4235-9217-184d12e491b2"
        propertyTitle="Brisas del Estadio"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Enviar registro de visita|Submit visit registration/i }));
    expect(await screen.findByText(/nombres son obligatorios/i)).toBeTruthy();
    expect(screen.getByText(/apellidos son obligatorios/i)).toBeTruthy();
  });

  it('posts to the API and shows the success screen', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <PublicVisitRegistrationForm
        propertyId="e12eac20-05d9-4235-9217-184d12e491b2"
        propertyTitle="Brisas del Estadio"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nombres/i), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText(/Apellidos/i), { target: { value: 'Pérez' } });
    fireEvent.change(screen.getByLabelText(/Tipo de documento/i), {
      target: { value: 'cedula_ciudadania' },
    });
    fireEvent.change(screen.getByLabelText(/Número de documento/i), { target: { value: '1234567890' } });
    fireEvent.change(screen.getByLabelText(/Número de teléfono/i), { target: { value: '3006791123' } });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Fecha$/i), { target: { value: '2027-06-15' } });
    fireEvent.change(screen.getByLabelText(/^Hora$/i), { target: { value: '15:30' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar registro de visita|Submit visit registration/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe('/api/visit-registrations');
    expect(await screen.findByTestId('visit-registration-success')).toBeTruthy();
    expect(screen.getByText(/Recibimos tu registro de visita/i)).toBeTruthy();
  });
});
