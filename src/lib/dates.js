const DAY_MS = 86400000;

/** Whole UTC day number for a date-only string ("2026-12-07") or a Date or timestamp. */
export function toUtcDay(value) {
  const d = value instanceof Date ? value : new Date(value);
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);
}

export function daysBetween(from, to) {
  return toUtcDay(to) - toUtcDay(from);
}

/** Working days (Mon to Fri) after `from`, up to and including `to`. Negative if `to` is earlier. */
export function workingDaysBetween(from, to) {
  const a = toUtcDay(from);
  const b = toUtcDay(to);
  if (a === b) return 0;
  let count = 0;
  for (let d = Math.min(a, b) + 1; d <= Math.max(a, b); d++) {
    const weekday = new Date(d * DAY_MS).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count++;
  }
  return b > a ? count : -count;
}

/** Day 1 is the start date. Returns null when the trial has no start date. */
export function trialDay(startDate, today = new Date()) {
  if (!startDate) return null;
  return daysBetween(startDate, today) + 1;
}

/** Adds calendar days to a "YYYY-MM-DD" string. */
export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days));
  return d.toISOString().slice(0, 10);
}

export function formatDate(value) {
  if (!value) return '—';
  const d = String(value).length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
