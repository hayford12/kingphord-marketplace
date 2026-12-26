import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { sql } from './db';
import { digest, same, sixDigits, token } from './secret';
import { deliver } from './sms';
import { appUrl, demo, SAMPLE } from './env';
import type { Member } from './types';

const COOKIE = 'kp_session', DAYS = 30;
export const secure = () => appUrl().startsWith('https:');
/** Hosts differ in which header can be trusted. A header the visitor can write themselves would defeat the limits. */
export const clientIp = async () => ((await headers()).get(process.env.IP_HEADER || 'x-forwarded-for') ?? '').split(',')[0]!.trim().slice(0, 60);

/** Always looks the same from outside, so nobody can find out which numbers belong to staff. */
export async function sendCode(phone: string, ip: string): Promise<false | { show?: string }> {
  const [n] = await sql<{ phoneCount: number; ipCount: number }[]>`select
    (select count(*)::int from login_code where phone = ${phone} and created_at > now() - interval '15 minutes') as phone_count,
    (select count(*)::int from login_code where ip = ${ip} and ip <> '' and created_at > now() - interval '1 hour') as ip_count`;
  if (n!.phoneCount >= (demo() ? 30 : 3) || n!.ipCount >= 20) return false;
  const code = sixDigits();
  await sql`insert into login_code (phone, ip, code_hash, expires_at) values (${phone}, ${ip}, ${digest(phone + code)}, now() + interval '10 minutes')`;
  const [m] = await sql`select 1 from member where phone = ${phone}`;
  if (m) await deliver(phone, `Kingphord: your sign-in code is ${code}. It works for 10 minutes. Never share it.`);
  return demo() && SAMPLE.some(([p]) => p === phone) ? { show: code } : {};
}

/** Counts the try before checking it, so parallel guesses can't get past the limit of five. */
export async function checkCode(phone: string, code: string): Promise<Member | null> {
  const [c] = await sql<{ id: string; codeHash: string }[]>`
    update login_code set attempts = attempts + 1
    where id = (select id from login_code where phone = ${phone} order by created_at desc limit 1)
      and used_at is null and expires_at > now() and attempts < 5
    returning id, code_hash`;
  if (!c || !same(c.codeHash, digest(phone + code))) return null;
  const used = await sql`update login_code set used_at = now() where id = ${c.id} and used_at is null returning id`;
  if (!used.length) return null;
  return (await sql<Member[]>`select * from member where phone = ${phone}`)[0] ?? null;
}

export async function startSession(memberId: string) {
  const t = token(32);
  await sql`delete from session where expires_at < now()`;
  await sql`insert into session (token_hash, member_id, expires_at) values (${digest(t)}, ${memberId}, now() + ${DAYS + ' days'}::interval)`;
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: secure(), path: '/', maxAge: DAYS * 86400 });
}
export async function endSession() {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  if (t) await sql`delete from session where token_hash = ${digest(t)}`;
  jar.delete(COOKIE);
}
export async function me(): Promise<Member | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  return (await sql<Member[]>`select m.* from session s join member m on m.id = s.member_id where s.token_hash = ${digest(t)} and s.expires_at > now()`)[0] ?? null;
}
export const homeOf = (m: Member, solo: boolean) => m.role === 'admin' ? '/admin' : m.role === 'staff' || solo ? '/desk/day' : '/desk/calendar';

/** Every desk page and action starts with one of these. */
export async function needAdmin() {
  const m = await me();
  if (!m) redirect('/sign-in');
  if (m.role !== 'admin') redirect('/desk');
  return m;
}
export async function needDesk() {
  const m = await me();
  if (!m) redirect('/sign-in');
  if (!m.businessId) redirect('/admin');
  return m as Member & { businessId: string };
}
export async function needOwner() {
  const m = await needDesk();
  if (m.role !== 'owner') redirect('/desk');
  return m;
}
