import { Refused } from './salon';
/** Turns a refusal into words for the form. Faults and redirects carry on. */
export async function attempt(fn: () => Promise<unknown>): Promise<string | null> {
  try { await fn(); return null; } catch (e) { if (e instanceof Refused) return e.message; throw e; }
}
export const text = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
export const int = (f: FormData, k: string) => { const s = text(f, k, 12); return /^\d+$/.test(s) ? Number(s) : NaN; };
