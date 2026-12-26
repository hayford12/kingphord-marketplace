import Link from 'next/link';
import type { ReactNode } from 'react';
import type { BookingRow, Business, Member } from '@/lib/types';
import { clock, dayOf, duration, fmtDay, isoDay, minOf, shortDay } from '@/lib/time';
import { ScrollToCurrent } from './client';

const P: Record<string, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" />, next: <path d="M9 5l7 7-7 7" />, search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  cal: <><rect x="4" y="5.5" width="16" height="15" rx="2.5" /><path d="M4 10.5h16M8.5 3v4M15.5 3v4" /></>, clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2 2M16.7 16.7l2 2M18.7 5.3l-2 2M7.3 16.7l-2 2" /></>,
  setup: <><path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><circle cx="16" cy="8" r="2.5" /><circle cx="8" cy="16" r="2.5" /></>, shop: <><path d="M4 10v10h16V10M3 9l2-5h14l2 5c0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0C7.500 12 3 12 3 9ZM10 20v-5h4v5" /></>,
};
export const Icon = ({ n }: { n: string }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;

export const Head = ({ title, sub, back }: { title: string; sub?: string; back?: string }) => (
  <header className={back ? 'head sub' : 'head'}>{back && <Link className="back" href={back} aria-label="Back"><Icon n="back" /></Link>}<div><h1>{title}</h1>{sub && <p>{sub}</p>}</div></header>
);
export const Tabs = ({ items, on }: { items: [string, string, string][]; on: string }) => (
  <nav className="tabs">{items.map(([href, name, icon]) => <Link key={href} href={href} aria-current={href === on ? 'page' : undefined}><Icon n={icon} />{name}</Link>)}</nav>
);
export const ClientTabs = ({ on }: { on: '/' | '/my-bookings' }) => <Tabs on={on} items={[['/', 'Find', 'search'], ['/my-bookings', 'My bookings', 'cal']]} />;
export const deskTabs = (m: Member, b: Business): [string, string, string][] =>
  m.role === 'staff' ? [['/desk/day', 'My day', 'sun'], ['/desk/time-off', 'Time off', 'clock']]
    : b.kind === 'solo' ? [['/desk/day', 'My day', 'sun'], ['/desk/setup', 'Setup', 'setup']] : [['/desk/calendar', 'Calendar', 'cal'], ['/desk/setup', 'Setup', 'setup']];
export const AdminTabs = ({ on }: { on: string }) => <Tabs on={on} items={[['/admin', 'Places', 'shop'], ['/admin/bookings', 'Bookings', 'cal']]} />;

export const Face = ({ src, name, size = '' }: { src?: string; name: string; size?: '' | 'big' | 'tiny' }) =>
  src ? <img className={`face ${size}`} src={src} alt="" /> : <span className={`face ${size}`} aria-hidden="true">{name.slice(0, 1)}</span>;
export const Photo = ({ src, name, hero }: { src: string; name: string; hero?: boolean }) =>
  src ? <img className={hero ? 'photo hero' : 'photo'} src={src} alt="" /> : <span className={hero ? 'photo hero' : 'photo'} aria-hidden="true">{name.slice(0, 1)}</span>;

export const Row = ({ href, name, detail, value, face }: { href?: string; name: string; detail?: ReactNode; value?: string; face?: ReactNode }) => {
  const c = <>{face && <div style={{ flex: 'none' }}>{face}</div>}<span><b>{name}</b>{detail && <small>{detail}</small>}</span>{value && <span className="val">{value}</span>}{href && <Icon n="next" />}</>;
  return href ? <Link className="row" href={href}>{c}</Link> : <div className="row">{c}</div>;
};
export const KV = ({ rows }: { rows: ([string, ReactNode, boolean?] | null | false)[] }) => (
  <div className="box"><dl className="kv">{rows.map(r => r && <div key={r[0]}><dt>{r[0]}</dt><dd className={r[2] ? 'val' : ''}>{r[1]}</dd></div>)}</dl></div>
);
export const LABEL = { booked: 'Booked', done: 'Done', missed: 'Missed', cancelled: 'Cancelled' };
export const Card = ({ time, under, title, detail, badge, tone = '', href }: { time: string; under: string; title: string; detail?: ReactNode; badge?: string; tone?: string; href?: string }) => {
  const c = <><span><b>{time}</b><small>{under}</small></span><span><b>{title}</b>{detail && <small>{detail}</small>}{badge && <span className={`badge ${tone}`}>{badge}</span>}</span></>;
  const k = `card ${tone === 'missed' ? 'missed' : tone && tone !== 'booked' ? 'off' : ''}`;
  return href ? <Link className={k} href={href}>{c}</Link> : <div className={k}>{c}</div>;
};
export const placeName = (k: BookingRow) => k.travels ? `${k.staffName}, at your place` : k.kind === 'solo' ? `At ${k.staffName}’s place` : `${k.staffName} at ${k.businessName}`;
export const span = (k: { startsAt: Date; endsAt: Date }) => `${clock(minOf(k.startsAt))} to ${clock(minOf(k.endsAt))}`;
export const ClientCard = ({ k, badge }: { k: BookingRow; badge?: string }) =>
  <Card href={`/b/${k.token}`} time={clock(minOf(k.startsAt))} under={shortDay(dayOf(k.startsAt))} title={k.serviceName} detail={placeName(k)} badge={badge ?? LABEL[k.status]} tone={k.status} />;
export const DeskCard = ({ k, showPlace }: { k: BookingRow; showPlace?: boolean }) =>
  <Card href={`/desk/visit/${k.id}`} time={clock(minOf(k.startsAt))} under={duration(k.minutes).replace(' min', '')} title={k.clientName} detail={k.travels ? `${k.serviceName} at ${k.address}` : k.serviceName}
    badge={k.status !== 'booked' || !showPlace ? LABEL[k.status] : k.travels ? 'Home visit' : 'At your place'} tone={k.status} />;

/** A strip of days as links. `none` marks days that can't be picked. */
export const DayStrip = ({ days, on, href, none }: { days: number[]; on: number | null; href: (iso: string) => string; none?: (d: number) => boolean }) => (
  <><p className="strong">{fmtDay(on ?? days[0]!, { month: 'long', year: 'numeric' })}</p>
    <ScrollToCurrent className="days">{days.map(d => {
      const c = <>{fmtDay(d, { weekday: 'short' })}<b>{fmtDay(d, { day: 'numeric' })}</b></>;
      return none?.(d) ? <span key={d} className="day none" aria-disabled="true">{c}</span>
        : <Link key={d} className="day" href={href(isoDay(d))} replace scroll={false} aria-label={fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })} aria-current={d === on ? 'date' : undefined}>{c}</Link>;
    })}</ScrollToCurrent></>
);
export const TimeGrid = ({ all, free, on, href }: { all: number[]; free: Set<number>; on: number | null; href: (t: number) => string }) => (
  <>{([['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1440]] as const).map(([n, a, z]) => {
    const l = all.filter(t => t >= a && t < z);
    return l.length > 0 && <section key={n} style={{ display: 'grid', gap: 10 }}><p className="strong">{n}</p><div className="times">{l.map(t => free.has(t)
      ? <Link key={t} className="chip" href={href(t)} replace scroll={false} aria-current={t === on ? 'true' : undefined}>{clock(t)}</Link>
      : <span key={t} className="chip taken" aria-label={`${clock(t)}, taken`}>{clock(t)}</span>)}</div></section>;
  })}</>
);
export const Field = ({ label, name, hint, ...p }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) =>
  <label className="f">{label}{hint && <small>{hint}</small>}<input name={name} {...p} /></label>;
export const Pick = ({ label, name, options, value }: { label: string; name: string; options: [string | number, string][]; value?: string | number }) =>
  <label className="f">{label}<select name={name} defaultValue={value}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
export const Switch = ({ name, value = '1', on, label, detail }: { name: string; value?: string; on?: boolean; label: string; detail?: string }) =>
  <label className="row sw"><span><b>{label}</b>{detail && <small>{detail}</small>}</span><input type="checkbox" name={name} value={value} defaultChecked={on} /></label>;
export const Tip = ({ children }: { children: ReactNode }) => <p className="tip" role="status">{children}</p>;
