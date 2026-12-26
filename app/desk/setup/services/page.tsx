import Link from 'next/link';
import { Head, Row, Tip } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById, services, staffOf } from '@/lib/salon';
import { cedis, duration } from '@/lib/time';
const NOTE: Record<string, string> = { added: 'Added. Clients can book it now.', saved: 'Saved. Bookings already made keep their price.', removed: 'Removed. Bookings already made stay.' };
export default async function Services({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const m = await needOwner(), b = (await businessById(m.businessId))!, [sv, st] = await Promise.all([services(b.id), staffOf(b.id)]), n = NOTE[(await searchParams).note ?? ''];
  return <><Head back="/desk/setup" title="Services and prices" sub={b.name} /><main className="page">{n && <Tip>{n}</Tip>}
    {sv.map(s => <Row key={s.id} href={`/desk/setup/services/${s.id}`} name={s.name} value={cedis(s.price)} detail={`${duration(s.minutes)}${b.kind === 'solo' ? '' : `. ${st.filter(p => p.does.includes(s.id)).map(p => p.name).join(', ') || 'Nobody yet, so clients can’t see it'}`}`} />)}
    <Link className="btn" href="/desk/setup/services/new">Add a service</Link></main></>;
}
