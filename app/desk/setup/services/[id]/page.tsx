import { notFound } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { removeService, saveService } from '@/app/desk/actions';
import { Field, Head, Pick, Switch } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById, services, staffOf } from '@/lib/salon';
import { duration } from '@/lib/time';
import { CATEGORIES } from '@/lib/types';
export default async function EditService({ params }: { params: Promise<{ id: string }> }) {
  const m = await needOwner(), { id } = await params, b = (await businessById(m.businessId))!, st = await staffOf(b.id), s = (await services(b.id)).find(x => x.id === id);
  if (!s && id !== 'new') notFound();
  const lens = [...new Set([15, 20, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360, 420, 480, s?.minutes ?? 60])].sort((x, y) => x - y);
  return <><Head back="/desk/setup/services" title={s?.name ?? 'Add a service'} sub={s ? 'Edit service' : b.name} />
    <ActionForm action={saveService.bind(null, id)} submit="Save">
      <Field label="Name" name="name" defaultValue={s?.name} required maxLength={80} /><Pick label="Group" name="category" value={s?.category ?? 'Cuts'} options={CATEGORIES.map(c => [c, c])} />
      <Field label="Price in GHS" name="price" inputMode="numeric" defaultValue={s?.price} required /><Pick label="How long it takes" name="minutes" value={s?.minutes ?? 60} options={lens.map(x => [x, duration(x)])} />
      <Field label="Note for clients" name="note" defaultValue={s?.note} placeholder="None" maxLength={120} />
      {b.kind === 'salon' && <><p className="strong">Who does it</p>{st.map(p => <Switch key={p.id} name="who" value={p.id} label={p.name} on={p.does.includes(id)} />)}{!st.length && <p className="small">Add your staff first, then choose who does this.</p>}</>}
    </ActionForm>{s && <div style={{ padding: '0 20px 20px' }}><ActionForm bar={false} action={removeService.bind(null, id)} submit="Remove this service" tone="quiet" /></div>}</>;
}
