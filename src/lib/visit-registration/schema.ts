import { z } from 'zod';

import {
  VISIT_DOCUMENT_TYPES,
  VISIT_SOURCE_OPTIONS,
  VISIT_TRI_STATE,
} from './constants';

const requiredText = (message: string, max: number) =>
  z
    .string({ error: message })
    .trim()
    .min(1, message)
    .max(max, `Máximo ${max} caracteres`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .or(z.literal(''))
    .transform((value) => (value ? value : undefined));

const optionalInt = z
  .union([z.string(), z.number(), z.undefined(), z.null()])
  .transform((value) => {
    if (value == null || value === '') return undefined;
    const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
    return Number.isFinite(n) ? n : Number.NaN;
  })
  .refine((value) => value === undefined || (Number.isInteger(value) && value >= 0 && value <= 30), {
    message: 'Ingresa un número entero válido',
  });

const optionalArea = z
  .union([z.string(), z.number(), z.undefined(), z.null()])
  .transform((value) => {
    if (value == null || value === '') return undefined;
    const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
    return Number.isFinite(n) ? n : Number.NaN;
  })
  .refine((value) => value === undefined || (value > 0 && value <= 10000), {
    message: 'Ingresa un área en m² válida',
  });

const optionalBaths = z
  .union([z.string(), z.number(), z.undefined(), z.null()])
  .transform((value) => {
    if (value == null || value === '') return undefined;
    const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
    return Number.isFinite(n) ? n : Number.NaN;
  })
  .refine((value) => value === undefined || (value >= 0 && value <= 30), {
    message: 'Ingresa un número de baños válido',
  });

const optionalTri = z
  .enum(VISIT_TRI_STATE)
  .optional()
  .or(z.literal(''))
  .transform((value) => (value ? value : undefined));

export const visitRegistrationFormSchema = z
  .object({
    firstNames: requiredText('Los nombres son obligatorios', 80),
    lastNames: requiredText('Los apellidos son obligatorios', 80),
    documentType: z.enum(VISIT_DOCUMENT_TYPES, {
      error: 'Selecciona un tipo de documento',
    }),
    documentNumber: requiredText('El número de documento es obligatorio', 32).regex(
      /^[A-Za-z0-9.\-]{4,32}$/,
      'El número de documento no es válido',
    ),
    phone: requiredText('El número de teléfono es obligatorio', 24).regex(
      /^\+?[0-9\s\-()]{7,24}$/,
      'El número de teléfono no es válido',
    ),
    email: z
      .string({ error: 'El correo electrónico es obligatorio' })
      .trim()
      .min(1, 'El correo electrónico es obligatorio')
      .email('El correo electrónico no es válido')
      .max(180, 'Máximo 180 caracteres'),
    sources: z.array(z.enum(VISIT_SOURCE_OPTIONS)).max(5).default([]),
    idealAreaM2: optionalArea,
    idealLocation: optionalText(180),
    idealBedrooms: optionalInt,
    idealBathrooms: optionalBaths,
    wantsParking: optionalTri,
    wantsStorage: optionalTri,
    idealDescription: optionalText(2000),
    website: z.string().optional(),
    turnstileToken: z.string().max(2048).optional(),
  });

export type VisitRegistrationFormInput = z.input<typeof visitRegistrationFormSchema>;
export type VisitRegistrationFormValues = z.output<typeof visitRegistrationFormSchema>;

export const visitRegistrationRequestSchema = visitRegistrationFormSchema.safeExtend({
  propertyId: z.string().uuid('La propiedad no es válida'),
});

export type VisitRegistrationRequest = z.output<typeof visitRegistrationRequestSchema>;

export type VisitRegistrationRow = {
  property_id: string;
  first_names: string;
  last_names: string;
  document_type: VisitRegistrationFormValues['documentType'];
  document_number: string;
  phone: string;
  email: string;
  desired_visit_at: string | null;
  sources: VisitRegistrationFormValues['sources'];
  ideal_area_m2: number | null;
  ideal_location: string | null;
  ideal_bedrooms: number | null;
  ideal_bathrooms: number | null;
  wants_parking: VisitRegistrationFormValues['wantsParking'] | null;
  wants_storage: VisitRegistrationFormValues['wantsStorage'] | null;
  ideal_description: string | null;
  locale: 'es';
};

export function visitRegistrationRowFromValues(
  values: VisitRegistrationFormValues,
  propertyId: string,
): VisitRegistrationRow {
  return {
    property_id: propertyId,
    first_names: values.firstNames,
    last_names: values.lastNames,
    document_type: values.documentType,
    document_number: values.documentNumber,
    phone: values.phone,
    email: values.email,
    desired_visit_at: null,
    sources: values.sources,
    ideal_area_m2: values.idealAreaM2 ?? null,
    ideal_location: values.idealLocation ?? null,
    ideal_bedrooms: values.idealBedrooms ?? null,
    ideal_bathrooms: values.idealBathrooms ?? null,
    wants_parking: values.wantsParking ?? null,
    wants_storage: values.wantsStorage ?? null,
    ideal_description: values.idealDescription ?? null,
    locale: 'es',
  };
}

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
