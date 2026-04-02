/**
 * IST is UTC+5:30. All date boundaries are computed in IST.
 */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Convert a Date to IST-equivalent Date object */
export function toIST(date: Date): Date {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

/** Get the IST start-of-day (00:00 IST) as a UTC Date for a given date */
export function getISTDayStart(date: Date): Date {
  const ist = toIST(date);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

/** Get the IST end-of-day (23:59:59.999 IST) as a UTC Date for a given date */
export function getISTDayEnd(date: Date): Date {
  const ist = toIST(date);
  ist.setUTCHours(23, 59, 59, 999);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

/** Get IST date string YYYY-MM-DD for a given UTC date */
export function getISTDateString(date: Date): string {
  const ist = toIST(date);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Compute duration in seconds between two dates */
export function computeDurationSeconds(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 1000);
}

/** Format seconds as HH:MM:SS */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
