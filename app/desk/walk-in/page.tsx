import { ActionForm, GoSelect } from '@/app/client';
import { walkIn } from '@/app/desk/actions';
import { DayStrip, Field, Head } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { busyFor, businessById, person, rulesOf, services, staffOf } from '@/lib/salon';
import { freeTimes } from '@/lib/slots';
import { cedis, clock, dayOf, duration, isoDay, longDay, parseDay, toMin } from '@/lib/time';
export default async function WalkIn({ searchParams }: { searchParams: Promise<{ day?: string; service?: string }> }) {
  const m = await needOwner(), b = (await businessById(m.businessId))!, q = await searchParams, now = new Date(), today = dayOf(now), solo = b.kind === 'solo';
  const d = Math.max(today, parseDay(q.day) ?? today), staff = await staffOf(b.id), list = (await services(b.id)).filter(s => staff.some(p => p.does.includes(s.id)));
  const s = list.find(x => x.id === q.service) ?? list[0], back = `/desk/${solo ? 'day' : 'calendar'}?day=${isoDay(d)}`;
  if (!s) return <><Head back={back} title="Add a booking" /><main className="page"><p>Add a service in Setup first.</p></main></>;
  const able = staff.filter(p => p.does.includes(s.id)), busy = await busyFor(able.map(p => p.id), d, d);
  // for one person, show times that also leave room to travel, since the address may come later
  const slots = [...freeTimes(rulesOf(b), able.map(person), busy, { day: d, minutes: s.minutes, travels: solo && b.worksAt !== 'place', now: toMin(now), desk: true })].flatMap(([t, ids]) => ids.map(id => ({ t, id, name: able.find(p => p.id === id)!.name })));
  return <><Head back={back} title={solo ? 'Add a booking' : 'Add a walk-in'} sub="For someone at the door or on the phone" />
    <ActionForm action={walkIn.bind(null, isoDay(d))} submit={solo ? 'Add to my day' : 'Add to the calendar'}>
      <DayStrip days={Array.from({ length: b.aheadDays + 1 }, (_, i) => today + i)} on={d} href={x => `/desk/walk-in?day=${x}&service=${s.id}`} />
      <Field label="Name" name="name" maxLength={80} /><Field label="Phone number, if they give one" name="phone" type="tel" />
      {solo && b.worksAt !== 'place' && <Field label={b.worksAt === 'client' ? 'Address' : 'Address, if you go to them'} name="address" maxLength={200} required={b.worksAt === 'client'} />}
      <GoSelect label="Service" name="service" value={s.id} to={`/desk/walk-in?day=${isoDay(d)}&service=`} options={list.map(x => [x.id, `${x.name}, ${duration(x.minutes)}, ${cedis(x.price)}`])} />
      <p className="f">Free times, {d <= today + 1 ? longDay(d, today).toLowerCase() : longDay(d, today)}</p>
      <div className="chips" key={`${d}${s.id}`}>{slots.map((x, i) => <label key={x.t + x.id} className="chip"><input type="radio" name="slot" value={`${x.t}_${x.id}`} defaultChecked={!i} />{solo ? '' : `${x.name}, `}{clock(x.t)}</label>)}</div>
      {!slots.length && <p>No free time for this. Try another day or service.</p>}
      <p className="small">Only times that are really free are shown, so nobody is double-booked.</p>
    </ActionForm></>;
}
