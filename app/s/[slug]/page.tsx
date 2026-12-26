import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { businessBySlug, services, staffOf } from '@/lib/salon';
import { showPhone } from '@/lib/phone';
import { cedis, DAYS, duration, hour } from '@/lib/time';
import { ClientTabs, Head, KV, Photo, Row, Tip } from '@/app/ui';
type P = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => { const b = await businessBySlug((await params).slug); return { title: b?.name ?? 'Not found' }; };

export default async function Place({ params }: P) {
  const b = await businessBySlug((await params).slug);
  if (!b) notFound();
  const [all, staff] = await Promise.all([services(b.id), staffOf(b.id)]);
  const list = all.filter(s => staff.some(p => p.does.includes(s.id)));
  const solo = b.kind === 'solo', who = staff[0]?.name ?? b.name;
  const groups = solo ? [['Services', list] as const] : [...new Set(list.map(s => s.category))].map(c => [c, list.filter(s => s.category === c)] as const);
  return <>
    <Head back="/" title={b.name} sub={solo ? `Independent, ${b.area}` : b.address || b.area} />
    <Photo hero src={b.photo} name={b.name} />
    <main className="page">
      {b.paused ? <Tip>{b.name} isn’t taking new bookings right now.</Tip> : <p className="soft">{solo ? `${b.about} Pay in cash or Mobile Money at the visit.`.trim() : 'Pick a service to book. You pay at the salon.'}</p>}
      {groups.map(([c, l]) => <section key={c} style={{ display: 'grid', gap: 12 }}><h2>{c}</h2>{l.map(s =>
        <Row key={s.id} href={b.paused ? undefined : `/s/${b.slug}/book?service=${s.id}`} name={s.name} detail={[duration(s.minutes), s.note].filter(Boolean).join('. ')} value={cedis(s.price)} />)}</section>)}
      {!list.length && <p>No services yet. Please look again soon.</p>}
      {solo && <><h2>Where</h2><KV rows={[b.worksAt !== 'place' && ['At your place', `${b.travelAreas}. ${b.travelFee ? `Adds ${cedis(b.travelFee)}` : 'No travel fee'}`], b.worksAt !== 'client' && [`At ${who}’s place`, `${b.area}. You get the address once you book`]]} /></>}
      <h2>{solo ? 'Working hours' : 'Opening hours'}</h2>
      <KV rows={[1, 2, 3, 4, 5, 6, 0].map(i => { const h = b.hours[i]; return [DAYS[i]!, h ? `${hour(h[0])} to ${hour(h[1])}` : 'Closed']; })} />
      {b.phone && <p className="small">Call {solo ? who : 'the salon'}: <a href={`tel:${b.phone}`}><u>{showPhone(b.phone)}</u></a></p>}
    </main><ClientTabs on="/" />
  </>;
}
