'use server';
// Everything salons, professionals and the admin can change. Each action checks who is asking,
// and only ever touches rows of that person's own business.
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { attempt, int, text } from '@/lib/attempt';
import { needAdmin, needDesk, needOwner } from '@/lib/auth';
import { sql, type Tx } from '@/lib/db';
import { ghanaPhone } from '@/lib/phone';
import { bookingById, businessById, createBooking, isId, Refused, setStatus, staffOf } from '@/lib/salon';
import { deliver, flush, plain } from '@/lib/sms';
import { at, dayOf, isoDay, parseDay } from '@/lib/time';
import { CATEGORIES, type Member } from '@/lib/types';
import type { Hours } from '@/lib/slots';
import type { Result } from '../client';

const needPhone = (f: FormData, k = 'phone') => {
  const p = ghanaPhone(text(f, k));
  if (!p) throw new Refused('Please enter a Ghana phone number with 10 digits.');
  return p;
};
const between = (n: number, a: number, z: number, say: string) => { if (!(n >= a && n <= z)) throw new Refused(say); return n; };
const taken = (e: unknown): never => {
  if ((e as { code?: string }).code === '23505') throw new Refused('Someone already signs in with that phone number. Please use another one.');
  throw e;
};
/** Best effort: if the invitation fails the person can still sign in. */
const invite = (phone: string, name: string, business: string) => after(async () => {
  try { await deliver(phone, plain(`Hello ${name}. You can now manage your bookings for ${business} on Kingphord. Sign in with this number: ${process.env.APP_URL || 'http://localhost:3000'}/sign-in`)); }
  catch (e) { console.error('Invitation SMS failed', e); }
});

/* visits */
export async function mark(id: string, status: 'done' | 'missed' | 'cancelled', _p: Result): Promise<Result> {
  const m = await needOwner();
  if (!['done', 'missed', 'cancelled'].includes(status)) return 'Please try again.';
  const no = await attempt(() => { if (!isId(id)) throw new Refused('We can’t find that booking.'); return setStatus(m.businessId, id, status); });
  if (no) return no;
  after(() => flush());
  const k = await bookingById(id);
  redirect(`/desk/${k!.kind === 'solo' ? 'day' : 'calendar'}?day=${isoDay(dayOf(k!.startsAt))}&note=${status}`);
}
export async function walkIn(day: string, _p: Result, f: FormData): Promise<Result> {
  const m = await needOwner(), b = (await businessById(m.businessId))!;
  const no = await attempt(async () => {
    const [t, staffId] = text(f, 'slot').split('_'), d = parseDay(day), address = text(f, 'address');
    if (!t || !isId(staffId) || d === null || !isId(text(f, 'service'))) throw new Refused('Please pick a free time.');
    await createBooking({ businessId: b.id, serviceId: text(f, 'service'), staffId, travels: b.kind === 'solo' && (b.worksAt === 'client' || !!address), address, day: d, time: Number(t), name: text(f, 'name') || 'Walk-in', phone: text(f, 'phone'), desk: true });
  });
  if (no) return no;
  after(() => flush());
  redirect(`/desk/${b.kind === 'solo' ? 'day' : 'calendar'}?day=${day}&note=added`);
}

/* time off */
async function whose(m: Member & { businessId: string }, id?: string) {
  const list = await staffOf(m.businessId);
  const p = list.find(x => x.id === (m.role === 'owner' && id ? id : m.staffId));
  if (!p) throw new Refused('We can’t find that person.');
  return p;
}
export async function blockTime(staffId: string, day: string, _p: Result, f: FormData): Promise<Result> {
  const m = await needDesk();
  const no = await attempt(async () => {
    const p = await whose(m, staffId), d = parseDay(day), a = int(f, 'from'), z = int(f, 'to');
    if (d === null || d < dayOf(new Date())) throw new Refused('Please pick today or a later day.');
    if (!(a >= 0 && z <= 1440 && a < z)) throw new Refused('The end has to be after the start.');
    await sql.begin(async tx => {
      await tx`select id from staff where id = ${p.id} for update`;
      await tx`insert into time_off (staff_id, starts_at, ends_at, reason) values (${p.id}, ${at(d, a)}, ${at(d, z)}, ${text(f, 'reason', 80)})`;
    });
  });
  if (no) return no;
  redirect(`/desk/time-off?note=blocked${m.role === 'owner' ? `&staff=${staffId}` : ''}`);
}
export async function unblock(id: string, _p: Result): Promise<Result> {
  const m = await needDesk();
  if (!isId(id)) return 'Please try again.';
  const [r] = await sql<{ staffId: string }[]>`delete from time_off t using staff s where t.id = ${id} and s.id = t.staff_id and s.business_id = ${m.businessId}
    ${m.role === 'staff' ? sql`and s.id = ${m.staffId}` : sql``} returning t.staff_id`;
  redirect(`/desk/time-off?note=${r ? 'removed' : ''}${m.role === 'owner' && r ? `&staff=${r.staffId}` : ''}`);
}

