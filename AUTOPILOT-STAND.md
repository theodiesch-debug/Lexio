# Autopilot-Stand

Fortschrittsdatei für den autonomen Lauf (siehe `AGENTS.md`, Abschnitt
„Autonomer Lauf“). Nach jedem erledigten Schritt aktualisieren und
mitcommitten. Kiro hat kein Gedächtnis zwischen Sitzungen — was hier nicht
steht, ist verloren.

## Position

- **Phase 1 (Fundament)** aus dem 90-Tage-Vorschlag: A1, A2, A4, B5, C1,
  C5, D1, D2, H1, H3 erledigt.
- **Phase 2** aus dem Plan (Inhalt und Import) ist abgeschlossen. Phase 3,
  4, 5, 6 ebenfalls. Phase 7 ist nachrangig.
- **Phase 7** (App): software-seitig abgeschlossen; auf Wunsch des Nutzers
  vom 2026-12-10 wird sie weitergebaut. Erledigt: B5-Marke
  („Quäl-Wort") auf der Lernkarte, Set teilen im Set-Dialog.
- `LEXIO-PLAN.md` und `OFFENE-PUNKTE.md` enthalten keinen offenen Punkt
  mehr, der ohne Entscheidung machbar wäre. Was bleibt, ist extern
  blockiert (SMTP/OAuth, `NEXT_PUBLIC_SITE_URL`, `USP_ZUGANG`).
- Letzter Stand im Repo: siehe `git log --oneline -5`.

## Als Nächstes

Der Autopilot ist angehalten. Der Nutzer hat **Phase 7** als Richtung
gewählt.

Nächste App-Lücken gegenüber dem Web (Auswahl ist eine Produktentscheidung):

1. **Geräteabnahme** weiter offen: kein `adb`-Gerät, kein Apple-Konto. Web
   und App sind funktional gleichauf (Lernen, Teilen, Podcast, Export).

## Wartet auf eine Entscheidung des Nutzers

- **„Plus“ im Designwunsch:** gemeint ist vermutlich der Knopf
  `/karteikarten-hinzufuegen`; unklar bleibt, wo genau das Plus hin soll.
- **Podcast-Audio:** Groq-TTS (Lizenz/Modelllimits, kein natives Deutsch)
  — erst nach Entscheidung. Das Skript selbst läuft wieder.
- **APK-Gerätetest:** kein Gerät per `adb` verbunden.
- **„F4“ und „E-Reihe“** aus dem 90-Tage-Vorschlag stehen in keinem
  Dokument im Repo — ohne den Vorschlag nicht bestimmbar.

## Zuletzt erledigt

- 2026-12-17 — **Phase 7: Export in der App.** Der Set-Dialog exportiert ein
  Set als CSV (Excel) oder TSV (Anki/Quizlet) über den bestehenden
  `/api/sets/[slug]/export`. Nativ wird die Datei in den Cache geschrieben
  und per System-Teilen angeboten (`expo-file-system` + `expo-sharing`);
  im Web als normaler Download. Ereignis `export` erst nach Erfolg.
  Geprüft: `tsc`, `expo lint`, 42/0 Tests; Expo-Web 360/1280 px ohne
  Überlauf, CSV-Download funktioniert; Export-Route liefert CSV/TSV
  korrekt (Bearer-Token); `npm run freigabe` grün (297/0). Release-APK
  neu gebaut (17. Dez 2026).
- 2026-12-14 — **Phase 7: Lern-Podcast in der App.** Der Set-Dialog kann
  ein Lern-Podcast-Skript erzeugen (bestehender Endpunkt
  `/api/podcast/skript`), anzeigen und teilen/kopieren. Kein neuer
  Endpunkt, keine neue Abhängigkeit; Audio bleibt bewusst aus. Das
  Ereignis `podcast` wird erst nach Erfolg gemeldet. Geprüft: `tsc`,
  `expo lint`, 42/0 Tests, Expo-Web bei 360 px und 1280 px ohne
  Überlauf, `npm run freigabe` grün. Release-APK neu gebaut (14. Dez 2026).
- 2026-12-10 — **Phase 7: Set teilen in der App.** Der Set-Dialog hat
  „Teilen“ als vierte Aktion (nur bei eigenen Sets): Status laden, Link
  anlegen, Link teilen (System-Teilen, im Browser Zwischenablage), Link
  wieder deaktivieren. Der Link steht als markierbarer Text im Dialog –
  die Rückfallebene, die nie scheitert. Regel für den Link in
  `lexio-app/src/lib/teilen.ts`, drei Tests. Geprüft: App-Gates (`tsc`,
  `expo lint`, 42/0 Tests), API-Weg mit Bearer-Token (GET/POST/DELETE,
  öffentliche Seite zeigt das Set, nach Deaktivierung nicht mehr), Dialog
  bei 360 px und 1280 px ohne Überlauf, Panel-Zustand nach Wiederöffnen
  korrekt. Geräteabnahme weiter ohne Hardware offen.
- 2026-12-10 — **Phase 7: Quäl-Wort-Marke in der App.** Die Lernkarte
  zeigt jetzt wie im Web „Quäl-Wort“, sobald die Karte im Minus steht;
  „Problemskarte“ (leech) bleibt die schärfere Marke. Regel in
  `lexio-app/src/lib/kartenmarke.ts`, drei Tests. App-Gates: `tsc` sauber,
  `expo lint` sauber, `npm test` 39/0. Web-Ziel bei 360 px ohne Überlauf
  geladen; Geräteabnahme weiterhin ohne Hardware offen.
- 2026-12-10 — **Groq-Modelle erneuert.** `llama-3.3-70b-versatile` ist bei
  Groq abgeschaltet (HTTP 404, live gemessen). Beispielsätze laufen jetzt
  über `openai/gpt-oss-20b`, Podcast-Skripte über `openai/gpt-oss-120b`
  (2000 Tokens + `reasoning_effort: low`, sonst bleibt nach der Denkphase
  kein JSON übrig). Live geprüft: Beispielsatz `quelle = ki`, Podcast liefert
  Titel und Skript; auf Vercel nach dem Push beides mit Inhalt bestätigt.

- 2026-12-10 — **C1 Import-Flow geprüft.** Vorschau (editierbare Zeilen),
  Fehler pro Zeile und Duplikate (im Stapel und gegen das Set) funktionieren;
  ein Duplikat blockiert den ganzen Stapel, die betroffene Zeile wird rot
  markiert, nichts wird halb gespeichert. Gefunden und behoben: mehr als
  100 Wörter wurden abgelehnt (`Maximal 100 Wortpaare pro Anfrage`), obwohl
  die Oberfläche Wortlisten bis 500 kB annimmt. Grenze auf 500 angehoben,
  live geprüft: 101 Wörter gespeichert, 360 px ohne Überlauf.
- 2026-12-10 — **H1 Event-Tracking:** Migration 020 (Tabelle `ereignisse`,
  Trigger für Registrierung/Aktivierung, View `ereignis_uebersicht`),
  `POST /api/ereignisse`, Client-Melder, Funnel über `npm run funnel`.
  Live geprüft: einmalige Ereignisse bleiben einmalig, ohne Anmeldung 401,
  Lernrunde/Export/Podcast/Import melden erst nach Erfolg.
- 2026-12-08 — Responsive-Audit-Reste: 14 px auf `/anmelden`, 44-px-Fußlinks,
  404 ohne 1-px-Überlauf (`bde0150`).
- 2026-12-08 — Quäl-Wort-Marke an der einzelnen Karte (`7e663a9`).
- 2026-12-08 — C5: Übersicht zeigt Ladefehler mit „Erneut versuchen“ statt
  Leer-Ansicht (`8386690`).
