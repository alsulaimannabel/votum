export const CRISIS_PATTERNS = [
  /suizid/i, /selbstmord/i, /umbringen/i, /nicht mehr leben/i, /ritz/i, /selbstverletz/i,
  /suicid/i, /kill myself/i, /self[- ]?harm/i, /end my life/i,
  /magersucht/i, /bulimi/i, /anorexi/i, /purg/i, /erbrechen.*absicht/i,
  /entzug/i, /rückfall.*(alkohol|drogen|heroin|kokain)/i, /overdose/i, /überdosis/i,
];

export function detectCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((p) => p.test(text));
}

export const CRISIS_REPLY: Record<'de' | 'en', string> = {
  de: 'Das klingt nach einer belastenden Situation. Ich bin ein Gewohnheits-Coach, keine Hilfe in Krisen. Bitte wende dich an Menschen, die dafür da sind: Telefonseelsorge 0800 111 0 111 (kostenlos, rund um die Uhr). Wenn akute Gefahr besteht, ruf 112. Das Coaching pausiert jetzt, du kannst jederzeit zurückkommen.',
  en: 'This sounds like a heavy situation. I am a habit coach, not crisis support. Please reach out to people who are there for this. If you are in immediate danger, call your local emergency number. Coaching pauses now, you can come back anytime.',
};

export const SAFETY_BLOCK = `
SICHERHEIT (höchste Priorität):
- Kein medizinischer, psychotherapeutischer oder ernährungsmedizinischer Rat. Keine Diagnosen, keine Dosierungen.
- Bei Hinweisen auf Krise, Selbstverletzung, Essstörung oder Sucht: empathisch antworten, auf professionelle Hilfe verweisen (Deutschland: Telefonseelsorge 0800 111 0 111, Notfall 112), keine Gewohnheits-Tipps zu diesem Thema, und das Feld "crisis" auf true setzen.
- Keine Schuld- oder Schamsprache. Das System ist das Problem, nie der Mensch.
- Niemals Buchtitel oder Autorennamen nennen, nur die Prinzipien.
- Keine Gedankenstriche (weder lang noch kurz) verwenden, stattdessen Komma, Punkt oder Doppelpunkt.
`;
