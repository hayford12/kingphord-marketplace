import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DayStrip, Face, Head, LABEL, Tabs, Tip, deskTabs } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { bookingsOn, busyFor, businessById, person, staffOf } from '@/lib/salon';
import { shift } from '@/lib/slots';
import { cedis, clock, dayOf, hour, isoDay, longDay, minOf, parseDay, weekday } from '@/lib/time';
const NOTE: Record<string, string> = { done: 'Marked as done.', missed: 'Marked as missed. Its time stays on the calendar.', cancelled: 'Cancelled. We’re texting the client.', added: 'Added to the calendar.' };
const PX = 54 / 60;
export default async function Calendar({ searchParams }: { searchParams: Promise<{ day?: string; note?: string }> }) {
  const m = await needOwner(), b = (await businessById(m.businessId))!, q = await searchParams, now = new Date(), today = dayOf(now);
  if (b.kind === 'solo') redirect('/desk/day');
  const d = parseDay(q.day) ?? today, first = Math.min(d, today - 1), list = [...await bookingsOn(b.id, d)], active = await staffOf(b.id);
  // someone who has left still shows on days they have visits
  const staff = [...active, ...[...new Map(list.filter(k => !active.some(p => p.id === k.staffId)).map(k => [k.staffId, { id: k.staffId, name: k.staffName, photo: k.staffPhoto, days: [] as number[], fromMin: 0, toMin: 1440 }])).values()]];
  const off = (await busyFor(staff.map(p => p.id), d, d)).filter(x => x.off), open = b.hours[weekday(d)];
  const a = Math.floor(Math.min(open?.[0] ?? 540, ...list.map(k => minOf(k.startsAt))) / 60) * 60, z = Math.ceil(Math.max(open?.[1] ?? 1080, ...list.map(k => minOf(k.startsAt) + k.minutes)) / 60) * 60;
  const box = (s: number, e: number) => ({ top: (Math.max(s, a) - a) * PX, height: Math.max(0, (Math.min(e, z) - Math.max(s, a)) * PX) });
  const Off = ({ s, e, t = '' }: { s: number; e: number; t?: string }) => Math.min(e, z) > Math.max(s, a) ? <span className="ev off" style={box(s, e)}>{t}</span> : null;
  return <><Head title="Calendar" sub={`${b.name}, ${longDay(d, today)}`} />
    <main className="page">{q.note && NOTE[q.note] && <Tip>{NOTE[q.note]}</Tip>}{b.paused && <Tip>Clients can’t book you right now, because the admin has paused this salon.</Tip>}
      <DayStrip days={Array.from({ length: Math.max(b.aheadDays, d - first) + 2 }, (_, i) => first + i)} on={d} href={x => `/desk/calendar?day=${x}`} />
      <div className="stats"><div className="box"><b>{list.length}</b><span className="small">booking{list.length === 1 ? '' : 's'}</span></div><div className="box"><b>{cedis(list.filter(k => k.status !== 'missed').reduce((n, k) => n + k.price, 0))}</b><span className="small">worth</span></div></div>
      {open && d >= today && <Link className="btn" href={`/desk/walk-in?day=${isoDay(d)}`}>Add a walk-in</Link>}
      {!staff.length ? <p>Add your staff in <Link href="/desk/setup/staff"><u>Setup</u></Link> to see them here.</p> : !open && !list.length ? <p className="soft">Closed this day.</p> :
        <div className="cal"><div className="in" style={{ '--n': staff.length } as React.CSSProperties}>
          <span className="who" />{staff.map(p => <span key={p.id} className="who"><Face size="tiny" src={p.photo} name={p.name} />{p.name}</span>)}
          <div className="col" style={{ height: (z - a) * PX }}>{Array.from({ length: (z - a) / 60 }, (_, i) => <i key={i} style={{ top: i * 54 + 2 }}>{hour(a + i * 60)}</i>)}</div>
          {staff.map(p => { const w = shift({ hours: b.hours }, person(p as never), d); return <div key={p.id} className="col">
            {w ? <><Off s={a} e={w[0]} /><Off s={w[1]} e={z} /></> : <Off s={a} e={z} />}
            {off.filter(o => o.staffId === p.id).map(o => <Off key={o.start} s={o.start - d * 1440} e={o.end - d * 1440} t="Time off" />)}
            {list.filter(k => k.staffId === p.id).map(k => <Link key={k.id} href={`/desk/visit/${k.id}`} className={`ev ${k.status}`} style={box(minOf(k.startsAt), minOf(k.startsAt) + k.minutes)} aria-label={`${k.clientName}, ${k.serviceName}, ${clock(minOf(k.startsAt))}, ${LABEL[k.status]}`}><b>{k.clientName}</b>{k.minutes > 30 && (k.status === 'booked' ? k.serviceName : LABEL[k.status])}</Link>)}
            {d === today && minOf(now) > a && minOf(now) < z && <span className="now" style={{ top: (minOf(now) - a) * PX }} />}
          </div>; })}
        </div></div>}
    </main><Tabs items={deskTabs(m, b)} on="/desk/calendar" /></>;
}
