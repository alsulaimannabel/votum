# Votum: Architektur (Phase 0, entschieden und umgesetzt)

Stand: 08.10.2026. Produktentscheidungen wurden ohne Rückfrage getroffen und sind hier dokumentiert. Alles ist änderbar.

## Entscheidungen

| Frage | Entscheidung | Warum |
|---|---|---|
| Name | Votum (Arbeitstitel) | Jede Gewohnheit ist eine Stimme für die Identität. Kein Buchbezug, kurz, in DE und EN lesbar |
| Zielgruppe | eine Creator-Community (Shorts-Zuschauer, 20 bis 40, deutschsprachig, ehrgeizig) | Erste 100 Nutzer kommen aus der Gewohnheiten-Serie |
| Plattform | iOS zuerst, Android gleichzeitig über Expo, Web-Export für Demos | Community überwiegend iPhone, Android kostet nichts extra |
| Sprache | Deutsch Start, Englisch fertig | i18n komplett, Coach antwortet in Nutzersprache |
| UI-Lib | eigenes Token-System statt NativeWind/Tamagui | weniger Build-Risiko, Design in einer Datei (`src/theme`) |
| Offline | Offline-first mit Sync-Warteschlange | Abhaken darf nie an Netz hängen (Gesetz 4) |
| Login | E-Mail-OTP, optional | App ist ohne Konto voll nutzbar, Konto nur für Sync und Premium |
| Preise | Free: 3 Gewohnheiten, 10 Coach-Nachrichten pro Tag. Premium über Zugangscode (jetzt) und RevenueCat (Phase 3) | Community-Zugang ohne Store-Abo |

## Übersicht

```
[Expo App] --(anon key, JWT)--> [Supabase: Postgres + RLS, Auth, Edge Functions]
     |                                   |
  AsyncStorage                    [Claude API] (Key nur hier)
  (Profil, Habits, Logs,          Sonnet 5: Coach, Designer, Analyst
   Queue, Chat, Memory)           Haiku 4.5: Nudge-Texte
```

Regelbasierte Entscheidungen (ob ein Nudge kommt, ob die Schwierigkeit sinkt) laufen im Client in `src/core`. Die KI formuliert nur Text oder liefert strukturierte Vorschläge, die der Nutzer bestätigt.

## Datenmodell

Alle Tabellen mit `user_id` und RLS-Policy `auth.uid() = user_id`. IDs werden clientseitig (UUID) erzeugt, damit Offline-Einträge stabil bleiben.

- `profiles`: display_name, goal, identity_statements (JSON), locale, ai_consent
- `habits`: name, type (build|break), identity_id, cue, craving, response, reward, two_minute_version, stack_anchor, implementation_intention, schedule_days[], reminder_time, location, difficulty_level 1..5, paused, archived_at
- `habit_logs`: habit_id, date, status (done|missed|skipped), note, mood 1..5, unique(habit_id, date)
- `coach_conversations`: Kurzprotokoll serverseitig (nur für spätere Zusammenfassung, nie komplett in Prompts)
- `coach_memory`: summary, facts[], obstacles[] (vom Nutzer im Profil editierbar)
- `weekly_insights`: week_start, summary, patterns[], wins[], lever
- `scorecard_entries`: date, habit, rating (+, -, =)
- `reminders`: Platzhalter für serverseitige Push (Phase 2), aktuell lokale Benachrichtigungen
- `accountability_pairs`, `challenges`, `challenge_members`: Phase 3, Policies fertig
- `entitlements`, `access_codes` (nur über RPC `redeem_access_code`), `ai_usage` (Rate Limit)

## Screens und Flows

1. **Onboarding** (8 Schritte, unter 5 Minuten): Sprache, Name, Ziel, Identität ("Ich bin ein Mensch, der ..."), 1 bis 3 Gewohnheiten, Habit Stack plus Zeit und Ort, 2-Minuten-Version, KI-Einwilligung. Mit Einwilligung formt der Habit Designer jede Gewohnheit nach den vier Gesetzen.
2. **Heute**: Begrüßung, Stimmen-Zähler, Nudge-Banner (gentle, proactive_coach, celebrate, plateau), Vorschlag zum Steigern, Habit-Karten mit Ein-Tap-Haken (Animation, Haptik), optionale Kurzreflexion mit Stimmung, Identitäts-Stimmen.
3. **Gewohnheiten**: Liste mit Typ, Serie, Schwierigkeit, Free-Limit, Habit Scorecard des Tages.
4. **Neu / Detail**: Formular mit allen vier Gesetzen, Abbau-Modus mit umgekehrten Feldern, "Mit dem Coach gestalten", Wochentage, Erinnerung, Schwierigkeit, Pausieren, Archivieren.
5. **Coach**: Chat, Vorschlagskarten mit Übernehmen/Verwerfen (Tool Use mit Bestätigung), Tageslimit, Krisenpfad.
6. **Einblicke**: Heatmap 12 Wochen, 1-%-Kurve, Serien, Identitäts-Fortschritt, Wochenreview generieren.
7. **Profil**: Ziel, Identitäten, Coach-Gedächtnis (transparent, editierbar), KI-Schalter, Sprache, Login per OTP, Zugangscode, Export, Löschen.

