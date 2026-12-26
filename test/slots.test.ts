import { describe, expect, it } from 'vitest';
import { canChange, freeTimes, shift, type Busy, type Rules } from '../lib/slots';
import { parseDay, clock, duration, weekday, isoDay } from '../lib/time';
import { ghanaPhone } from '../lib/phone';
import { plain, reminderAt } from '../lib/sms';

const TUE = parseDay('2026-12-29')!;
const rules: Rules = { hours: [null, ...Array(6).fill([540, 1140])] as Rules['hours'], paused: false, noticeHours: 2, aheadDays: 30, travelGap: 30 };
const a = { id: 'a', days: [1, 2, 3], from: 540, to: 1080 }, b = { id: 'b', days: [2], from: 600, to: 1200 };
const now = (TUE - 1) * 1440 + 600;
const ask = { day: TUE, minutes: 60, travels: false, now };
const busy = (s: number, e: number, x: Partial<Busy> = {}): Busy => ({ staffId: 'a', start: TUE * 1440 + s, end: TUE * 1440 + e, travels: false, ...x });
const list = (r: Map<number, string[]>, id = 'a') => [...r].filter(([, p]) => p.includes(id)).map(([t]) => t);

describe('free times', () => {
  it('knows the weekday', () => expect(weekday(TUE)).toBe(2));
  it('uses the overlap of opening hours and the person’s hours', () => {
    expect(shift(rules, b, TUE)).toEqual([600, 1140]);
    expect(shift(rules, a, TUE + 2)).toBeNull();
    expect(shift(rules, a, TUE + 5)).toBeNull();
  });
  it('only offers starts that finish in time', () => expect(list(freeTimes(rules, [a], [], ask)).at(-1)).toBe(1020));
  it('allows back-to-back visits but no overlap', () => {
    const t = list(freeTimes(rules, [a], [busy(600, 660)], ask));
    expect(t).toContain(540); expect(t).toContain(660); expect(t).not.toContain(570); expect(t).not.toContain(630);
  });
  it('keeps travel time clear on both sides, whichever visit travels', () => {
    for (const [mine, theirs] of [[true, false], [false, true], [true, true]] as const) {
      const t = list(freeTimes(rules, [a], [busy(660, 720, { travels: theirs })], { ...ask, travels: mine }));
      expect(t).toContain(570); expect(t).not.toContain(600); expect(t).not.toContain(720); expect(t).toContain(750);
    }
  });
  it('needs no travel time around time off', () => expect(list(freeTimes(rules, [a], [busy(660, 720, { off: true })], { ...ask, travels: true }))).toContain(720));
  it('keeps the notice period for clients, not for the desk', () => {
    const today = { ...ask, now: TUE * 1440 + 605 };
    expect(list(freeTimes(rules, [a], [], today))[0]).toBe(750);
    expect(list(freeTimes(rules, [a], [], { ...today, desk: true }))[0]).toBe(600);
  });
  it('stops at the booking window, in the past and when paused', () => {
    expect(freeTimes({ ...rules, aheadDays: 1 }, [a], [], { ...ask, day: TUE + 7 }).size).toBe(0);
    expect(freeTimes(rules, [a], [], { ...ask, day: TUE - 7 }).size).toBe(0);
    expect(freeTimes({ ...rules, paused: true }, [a], [], ask).size).toBe(0);
  });
  it('lists everyone who is free', () => expect(freeTimes(rules, [a, b], [], ask).get(600)).toEqual(['a', 'b']));
  it('closes changes at the limit', () => {
    expect(canChange({ status: 'booked', start: now + 240 }, 4, now)).toBe(true);
    expect(canChange({ status: 'booked', start: now + 239 }, 4, now)).toBe(false);
    expect(canChange({ status: 'done', start: now + 900 }, 4, now)).toBe(false);
  });
});
describe('small helpers', () => {
  it('reads Ghana numbers', () => {
    for (const s of ['024 555 0123', '+233 24 555 0123', '233245550123', '00233245550123', '+2330245550123']) expect(ghanaPhone(s)).toBe('+233245550123');
    for (const s of ['24555', '0245550', '+447700900123', 'abc', '0745550123']) expect(ghanaPhone(s)).toBeNull();
  });
  it('writes times and days', () => {
    expect([clock(0), clock(720), clock(870), clock(1440)]).toEqual(['12:00 am', '12:00 pm', '2:30 pm', '12:00 am']);
    expect(duration(90)).toBe('1 hr 30 min');
    expect(parseDay('2026-02-30')).toBeNull(); expect(isoDay(TUE)).toBe('2026-12-29');
  });
  it('keeps SMS in the cheap alphabet', () => expect(plain('Child’s cut – café')).toBe("Child's cut - cafe"));
  it('skips the reminder when the visit is soon', () => {
    const n = new Date('2026-12-28T10:00:00Z');
    expect(reminderAt(new Date('2026-12-29T11:00:00Z'), n)).toBeNull();
    expect(reminderAt(new Date('2026-12-30T11:00:00Z'), n)?.toISOString()).toBe('2026-12-29T11:00:00.000Z');
  });
});
