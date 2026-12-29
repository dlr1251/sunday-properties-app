import { BOGOTA_OFFSET, BOGOTA_TIME_ZONE } from './constants';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

export function bogotaNowParts(now = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOGOTA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${read('year')}-${read('month')}-${read('day')}`,
    time: `${read('hour')}:${read('minute')}`,
  };
}

/** Interpret a Colombia-local date+time as UTC ISO, independent of the browser zone. */
export function bogotaDateTimeToIso(date: string, time: string): string | null {
  const dateTrim = date.trim();
  const timeTrim = time.trim();
  if (!DATE_RE.test(dateTrim) || !TIME_RE.test(timeTrim)) return null;
  const iso = new Date(`${dateTrim}T${timeTrim}:00${BOGOTA_OFFSET}`);
  if (Number.isNaN(iso.getTime())) return null;
  return iso.toISOString();
}

export function isFutureBogotaDateTime(date: string, time: string, now = new Date()): boolean {
  const iso = bogotaDateTimeToIso(date, time);
  if (!iso) return false;
  return new Date(iso).getTime() > now.getTime();
}

export function formatBogotaDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: BOGOTA_TIME_ZONE,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date);
}
