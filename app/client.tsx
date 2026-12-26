'use client';
import { useRouter } from 'next/navigation';
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react';

export type Result = string | null;
export type Action = (prev: Result, form: FormData) => Promise<Result>;

/** A form that shows why it was refused and keeps what was typed. */
export function ActionForm({ action, children, submit, tone = '', bar = true, extra }: { action: Action; children?: ReactNode; submit: string; tone?: string; bar?: boolean; extra?: ReactNode }) {
  const [error, run, busy] = useActionState(action, null);
  const err = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error && !busy) err.current?.scrollIntoView({ block: 'center' }); }, [error, busy]);
  const button = <button className={`btn ${tone}`} aria-disabled={busy}>{busy ? 'One moment' : submit}</button>;
  return (
    <form className={bar ? 'form' : ''} action={run} onSubmit={e => {
      // sending it ourselves keeps the fields filled in after a refusal
      e.preventDefault();
      if (busy) return;
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => run(data));
    }}>
      {bar ? <><main className="page">{children}<p ref={err} className="err" role="alert">{error}</p></main><div className="bar">{button}{extra}</div></>
        : <>{children}{error && <p ref={err} className="err" role="alert">{error}</p>}{button}</>}
    </form>
  );
}
export function ScrollToCurrent({ className, children }: { className: string; children: ReactNode }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = r.current?.querySelector<HTMLElement>('[aria-current]');
    if (on) r.current!.scrollLeft = on.offsetLeft - r.current!.offsetLeft - r.current!.clientWidth / 2 + 30;
  }, []);
  return <div ref={r} className={className}>{children}</div>;
}
/** A select that reloads the page's facts for the new choice, and leaves the other fields as they are. */
export function GoSelect({ label, name, options, value, to }: { label: string; name: string; options: [string, string][]; value: string; to: string }) {
  const router = useRouter();
  return <label className="f">{label}<select name={name} defaultValue={value} onChange={e => router.replace(to + encodeURIComponent(e.target.value), { scroll: false })}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}
