import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cancel } from '@/app/actions';
import { ActionForm } from '@/app/client';
import { bookingByToken } from '@/lib/salon';
export const metadata = { title: 'Cancel', robots: { index: false } };
export default async function Cancel({ params }: { params: Promise<{ token: string }> }) {
  const k = await bookingByToken((await params).token);
  if (!k) notFound();
  if (k.status !== 'booked') redirect(`/b/${k.token}`);
  return <main className="scrim"><div className="sheet"><h2>Cancel this booking?</h2><p className="soft">{k.serviceName} with {k.staffName}. Cancelling is free, and the time opens up for someone else.</p>
    <ActionForm bar={false} action={cancel.bind(null, k.token)} submit="Yes, cancel it" tone="danger" /><Link className="btn line" href={`/b/${k.token}`}>Keep it</Link></div></main>;
}
