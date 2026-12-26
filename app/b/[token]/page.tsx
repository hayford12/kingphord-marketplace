import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClientTabs, Face, Head, KV, LABEL, Tip } from '@/app/ui';
import { bookingByToken, businessById, smsText } from '@/lib/salon';
import { showPhone } from '@/lib/phone';
import { canChange } from '@/lib/slots';
import { cedis, clock, dayOf, longDay, minOf, toMin } from '@/lib/time';

export const metadata = { title: 'Your booking', robots: { index: false } };
export default async function Booked({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string; note?: string }> }) {
  const k = await bookingByToken((await params).token), q = await searchParams;
  if (!k) notFound();
  const b = (await businessById(k.businessId))!, solo = b.kind === 'solo', d = dayOf(k.startsAt), now = new Date();
  const when = `${longDay(d, dayOf(now))}, ${clock(minOf(k.startsAt))}`, open = canChange({ status: k.status, start: toMin(k.startsAt) }, b.cancelHours, toMin(now));
  const facts = <KV rows={[[k.serviceName, k.staffName], ['Where', k.travels ? `Your place: ${k.address}` : solo ? `${b.address || b.area}` : `${b.name}, ${b.address || b.area}`], [`Pay at the ${solo ? 'visit' : 'salon'}`, cedis(k.price), true]]} />;
  if (q.new && k.status === 'booked') return <>
    <div className="success"><Face size="big" src={k.staffPhoto} name={k.staffName} /><h1>You’re booked</h1><p>{when}</p></div>
    <main className="page">{facts}<p className="f soft">The SMS we send you</p><p className="tip">{smsText('confirm', b, k, k.staffName)}</p></main>
    <div className="bar"><Link className="btn" href="/my-bookings">See my bookings</Link><Link className="btn quiet" href="/">Book another</Link></div></>;
  return <><Head back="/my-bookings" title={`${k.serviceName} with ${k.staffName}`} sub={when} />
    <main className="page">
      {q.note === 'moved' && k.status === 'booked' && <Tip>Moved. We’re sending you a new SMS, and {k.staffName} can see the change.</Tip>}
      {q.note === 'cancelled' && k.status === 'cancelled' && <Tip>Cancelled. We’re sending you an SMS to confirm.</Tip>}
      {facts}
      {k.status !== 'booked' ? <><p>This booking is <b>{LABEL[k.status].toLowerCase()}</b>.</p><Link className="btn line" href={`/s/${b.slug}`}>Book again</Link></>
        : open ? <><Link className="btn dark" href={`/b/${k.token}/move`}>Move</Link><Link className="btn line" href={`/b/${k.token}/cancel`}>Cancel booking</Link></>
          : <p className="soft">It’s too late to change this in the app, because it starts in under {b.cancelHours} hours.{b.phone && <> Call <a href={`tel:${b.phone}`}><u>{showPhone(b.phone)}</u></a>.</>}</p>}
    </main><ClientTabs on="/my-bookings" /></>;
}