/* setup */
export async function saveService(id: string, _p: Result, f: FormData): Promise<Result> {
  const m = await needOwner(), b = (await businessById(m.businessId))!;
  const no = await attempt(async () => {
    const v = { name: text(f, 'name', 80), category: text(f, 'category'), price: between(int(f, 'price'), 1, 100000, 'Please enter a price in whole cedis.'), minutes: between(int(f, 'minutes'), 5, 720, 'Please pick how long it takes.'), note: text(f, 'note', 120) };
    if (!v.name) throw new Refused('Please give the service a name.');
    if (!CATEGORIES.includes(v.category)) v.category = 'Other';
    const staff = await staffOf(b.id), who = b.kind === 'solo' ? staff.map(p => p.id) : staff.map(p => p.id).filter(x => f.getAll('who').includes(x));
    await sql.begin(async tx => {
      let sid = id;
      if (id === 'new') sid = (await tx<{ id: string }[]>`insert into service ${tx({ ...v, businessId: b.id, position: 1000 })} returning id`)[0]!.id;
      else if (!isId(id) || !(await tx`update service set ${tx(v)} where id = ${id} and business_id = ${b.id} and active returning id`).length) throw new Refused('We can’t find that service.');
      await tx`delete from staff_service where service_id = ${sid}`;
      for (const p of who) await tx`insert into staff_service ${tx({ staffId: p, serviceId: sid })}`;
    });
  });
  if (no) return no;
  redirect(`/desk/setup/services?note=${id === 'new' ? 'added' : 'saved'}`);
}
export async function removeService(id: string, _p: Result): Promise<Result> {
  const m = await needOwner();
  if (isId(id)) await sql`update service set active = false where id = ${id} and business_id = ${m.businessId}`;
  redirect('/desk/setup/services?note=removed');
}
/** Keeps the sign-in number in step with the person. A salon's owner keeps their own sign-in. */
async function signInFor(tx: Tx, businessId: string, staffId: string, name: string, phone: string) {
  const [old] = await tx<{ phone: string }[]>`select phone from member where staff_id = ${staffId} and role = 'staff'`;
  if (!phone) { await tx`delete from member where staff_id = ${staffId} and role = 'staff'`; return false; }
  if (old?.phone === phone) { await tx`update member set name = ${name} where staff_id = ${staffId}`; return false; }
  // a new number means a new sign-in, so whoever holds the old one is signed out
  await tx`delete from member where staff_id = ${staffId} and role = 'staff'`;
  await tx`insert into member ${tx({ phone, name, role: 'staff', businessId, staffId })}`;
  return true;
}
export async function saveStaff(id: string, _p: Result, f: FormData): Promise<Result> {
  const m = await needOwner(), b = (await businessById(m.businessId))!;
  if (b.kind === 'solo') redirect('/desk/setup');
  const no = await attempt(async () => {
    const v = { name: text(f, 'name', 60), job: text(f, 'job', 80), fromMin: int(f, 'from'), toMin: int(f, 'to'), days: f.getAll('days').map(Number).filter(d => Number.isInteger(d) && d >= 0 && d < 7) };
    const phone = text(f, 'phone') ? needPhone(f) : '';
    if (!v.name) throw new Refused('Please enter a name.');
    if (!(v.fromMin >= 0 && v.toMin <= 1440 && v.fromMin < v.toMin)) throw new Refused('The finish time has to be after the start.');
    const does = f.getAll('does').filter(isId);
    const isNew = await sql.begin(async tx => {
      let sid = id;
      if (id === 'new') sid = (await tx<{ id: string }[]>`insert into staff ${tx({ ...v, businessId: b.id, position: 1000 })} returning id`)[0]!.id;
      else if (!isId(id) || !(await tx`update staff set ${tx(v)} where id = ${id} and business_id = ${b.id} and active returning id`).length) throw new Refused('We can’t find that person.');
      await tx`delete from staff_service where staff_id = ${sid}`;
      if (does.length) await tx`insert into staff_service (staff_id, service_id) select ${sid}, id from service where business_id = ${b.id} and active and id in ${tx(does)}`;
      return signInFor(tx, b.id, sid, v.name, phone);
    }).catch(taken);
    if (isNew) invite(phone, v.name, b.name);
  });
  if (no) return no;
  redirect(`/desk/setup/staff?note=${id === 'new' ? 'added' : 'saved'}`);
}
export async function removeStaff(id: string, _p: Result): Promise<Result> {
  const m = await needOwner();
  const no = await attempt(() => sql.begin(async tx => {
    if (!isId(id) || !(await tx`select id from staff where id = ${id} and business_id = ${m.businessId} for update`).length) throw new Refused('We can’t find that person.');
    const [n] = await tx<{ n: number }[]>`select count(*)::int as n from booking where staff_id = ${id} and status = 'booked' and starts_at > now()`;
    if (n!.n) throw new Refused(`They still have ${n!.n} booking${n!.n > 1 ? 's' : ''} coming up. Cancel ${n!.n > 1 ? 'those' : 'it'} first.`);
    await tx`update staff set active = false where id = ${id}`;
    await tx`delete from member where staff_id = ${id} and role = 'staff'`;
  }));
  if (no) return no;
  redirect('/desk/setup/staff?note=removed');
}
export async function saveHours(_p: Result, f: FormData): Promise<Result> {
  const m = await needOwner();
  const no = await attempt(async () => {
    const hours: Hours = Array.from({ length: 7 }, (_, i) => {
      if (!f.get(`open${i}`)) return null;
      const a = int(f, `from${i}`), z = int(f, `to${i}`);
      if (!(a >= 0 && z <= 1440 && a < z)) throw new Refused('Closing time has to be after opening time on every open day.');
      return [a, z];
    });
    await sql`update business set hours = ${sql.json(hours)} where id = ${m.businessId}`;
  });
  if (no) return no;
  redirect('/desk/setup?note=saved');
}
export async function saveRules(_p: Result, f: FormData): Promise<Result> {
  const m = await needOwner(), bad = 'Please pick from the list.';
  const no = await attempt(async () => {
    await sql`update business set notice_hours = ${between(int(f, 'notice'), 0, 168, bad)}, ahead_days = ${between(int(f, 'ahead'), 1, 90, bad)}, cancel_hours = ${between(int(f, 'cancel'), 0, 168, bad)} where id = ${m.businessId}`;
  });
  if (no) return no;
  redirect('/desk/setup?note=saved');
}
export async function saveWhere(_p: Result, f: FormData): Promise<Result> {
  const m = await needOwner();
  const no = await attempt(async () => {
    const go = !!f.get('go'), come = !!f.get('come'), areas = text(f, 'areas', 120), address = text(f, 'address');
    if (!go && !come) throw new Refused('Turn on at least one, or clients have nowhere to meet you.');
    if (go && !areas) throw new Refused('Please say which areas you travel to.');
    if (come && !address) throw new Refused('Please enter your address. Clients see it only after they book.');
    await sql`update business set works_at = ${go && come ? 'both' : go ? 'client' : 'place'}, travel_areas = ${areas}, address = ${address},
      travel_fee = ${between(int(f, 'fee'), 0, 10000, 'Please enter the travel fee in whole cedis, or 0.')}, travel_gap = ${between(int(f, 'gap'), 0, 240, 'Please pick a time.')}
      where id = ${m.businessId} and kind = 'solo'`;
  });
  if (no) return no;
  redirect('/desk/setup?note=saved');
}

