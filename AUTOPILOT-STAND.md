# Autopilot-Stand

Fortschrittsdatei für den autonomen Lauf (siehe `AGENTS.md`, Abschnitt
„Autonomer Lauf“). Nach jedem erledigten Schritt aktualisieren und
mitcommitten. Kiro hat kein Gedächtnis zwischen Sitzungen — was hier nicht
steht, ist verloren.

## Position

- **Phase 1 (Fundament)** aus dem 90-Tage-Vorschlag: A1, A2, A4, B5, C5,
  D1, D2, **H3** erledigt. Offen: **H1** — braucht eine Entscheidung.
- **Phase 2** aus dem Plan (Inhalt und Import) ist abgeschlossen. Phase 3,
  4, 5, 6 ebenfalls. Phase 7 ist nachrangig.
- Letzter Stand im Repo: siehe `git log --oneline -5`.

## Als Nächstes

Nichts ohne Entscheidung. Der nächste geplante Punkt ist H1
(Event-Tracking); die Frage dazu steht unten.

Danach ohne Produktentscheid machbar:

1. **C1 — Import-Flow prüfen.** Vorschau, Fehler pro Zeile, Duplikate gegen
   die vorhandene Importseite messen; nur beheben, was wirklich fehlt.

## Wartet auf eine Entscheidung des Nutzers

- **H1 — Event-Tracking minimal:** eigener Event-Tisch in Supabase
  (DSGVO-freundlich, kein Anbieter) oder externer Dienst? Ohne diese
  Entscheidung nicht anfangen.
- **„Plus“ im Designwunsch:** gemeint ist vermutlich der Knopf
  `/karteikarten-hinzufuegen`; unklar bleibt, wo genau das Plus hin soll.
- **Podcast-Audio:** Groq-TTS (Lizenz/Modelllimits, kein natives Deutsch)
  — erst nach Entscheidung.
- **APK-Gerätetest:** kein Gerät per `adb` verbunden.

## Zuletzt erledigt

- 2026-12-08 — **H3 Release-Gates:** `npm run freigabe` (lint → test →
  build) und `RELEASE.md` mit Live-Smoke-Test und Prüfung nach dem Push.
- 2026-12-08 — Autopilot-Regeln in `AGENTS.md`, diese Datei.
- 2026-12-08 — Responsive-Audit-Reste: 14 px auf `/anmelden`, 44-px-Fußlinks,
  404 ohne 1-px-Überlauf (`bde0150`).
- 2026-12-08 — Quäl-Wort-Marke an der einzelnen Karte (`7e663a9`).
- 2026-12-08 — C5: Übersicht zeigt Ladefehler mit „Erneut versuchen“ statt
  Leer-Ansicht (`8386690`).
