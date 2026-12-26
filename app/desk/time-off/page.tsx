import Link from 'next/link';
import { ActionForm } from '@/app/client';
import { unblock } from '@/app/desk/actions';
import { Card, Head, Tabs, Tip, deskTabs } from '@/app/ui';
import { needDesk } from '@/lib/auth';
import { sql } from '@/lib/db';
import { businessById, staffOf } from '@/lib/salon';
import { clock, dayOf, minOf, shortDay, toMin } from '@/lib/time';
const NOTE: Record<string, string> = { blocked: 'Blocked. Clients no longer see those times.', removed: 'Removed. Clients can book that time again.' };
export default async function TimeOff({ searchParams }: { searchParams: Promise<{ staff?: string; note?: string }> }) {
  const m = await needDesk(), b = (await businessById(m.businessId))!, q = await searchParams;
  const p = (await staffOf(b.id)).find(x => x.id === (m.role === 'owner' && q.staff ? q.staff : m.staffId)), other = p && p.id !== m.staffId;
  const list = p ? await sql<{ id: string; startsAt: Date; endsAt: Date; reason: string }[]>`select * from time_off where staff_id = ${p.id} and ends_at > now() order by starts_at` : [];
  const back = other ? `/desk/setup/staff/${p.id}` : b.kind === 'solo' ? '/desk/day' : undefined;
  return <><Head back={back} title="Time off" sub={other ? p.name : 'Clients can’t book you at these times'} />
    <main className="page">{q.note && NOTE[q.note] && <Tip>{NOTE[q.note]}</Tip>}
      {list.map(o => { const all = toMin(o.endsAt) - toMin(o.startsAt) >= 1440; return <div key={o.id}><Card time={all ? 'All day' : clock(minOf(o.startsAt))} under={shortDay(dayOf(o.startsAt))} title={o.reason || 'Time off'} detail={all ? undefined : `Until ${clock(minOf(o.endsAt))}`} badge="Blocked" tone="off" />
        <ActionForm bar={false} action={unblock.bind(null, o.id)} submit="Remove" tone="quiet" /></div>; })}
      {!list.length && <p className="soft">Nothing blocked.</p>}
      {p && <Link className="btn" href={`/desk/time-off/new${other ? `?staff=${p.id}` : ''}`}>Block time off</Link>}
    </main><Tabs items={deskTabs(m, b)} on={m.role === 'staff' ? '/desk/time-off' : ''} /></>;
}
