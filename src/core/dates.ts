export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

export function daysBetween(a: string, b: string): number {
  const ms = fromDateKey(b).getTime() - fromDateKey(a).getTime();
  return Math.round(ms / 86400000);
}

export function weekdayOf(key: string): number {
  return fromDateKey(key).getDay();
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function lastNDays(endKey: string, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(endKey, -i));
  return out;
}

export function startOfWeekKey(key: string): string {
  // Montag als Wochenstart
  const wd = weekdayOf(key);
  const diff = wd === 0 ? 6 : wd - 1;
  return addDays(key, -diff);
}