/* admin */
const slugOf = async (tx: Tx, name: string) => {
  const s = plain(name).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'salon';
  const used = new Set((await tx<{ slug: string }[]>`select slug from business where slug like ${s + '%'}`).map(r => r.slug));
  let t = s.length < 2 ? s + '-salon' : s;
  for (let i = 2; used.has(t); i++) t = `${s}-${i}`;
  return t;
};
export async function addPlace(kind: 'salon' | 'solo', _p: Result, f: FormData): Promise<Result> {
  await needAdmin();
  let id = '';
  const no = await attempt(async () => {
    const first = text(f, 'first', 60), name = text(f, 'name', 80) || first, area = text(f, 'area', 80), phone = needPhone(f), go = !!f.get('go'), come = !!f.get('come'), solo = kind === 'solo';
    if (!name || !area || (solo && !first)) throw new Refused('Please fill in the name and area.');
    if (solo && !go && !come) throw new Refused('Turn on home visits, their own place, or both.');
    if (solo && !(f.get('card') && f.get('client'))) throw new Refused('Please do both checks first. They may visit clients at home.');
    id = await sql.begin(async tx => {
      const day: [number, number] = [540, 1140], hours: Hours = [null, day, day, day, day, day, day];
      const [b] = await tx<{ id: string }[]>`insert into business ${tx({ slug: await slugOf(tx, name), kind: solo ? 'solo' : 'salon', name, area, phone, address: text(f, 'address'), hours: tx.json(hours),
        worksAt: !solo ? 'place' : go && come ? 'both' : go ? 'client' : 'place', travelAreas: solo && go ? area : '', travelGap: solo ? 30 : 0, checkedAt: solo ? new Date() : null })} returning id`;
      let staffId: string | null = null;
      if (solo) staffId = (await tx<{ id: string }[]>`insert into staff ${tx({ businessId: b!.id, name: first, job: 'Independent professional', days: [0, 1, 2, 3, 4, 5, 6], fromMin: 0, toMin: 1440 })} returning id`)[0]!.id;
      await tx`insert into member ${tx({ phone, name: solo ? first : `${name} owner`, role: 'owner', businessId: b!.id, staffId })}`;
      return b!.id;
    }).catch(taken) as string;
    invite(phone, solo ? first : 'and welcome', name);
  });
  if (no) return no;
  redirect(`/admin?note=added`);
}
export async function setPaused(id: string, paused: boolean, _p: Result): Promise<Result> {
  await needAdmin();
  if (!isId(id)) return 'Please try again.';
  await sql`update business set paused = ${paused === true} where id = ${id}`;
  redirect(`/admin/${id}?note=${paused ? 'paused' : 'resumed'}`);
}
