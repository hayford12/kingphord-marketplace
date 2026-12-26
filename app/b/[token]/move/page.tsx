import { notFound, redirect } from 'next/navigation';
import { move } from '@/app/actions';
import { ActionForm } from '@/app/client';
import { DayStrip, Head, TimeGrid } from '@/app/ui';
import { bookingByToken, businessById, busyFor, person, rulesOf, staffOf } from '@/lib/salon';
import { canChange, freeTimes } from '@/lib/slots';
import { clock, dayOf, isoDay, minOf, parseDay, shortDay, toMin } from '@/lib/time';
export const metadata = { title: 'Move your booking', robots: { index: false } };
export default async function Move({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ day?: string; t?: string }> }) {
  const k = await bookingByToken((await params).token), q = await searchParams, now = new Date();
  if (!k) notFound();
  const b = (await businessById(k.businessId))!, home = `/b/${k.token}`;
  if (!canChange({ status: k.status, start: toMin(k.startsAt) }, b.cancelHours, toMin(now))) redirect(home);
  const p = (await staffOf(b.id)).find(x => x.id === k.staffId), today = dayOf(now), days = Array.from({ length: b.aheadDays + 1 }, (_, i) => today + i);
  const ppl = p ? [person(p)] : [], busy = await busyFor(ppl.map(x => x.id), today, today + b.aheadDays, undefined, k.id);
  const at = (day: number, all?: boolean) => { const m = freeTimes(rulesOf(b), ppl, all ? [] : busy, { day, minutes: k.minutes, travels: k.travels, now: toMin(now) }); if (day === dayOf(k.startsAt)) m.delete(minOf(k.startsAt)); return m; };
  const free = new Map(days.map(d => [d, at(d)])), want = parseDay(q.day);
  const day = want !== null && free.get(want)?.size ? want : free.get(dayOf(k.startsAt))?.size ? dayOf(k.startsAt) : days.find(d => free.get(d)!.size) ?? null;
  const t = day !== null && day === want && q.t && free.get(day)!.has(Number(q.t)) ? Number(q.t) : null;
  const url = (d: string, x?: number) => `${home}/move?day=${d}${x === undefined ? '' : `&t=${x}`}`;
  const body = <><DayStrip days={days} on={day} none={d => !free.get(d)!.size} href={d => url(d)} />
    {day === null ? <p>There are no other free times{b.paused ? ' because new bookings are paused' : ''}. Please call {b.kind === 'solo' ? k.staffName : 'the salon'}.</p> : <TimeGrid all={[...at(day, true).keys()]} free={new Set(free.get(day)!.keys())} on={t} href={x => url(isoDay(day), x)} />}</>;
  return <><Head back={home} title="Move your booking" sub={`${k.serviceName} with ${k.staffName}, now ${shortDay(dayOf(k.startsAt))}, ${clock(minOf(k.startsAt))}`} />
    {t !== null ? <ActionForm action={move.bind(null, k.token, isoDay(day!), t)} submit={`Move to ${shortDay(day!)}, ${clock(t)}`}>{body}</ActionForm> : <main className="page">{body}</main>}</>;
}
