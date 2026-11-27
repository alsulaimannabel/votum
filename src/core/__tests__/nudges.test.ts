import { bestReminderHour, decideNudge } from '../nudges';
import { doneLogs, makeHabit } from './fixtures';

const today = '2026-10-07';

describe('decideNudge', () => {
  it('gibt none für pausierte Gewohnheiten', () => {
    expect(decideNudge(makeHabit({ paused: true }), [], today).kind).toBe('none');
  });

  it('gentle nach einem verpassten Tag', () => {
    const h = makeHabit({ createdAt: '2026-10-01T00:00:00.000Z' });
    const logs = doneLogs(h.id, ['2026-10-05']);
    expect(decideNudge(h, logs, today).kind).toBe('gentle');
  });

  it('proactive_coach mit Mini-Version nach zwei verpassten Tagen', () => {
    const h = makeHabit({ createdAt: '2026-10-01T00:00:00.000Z' });
    const logs = doneLogs(h.id, ['2026-10-04']);
    const d = decideNudge(h, logs, today);
    expect(d.kind).toBe('proactive_coach');
    expect(d.suggestMiniVersion).toBe(true);
  });

  it('celebrate bei Meilenstein 7', () => {
    const h = makeHabit({ createdAt: '2026-09-25T00:00:00.000Z' });
    const logs = doneLogs(h.id, ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07']);
    expect(decideNudge(h, logs, today).kind).toBe('celebrate');
  });

  it('plateau zwischen Tag 10 und 21 bei guter Quote', () => {
    const h = makeHabit({ createdAt: '2026-09-25T00:00:00.000Z' });
    const logs = doneLogs(h.id, ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-06']);
    expect(decideNudge(h, logs, today).kind).toBe('plateau');
  });
});

describe('bestReminderHour', () => {
  it('braucht mindestens 5 Datenpunkte', () => {
    expect(bestReminderHour(doneLogs('h1', ['2026-10-01', '2026-10-02']), 'h1')).toBeNull();
  });
  it('findet die häufigste Stunde', () => {
    const logs = [...doneLogs('h1', ['2026-10-01', '2026-10-02', '2026-10-03'], 7), ...doneLogs('h1', ['2026-10-04', '2026-10-05'], 20)];
    expect(bestReminderHour(logs, 'h1')).toBe(7);
  });
});
