import Link from 'next/link';
import { signOut } from '@/app/actions';
import { AdminTabs, Head, Row, Tip } from '@/app/ui';
import { needAdmin } from '@/lib/auth';
import { listBusinesses } from '@/lib/salon';
export default async function Places({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  await needAdmin();
  return <><Head title="Salons and professionals" sub="Everyone who takes bookings" /><main className="page">{(await searchParams).note === 'added' && <Tip>Added. We’re texting them how to sign in. Clients see them once they add their services.</Tip>}
    {(await listBusinesses()).map(b => <Row key={b.id} href={`/admin/${b.id}`} name={b.name} detail={`${b.kind === 'solo' ? 'Independent' : 'Salon'} in ${b.area}`} value={b.paused ? 'Paused' : b.fromPrice === null ? 'Setting up' : 'Live'} />)}
    <Link className="btn" href="/admin/new?kind=salon">Add a salon</Link><Link className="btn line" href="/admin/new?kind=solo">Add a professional</Link>
    <form action={signOut}><button className="btn quiet">Sign out</button></form></main><AdminTabs on="/admin" /></>;
}
