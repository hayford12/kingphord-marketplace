import Link from 'next/link';
import { redirect } from 'next/navigation';
import { askCode, signIn } from '@/app/actions';
import { ActionForm } from '@/app/client';
import { Field, Head, Tip } from '@/app/ui';
import { me } from '@/lib/auth';
import { demo, SAMPLE } from '@/lib/env';
import { ghanaPhone, showPhone } from '@/lib/phone';
export const metadata = { title: 'Sign in' };
export default async function SignIn({ searchParams }: { searchParams: Promise<{ phone?: string; code?: string }> }) {
  if (await me()) redirect('/desk');
  const p = ghanaPhone((await searchParams).phone ?? ''), code = demo() ? (await searchParams).code : undefined;
  return <><Head back={p ? '/sign-in' : '/'} title="Sign in" sub="For salons and professionals" />
    {p ? <ActionForm key="code" action={signIn} submit="Sign in" extra={<Link className="btn quiet" href="/sign-in">Ask for a new code</Link>}>
      <p className="soft">If {showPhone(p)} belongs to a salon or professional here, we’ve sent it a six-digit code by SMS.</p><input type="hidden" name="phone" value={p} />
      <Field label="Code from the SMS" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={9} autoFocus defaultValue={code} />{code && <Tip>In this test version the code is filled in for you.</Tip>}</ActionForm>
      : <ActionForm key="phone" action={askCode} submit="Send me a code"><p className="soft">We send a six-digit code to your phone. There is no password to remember.</p>
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required placeholder="024 555 0123" /><Tip>Clients never sign in. They give a name and phone number when they book.</Tip>{demo() && <Tip>To try it, sign in as {SAMPLE.map(([n, who], i) => <span key={n}>{i ? ', or ' : ''}{who} with <b>{showPhone(n)}</b></span>)}.</Tip>}</ActionForm>}</>;
}
