import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { mark } from '@/app/desk/actions';
import { Head, KV, LABEL, span } from '@/app/ui';
import { needDesk } from '@/lib/auth';
import { bookingById, businessById } from '@/lib/salon';
import { showPhone } from '@/lib/phone';
import { cedis, clock, dayOf, isoDay, longDay, minOf } from '@/lib/time';
export default async function Visit({ params }: { params: Promise<{ id: string }> }) {
  const m = await needDesk(), k = await bookingById((await params).id);
  if (!k || k.businessId !== m.businessId || (m.role === 'staff' && k.staffId !== m.staffId)) notFound();
  const b = (await businessById(k.businessId))!, solo = b.kind === 'solo', now = new Date(), begun = k.startsAt <= now, day = dayOf(k.startsAt), first = k.clientName.split(' ')[0];
  return <><Head back={`/desk/${m.role === 'staff' || solo ? 'day' : 'calendar'}?day=${isoDay(day)}`} title={k.clientName} sub={`${k.travels ? 'Home visit, ' : ''}${longDay(day, dayOf(now))}, ${clock(minOf(k.startsAt))}`} />
    <main className="page">
      <KV rows={[['Service', k.serviceName], !solo && ['With', k.staffName], ['Time', span(k)], k.travels && ['Address', k.address], !!k.landmark && ['Landmark', k.landmark], ['Phone', k.clientPhone ? showPhone(k.clientPhone) : 'Not given'],
        k.status !== 'booked' && ['Status', LABEL[k.status]], [solo ? 'Pays you at the visit' : 'Pays at the salon', cedis(k.price), true]]} />
      {k.clientPhone && <a className="btn line" href={`tel:${k.clientPhone}`}>Call {first}</a>}
      {m.role === 'staff' ? <p className="small">The owner marks visits as done or missed.</p> : k.status !== 'cancelled' && !begun && <Link className="btn quiet" href={`/desk/visit/${k.id}/cancel`}>Cancel this booking</Link>}
      {m.role === 'owner' && k.status !== 'cancelled' && !begun && <p className="small">You can mark it as done or missed once it starts.</p>}
    </main>
    {m.role === 'owner' && begun && k.status !== 'cancelled' && <div className="bar">
      {k.status !== 'done' && <ActionForm bar={false} action={mark.bind(null, k.id, 'done')} submit="Mark as done" tone="dark" />}
      {k.status !== 'missed' && <ActionForm bar={false} action={mark.bind(null, k.id, 'missed')} submit={k.travels ? 'They weren’t there' : 'They didn’t come'} tone="line" />}</div>}</>;
}
