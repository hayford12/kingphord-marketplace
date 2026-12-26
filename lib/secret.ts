import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
const secret = () => {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error('APP_SECRET must be set to at least 32 characters');
  return s;
};
export const digest = (s: string) => createHmac('sha256', secret()).update(s).digest('hex');
export const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const token = (bytes = 12) => randomBytes(bytes).toString('base64url');
export const sixDigits = () => String(randomInt(1_000_000)).padStart(6, '0');
