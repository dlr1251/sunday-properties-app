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

function fillRequired() {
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
}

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
    expect(screen.queryByText(/fecha de la visita/i)).toBeNull();
  });

  it('keeps optional preference fields collapsed until the disclosure is opened', () => {
    render(
      <PublicVisitRegistrationForm
        propertyId="e12eac20-05d9-4235-9217-184d12e491b2"
        propertyTitle="Brisas del Estadio"
      />,
    );
    expect(screen.getByTestId('visit-optional-section')).not.toHaveAttribute('open');
    expect(screen.getByLabelText(/Área ideal/i)).not.toBeVisible();
    fireEvent.click(screen.getByText(/Cuéntanos qué buscas \(opcional\)|Tell us what you're looking for/i));
    expect(screen.getByTestId('visit-optional-section')).toHaveAttribute('open');
    expect(screen.getByLabelText(/Área ideal/i)).toBeVisible();
  });

  it('posts required fields without a visit date and shows the success screen', async () => {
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

    fillRequired();
    fireEvent.click(screen.getByRole('button', { name: /Enviar registro de visita|Submit visit registration/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe('/api/visit-registrations');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string) as Record<string, unknown>;
    expect(body.firstNames).toBe('Ana');
    expect(body.propertyId).toBe('e12eac20-05d9-4235-9217-184d12e491b2');
    expect(body).not.toHaveProperty('desiredDate');
    expect(body).not.toHaveProperty('desiredTime');
    expect(await screen.findByTestId('visit-registration-success')).toBeTruthy();
    expect(screen.getByText(/Recibimos tu registro de visita/i)).toBeTruthy();
  });

  it('still submits values entered in the optional section', async () => {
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

    fillRequired();
    fireEvent.click(screen.getByText(/Cuéntanos qué buscas \(opcional\)|Tell us what you're looking for/i));
    fireEvent.change(screen.getByLabelText(/Área ideal/i), { target: { value: '80' } });
    fireEvent.change(screen.getByLabelText(/Ubicación ideal/i), { target: { value: 'Laureles' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar registro de visita|Submit visit registration/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string) as Record<string, unknown>;
    expect(body.idealAreaM2).toBe(80);
    expect(body.idealLocation).toBe('Laureles');
  });
});
