import { BRAND_NAME } from '../../constants/brand';
import { formatBogotaDateTime } from './bogota';
import {
  VISIT_DOCUMENT_TYPES,
  VISIT_SOURCE_OPTIONS,
  VISIT_TRI_STATE,
} from './constants';
import { listingPublicUrl, notifyEmail, resendFromAddress, type PublishedListingForVisit } from './insert';
import type { VisitRegistrationRow } from './schema';

const DOCUMENT_LABELS: Record<(typeof VISIT_DOCUMENT_TYPES)[number], string> = {
  cedula_ciudadania: 'Cédula de ciudadanía',
  cedula_extranjeria: 'Cédula de extranjería',
  pasaporte: 'Pasaporte',
};

const SOURCE_LABELS: Record<(typeof VISIT_SOURCE_OPTIONS)[number], string> = {
  google: 'Google',
  finca_raiz: 'Finca Raíz',
  chatgpt: 'ChatGPT',
  instagram: 'Instagram',
  otros: 'Otros',
};

const TRI_LABELS: Record<(typeof VISIT_TRI_STATE)[number], string> = {
  yes: 'Sí',
  no: 'No',
  indifferent: 'Indiferente',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rowLine(label: string, value: string | number | null | undefined): string {
  if (value == null || value === '') return '';
  return `<tr><th align="left" style="padding:6px 12px 6px 0;color:#5b6478;font-weight:600;vertical-align:top;">${escapeHtml(label)}</th><td style="padding:6px 0;">${escapeHtml(String(value))}</td></tr>`;
}

export function visitRegistrationEmailHtml(
  row: VisitRegistrationRow,
  listing: PublishedListingForVisit,
): { subject: string; html: string; text: string } {
  const propertyName = (listing.title || '').trim() || 'Propiedad publicada';
  const propertyUrl = listingPublicUrl(listing);
  const sources = row.sources.map((source) => SOURCE_LABELS[source] || source).join(', ');
  const subject = `Registro de visita: ${propertyName}`;

  const rows = [
    rowLine('Propiedad', propertyName),
    rowLine('Enlace', propertyUrl),
    rowLine('Nombres', row.first_names),
    rowLine('Apellidos', row.last_names),
    rowLine('Tipo de documento', DOCUMENT_LABELS[row.document_type]),
    rowLine('Número de documento', row.document_number),
    rowLine('Teléfono', row.phone),
    rowLine('Correo', row.email),
    row.desired_visit_at
      ? rowLine('Fecha y hora deseada (Colombia)', formatBogotaDateTime(row.desired_visit_at))
      : '',
    rowLine('¿Dónde vio la propiedad?', sources || '—'),
    rowLine('Área ideal (m²)', row.ideal_area_m2),
    rowLine('Ubicación ideal', row.ideal_location),
    rowLine('Habitaciones', row.ideal_bedrooms),
    rowLine('Baños', row.ideal_bathrooms),
    rowLine('Parqueadero', row.wants_parking ? TRI_LABELS[row.wants_parking] : null),
    rowLine('Cuarto útil', row.wants_storage ? TRI_LABELS[row.wants_storage] : null),
    rowLine('Inmueble ideal', row.ideal_description),
  ]
    .filter(Boolean)
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1a2441;">
      <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#d9940b;margin:0 0 8px;">${escapeHtml(BRAND_NAME)}</p>
      <h1 style="font-size:22px;margin:0 0 16px;">Nuevo registro de visita</h1>
      <p style="margin:0 0 16px;">Alguien completó el formulario público de visita.</p>
      <table style="border-collapse:collapse;width:100%;font-size:15px;">${rows}</table>
      <p style="margin:24px 0 0;"><a href="${escapeHtml(propertyUrl)}" style="color:#164a7b;">Ver la propiedad</a></p>
    </div>
  `;

  const textLines = [
    `Nuevo registro de visita — ${BRAND_NAME}`,
    `Propiedad: ${propertyName}`,
    `Enlace: ${propertyUrl}`,
    `Nombres: ${row.first_names}`,
    `Apellidos: ${row.last_names}`,
    `Tipo de documento: ${DOCUMENT_LABELS[row.document_type]}`,
    `Número de documento: ${row.document_number}`,
    `Teléfono: ${row.phone}`,
    `Correo: ${row.email}`,
    ...(row.desired_visit_at
      ? [`Fecha y hora deseada (Colombia): ${formatBogotaDateTime(row.desired_visit_at)}`]
      : []),
    `¿Dónde vio la propiedad?: ${sources || '—'}`,
    `Área ideal (m²): ${row.ideal_area_m2 ?? '—'}`,
    `Ubicación ideal: ${row.ideal_location ?? '—'}`,
    `Habitaciones: ${row.ideal_bedrooms ?? '—'}`,
    `Baños: ${row.ideal_bathrooms ?? '—'}`,
    `Parqueadero: ${row.wants_parking ? TRI_LABELS[row.wants_parking] : '—'}`,
    `Cuarto útil: ${row.wants_storage ? TRI_LABELS[row.wants_storage] : '—'}`,
    `Inmueble ideal: ${row.ideal_description ?? '—'}`,
  ];

  return { subject, html, text: textLines.join('\n') };
}

export async function sendVisitRegistrationEmail(
  row: VisitRegistrationRow,
  listing: PublishedListingForVisit,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: 'email_not_configured' };

  const { subject, html, text } = visitRegistrationEmailHtml(row, listing);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromAddress(env),
        to: [notifyEmail(env)],
        subject,
        html,
        text,
      }),
    });
    if (!response.ok) return { ok: false, error: `email_http_${response.status}` };
    return { ok: true };
  } catch {
    return { ok: false, error: 'email_failed' };
  }
}
