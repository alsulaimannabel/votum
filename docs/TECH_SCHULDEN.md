# Technische Schulden und offene Punkte (Stand 08.10.2026)

1. **Keine Geräte-Tests gelaufen.** Typecheck, 22 Unit-Tests und Web-Export sind grün; iOS-Simulator und Android-Emulator müssen noch manuell gestartet werden (`npx expo start`, dann `i` oder `a`).
2. **Edge Functions nicht gegen eine echte Supabase-Instanz getestet** (keine Supabase CLI auf diesem Mac, kein Projekt). `deno check` ist grün. Erster Live-Test nach `supabase db push` und `functions deploy`.
3. **Sync ist "Server gewinnt"**: kein Merge auf Feldebene. Für einen Nutzer mit einem Gerät reicht das, für zwei Geräte braucht es `updated_at`-Vergleich.
4. **Erinnerungen laufen lokal** über expo-notifications. "KI lernt beste Uhrzeit" ist als Funktion (`bestReminderHour`) da, wird aber noch nicht automatisch in `reminderTime` übernommen (bewusst: braucht Nutzer-Bestätigung über den Coach).
5. **Gedächtnis-Zusammenfassung** der Gesprächshistorie passiert nur über das Tool `update_memory` im Gespräch. Ein nächtlicher Job, der `coach_conversations` zusammenfasst und löscht, fehlt.
6. **Tab-Icons** sind Unicode-Zeichen statt SF Symbols / Material Icons. Für den Store durch `expo-symbols` oder ein Icon-Set ersetzen.
7. **Eval-Set** (`docs/COACH_EVAL.md`) ist als Testset definiert, aber noch nicht automatisiert gegen die Edge Function ausgeführt.
8. **Web-Build**: `Share` für Export funktioniert im Web nicht, Haptik ist no-op. Web ist nur Demo.
9. **PostHog** ist in Env vorbereitet, aber keine Events eingebaut.
10. **i18n**: `t()` liest `i18n.locale`, Komponenten rendern nach Sprachwechsel erst beim nächsten Re-Render neu (Profil-Update triggert das in der Praxis).
11. **Datenbank-Nutzung in Edge Functions** nutzt den Service-Role-Client für `ai_usage`, `coach_memory`, `coach_conversations`. Schreibzugriffe sind auf `ctx.userId` gefiltert, aber ein Policy-basierter Weg wäre sauberer.
