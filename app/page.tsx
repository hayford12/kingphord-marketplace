import Link from 'next/link';
import { listBusinesses } from '@/lib/salon';
import { cedis, dayOf, hour, minOf, weekday, DAYS } from '@/lib/time';
import type { Business } from '@/lib/types';
import { ClientTabs, Photo } from './ui';

const open = (b: Business, now: Date) => {
  const d = dayOf(now), m = minOf(now), h = b.hours[weekday(d)];
  if (h && m < h[1]) return m >= h[0] ? `Open today until ${hour(h[1])}` : `Opens today at ${hour(h[0])}`;
  for (let i = 1; i < 8; i++) { const x = b.hours[weekday(d + i)]; if (x) return `Opens ${i === 1 ? 'tomorrow' : DAYS[weekday(d + i)]} at ${hour(x[0])}`; }
  return 'Closed';
};
const FILTERS = [['', 'All'], ['salons', 'Salons'], ['visits', 'Comes to you']] as const;
export default async function Home({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show = '' } = await searchParams, now = new Date();
  const list = (await listBusinesses()).filter(b => !b.paused && b.fromPrice !== null && (show === 'salons' ? b.kind === 'salon' : show === 'visits' ? b.worksAt !== 'place' : true));
  return <>
    <header className="head" style={{ display: 'block' }}><div className="brand"><img src="/logo.svg" alt="" />Kingphord</div><h1>Book your next look</h1><p>Salons and professionals in Accra</p></header>
    <main className="page">
      <nav className="chips" aria-label="Show">{FILTERS.map(([k, n]) => <Link key={k} className="chip" href={k ? `/?show=${k}` : '/'} aria-current={k === show ? 'true' : undefined}>{n}</Link>)}</nav>
      {list.map(b => <Link key={b.id} className="place" href={`/s/${b.slug}`}><Photo src={b.photo} name={b.name} /><span><b>{b.name}</b>
        <span className="small">{b.kind === 'salon' ? `Salon in ${b.area}. ${open(b, now)}` : `Independent, ${b.area}. ${{ client: 'Comes to you', place: 'You go to them', both: 'Comes to you, or you go to them' }[b.worksAt]}`}</span><br />
        <span className="val">From {cedis(b.fromPrice!)}</span></span></Link>)}
      {!list.length && <p className="soft">Nobody here is taking bookings right now. Please look again soon.</p>}
      <Link className="btn quiet" href="/sign-in">Do you do hair? Sign in here</Link>
    </main><ClientTabs on="/" />
  </>;
}
