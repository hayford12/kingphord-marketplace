/** A Ghana number in any common spelling to +233XXXXXXXXX, or null. */
export function ghanaPhone(raw: string): string | null {
  const d = raw.replace(/[\s().-]/g, '').replace(/^\+/, '').replace(/^00/, '');
  const m = /^(?:0|2330?)([235]\d{8})$/.exec(d);
  return m ? '+233' + m[1] : null;
}
export const showPhone = (p: string) =>
  /^\+233\d{9}$/.test(p) ? `0${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9)}` : p;
