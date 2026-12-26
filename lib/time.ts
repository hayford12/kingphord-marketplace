// Accra is on UTC all year. A day is a whole number of days since 1970-01-01 and
// a time of day is minutes past midnight, so no time zone library is needed.
export const MIN = 60_000;
export const toMin = (d: Date) => Math.floor(d.getTime() / MIN);
export const at = (day: number, min: number) => new Date((day * 1440 + min) * MIN);
export const dayOf = (d: Date) => Math.floor(toMin(d) / 1440);
export const minOf = (d: Date) => toMin(d) % 1440;
export const weekday = (day: number) => (day + 4) % 7; // 0 is Sunday
export const isoDay = (day: number) => at(day, 0).toISOString().slice(0, 10);
export function parseDay(s: string | undefined): number | null {
  if (!s || !/^\d{4}-\d\d-\d\d$/.test(s)) return null;
  const t = Date.parse(s + 'T00:00:00Z');
  return Number.isNaN(t) || isoDay(t / 86_400_000) !== s ? null : t / 86_400_000;
}
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const clock = (m: number) =>
  `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${m % 1440 < 720 ? 'am' : 'pm'}`;
export const fmtDay = (day: number, o: Intl.DateTimeFormatOptions) =>
  at(day, 0).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const shortDay = (day: number) => fmtDay(day, { weekday: 'short', day: 'numeric', month: 'short' });
export const longDay = (day: number, today: number) =>
  day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
export const duration = (m: number) =>
  [m >= 60 ? `${Math.floor(m / 60)} hr` : '', m % 60 ? `${m % 60} min` : ''].filter(Boolean).join(' ');
export const cedis = (n: number) => `GHS ${n.toLocaleString('en-GB')}`;
/** "9 am", "9:30 am" */
export const hour = (m: number) => clock(m).replace(':00', '');
