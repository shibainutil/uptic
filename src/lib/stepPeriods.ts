import { addDays, diffDays, fromISO, toISO } from './schedule';
import { periodEnd, periodStart, type PeriodMode } from './weightPeriods';

export type StepAgg = 'day' | 'week' | 'month';

export interface StepDayValue {
  date: string;
  steps: number;
  distanceKm: number;
}

export interface StepBucket {
  key: string;
  startISO: string;
  endISO: string;
  /** Daily steps for a day; average steps per day with data for a week or month. */
  value: number;
  total: number;
  distanceKm: number;
  /** Days that have steps in this bucket. */
  days: number;
}

/** Buckets days (any order) into days, calendar weeks (Mon–Sun) or months. Empty buckets are dropped for week/month, kept as 0 for days. */
export function bucketSteps(days: StepDayValue[], agg: StepAgg, fromISO_: string, toISO_: string): StepBucket[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  if (agg === 'day') {
    const n = diffDays(toISO_, fromISO_);
    return Array.from({ length: n + 1 }, (_, i) => {
      const date = addDays(fromISO_, i);
      const d = byDate.get(date);
      const steps = d?.steps ?? 0;
      return { key: date, startISO: date, endISO: date, value: steps, total: steps, distanceKm: d?.distanceKm ?? 0, days: steps > 0 ? 1 : 0 };
    });
  }
  const mode: PeriodMode = agg;
  const map = new Map<string, StepBucket>();
  for (const d of days) {
    if (d.date < fromISO_ || d.date > toISO_ || d.steps <= 0) continue;
    const key = periodStart(d.date, mode);
    let b = map.get(key);
    if (!b) {
      b = { key, startISO: key, endISO: periodEnd(key, mode), value: 0, total: 0, distanceKm: 0, days: 0 };
      map.set(key, b);
    }
    b.total += d.steps;
    b.distanceKm += d.distanceKm;
    b.days += 1;
  }
  return [...map.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((b) => ({ ...b, value: b.total / b.days }));
}

export function monthsAgo(iso: string, months: number): string {
  const d = fromISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() - months, d.getDate()));
}
