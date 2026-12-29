export const VISIT_DOCUMENT_TYPES = [
  'cedula_ciudadania',
  'cedula_extranjeria',
  'pasaporte',
] as const;

export const VISIT_SOURCE_OPTIONS = [
  'google',
  'finca_raiz',
  'chatgpt',
  'instagram',
  'otros',
] as const;

export const VISIT_TRI_STATE = ['yes', 'no', 'indifferent'] as const;

export const VISIT_NOTIFY_EMAIL = 'daniel@luquelaw.co';

export const BOGOTA_TIME_ZONE = 'America/Bogota';
/** Colombia does not observe DST. */
export const BOGOTA_OFFSET = '-05:00';

export type VisitDocumentType = (typeof VISIT_DOCUMENT_TYPES)[number];
export type VisitSourceOption = (typeof VISIT_SOURCE_OPTIONS)[number];
export type VisitTriState = (typeof VISIT_TRI_STATE)[number];
