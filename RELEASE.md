# Freigabe — was vor jedem Push geprüft wird

Jeder Push auf `lexio-neu/main` löst ein Vercel-Deployment aus. Deshalb gilt:
**kein ungeprüfter Push.** Diese Checkliste ist die Abnahme; `AGENTS.md`
verweist darauf.

## 1. Pflicht-Gates (ohne Ausnahme)

```bash
npm run freigabe      # lint → test → build
```

Das Skript bricht beim ersten Fehler ab. Ein grüner Lauf heißt: ESLint ohne
Fehler, alle Tests grün, Produktions-Build erfolgreich.

Zusätzlich, wenn `.env` vorhanden ist:

```bash
node --env-file=.env scripts/db-pruefen.mjs   # Migrationen wirklich in der DB?
npm run toten-code                            # ungenutzte Exporte/Dateien
```

## 2. Live-Smoke-Test gegen den eigenen Build

Nicht `npm run dev` benutzen, sondern den gebauten Stand:

```bash
PORT=3100 npm start
```

Dann im Browser (Desktop **und** 360 px breit) genau diese fünf Wege:

| Weg | Was geprüft wird |
|---|---|
| Anmelden | E-Mail/Passwort funktioniert, danach landet man auf der Übersicht |
| Lernen | Karte aufdecken, bewerten, XP und Streak zählen, Runde endet sauber |
| Import | kleine CSV/TSV hochladen, Vorschau stimmt, Karten sind danach da |
| Podcast | Skript wird erzeugt, Grundsprache wirkt, Download enthält Text |
| Export | CSV-Export lädt herunter und enthält die Karten |

Dazu der Fehlerweg: eine Seite mit abgeschalteter API oder falschem Set
muss eine verständliche Meldung mit nächstem Schritt zeigen, keine leere
Fläche. Kein waagerechter Bildlauf bei 360 px.

## 3. Nach dem Push

1. Statuscode **und Inhalt** prüfen — nicht nur „Push war erfolgreich“.
   Der neue Code steckt in einem Vercel-Chunk; nachsehen, ob der neue Text
   dort wirklich ankommt.
2. Bei Änderungen unter `lexio-app/` oder in geteilten Dateien (`lib/`):
   APK neu bauen. Reine Web-Änderungen unter `app/` brauchen keinen
   Gradle-Build.

## 4. Wenn etwas schiefgeht

`git revert <hash>` und erneut pushen — kein Force-Push. Die Ursache in
`OFFENE-PUNKTE.md` festhalten, damit sie nicht ein zweites Mal passiert.
