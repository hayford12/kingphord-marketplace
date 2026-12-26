import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { blockTime } from '@/app/desk/actions';
import { DayStrip, Field, Head, Pick } from '@/app/ui';
import { needDesk } from '@/lib/auth';
import { businessById, person, staffOf } from '@/lib/salon';
import { shift } from '@/lib/slots';
import { clock, dayOf, isoDay, parseDay } from '@/lib/time';
export default async function Block({ searchParams }: { searchParams: Promise<{ staff?: string; day?: string }> }) {
  const m = await needDesk(), b = (await businessById(m.businessId))!, q = await searchParams, today = dayOf(new Date()), d = Math.max(today, parseDay(q.day) ?? today);
  const p = (await staffOf(b.id)).find(x => x.id === (m.role === 'owner' && q.staff ? q.staff : m.staffId));
  if (!p) notFound();
  const w = shift({ hours: b.hours }, person(p), d) ?? [540, 1080], tail = q.staff && m.role === 'owner' ? `&staff=${p.id}` : '';
  const t = Array.from({ length: 95 }, (_, i) => i * 15 + 15), opt = (l: number[]): [number, string][] => l.map(x => [x, x === 1440 ? 'Midnight' : clock(x)]);
  return <><Head back={`/desk/time-off${tail && `?staff=${p.id}`}`} title="Block time off" sub={p.name} />
    <ActionForm action={blockTime.bind(null, p.id, isoDay(d))} submit="Block this time"><p className="f">Day</p>
      <DayStrip days={Array.from({ length: 91 }, (_, i) => today + i)} on={d} href={x => `/desk/time-off/new?day=${x}${tail}`} />
      <div key={d} style={{ display: 'grid', gap: 12 }}><Pick label="From" name="from" value={w[0]} options={[[0, 'Start of day'], ...opt(t)]} /><Pick label="Until" name="to" value={w[1]} options={[...opt(t), [1440, 'End of day']]} /></div>
      <Field label="Reason, if you like" name="reason" maxLength={80} />
      <p className="small">{b.kind === 'solo' ? 'Only you see the reason. Bookings you already have stay.' : 'Only the salon sees the reason. Bookings already made stay. Ask the client to move, or cancel them from the calendar.'}</p>
    </ActionForm></>;
}
