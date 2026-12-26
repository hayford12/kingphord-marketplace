// One address, four steps: who (or where), when, then check and book. Each choice is in the URL, so Back always works.
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { book } from '@/app/actions';
import { DayStrip, Face, Field, Head, KV, Row, TimeGrid } from '@/app/ui';
import { businessBySlug, busyFor, person, rulesOf, services, staffOf } from '@/lib/salon';
import { freeTimes } from '@/lib/slots';
import { cedis, clock, dayOf, duration, fmtDay, isoDay, parseDay, toMin } from '@/lib/time';

export const metadata = { title: 'Book' };
type Q = { service?: string; who?: string; place?: string; day?: string; t?: string; step?: string };
export default async function Book({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Q> }) {
  const { slug } = await params, q = await searchParams, now = new Date();
  const b = await businessBySlug(slug);
  if (!b) notFound();
  const home = `/s/${slug}`, url = (x: Q) => `${home}/book?${new URLSearchParams(Object.entries({ service: q.service, who: q.who, place: q.place, ...x }).filter((e): e is [string, string] => !!e[1]))}`;
  const [all, staff] = await Promise.all([services(b.id), staffOf(b.id)]);
  const s = all.find(x => x.id === q.service);
  if (!s || b.paused) redirect(home);
  const able = staff.filter(p => p.does.includes(s.id)), solo = b.kind === 'solo';
  if (!able.length) redirect(home);
  const len = duration(s.minutes), first = able[0]!;

  if (!solo && !q.who) {
    const cannot = staff.filter(p => !able.includes(p)).map(p => p.name);
    return <><Head back={home} title="Who should do it?" sub={`${s.name}, ${len}, ${cedis(s.price)}`} /><main className="page">
      <Row href={url({ who: 'any' })} name="Anyone free" detail="Gives you the most times" face={<Face src={b.photo} name={b.name} />} />
      {able.map(p => <Row key={p.id} href={url({ who: p.id })} name={p.name} detail={p.job} face={<Face src={p.photo} name={p.name} />} />)}
      {cannot.length > 0 && <p className="small">{new Intl.ListFormat('en-GB').format(cannot)} {cannot.length > 1 ? 'don’t' : 'doesn’t'} do this.</p>}
    </main></>;
  }
  if (solo && b.worksAt === 'both' && !q.place)
    return <><Head back={home} title="Where should it be?" sub={`${s.name} with ${first.name}, ${len}`} /><main className="page">
      <Row href={url({ place: 'client' })} name="At my place" detail={`${b.travelAreas}. ${b.travelFee ? `Adds ${cedis(b.travelFee)} travel` : 'No travel fee'}`} value={cedis(s.price + b.travelFee)} />
      <Row href={url({ place: 'place' })} name={`At ${first.name}’s place`} detail={`${b.area}. You get the address once you book`} value={cedis(s.price)} />
    </main></>;

  const travels = solo && (b.worksAt === 'client' || (b.worksAt === 'both' && q.place === 'client'));
  const picked = q.who && q.who !== 'any' ? able.find(p => p.id === q.who) : undefined;
  const people = solo ? [first] : picked ? [picked] : able;
  const today = dayOf(now), days = Array.from({ length: b.aheadDays + 1 }, (_, i) => today + i);
  const busy = await busyFor(people.map(p => p.id), today, today + b.aheadDays);
  const ask = (day: number) => ({ day, minutes: s.minutes, travels, now: toMin(now) });
  const free = new Map(days.map(d => [d, freeTimes(rulesOf(b), people.map(person), busy, ask(d))]));
  const want = parseDay(q.day), day = want !== null && free.get(want)?.size ? want : days.find(d => free.get(d)!.size) ?? null;
  const t = day !== null && day === want && q.t && free.get(day)!.has(Number(q.t)) ? Number(q.t) : null;
  const who = people.length === 1 ? people[0]!.name : 'anyone free';
  const sub = `${s.name} ${travels ? 'at my place' : solo ? `at ${who}’s place` : `with ${who}`}, ${len}`;
  const back = !solo ? url({ who: undefined }) : b.worksAt === 'both' ? url({ place: undefined }) : home;

  if (day !== null && t !== null && q.step === 'check') {
    const price = s.price + (travels ? b.travelFee : 0), at = isoDay(day);
    return <><Head back={url({ day: at, t: String(t) })} title="Check and book" sub="Nothing to pay now" />
      <ActionForm action={book.bind(null, { businessId: b.id, serviceId: s.id, staffId: picked?.id ?? null, travels, day: at, time: t })} submit="Book it">
        <KV rows={[['Service', s.name], ['With', people.length === 1 ? who : 'Whoever is free'], ['When', `${fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${clock(t)} to ${clock(t + s.minutes)}`],
          ['Where', travels ? 'At your place' : solo ? `${who}’s place, ${b.area}` : `${b.name}, ${b.area}`], !!s.note && ['Note', s.note], travels && !!b.travelFee && ['Travel', `${cedis(b.travelFee)}, included below`], [`Pay at the ${solo ? 'visit' : 'salon'}`, cedis(price), true]]} />
        <Field label="Your name" name="name" autoComplete="name" required maxLength={80} />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required placeholder="024 555 0123" />
        {travels && <><Field label="Address" name="address" autoComplete="street-address" required maxLength={200} /><Field label={`Landmark, so ${who} can find you`} name="landmark" maxLength={200} /></>}
        <p className="small">We text your booking to this number. Move or cancel free until {b.cancelHours} hours before.</p>
      </ActionForm></>;
  }
  const every = day === null ? [] : [...freeTimes(rulesOf(b), people.map(person), [], ask(day)).keys()];
  return <><Head back={back} title="When?" sub={sub} />
    <main className="page">
      <DayStrip days={days} on={day} none={d => !free.get(d)!.size} href={d => url({ day: d })} />
      {day === null ? <p>There are no free times in the next {b.aheadDays} days.</p> : <TimeGrid all={every} free={new Set(free.get(day)!.keys())} on={t} href={x => url({ day: isoDay(day), t: String(x) })} />}
      {picked && able.length > 1 && <Link className="btn quiet" href={url({ who: 'any' })}>Show times for anyone free</Link>}
    </main>
    {t !== null && <div className="bar"><Link className="btn" href={url({ day: isoDay(day!), t: String(t), step: 'check' })}>Continue with {clock(t)}</Link></div>}
  </>;
}
