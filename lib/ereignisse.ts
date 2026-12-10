/**
 * Minimales Produkt-Tracking (Backlog H1).
 *
 * Was hier NICHT passiert: Inhalte mitschicken, Sitzungen verfolgen, eine
 * Anbieter-ID setzen. Ein Ereignis ist Name + Konto + Zeit; das Konto setzt
 * der Server aus der Sitzung, nicht der Client aus einem Parameter.
 *
 * Der Aufruf ist bewusst „abschicken und vergessen": Tracking darf niemals
 * eine Lernrunde, einen Import oder einen Export kaputt machen. Schlaegt der
 * Aufruf fehl, fehlt eine Zeile in der Auswertung – die App laeuft weiter.
 */

export const EREIGNISSE = [
  "registrierung",
  "aktivierung",
  "lernrunde",
  "import",
  "podcast",
  "export",
  "fehler",
] as const;

export type Ereignis = (typeof EREIGNISSE)[number];

export function istEreignis(wert: unknown): wert is Ereignis {
  return typeof wert === "string" && (EREIGNISSE as readonly string[]).includes(wert);
}

export function meldeEreignis(name: Ereignis): void {
  if (typeof window === "undefined") return;
  try {
    void fetch("/api/ereignisse", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
      // keepalive: auch ein Wechsel auf die nächste Seite soll das Ereignis
      // nicht abschneiden – genau beim Export und beim Rundenende passiert das.
      keepalive: true,
    }).catch(() => {
      /* absichtlich still */
    });
  } catch {
    /* absichtlich still */
  }
}
