# Autopilot-Stand

Fortschrittsdatei für den autonomen Lauf (siehe `AGENTS.md`, Abschnitt
„Autonomer Lauf“). Nach jedem erledigten Schritt aktualisieren und
mitcommitten. Kiro hat kein Gedächtnis zwischen Sitzungen — was hier nicht
steht, ist verloren.

## Position

- **Phase 1 (Fundament)** aus dem 90-Tage-Vorschlag: A1, A2, A4, B5, C5,
  D1, D2, H3, **H1** erledigt.
- **Phase 2** aus dem Plan (Inhalt und Import) ist abgeschlossen. Phase 3,
  4, 5, 6 ebenfalls. Phase 7 ist nachrangig.
- Letzter Stand im Repo: siehe `git log --oneline -5`.

## Als Nächstes

1. **C1 — Import-Flow prüfen.** Vorschau, Fehler pro Zeile, Duplikate gegen
   die vorhandene Importseite messen; nur beheben, was wirklich fehlt.
   Kein Produktentscheid nötig.
2. Danach ist aus dem 90-Tage-Vorschlag nur noch zu prüfen, ob die
   Restpunkte (F4, E-Reihe) ohne Entscheidung machbar sind.

## Wartet auf eine Entscheidung des Nutzers

- **„Plus“ im Designwunsch:** gemeint ist vermutlich der Knopf
  `/karteikarten-hinzufuegen`; unklar bleibt, wo genau das Plus hin soll.
- **Podcast-Audio:** Groq-TTS (Lizenz/Modelllimits, kein natives Deutsch)
  — erst nach Entscheidung.
- **APK-Gerätetest:** kein Gerät per `adb` verbunden.

## Zuletzt erledigt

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
