// Reading salons, and every change to a booking. Changes lock the professional's row first,
// so two people asking for the same time are handled one after the other.
import { sql, type Db, type Tx } from './db';
import { canChange, freeTimes, type Busy, type Person, type Rules } from './slots';
import { dropPending, queue, reminderAt } from './sms';
import { token } from './secret';
import { ghanaPhone, showPhone } from './phone';
import { at, clock, dayOf, minOf, shortDay, toMin, cedis } from './time';
import type { Booking, BookingRow, Business, Service, Staff } from './types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId = (s: unknown): s is string => typeof s === 'string' && UUID.test(s);
/** A reason to show the person, as opposed to a fault. */
export class Refused extends Error {}

export const listBusinesses = () => sql<(Business & { fromPrice: number | null })[]>`
  select b.*, (select min(price) from service s where s.business_id = b.id and s.active) as from_price
  from business b order by (b.kind = 'solo'), b.created_at`;
export const businessBySlug = async (slug: string) => (await sql<Business[]>`select * from business where slug = ${slug}`)[0];
export const businessById = async (id: string, db: Db = sql) =>
  isId(id) ? (await db<Business[]>`select * from business where id = ${id}`)[0] : undefined;
export const services = (id: string, db: Db = sql) => db<Service[]>`
  select * from service where business_id = ${id} and active order by position, name`;
export const staffOf = (id: string, db: Db = sql) => db<Staff[]>`
  select s.*, coalesce((select array_agg(x.service_id::text) from staff_service x where x.staff_id = s.id), '{}') as does
  from staff s where business_id = ${id} and active order by position, name`;

export const rulesOf = (b: Business): Rules => ({
  hours: b.hours, paused: b.paused, noticeHours: b.noticeHours, aheadDays: b.aheadDays, travelGap: b.kind === 'solo' ? b.travelGap : 0,
});
export const person = (s: Staff): Person => ({ id: s.id, days: s.days, from: s.fromMin, to: s.toMin });

export async function busyFor(staffIds: string[], from: number, to: number, db: Db = sql, skip?: string): Promise<Busy[]> {
  if (!staffIds.length) return [];
  // a day either side, because a travel gap can reach past midnight
  const a = at(from - 1, 0), z = at(to + 2, 0);
  const [b, off] = [
    await db<{ staffId: string; startsAt: Date; endsAt: Date; travels: boolean }[]>`
      select staff_id, starts_at, ends_at, travels from booking
      where staff_id in ${db(staffIds)} and status <> 'cancelled' and starts_at < ${z} and ends_at > ${a} ${skip ? db`and id <> ${skip}` : db``}`,
    await db<{ staffId: string; startsAt: Date; endsAt: Date }[]>`
      select staff_id, starts_at, ends_at from time_off where staff_id in ${db(staffIds)} and starts_at < ${z} and ends_at > ${a}`,
  ];
  return [
    ...b.map(x => ({ staffId: x.staffId, start: toMin(x.startsAt), end: toMin(x.endsAt), travels: x.travels })),
    ...off.map(x => ({ staffId: x.staffId, start: toMin(x.startsAt), end: toMin(x.endsAt), travels: false, off: true })),
  ];
}


async function lockStaff(tx: Tx, ids: string[]) {
  if (!ids.length) throw new Refused("Nobody does this service right now. Please pick another one.");
  await tx`select id from staff where id in ${tx(ids)} order by id for update`;
}
export const GONE = 'That time has just been taken. Please pick another one.';

const link = (t: string) => `${process.env.APP_URL || 'http://localhost:3000'}/b/${t}`;
const when = (d: Date) => `${shortDay(dayOf(d))}, ${clock(minOf(d))}`;
const placeOf = (b: Business, travels: boolean, address: string) =>
  travels ? `Your place: ${address}` : `${b.kind === 'solo' ? '' : b.name + ', '}${b.address || b.area}`;
export function smsText(kind: 'confirm' | 'moved' | 'cancelled' | 'reminder', b: Business, k: Booking, who: string) {
  if (kind === 'cancelled') return `Kingphord: your ${k.serviceName} with ${who} on ${when(k.startsAt)} is cancelled.${b.phone ? ` Questions? Call ${showPhone(b.phone)}.` : ''}`;
  const lead = { confirm: 'Booked', moved: 'Moved', reminder: 'Reminder' }[kind];
  return `Kingphord. ${lead}: ${k.serviceName} with ${who}, ${when(k.startsAt)}. ${placeOf(b, k.travels, k.address)}. Pay ${cedis(k.price)} there. Change it: ${link(k.token)}`;
}

