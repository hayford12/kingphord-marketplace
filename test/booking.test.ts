// Runs against a real Postgres named in TEST_DATABASE_URL, which it empties first.
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
const url = process.env.TEST_DATABASE_URL ?? '';
if (!/_test$/.test(url)) throw new Error('TEST_DATABASE_URL must name a database ending in _test');
process.env.DATABASE_URL = url;
process.env.APP_SECRET = 'x'.repeat(40);
process.env.APP_URL = 'https://k.example';
const { sql } = await import('../lib/db');
const L = await import('../lib/salon');
const { flush } = await import('../lib/sms');
const { checkCode, sendCode } = await import('../lib/auth');
const { digest } = await import('../lib/secret');
const { dayOf, weekday, toMin } = await import('../lib/time');
import type { Business, Service, Staff } from '../lib/types';

let b: Business, solo: Business, sv: Service[], st: Staff[], ss: Service[];
const now = new Date();
// a Tuesday at least three days ahead: everyone but Yaw works
let day = dayOf(now) + 3; while (weekday(day) !== 2) day++;
const svc = (n: string) => sv.find(s => s.name === n)!.id;
const ask = (x: object = {}) => ({ businessId: b.id, serviceId: svc('Box braids'), staffId: null, travels: false, day, time: 600, name: 'Akosua', phone: '024 555 0123', now, ...x });
let n = 100; const phone = () => `0245551${n++}`;

beforeAll(async () => {
  await sql.unsafe('drop schema public cascade; create schema public');
  const env = { ...process.env, DATABASE_URL: url };
  execFileSync('node', ['scripts/migrate.mjs'], { env }); execFileSync('node', ['scripts/seed.mjs'], { env: { ...env, NODE_ENV: 'test' } });
  b = (await L.businessBySlug('tress-and-taper'))!; solo = (await L.businessBySlug('braids-by-adwoa'))!;
  sv = [...await L.services(b.id)]; st = [...await L.staffOf(b.id)]; ss = [...await L.services(solo.id)];
});
beforeEach(async () => { await sql`truncate booking, time_off, login_code, sms cascade`; await sql`update business set paused = false`; });
afterAll(() => sql.end());

