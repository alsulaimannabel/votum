/**
 * Baut aus einem Gewohnheitsnamen eine glaubwürdige Startversion (2-Minuten-Regel).
 * "10 min lesen" wird zu "2 min lesen", "20 Seiten lesen" zu "1 Seite lesen".
 */
export function shrinkToTwoMinutes(name: string, de = true): string {
  const trimmed = name.trim();
  const withNumber = trimmed.replace(/\b(\d+)\s*(min(?:uten)?|m)\b/i, (_m, _n, unit) => `2 ${unit}`);
  if (withNumber !== trimmed) return withNumber;
  const hours = trimmed.replace(/\b(\d+)\s*(std|stunden?|h)\b/i, () => (de ? '2 Minuten' : '2 minutes'));
  if (hours !== trimmed) return hours;
  const pages = trimmed.replace(/\b(\d+)\s*(seiten?|pages?)\b/i, (_m, _n, unit) => `1 ${String(unit).replace(/n$/i, '')}`);
  if (pages !== trimmed) return pages;
  return de ? `2 Minuten ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}` : `2 minutes of ${trimmed}`;
}
