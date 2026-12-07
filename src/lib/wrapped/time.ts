// Calendar helpers. Every "when" in Wrapped is read in the viewer's own time
// zone, so a 1 a.m. session counts as 1 a.m. for them, not in UTC.

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    });
    formatters.set(tz, f);
  }
  return f;
}

export interface LocalParts {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
  /** 0-23 */
  hour: number;
  /** 0 = Monday … 6 = Sunday */
  weekday: number;
  /** "YYYY-MM-DD", stable key for one local calendar day */
  dayKey: string;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function localParts(ms: number, tz: string): LocalParts {
  const parts: Record<string, string> = {};
  for (const p of formatter(tz).formatToParts(new Date(ms))) parts[p.type] = p.value;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  return {
    year,
    month,
    day,
    hour: Number(parts.hour) % 24,
    weekday: Math.max(0, WEEKDAYS.indexOf(parts.weekday)),
    dayKey: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

/** Is this a usable IANA time zone in this runtime? */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Longest run of consecutive calendar days, with where it started and ended. */
export function longestStreak(dayKeys: Iterable<string>): {
  days: number;
  start: string | null;
  end: string | null;
} {
  const nums = Array.from(new Set(dayKeys)).map(dayNumber).sort((a, b) => a - b);
  if (!nums.length) return { days: 0, start: null, end: null };
  let best = 1;
  let bestStart = nums[0];
  let runStart = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] !== nums[i - 1] + 1) runStart = nums[i];
    const len = nums[i] - runStart + 1;
    if (len > best) {
      best = len;
      bestStart = runStart;
    }
  }
  const toKey = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  return { days: best, start: toKey(bestStart), end: toKey(bestStart + best - 1) };
}

export function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12 a.m.";
  if (h === 12) return "12 p.m.";
  return h < 12 ? `${h} a.m.` : `${h - 12} p.m.`;
}

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function prettyDay(dayKey: string): string {
  const [, m, d] = dayKey.split("-").map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}`;
}

/** Index of the largest value; ties go to the earliest index. */
export function argMax(values: number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}
