import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { setPaused } from '@/app/desk/actions';
import { needAdmin } from '@/lib/auth';
import { businessById } from '@/lib/salon';
export default async function Pause({ params }: { params: Promise<{ id: string }> }) {
  await needAdmin();
  const b = await businessById((await params).id);
  if (!b) notFound();
  return <main className="scrim"><div className="sheet"><h2>Pause {b.name}?</h2><p className="soft">Clients won’t find it or book it until you resume. Bookings already made stay.</p>
    <ActionForm bar={false} action={setPaused.bind(null, b.id, true)} submit="Yes, pause it" tone="danger" /><Link className="btn line" href={`/admin/${b.id}`}>Keep it live</Link></div></main>;
}