## Die vier Agenten (Prompts in `supabase/functions/_shared/prompts.ts`)

| Agent | Modell | Ein- und Ausgabe | Limit Free / Premium pro Tag |
|---|---|---|---|
| Habit Designer | Sonnet 5, Tool `design_habit` erzwungen | Idee, Identität, Anker, Zeit, Ort → vollständige Gewohnheit plus Umgebungs-Tipps | 10 / 60 |
| Daily Coach | Sonnet 5, Tools `propose_change`, `update_memory` | Nachricht, 12 letzte Turns, kompakter Kontext (Profil, Gedächtnis, Habits mit Serie und Quote, Logs 14 Tage) → Text, optional Vorschlag und Gedächtnis-Update | 10 / 200 |
| Insight Analyst | Sonnet 5, Tool `weekly_review` erzwungen | weekStart plus Kontext → summary, patterns, wins, genau ein Hebel | 2 / 10 |
| Nudge Engine | Haiku 4.5, nur Text | Regel-Entscheidung aus dem Client (Art, Habit, Serie) → ein Satz | 20 / 100 |

Gemeinsam: System-Prompt mit Prinzipien, Ton und Sicherheitsblock, `cache_control: ephemeral` auf dem System-Prompt, Gedankenstrich-Filter auf allen Ausgaben, Einwilligung serverseitig geprüft, Krisenfilter vor dem Modellaufruf.

## Nudge- und Schwierigkeitsregeln (getestet in `src/core/__tests__`)

- 1 verpasster Tag vor heute: gentle
- 2 oder mehr: proactive_coach plus 2-Minuten-Version auf der Karte
- Meilensteine 3, 7, 14, 21, 30, 60, 90, 180, 365: celebrate
- Tag 10 bis 21 mit Quote über 60 %: plateau-Begleitung
- Goldilocks: unter 50 % in 7 Tagen (ab 5 bewerteten Tagen) senkt automatisch; über 90 % in 14 Tagen schlägt Steigern vor
- Beste Erinnerungszeit: häufigste Check-in-Stunde ab 5 Datenpunkten

## Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| KI-Kosten laufen weg | Rate Limits pro Nutzer in `ai_usage`, kleines Modell für Nudges, Caching, Kontext auf 12 kB begrenzt |
| Nutzer teilen sensible Gesundheitsdaten | Kein Pflichtfeld dafür, Krisenfilter, Gedächtnis ohne Gesundheitsdaten (Prompt-Regel), Nutzer sieht und löscht alles |
| Sync-Konflikte | Server gewinnt, lokale Einträge ohne Gegenstück bleiben; Logs eindeutig je Habit und Tag |
| Store-Ablehnung wegen "medizinischem Rat" | Klare Formulierung als Gewohnheits-Coach, kein Gesundheitsversprechen |
| Marken-Nähe zum Buch | Eigener Name, nur Prinzipien, Prompt-Verbot von Titel und Autor |
| Expo SDK 57 ist neu | Alle Pakete per `expo install` versionsgeprüft, Typecheck und Tests grün |

## MVP-Abgrenzung

Drin (Phase 1 und 2): Onboarding, Habits anlegen und bearbeiten, Abbau-Modus, Check-in mit Reflexion, Streaks, Identitäts-Stimmen, Nudges, adaptive Schwierigkeit, Heatmap, 1-%-Kurve, Wochenreview, lokale Erinnerungen, Coach-Chat mit Vorschlägen und Gedächtnis, Login und Sync, Export und Löschung, Zugangscodes, DE und EN.

Nicht drin (Phase 3 und 4): Sprach-Coach (Audio), Accountability-Partner und Habit Contract als UI (Tabellen fertig), Challenges, RevenueCat-Paywall, Server-Push, PostHog-Events, App-Store-Assets.
