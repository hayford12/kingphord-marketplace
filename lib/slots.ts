// Which times are free. Pure functions: the database layer loads the facts and calls these,
// both to draw the time picker and, with the professional's row locked, to accept a booking.
import { weekday } from './time';

export type Hours = ([number, number] | null)[];
export type Rules = {
  hours: Hours; paused: boolean; noticeHours: number; aheadDays: number; travelGap: number;
};
export type Person = { id: string; days: number[]; from: number; to: number };
/** Times are minutes since 1970, so a visit can be compared across midnight. */
export type Busy = { staffId: string; start: number; end: number; travels: boolean; off?: boolean };

export function shift(rules: Pick<Rules, 'hours'>, p: Person, day: number): [number, number] | null {
  const open = rules.hours[weekday(day)];
  if (!open || !p.days.includes(weekday(day))) return null;
  const a = Math.max(open[0], p.from), b = Math.min(open[1], p.to);
  return a < b ? [a, b] : null;
}

/** The gap applies when either visit involves travel. Time off needs no gap. */
export function clashes(busy: Busy[], staffId: string, start: number, end: number, travels: boolean, gap: number) {
  return busy.some(b => {
    if (b.staffId !== staffId) return false;
    const g = !b.off && (travels || b.travels) ? gap : 0;
    return start < b.end + g && b.start < end + g;
  });
}

export type Ask = { day: number; minutes: number; travels: boolean; now: number; desk?: boolean };

/** Free start times on a day, each with the people who could take it. */
export function freeTimes(rules: Rules, people: Person[], busy: Busy[], ask: Ask): Map<number, string[]> {
  const out = new Map<number, string[]>();
  const today = Math.floor(ask.now / 1440);
  if (ask.day < today) return out;
  // The salon's own desk can add someone who is already in the chair, and is not held to the notice period.
  if (!ask.desk && (rules.paused || ask.day > today + rules.aheadDays)) return out;
  const earliest = ask.desk ? ask.now - 15 : ask.now + rules.noticeHours * 60;
  const step = ask.desk ? 15 : 30;
  for (const p of people) {
    const w = shift(rules, p, ask.day);
    if (!w) continue;
    for (let t = Math.ceil(w[0] / step) * step; t + ask.minutes <= w[1]; t += step) {
      const start = ask.day * 1440 + t;
      if (start < earliest || clashes(busy, p.id, start, start + ask.minutes, ask.travels, rules.travelGap)) continue;
      out.set(t, [...(out.get(t) ?? []), p.id]);
    }
  }
  return new Map([...out].sort((a, b) => a[0] - b[0]));
}

export const canChange = (b: { status: string; start: number }, cancelHours: number, now: number) =>
  b.status === 'booked' && b.start - now >= cancelHours * 60;
