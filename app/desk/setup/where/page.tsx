import { redirect } from 'next/navigation';
import { ActionForm } from '@/app/client';
import { saveWhere } from '@/app/desk/actions';
import { Field, Head, Pick, Switch } from '@/app/ui';
import { needOwner } from '@/lib/auth';
import { businessById } from '@/lib/salon';
import { duration } from '@/lib/time';
export default async function Where() {
  const m = await needOwner(), b = (await businessById(m.businessId))!;
  if (b.kind !== 'solo') redirect('/desk/setup');
  return <><Head back="/desk/setup" title="Where you work" sub={b.name} /><ActionForm action={saveWhere} submit="Save">
    <Switch name="go" label="I go to clients" detail="Home visits" on={b.worksAt !== 'place'} /><Field label="Areas you travel to" name="areas" defaultValue={b.travelAreas} maxLength={120} /><Field label="Travel fee in GHS" name="fee" inputMode="numeric" defaultValue={b.travelFee} />
    <Pick label="Time kept free around a home visit" name="gap" value={b.travelGap} options={[0, 15, 30, 45, 60, 90, 120].map(x => [x, x ? duration(x) : 'None'])} />
    <Switch name="come" label="Clients come to me" detail="At my own place" on={b.worksAt !== 'client'} /><Field label="Your address" name="address" defaultValue={b.address} maxLength={200} /><p className="small">Clients see your address only after they book.</p></ActionForm></>;
}
