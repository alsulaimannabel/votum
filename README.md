# Votum

**An AI habit coach app.** Every habit you complete is a vote for the person you want to become. One percent better every day, with a coach that actually knows you.

- **React Native + Expo** (iOS, Android and web from one codebase), TypeScript, Expo Router, Reanimated.
- **Offline first:** check-ins, streaks, heatmap, the 1 % curve, nudges, adaptive difficulty and a weekly review all run locally. A rule based coach works without any backend.
- **Supabase backend** (Postgres with row level security, email OTP login, Edge Functions) and the **Claude API only on the server side**: a habit designer, a daily coach with tool use and memory, an insight analyst and a nudge engine.
- 22 unit tests for streaks, nudges and adaptive difficulty.

Status: working prototype, not in the stores. The rest of this README and the app are in German.

---

## Deutsch

KI-gestützte Gewohnheits-App. Arbeitstitel. Jede erledigte Gewohnheit ist eine Stimme für die Identität, die du werden willst.

Kernversprechen: jeden Tag 1 % besser, mit einem Coach, der dich wirklich kennt.

## Stack

| Schicht | Technik | Begründung |
|---|---|---|
| App | React Native, Expo SDK 57, Expo Router, TypeScript | iOS und Android aus einer Codebasis, OTA-Updates, Web-Export für Demos |
| UI | React Native StyleSheet mit eigenem Token-System, Reanimated 4, expo-haptics | Bewusste Abweichung von NativeWind/Tamagui: weniger Build-Komplexität, keine Babel-Plugins, volle Kontrolle über das ruhige Design |
| State | zustand mit AsyncStorage-Persistenz, Sync-Warteschlange | Offline-first: Abhaken funktioniert immer, Sync läuft nach |
| Backend | Supabase (Postgres, Auth per E-Mail-OTP, RLS, Edge Functions) | EU-Region wählbar, alles pro Nutzer isoliert |
| KI | Claude API über Edge Functions | API-Key nur serverseitig, Prompt Caching, Tool Use für strukturierte Ausgaben |
| Push | expo-notifications (lokal geplant) | Erinnerungen laufen ohne Server |
| Analytics | PostHog EU (vorbereitet, Env) | DSGVO-konform |
| Zahlungen | RevenueCat (Phase 3), Zugangscodes jetzt schon | Community-Zugang ohne Store-Abo möglich |

## Schnellstart

```bash
npm install
cp .env.example .env            # ohne Supabase-Werte läuft alles lokal
npx expo start                  # i für iOS-Simulator, a für Android, w für Web
npm test                        # 22 Tests für Streaks, Nudges, adaptive Schwierigkeit
npm run typecheck
```

Ohne Backend läuft die komplette App lokal: Onboarding, Check-ins, Streaks, Heatmap, 1-%-Kurve, Nudges, adaptive Schwierigkeit, Wochenreview und ein regelbasierter Coach-Fallback. Mit Backend kommen echter KI-Coach, Sync, Login und Zugangscodes dazu.

## Backend aufsetzen

1. Supabase-Projekt anlegen (Region Frankfurt).
2. `supabase link --project-ref <ref>` und `supabase db push` (spielt `supabase/migrations/0001_init.sql` ein).
3. Secrets: `cp supabase/.env.example supabase/.env`, Key eintragen, `supabase secrets set --env-file supabase/.env`.
4. Functions deployen: `supabase functions deploy habit-designer daily-coach insight-analyst nudge-engine delete-account`.
5. Auth: E-Mail-Provider mit OTP aktivieren (Magic-Link-Template auf `{{ .Token }}` umstellen).
6. `.env` der App mit URL und Anon-Key füllen.
7. Zugangscodes für die Community: `insert into access_codes (code, max_uses, note) values ('BEISPIELCODE', 500, 'Launch');`

## Architektur

Siehe `docs/ARCHITEKTUR.md` (Übersicht, Datenmodell, Screens und Flows, Prompt-Design der vier Agenten, Risiken, MVP-Abgrenzung) und `docs/TECH_SCHULDEN.md`.

```
src/core        reine Fachlogik, getestet (Streaks, Nudges, Goldilocks, Identitäts-Stimmen)
src/store       zustand-Store, Persistenz, Sync-Warteschlange
src/lib         supabase, ai (4 Agenten-Clients + lokale Fallbacks), auth, sync, notifications, safety
src/app         Expo-Router-Screens: (onboarding), (tabs), habit/new, habit/[id]
src/components  UI-Bausteine, HabitCard mit Animation und Haptik, Heatmap, Sparkline
src/i18n        Deutsch und Englisch
supabase/       Migration mit RLS, Edge Functions, Prompts, Safety
docs/           Architektur, Tech-Schulden, Coach-Evaluationsset
```

## Sicherheit und Datenschutz

- API-Keys nie im Client. `EXPO_PUBLIC_*` enthält nur den öffentlichen Anon-Key, RLS schützt die Daten.
- KI-Verarbeitung nur mit Einwilligung (Onboarding, im Profil widerrufbar, serverseitig geprüft).
- Krisen-Erkennung zweistufig (Client und Server): empathische Antwort, Verweis auf Hilfe, Coaching pausiert 12 Stunden.
- Datenexport (JSON per Share-Sheet) und Konto-Löschung (Edge Function, Cascade) in der App.
- Rate Limits pro Nutzer, Funktion und Tag in `ai_usage`.
- Keine Buchtitel oder Autorennamen in Branding und Prompts.
