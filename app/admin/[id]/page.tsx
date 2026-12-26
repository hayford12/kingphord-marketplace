import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { setPaused } from '@/app/desk/actions';
import { Head, KV, Tip } from '@/app/ui';
import { needAdmin } from '@/lib/auth';
import { showPhone } from '@/lib/phone';
import { dayOf, shortDay } from '@/lib/time';
import { businessById, services, staffOf } from '@/lib/salon';
export default async function Manage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string }> }) {
  await needAdmin();
  const b = await businessById((await params).id), n = (await searchParams).note;
  if (!b) notFound();
  const [sv, st] = await Promise.all([services(b.id), staffOf(b.id)]), what = b.kind === 'solo' ? 'professional' : 'salon', live = sv.some(s => st.some(p => p.does.includes(s.id)));
  return <><Head back="/admin" title={b.name} sub={`${b.kind === 'solo' ? 'Independent' : 'Salon'} in ${b.area}`} /><main className="page">
    {n === 'paused' && b.paused && <Tip>Paused. Clients can’t find or book it. Bookings already made stay.</Tip>}{n === 'resumed' && !b.paused && <Tip>Live again. Clients can book it now.</Tip>}
    <KV rows={[['Area', b.area], ['Phone', showPhone(b.phone)], b.kind === 'salon' && ['Staff', `${st.length} ${st.length === 1 ? 'person' : 'people'}`], ['Services', sv.length], b.kind === 'solo' && ['Checked', b.checkedAt ? shortDay(dayOf(b.checkedAt)) : 'Not yet'], ['Status', b.paused ? 'Paused' : live ? 'Live' : 'Setting up', true]]} />
    <Link className="btn dark" href={`/admin/bookings?place=${b.id}`}>See {b.kind === 'solo' ? 'their' : 'its'} bookings</Link><Link className="btn line" href={`/s/${b.slug}`}>See {b.kind === 'solo' ? 'their' : 'its'} page</Link>
    {b.paused ? <ActionForm bar={false} action={setPaused.bind(null, b.id, false)} submit={`Resume this ${what}`} /> : <Link className="btn line" href={`/admin/${b.id}/pause`}>Pause this {what}</Link>}
  </main></>;
}
