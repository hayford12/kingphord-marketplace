import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { removeStaff, saveStaff } from '@/app/desk/actions';
import { Field, Head, Pick, Switch } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { sql } from '@/lib/db';
import { showPhone } from '@/lib/phone';
import { businessById, services, staffOf } from '@/lib/salon';
import { clock, DAYS } from '@/lib/time';
const T: [number, string][] = Array.from({ length: 39 }, (_, i) => [300 + i * 30, clock(300 + i * 30)]);
export default async function EditStaff({ params }: { params: Promise<{ id: string }> }) {
  const m = await needOwner(), { id } = await params, b = (await businessById(m.businessId))!, sv = await services(b.id), p = (await staffOf(b.id)).find(x => x.id === id);
  if (b.kind === 'solo' || (!p && id !== 'new')) notFound();
  const phone = p ? (await sql<{ phone: string }[]>`select phone from member where staff_id = ${p.id} and role = 'staff'`)[0]?.phone : undefined, who = p?.name ?? 'they';
  return <><Head back="/desk/setup/staff" title={p?.name ?? 'Add a person'} sub={p ? 'Edit person' : b.name} />
    <ActionForm action={saveStaff.bind(null, id)} submit="Save">
      <Field label="First name" name="name" defaultValue={p?.name} required maxLength={60} /><Field label="What clients see under the name" name="job" defaultValue={p?.job} placeholder="Cuts and beards" maxLength={80} />
      <Field label="Phone number, used to sign in" hint="Leave empty if they don’t need to sign in" name="phone" type="tel" defaultValue={phone && showPhone(phone)} />
      <p className="strong">What {who} {p ? 'does' : 'do'}</p>{sv.map(s => <Switch key={s.id} name="does" value={s.id} label={s.name} on={p?.does.includes(s.id)} />)}{!sv.length && <p className="small">You can choose this once you’ve added services.</p>}
      <p className="strong">Working days</p>{[1, 2, 3, 4, 5, 6, 0].map(i => <Switch key={i} name="days" value={String(i)} label={DAYS[i]!} on={p ? p.days.includes(i) : i > 0} />)}
      <div className="two"><Pick label="Starts" name="from" value={p?.fromMin ?? 540} options={T} /><Pick label="Finishes" name="to" value={p?.toMin ?? 1140} options={T} /></div>
      <p className="small">Clients can only book when the salon is open too.</p>
    </ActionForm>
    {p && <div style={{ padding: '0 20px 20px', display: 'grid', gap: 8 }}><Link className="btn line" href={`/desk/time-off?staff=${p.id}`}>{p.name}’s time off</Link><ActionForm bar={false} action={removeStaff.bind(null, id)} submit={`Remove ${p.name}`} tone="quiet" /></div>}</>;
}
