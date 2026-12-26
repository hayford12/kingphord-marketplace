import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Face, Head, Row, Tip } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById, staffOf } from '@/lib/salon';
const NOTE: Record<string, string> = { added: 'Added. If you gave a phone number, we’re texting them how to sign in.', saved: 'Saved.', removed: 'Removed. They can no longer sign in.' };
export default async function StaffList({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const m = await needOwner(), b = (await businessById(m.businessId))!, n = NOTE[(await searchParams).note ?? ''];
  if (b.kind === 'solo') redirect('/desk/setup');
  return <><Head back="/desk/setup" title="Staff" sub={b.name} /><main className="page">{n && <Tip>{n}</Tip>}
    {(await staffOf(b.id)).map(p => <Row key={p.id} href={`/desk/setup/staff/${p.id}`} name={p.name} detail={p.job || `${p.does.length} services`} face={<Face src={p.photo} name={p.name} />} />)}
    <Link className="btn" href="/desk/setup/staff/new">Add a person</Link></main></>;
}
