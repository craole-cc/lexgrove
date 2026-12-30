/** Timezone-aware streak + day helpers. Day keys use Intl with an explicit time zone. */

export function dayKey(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function addDaysKey(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

export function previousDayKey(key: string): string {
  return addDaysKey(key, -1);
}

export function nextDayKey(key: string): string {
  return addDaysKey(key, 1);
}

/**
 * Current streak from a set of yyyy-mm-dd day keys (in the user's timezone).
 * Today counts if present; yesterday keeps the streak alive before today's study.
 */
export function calculateStreak(
  days: Iterable<string>,
  todayKey: string,
): number {
  const set = new Set(days);
  let cursor: string;
  if (set.has(todayKey)) cursor = todayKey;
  else if (set.has(previousDayKey(todayKey))) cursor = previousDayKey(todayKey);
  else return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = previousDayKey(cursor);
  }
  return streak;
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 22) return "Good evening";
  return "Good evening";
}

export function lastNDays(endKey: string, n: number): string[] {
  const out: string[] = [];
  let cursor = addDaysKey(endKey, -(n - 1));
  for (let i = 0; i < n; i++) {
    out.push(cursor);
    cursor = nextDayKey(cursor);
  }
  return out;
}
