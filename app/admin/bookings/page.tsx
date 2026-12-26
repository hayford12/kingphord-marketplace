import Link from 'next/link';
import { AdminTabs, Card, Head } from '@/app/ui';
import { needAdmin } from '@/lib/auth';
import { isId, listBusinesses, upcoming } from '@/lib/salon';
import { at, clock, dayOf, minOf, shortDay } from '@/lib/time';
export default async function Bookings({ searchParams }: { searchParams: Promise<{ place?: string }> }) {
  await needAdmin();
  const { place } = await searchParams, on = isId(place) ? place : undefined, [all, list] = await Promise.all([listBusinesses(), upcoming(at(dayOf(new Date()), 0), on)]);
  return <><Head title="All bookings" sub="From today on" /><main className="page">
    <nav className="chips"><Link className="chip" href="/admin/bookings" aria-current={on ? undefined : 'true'}>All</Link>{all.map(b => <Link key={b.id} className="chip" href={`/admin/bookings?place=${b.id}`} aria-current={b.id === on ? 'true' : undefined}>{b.name}</Link>)}</nav>
    {list.map(k => <Card key={k.id} time={clock(minOf(k.startsAt))} under={shortDay(dayOf(k.startsAt))} title={k.clientName} detail={`${k.serviceName}, ${k.travels ? 'home visit' : k.staffName}`} badge={k.status === 'booked' ? k.businessName : `${k.businessName}, ${k.status}`} tone={k.status} />)}
    {!list.length && <p className="soft">No bookings yet.</p>}{list.length === 200 && <p className="small">Showing the first 200.</p>}</main><AdminTabs on="/admin/bookings" /></>;
}
