import Link from 'next/link';
import { cookies } from 'next/headers';
import { ClientCard, ClientTabs, Head, placeName } from '@/app/ui';
import { bookingsOnDevice, listBusinesses } from '@/lib/salon';
import { showPhone } from '@/lib/phone';
import { canChange } from '@/lib/slots';
import { cedis, clock, dayOf, longDay, minOf, toMin } from '@/lib/time';
export const metadata = { title: 'My bookings' };
export default async function Mine() {
  const device = (await cookies()).get('kp_device')?.value, now = new Date();
  const all = device ? [...await bookingsOnDevice(device)] : [], up = all.filter(k => k.status === 'booked' && k.endsAt > now), old = all.filter(k => !up.includes(k)).reverse();
  const limit = new Map((await listBusinesses()).map(b => [b.id, b.cancelHours])), last = all.at(-1);
  const can = (k: typeof all[number]) => canChange({ status: k.status, start: toMin(k.startsAt) }, limit.get(k.businessId) ?? 4, toMin(now));
  const next = up.find(can), rest = up.filter(k => k !== next);
  return <><Head title="My bookings" sub={last ? `${last.clientName}, ${showPhone(last.clientPhone)}` : 'Visits you book on this phone'} />
    <main className="page">
      {next && <div className="box"><p className="small" style={{ color: 'var(--gold-text)' }}>{longDay(dayOf(next.startsAt), dayOf(now))}</p><h2 style={{ margin: 0 }}>{next.serviceName} with {next.staffName}</h2>
        <p className="soft">{clock(minOf(next.startsAt))}. {placeName(next)}. {cedis(next.price)}, pay at the {next.kind === 'solo' ? 'visit' : 'salon'}.</p>
        <Link className="btn dark" href={`/b/${next.token}/move`}>Move</Link><Link className="btn line" href={`/b/${next.token}/cancel`}>Cancel booking</Link></div>}
      {rest.length > 0 && <>{next && <h2>Also booked</h2>}{rest.map(k => <ClientCard key={k.id} k={k} badge={can(k) ? undefined : 'Starts soon'} />)}</>}
      {!up.length && <><p className="soft">You have no visits coming up. If you booked on another phone, open the link in your SMS.</p><Link className="btn" href="/">Find a salon</Link></>}
      {old.length > 0 && <><h2>Past and cancelled</h2>{old.map(k => <ClientCard key={k.id} k={k} badge={k.status === 'booked' ? 'Past' : undefined} />)}</>}
    </main><ClientTabs on="/my-bookings" /></>;
}
