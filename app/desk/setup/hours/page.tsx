import { ActionForm } from '@/app/client';
import { saveHours } from '@/app/desk/actions';
import { Head } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById } from '@/lib/salon';
import { clock, DAYS } from '@/lib/time';
export default async function HoursPage() {
  const m = await needOwner(), b = (await businessById(m.businessId))!;
  return <><Head back="/desk/setup" title={b.kind === 'solo' ? 'Working hours' : 'Opening hours'} sub={b.name} />
    <ActionForm action={saveHours} submit="Save">{[1, 2, 3, 4, 5, 6, 0].map(i => { const h = b.hours[i]; return <div key={i} className="hours">
      <label className="row sw"><span><b>{DAYS[i]}</b></span><input type="checkbox" name={`open${i}`} defaultChecked={!!h} /></label>
      <div className="two">{(['from', 'to'] as const).map((n, j) => <select key={n} name={n + i} defaultValue={h?.[j] ?? [540, 1140][j]} aria-label={`${DAYS[i]} ${j ? 'closes' : 'opens'}`}>{Array.from({ length: 39 }, (_, x) => 300 + x * 30).map(t => <option key={t} value={t}>{clock(t)}</option>)}</select>)}</div></div>; })}
      <p className="small">Bookings already made stay, even on a day you close.</p></ActionForm></>;
}
