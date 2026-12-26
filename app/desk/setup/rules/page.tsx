import { ActionForm } from '@/app/client';
import { saveRules } from '@/app/desk/actions';
import { Head, Pick } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById } from '@/lib/salon';
export default async function RulesPage() {
  const m = await needOwner(), b = (await businessById(m.businessId))!, h = (l: number[]): [number, string][] => l.map(x => [x, `${x} hour${x > 1 ? 's' : ''} before`]);
  return <><Head back="/desk/setup" title="Booking rules" sub={b.name} /><ActionForm action={saveRules} submit="Save">
    <Pick label="Latest a client can book" name="notice" value={b.noticeHours} options={h([1, 2, 3, 4, 6, 12, 24, 48])} /><Pick label="How far ahead clients can book" name="ahead" value={b.aheadDays} options={[7, 14, 30, 60, 90].map(x => [x, `${x} days`])} />
    <Pick label="Free to move or cancel until" name="cancel" value={b.cancelHours} options={h([1, 2, 4, 6, 12, 24, 48])} /><p className="small">After that, clients see your phone number and call you.</p></ActionForm></>;
}
