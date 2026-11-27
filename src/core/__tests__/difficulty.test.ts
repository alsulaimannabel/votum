import { adaptDifficulty } from '../difficulty';
import { shrinkToTwoMinutes as shrink } from '../two-minutes';
import { lastNDays } from '../dates';
import { doneLogs, makeHabit } from './fixtures';

const today = '2026-10-07';

describe('adaptDifficulty', () => {
  it('hält bei wenig Daten', () => {
    const h = makeHabit({ createdAt: '2026-10-05T00:00:00.000Z' });
    expect(adaptDifficulty(h, [], today).action).toBe('keep');
  });

  it('skaliert runter bei unter 50 % in 7 Tagen', () => {
    const h = makeHabit({ difficultyLevel: 3 });
    const logs = doneLogs(h.id, ['2026-10-01', '2026-10-02']);
    const d = adaptDifficulty(h, logs, today);
    expect(d.action).toBe('decrease');
    expect(d.newLevel).toBe(2);
  });

  it('skaliert nicht unter Stufe 1', () => {
    const h = makeHabit({ difficultyLevel: 1 });
    expect(adaptDifficulty(h, [], today).action).toBe('keep');
  });

  it('schlägt Steigerung bei 90 % über 14 Tage vor', () => {
    const h = makeHabit({ difficultyLevel: 2 });
    const days = lastNDays('2026-10-06', 14);
    const d = adaptDifficulty(h, doneLogs(h.id, days), today);
    expect(d.action).toBe('increase');
    expect(d.newLevel).toBe(3);
  });

  it('steigert nicht über Stufe 5', () => {
    const h = makeHabit({ difficultyLevel: 5 });
    const days = lastNDays('2026-10-06', 14);
    expect(adaptDifficulty(h, doneLogs(h.id, days), today).action).toBe('keep');
  });
});

describe('shrinkToTwoMinutes', () => {
  const cases: [string, string][] = [
    ['10 min lesen', '2 min lesen'],
    ['15 Minuten meditieren', '2 Minuten meditieren'],
    ['1 Stunde Sport', '2 Minuten Sport'],
    ['20 Seiten lesen', '1 Seite lesen'],
    ['Laufen gehen', '2 Minuten laufen gehen'],
  ];
  it.each(cases)('aus "%s" wird "%s"', (input, expected) => {
    expect(shrink(input, true)).toBe(expected);
  });
});
