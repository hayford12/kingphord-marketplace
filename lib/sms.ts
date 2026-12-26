import { sql, type Db } from './db';
import { MIN } from './time';
import { demo } from './env';

/** Characters outside the basic SMS alphabet cut a message from 160 characters to 70, so replace them. */
export const plain = (s: string) =>
  s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').normalize('NFD').replace(/[^\n\x20-\x7e]/g, '');

export async function deliver(phone: string, body: string): Promise<'sent' | 'printed'> {
  const key = process.env.ARKESEL_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === 'production' && process.env.SMS_PRINT !== '1' && !demo()) throw new Error('SMS is not set up: ARKESEL_API_KEY is missing');
    console.log(demo() ? '[sms not sent: test version]' : `[sms to ${phone}] ${body}`);
    return 'printed';
  }
  const r = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: process.env.SMS_SENDER || 'Kingphord', message: body, recipients: [phone.replace('+', '')] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Arkesel answered ${r.status}`);
  return 'sent';
}

export type Kind = 'confirm' | 'moved' | 'cancelled' | 'reminder';
export const queue = (db: Db, bookingId: string, kind: Kind, phone: string, body: string, after = new Date()) =>
  phone ? db`insert into sms (booking_id, kind, phone, body, send_after) values (${bookingId}, ${kind}, ${phone}, ${plain(body)}, ${after})` : null;
export const dropPending = (db: Db, bookingId: string) =>
  db`update sms set dropped_at = now() where booking_id = ${bookingId} and sent_at is null and dropped_at is null`;

/** Sends what is due. Claiming a row pushes it five minutes ahead, so two runs never send the same one. */
export async function flush(limit = 20, send: typeof deliver = deliver) {
  const due = await sql<{ id: string; phone: string; body: string; tries: number }[]>`
    update sms set tries = tries + 1, send_after = now() + interval '5 minutes'
    where id in (select id from sms where sent_at is null and dropped_at is null and send_after <= now()
                 order by send_after limit ${limit} for update skip locked)
    returning id, phone, body, tries`;
  let sent = 0;
  for (const m of due) {
    try {
      await send(m.phone, m.body);
      await sql`update sms set sent_at = now(), error = null where id = ${m.id}`;
      sent++;
    } catch (e) {
      await sql`update sms set error = ${String(e).slice(0, 300)}, dropped_at = ${m.tries >= 5 ? new Date() : null} where id = ${m.id}`;
      console.error('SMS failed', m.id, e);
    }
  }
  return { due: due.length, sent };
}
export const reminderAt = (start: Date, now: Date) => {
  const t = new Date(start.getTime() - 24 * 60 * MIN);
  return t.getTime() > now.getTime() + 120 * MIN ? t : null;
};
