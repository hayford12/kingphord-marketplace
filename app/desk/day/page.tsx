import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signOut } from '@/app/actions';
import { Card, DayStrip, DeskCard, Head, Tabs, Tip, deskTabs } from '@/app/ui';
import { needDesk } from '@/lib/auth';
import { sql } from '@/lib/db';
import { bookingsOn, businessById } from '@/lib/salon';
import { at, clock, dayOf, duration, longDay, minOf, parseDay } from '@/lib/time';
const NOTE: Record<string, string> = { done: 'Marked as done.', missed: 'Marked as missed.', cancelled: 'Cancelled. We’re texting the client.', added: 'Added to your day.' };
export default async function Day({ searchParams }: { searchParams: Promise<{ day?: string; note?: string }> }) {
  const m = await needDesk(), b = (await businessById(m.businessId))!, q = await searchParams, now = new Date(), today = dayOf(now), solo = b.kind === 'solo';
  if (m.role === 'owner' && !solo) redirect('/desk/calendar');
  const d = parseDay(q.day) ?? today, start = Math.min(d, today);
  const list = m.staffId ? await bookingsOn(b.id, d, m.staffId) : [];
  const off = m.staffId ? await sql<{ id: string; startsAt: Date; endsAt: Date; reason: string }[]>`select * from time_off where staff_id = ${m.staffId} and starts_at < ${at(d + 1, 0)} and ends_at > ${at(d, 0)}` : [];
  const h = minOf(now), hello = h < 720 ? 'morning' : h < 1020 ? 'afternoon' : 'evening';
  const cards = [...list.flatMap(k => [{ t: k.startsAt, c: <DeskCard key={k.id} k={k} showPlace={solo} /> },
    ...(k.travels && b.travelGap ? [{ t: k.endsAt, c: <Card key={k.id + 'g'} time={clock(minOf(k.endsAt))} under={duration(b.travelGap)} title="Time to travel" detail="Kept free after a home visit" badge="Not bookable" tone="off" /> }] : [])]),
    ...off.map(o => ({ t: o.startsAt, c: <Card key={o.id} time={clock(minOf(o.startsAt))} under={`until ${clock(minOf(o.endsAt))}`} title={o.reason || 'Time off'} badge="Blocked" tone="off" /> }))].sort((x, y) => +x.t - +y.t);
  return <><Head title={`Good ${hello}, ${m.name}`} sub={`${longDay(d, today)}, ${list.length} booking${list.length === 1 ? '' : 's'}`} />
    <main className="page">{q.note && NOTE[q.note] && <Tip>{NOTE[q.note]}</Tip>}
      <DayStrip days={Array.from({ length: Math.max(b.aheadDays, d - start) + 1 }, (_, i) => start + i)} on={d} href={x => `/desk/day?day=${x}`} />
      {cards.map(x => x.c)}{!cards.length && <p className="soft">Nothing booked this day.</p>}
      {solo ? <><Link className="btn" href={`/desk/walk-in?day=${q.day ?? ''}`}>Add a booking</Link><Link className="btn line" href="/desk/time-off">Time off</Link></> : <p className="small">You only see your own bookings.</p>}
      <form action={signOut}><button className="btn quiet">Sign out</button></form>
    </main><Tabs items={deskTabs(m, b)} on="/desk/day" /></>;
}
