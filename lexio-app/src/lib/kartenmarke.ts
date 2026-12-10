/**
 * Welche Marke traegt eine Lernkarte?
 *
 * Dieselbe Regel wie im Web (`app/(app)/lernen/[set]/lernen-seite.tsx`):
 *
 *   - `leech` ist die harte Problemkarte – sie erscheint nicht mehr in der
 *     normalen Runde und traegt „Problemskarte".
 *   - steht die Karte nur im Minus (`fehler >= 1`), ist sie ein Quael-Wort,
 *     laeuft aber weiter in der normalen Runde mit.
 *
 * Die Reihenfolge ist Absicht: eine Problemkarte ist immer auch ein
 * Quael-Wort, aber die schaerfere Marke gewinnt. Sonst stuende an derselben
 * Karte zweimal dieselbe Aussage in zwei Farben.
 *
 * Ausgelagert, weil die Entscheidung ohne React pruefbar sein soll – die App
 * haelt ihre Regeln in `src/lib/` und testet sie unter `tests/`.
 */
export type MarkenKarte = {
  leech: boolean;
  /** Wie oft die Karte im Minus steht. Fehlt, wenn die Route ihn nicht liefert. */
  fehler?: number;
};

export function problemMarke(karte: MarkenKarte): string | null {
  if (karte.leech) return "Problemskarte";
  if ((karte.fehler ?? 0) >= 1) return "Quäl-Wort";
  return null;
}
