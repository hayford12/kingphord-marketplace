'use server';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { attempt, text } from '@/lib/attempt';
import { checkCode, clientIp, endSession, secure, sendCode, startSession } from '@/lib/auth';
import { ghanaPhone } from '@/lib/phone';
import { cancelByClient, createBooking, moveBooking, Refused, isId } from '@/lib/salon';
import { token } from '@/lib/secret';
import { flush } from '@/lib/sms';
import { parseDay } from '@/lib/time';
import type { Result } from './client';

const DEVICE = 'kp_device';
export type Choice = { businessId: string; serviceId: string; staffId: string | null; travels: boolean; day: string; time: number };
export async function book(c: Choice, _p: Result, f: FormData): Promise<Result> {
  const jar = await cookies();
  const device = jar.get(DEVICE)?.value || token(24);
  let tok = '';
  const no = await attempt(async () => {
    const day = parseDay(c.day);
    if (!isId(c.businessId) || !isId(c.serviceId) || (c.staffId && !isId(c.staffId)) || day === null || !Number.isInteger(c.time)) throw new Refused('Please start again from the salon’s page.');
    tok = (await createBooking({ ...c, travels: c.travels === true, day, name: text(f, 'name'), phone: text(f, 'phone'), address: text(f, 'address'), landmark: text(f, 'landmark'), device, ip: await clientIp() })).token;
  });
  if (no) return no;
  jar.set(DEVICE, device, { httpOnly: true, sameSite: 'lax', secure: secure(), path: '/', maxAge: 400 * 86400 });
  after(() => flush());
  redirect(`/b/${tok}?new=1`);
}
export async function move(tok: string, day: string, time: number, _p: Result): Promise<Result> {
  const no = await attempt(async () => {
    const d = parseDay(day);
    if (d === null || !Number.isInteger(time)) throw new Refused('Please pick a time.');
    await moveBooking(tok, d, time);
  });
  if (no) return no;
  after(() => flush());
  redirect(`/b/${tok}?note=moved`);
}
export async function cancel(tok: string, _p: Result): Promise<Result> {
  const no = await attempt(() => cancelByClient(tok));
  if (no) return no;
  after(() => flush());
  redirect(`/b/${tok}?note=cancelled`);
}
export async function askCode(_p: Result, f: FormData): Promise<Result> {
  const p = ghanaPhone(text(f, 'phone'));
  if (!p) return 'Please enter a Ghana phone number with 10 digits.';
  const sent = await sendCode(p, await clientIp());
  if (!sent) return 'Too many codes asked for. Please wait 15 minutes.';
  redirect(`/sign-in?phone=${encodeURIComponent(p)}${sent.show ? `&code=${sent.show}` : ''}`);
}
export async function signIn(_p: Result, f: FormData): Promise<Result> {
  const p = ghanaPhone(text(f, 'phone')), code = text(f, 'code').replace(/\D/g, '');
  const m = p && code.length === 6 ? await checkCode(p, code) : null;
  if (!m) return 'That code isn’t right, or it has run out. Check it, or ask for a new one.';
  await startSession(m.id);
  redirect('/desk');
}
export async function signOut() { await endSession(); redirect('/'); }
