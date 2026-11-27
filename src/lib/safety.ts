/** Erste Schutzschicht im Client. Die zweite liegt serverseitig in den Edge Functions. */
const CRISIS_PATTERNS = [
  /suizid/i, /selbstmord/i, /umbringen/i, /nicht mehr leben/i, /ritz/i, /selbstverletz/i,
  /suicid/i, /kill myself/i, /self[- ]?harm/i, /end my life/i,
  /magersucht/i, /bulimi/i, /kotze.*absicht/i, /anorexi/i, /purg/i,
  /entzug/i, /rückfall.*(alkohol|drogen|heroin|kokain)/i, /overdose/i, /überdosis/i,
];

export function detectCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((p) => p.test(text));
}
