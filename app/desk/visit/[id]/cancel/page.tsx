import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { mark } from '@/app/desk/actions';
import { needOwner } from '@/lib/auth';
import { bookingById } from '@/lib/salon';
import { clock, dayOf, minOf, shortDay } from '@/lib/time';
export default async function CancelVisit({ params }: { params: Promise<{ id: string }> }) {
  const m = await needOwner(), k = await bookingById((await params).id);
  if (!k || k.businessId !== m.businessId) notFound();
  return <main className="scrim"><div className="sheet"><h2>Cancel {k.clientName}’s booking?</h2><p className="soft">{k.serviceName}, {shortDay(dayOf(k.startsAt))}, {clock(minOf(k.startsAt))}. {k.clientPhone ? 'We text them that it’s cancelled.' : 'They gave no phone number, so we can’t text them.'}</p>
    <ActionForm bar={false} action={mark.bind(null, k.id, 'cancelled')} submit="Yes, cancel it" tone="danger" /><Link className="btn line" href={`/desk/visit/${k.id}`}>Keep it</Link></div></main>;
}