export type NewBooking = {
  businessId: string; serviceId: string; staffId: string | null; travels: boolean; day: number; time: number;
  name: string; phone: string; address?: string; landmark?: string; device?: string | null; ip?: string; desk?: boolean; now?: Date;
};
export async function createBooking(q: NewBooking): Promise<Booking> {
  const now = q.now ?? new Date();
  const name = q.name.trim().slice(0, 80), address = (q.address ?? '').trim().slice(0, 200), landmark = (q.landmark ?? '').trim().slice(0, 200);
  const phone = q.phone.trim() ? ghanaPhone(q.phone) : '';
  if (!name) throw new Refused('Please enter a name.');
  if (phone === null || (!phone && !q.desk)) throw new Refused('Please enter a Ghana phone number with 10 digits, such as 024 555 0123.');
  if (q.travels && !address) throw new Refused('Please enter the address for the visit.');
  return sql.begin(async tx => {
    const b = await businessById(q.businessId, tx);
    if (!b) throw new Refused('We can’t find that salon.');
    if (b.paused && !q.desk) throw new Refused(`${b.name} isn’t taking bookings right now.`);
    if (q.travels ? b.worksAt === 'place' : b.worksAt === 'client') throw new Refused('Please choose where the visit should be.');
    const s = (await services(b.id, tx)).find(x => x.id === q.serviceId);
    if (!s) throw new Refused('This service is no longer offered. Please pick another one.');
    const able = (await staffOf(b.id, tx)).filter(p => p.does.includes(s.id) && (!q.staffId || p.id === q.staffId));
    await lockStaff(tx, able.map(p => p.id));
    if (!q.desk) {
      const [n] = await tx<{ byPhone: number; byIp: number }[]>`select
        (select count(*)::int from booking where client_phone = ${phone} and status = 'booked' and starts_at > ${now}) as by_phone,
        (select count(*)::int from booking where ${q.ip || null}::text is not null and ip = ${q.ip ?? ''} and created_at > now() - interval '1 hour') as by_ip`;
      if (n!.byPhone >= 5) throw new Refused('This number already has five visits booked. Cancel one first, or call the salon.');
      if (n!.byIp >= 30) throw new Refused('Too many bookings from this connection. Please try again in an hour.');
    }
    // the rows are locked, so what is read here cannot change before the insert
    const fresh = (await staffOf(b.id, tx)).filter(p => able.some(a => a.id === p.id));
    const busy = await busyFor(fresh.map(p => p.id), q.day, q.day, tx);
    const ids = freeTimes(rulesOf(b), fresh.map(person), busy, { day: q.day, minutes: s.minutes, travels: q.travels, now: toMin(now), desk: q.desk }).get(q.time);
    if (!ids) throw new Refused(GONE);
    const load = (id: string) => busy.filter(x => x.staffId === id && !x.off && Math.floor(x.start / 1440) === q.day).length;
    const who = fresh.find(p => p.id === [...ids].sort((x, y) => load(x) - load(y))[0])!;
    const start = at(q.day, q.time);
    const [k] = await tx<Booking[]>`insert into booking ${tx({
      token: token(), device: q.device ?? null, ip: q.ip ?? '', businessId: b.id, serviceId: s.id, staffId: who.id, serviceName: s.name,
      price: s.price + (q.travels ? b.travelFee : 0), minutes: s.minutes, startsAt: start, endsAt: at(q.day, q.time + s.minutes),
      travels: q.travels, address: q.travels ? address : '', landmark: q.travels ? landmark : '', clientName: name, clientPhone: phone, source: q.desk ? 'desk' : 'client',
    })} returning *`;
    await queue(tx, k!.id, 'confirm', phone, smsText('confirm', b, k!, who.name));
    await remind(tx, b, k!, who.name, now);
    return k!;
  }).catch(overlap) as Promise<Booking>;
}
const remind = async (tx: Tx, b: Business, k: Booking, who: string, now: Date) => {
  const t = reminderAt(k.startsAt, now);
  if (t) await queue(tx, k.id, 'reminder', k.clientPhone, smsText('reminder', b, k, who), t);
};
const overlap = (e: unknown): never => {
  if ((e as { code?: string }).code === '23P01') throw new Refused(GONE);
  throw e;
};

const rows = (db: Db) => db`select k.*, s.name as staff_name, s.photo as staff_photo, b.name as business_name, b.slug as business_slug, b.kind
  from booking k join staff s on s.id = k.staff_id join business b on b.id = k.business_id`;
