import { ActionForm } from '@/app/client';
import { addPlace } from '@/app/desk/actions';
import { Field, Head, Switch } from '@/app/ui';
import { needAdmin } from '@/lib/auth';
export default async function Add({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await needAdmin();
  const solo = (await searchParams).kind === 'solo';
  return <><Head back="/admin" title={solo ? 'Add a professional' : 'Add a salon'} sub={solo ? 'Someone who works alone' : 'With one or more staff'} />
    <ActionForm action={addPlace.bind(null, solo ? 'solo' : 'salon')} submit={solo ? 'Add this professional' : 'Add this salon'}>
      {solo && <Field label="First name" name="first" required maxLength={60} />}<Field label={solo ? 'Business name' : 'Salon name'} name="name" required={!solo} maxLength={80} /><Field label="Area" name="area" required placeholder="Osu, Accra" maxLength={80} />
      {!solo && <Field label="Address" name="address" maxLength={200} />}<Field label={solo ? 'Phone number' : 'Owner’s phone number'} hint="They sign in with it, and clients can call it" name="phone" type="tel" required />
      {solo && <><Switch name="go" label="Goes to clients" detail="Home visits" on /><Switch name="come" label="Has their own place" /><p className="strong">Checks before they join</p><Switch name="card" label="I’ve seen their Ghana Card" detail="The name and photo match" /><Switch name="client" label="I’ve spoken to a past client" /><p className="small">Both are needed, because professionals may visit clients at home. Don’t keep a copy of the card here.</p></>}
    </ActionForm></>;
}
