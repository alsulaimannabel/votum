import { completionRate, consecutiveMissesBeforeToday, currentStreak, longestStreak, onePercentCurve } from '../streaks';
import { lastNDays } from '../dates';
import { doneLogs, makeHabit } from './fixtures';

const today = '2026-10-07';

describe('currentStreak', () => {
  it('zählt zusammenhängende Tage bis heute', () => {
    const h = makeHabit();
    const logs = doneLogs(h.id, ['2026-10-05', '2026-10-06', '2026-10-07']);
    expect(currentStreak(h, logs, today)).toBe(3);
  });

  it('bricht nicht, wenn heute noch offen ist', () => {
    const h = makeHabit();
    const logs = doneLogs(h.id, ['2026-10-05', '2026-10-06']);
    expect(currentStreak(h, logs, today)).toBe(2);
  });

  it('bricht bei einem verpassten Tag vor heute', () => {
    const h = makeHabit();
    const logs = doneLogs(h.id, ['2026-10-03', '2026-10-04', '2026-10-06']);
    expect(currentStreak(h, logs, today)).toBe(1);
  });

  it('überspringt nicht geplante Wochentage', () => {
    // 2026-10-04 ist ein Sonntag; Plan Mo bis Sa
    const h = makeHabit({ scheduleDays: [1, 2, 3, 4, 5, 6] });
    const logs = doneLogs(h.id, ['2026-10-02', '2026-10-03', '2026-10-05', '2026-10-06']);
    expect(currentStreak(h, logs, today)).toBe(4);
  });

  it('startet bei 0 ohne Logs', () => {
    expect(currentStreak(makeHabit(), [], today)).toBe(0);
  });
});

describe('longestStreak', () => {
  it('findet die längste Serie in der Historie', () => {
    const h = makeHabit();
    const logs = doneLogs(h.id, ['2026-09-10', '2026-09-11', '2026-09-12', '2026-09-13', '2026-10-06']);
    expect(longestStreak(h, logs, today)).toBe(4);
  });
});

describe('consecutiveMissesBeforeToday', () => {
  it('erkennt zwei verpasste Tage (never miss twice)', () => {
    const h = makeHabit();
    const logs = doneLogs(h.id, ['2026-10-04']);
    expect(consecutiveMissesBeforeToday(h, logs, today)).toBe(2);
  });
  it('ist 0, wenn gestern erledigt wurde', () => {
    const h = makeHabit();
    expect(consecutiveMissesBeforeToday(h, doneLogs(h.id, ['2026-10-06']), today)).toBe(0);
  });
});

describe('completionRate', () => {
  it('berechnet die Quote über ein Fenster', () => {
    const h = makeHabit();
    const days = lastNDays(today, 10);
    const logs = doneLogs(h.id, days.slice(0, 7));
    expect(completionRate(h, logs, today, 10)).toBeCloseTo(0.7);
  });
});

describe('onePercentCurve', () => {
  it('wächst mit erledigten Tagen', () => {
    const h = makeHabit();
    const days = lastNDays(today, 5);
    const curve = onePercentCurve([h], doneLogs(h.id, days), today, 5);
    expect(curve[4].value).toBeCloseTo(Math.pow(1.01, 5), 3);
  });
});
