import { signOut } from '@/app/actions';
import { Head, Row, Tabs, Tip, deskTabs } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById, services, staffOf } from '@/lib/salon';
import { DAYS } from '@/lib/time';
export default async function Setup({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const m = await needOwner(), b = (await businessById(m.businessId))!, [sv, st] = await Promise.all([services(b.id), staffOf(b.id)]), solo = b.kind === 'solo';
  const shut = [1, 2, 3, 4, 5, 6, 0].filter(i => !b.hours[i]).map(i => DAYS[i]!), names = new Intl.ListFormat('en-GB'), hidden = !sv.some(s => st.some(p => p.does.includes(s.id)));
  return <><Head title="Setup" sub={b.name} /><main className="page">{(await searchParams).note === 'saved' && <Tip>Saved. Clients see it now.</Tip>}
    {hidden && <Tip>Clients can’t find you yet. {solo ? 'Add your services first.' : !st.length ? 'Add your staff, then your services.' : 'Add a service and choose who does it.'}</Tip>}
    <Row href="/desk/setup/services" name="Services and prices" detail={`${sv.length} service${sv.length === 1 ? '' : 's'}`} />
    {solo ? <Row href="/desk/setup/where" name="Where you work" detail={{ client: 'You go to clients', place: 'Clients come to you', both: 'Home visits, and your own place' }[b.worksAt]} />
      : <Row href="/desk/setup/staff" name="Staff" detail={st.length ? names.format(st.map(p => p.name)) : 'Nobody yet'} />}
    <Row href="/desk/setup/hours" name={solo ? 'Working hours' : 'Opening hours'} detail={shut.length ? `Closed ${names.format(shut)}` : 'Open every day'} />
    <Row href="/desk/setup/rules" name="Booking rules" detail="How early, how late, and cancelling" />
    <Row href={`/s/${b.slug}`} name="Your page" detail="See what clients see" />
    <form action={signOut}><button className="btn quiet">Sign out</button></form>
  </main><Tabs items={deskTabs(m, b)} on="/desk/setup" /></>;
}