describe('booking', () => {
  it('gives one time to one client when twenty ask at once', async () => {
    const r = await Promise.allSettled(Array.from({ length: 20 }, () => L.createBooking(ask({ phone: phone() }))));
    expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    for (const x of r) if (x.status === 'rejected') expect(x.reason).toBeInstanceOf(L.Refused);
  });
  it('shares out "anyone free" and never overlaps under load', async () => {
    const times = [600, 630, 660, 690];
    await Promise.allSettled(Array.from({ length: 40 }, (_, i) => L.createBooking(ask({ serviceId: svc(i % 2 ? 'Cornrows' : 'Wash and blow-dry'), time: times[i % 4], phone: phone() }))));
    const [{ bad }] = await sql`select count(*)::int as bad from booking x join booking y on x.id < y.id and x.staff_id = y.staff_id and x.starts_at < y.ends_at and y.starts_at < x.ends_at` as unknown as [{ bad: number }];
    const [{ people }] = await sql`select count(distinct staff_id)::int as people from booking` as unknown as [{ people: number }];
    expect(bad).toBe(0); expect(people).toBe(2);
  });
  it('has a database rule behind it that refuses overlaps by itself', async () => {
    const k = await L.createBooking(ask());
    await expect(sql`insert into booking (token, business_id, staff_id, service_name, price, minutes, starts_at, ends_at, client_name)
      select 'x', business_id, staff_id, 'x', 1, 30, starts_at + interval '1 hour', ends_at, 'x' from booking where id = ${k.id}`).rejects.toMatchObject({ code: '23P01' });
  });
  it('checks what the browser sends', async () => {
    await expect(L.createBooking(ask({ time: 605 }))).rejects.toThrow(L.GONE);
    await expect(L.createBooking(ask({ time: 1000 }))).rejects.toThrow(L.GONE);
    await expect(L.createBooking(ask({ day: day + 60 }))).rejects.toThrow(L.GONE);
    await expect(L.createBooking(ask({ serviceId: ss[0]!.id }))).rejects.toThrow('no longer offered');
    await expect(L.createBooking(ask({ staffId: st.find(s => s.name === 'Kwame')!.id }))).rejects.toThrow('Nobody does');
    await expect(L.createBooking(ask({ phone: '12' }))).rejects.toThrow('phone number');
    await expect(L.createBooking(ask({ travels: true, address: 'x' }))).rejects.toThrow('where');
    await sql`update business set paused = true`;
    await expect(L.createBooking(ask())).rejects.toThrow('isn’t taking');
  });
  it('limits one number to five visits', async () => {
    for (let i = 0; i < 5; i++) await L.createBooking(ask({ serviceId: svc('Beard trim'), time: 600 + i * 30 }));
    await expect(L.createBooking(ask({ serviceId: svc('Beard trim'), time: 900 }))).rejects.toThrow('five visits');
  });
  it('adds the fee and travel time for home visits', async () => {
    const q = { businessId: solo.id, serviceId: ss.find(s => s.name === 'Cornrows')!.id };
    const k = await L.createBooking(ask({ ...q, travels: true, address: '7 Example Road', time: 600 }));
    expect(k.price).toBe(150);
    await expect(L.createBooking(ask({ ...q, time: 690 }))).rejects.toThrow(L.GONE);
    expect((await L.createBooking(ask({ ...q, time: 720 }))).price).toBe(120);
  });
  it('respects time off', async () => {
    const a = st.find(s => s.name === 'Abena')!;
    await sql`insert into time_off (staff_id, starts_at, ends_at) values (${a.id}, ${new Date((day * 1440 + 780) * 60000)}, ${new Date((day * 1440 + 840) * 60000)})`;
    await expect(L.createBooking(ask({ time: 600 }))).rejects.toThrow(L.GONE);
    await expect(L.createBooking(ask({ time: 840 }))).resolves.toBeTruthy();
  });
});
describe('changing a booking', () => {
  it('moves over its own old time and frees it when cancelled', async () => {
    const k = await L.createBooking(ask());
    const m = await L.moveBooking(k.token, day, 660);
    expect(toMin(m.startsAt)).toBe(day * 1440 + 660);
    await L.cancelByClient(k.token);
    await expect(L.createBooking(ask({ time: 660 }))).resolves.toBeTruthy();
  });
  it('lets only one of two moves into the same time through', async () => {
    const x = await L.createBooking(ask({ serviceId: svc('Child’s haircut'), time: 600 })), y = await L.createBooking(ask({ serviceId: svc('Child’s haircut'), time: 660, phone: phone() }));
    const r = await Promise.allSettled([L.moveBooking(x.token, day, 900), L.moveBooking(y.token, day, 900)]);
    expect(r.filter(v => v.status === 'fulfilled')).toHaveLength(1);
  });
  it('closes four hours before', async () => {
    const k = await L.createBooking(ask()), soon = new Date((day * 1440 + 600 - 239) * 60000);
    await expect(L.cancelByClient(k.token, soon)).rejects.toThrow('too late');
    await expect(L.moveBooking(k.token, day + 1, 600, soon)).rejects.toThrow('too late');
  });
  it('keeps salons apart, and marks only visits that have begun', async () => {
    const k = await L.createBooking(ask()), then = new Date((day * 1440 + 601) * 60000);
    await expect(L.setStatus(solo.id, k.id, 'done', then)).rejects.toThrow('can’t find');
    await expect(L.setStatus(b.id, k.id, 'done')).rejects.toThrow('once the visit starts');
    await L.setStatus(b.id, k.id, 'missed', then);
    expect((await L.bookingById(k.id))!.status).toBe('missed');
  });
});
describe('SMS', () => {
  it('confirms, reminds, and drops the reminder on cancelling', async () => {
    const k = await L.createBooking(ask());
    expect((await sql`select kind from sms order by kind`).map(r => r.kind)).toEqual(['confirm', 'reminder']);
    const out: string[] = [];
    const [a, c] = await Promise.all([flush(20, async (_p, t) => { out.push(t); return 'sent'; }), flush(20, async (_p, t) => { out.push(t); return 'sent'; })]);
    expect(a.sent + c.sent).toBe(1);
    expect(out[0]).toContain(`https://k.example/b/${k.token}`); console.log(out[0]!.length, out[0]);
    await L.cancelByClient(k.token);
    expect(await sql`select 1 from sms where kind = 'reminder' and dropped_at is null`).toHaveLength(0);
  });
  it('tries again after a failure', async () => {
    await L.createBooking(ask());
    await flush(20, async () => { throw new Error('down'); });
    await sql`update sms set send_after = now() where kind = 'confirm'`;
    expect((await flush(20, async () => 'sent')).sent).toBe(1);
  });
});
describe('sign-in', () => {
  const P = '+233245550110';
  const plant = (code: string) => sql`insert into login_code (phone, code_hash, expires_at) values (${P}, ${digest(P + code)}, now() + interval '5 minutes')`;
  it('takes the right code once', async () => {
    await plant('123456');
    expect((await checkCode(P, '123456'))?.name).toBe('Abena');
    expect(await checkCode(P, '123456')).toBeNull();
  });
  it('stops after five wrong tries, even all at once', async () => {
    await plant('123456');
    await Promise.all(Array.from({ length: 30 }, () => checkCode(P, '000000')));
    expect(await checkCode(P, '123456')).toBeNull();
  });
  it('sends at most three codes in 15 minutes and stays quiet about unknown numbers', async () => {
    expect(await sendCode('+233200000000', '')).toEqual({});
    for (let i = 0; i < 3; i++) expect(await sendCode(P, '')).toEqual({});
    expect(await sendCode(P, '')).toBe(false);
  });
});
