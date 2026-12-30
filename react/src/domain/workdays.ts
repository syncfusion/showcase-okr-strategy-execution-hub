// Monday to Friday calendar dates. No holidays: the demo company has none.
const DAY = 86400000;
const parse = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const works = (ms: number) => ![0, 6].includes(new Date(ms).getUTCDay());

export const isDate = (iso: string | null | undefined): iso is string => !!iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(parse(iso)) && format(parse(iso)) === iso;
export const isWorkday = (iso: string): boolean => works(parse(iso));
/** Moves a date by working days; 0 returns it unchanged. */
export function addWorkdays(iso: string, days: number): string {
  let ms = parse(iso), left = Math.abs(days);
  const step = Math.sign(days) * DAY;
  while (left > 0) { ms += step; if (works(ms)) left--; }
  return format(ms);
}
/** Working days from one working date to another; negative when `to` is earlier. */
export function workdaysBetween(from: string, to: string): number {
  const sign = to < from ? -1 : 1, [first, last] = sign < 0 ? [parse(to), parse(from)] : [parse(from), parse(to)];
  let count = 0;
  for (let ms = first + DAY; ms <= last; ms += DAY) if (works(ms)) count++;
  return count * sign;
}