export const bookingByToken = async (t: string) => (await sql<BookingRow[]>`${rows(sql)} where k.token = ${t}`)[0];
export const bookingById = async (id: string) => isId(id) ? (await sql<BookingRow[]>`${rows(sql)} where k.id = ${id}`)[0] : undefined;
export const bookingsOnDevice = (device: string) => sql<BookingRow[]>`${rows(sql)} where k.device = ${device} order by k.starts_at limit 100`;
export const bookingsOn = (businessId: string, day: number, staffId?: string) => sql<BookingRow[]>`${rows(sql)}
  where k.business_id = ${businessId} and k.starts_at >= ${at(day, 0)} and k.starts_at < ${at(day + 1, 0)} and k.status <> 'cancelled'
  ${staffId ? sql`and k.staff_id = ${staffId}` : sql``} order by k.starts_at`;
export const upcoming = (from: Date, businessId?: string) => sql<BookingRow[]>`${rows(sql)}
  where k.starts_at >= ${from} ${businessId ? sql`and k.business_id = ${businessId}` : sql``} order by k.starts_at limit 200`;

async function lockBooking(tx: Tx, where: { token: string } | { id: string; businessId: string }) {
  const [k] = 'token' in where
    ? await tx<Booking[]>`select * from booking where token = ${where.token} for update`
    : await tx<Booking[]>`select * from booking where id = ${where.id} and business_id = ${where.businessId} for update`;
  if (!k) throw new Refused('We can’t find that booking.');
  return k;
}
const late = (b: Business) => new Refused(`It’s too late to change this in the app.${b.phone ? ` Please call ${showPhone(b.phone)}.` : ''}`);

export async function moveBooking(tok: string, day: number, time: number, now = new Date()) {
  // staff first, then booking: the same order as everywhere else, so two changes can't wait on each other
  const seen = await bookingByToken(tok);
  if (!seen) throw new Refused('We can’t find that booking.');
  return sql.begin(async tx => {
    await lockStaff(tx, [seen.staffId]);
    const k = await lockBooking(tx, { token: tok });
    const b = (await businessById(k.businessId, tx))!;
    if (!canChange({ status: k.status, start: toMin(k.startsAt) }, b.cancelHours, toMin(now))) throw late(b);
    const p = (await staffOf(b.id, tx)).find(x => x.id === k.staffId);
    if (!p) throw new Refused(`${seen.staffName} no longer takes bookings. Please cancel and book again.`);
    const busy = await busyFor([p.id], day, day, tx, k.id);
    if (!freeTimes(rulesOf(b), [person(p)], busy, { day, minutes: k.minutes, travels: k.travels, now: toMin(now) }).has(time)) throw new Refused(GONE);
    const [n] = await tx<Booking[]>`update booking set starts_at = ${at(day, time)}, ends_at = ${at(day, time + k.minutes)} where id = ${k.id} returning *`;
    await dropPending(tx, k.id);
    await queue(tx, k.id, 'moved', k.clientPhone, smsText('moved', b, n!, p.name));
    await remind(tx, b, n!, p.name, now);
    return n!;
  }).catch(overlap) as Promise<Booking>;
}

export const cancelByClient = (tok: string, now = new Date()) => sql.begin(async tx => {
  const k = await lockBooking(tx, { token: tok });
  const b = (await businessById(k.businessId, tx))!;
  if (k.status === 'cancelled') return k;
  if (!canChange({ status: k.status, start: toMin(k.startsAt) }, b.cancelHours, toMin(now))) throw late(b);
  return cancel(tx, b, k);
}) as Promise<Booking>;
async function cancel(tx: Tx, b: Business, k: Booking) {
  const [w] = await tx<{ name: string }[]>`select name from staff where id = ${k.staffId}`;
  await tx`update booking set status = 'cancelled' where id = ${k.id}`;
  await dropPending(tx, k.id);
  await queue(tx, k.id, 'cancelled', k.clientPhone, smsText('cancelled', b, k, w!.name));
  return k;
}
/** The desk marks visits done or missed once they have started, and can cancel one that has not. */
export const setStatus = (businessId: string, id: string, status: 'done' | 'missed' | 'cancelled', now = new Date()) => sql.begin(async tx => {
  const k = await lockBooking(tx, { id, businessId });
  const begun = k.startsAt <= now;
  if (k.status === 'cancelled') throw new Refused('This booking is already cancelled.');
  if (status === 'cancelled') {
    if (begun) throw new Refused('This visit has started. Mark it as missed instead.');
    return cancel(tx, (await businessById(businessId, tx))!, k);
  }
  if (!begun) throw new Refused('You can mark this once the visit starts.');
  await tx`update booking set status = ${status} where id = ${id}`;
  return k;
}) as Promise<Booking>;
