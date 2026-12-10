/**
 * Der oeffentliche Link zu einem geteilten Set.
 *
 * Die Web-Seite baut ihn an drei Stellen selbst zusammen
 * (`${window.location.origin}/teilen/${token}`); die App hat kein
 * `window.location`, sondern die API-Basis aus `EXPO_PUBLIC_API_URL`.
 *
 * Deshalb steht die Regel hier einmal und ist pruefbar:
 *
 *   - ein Schraegstrich am Ende der Basis ist erlaubt, aber nicht doppelt,
 *   - der Token wird kodiert, weil er in einem Pfad steht.
 *
 * Der Token kommt aus der Datenbank (UUID-Form); `encodeURIComponent` ist
 * daher keine Rettung, sondern die Zusicherung, dass ein unerwarteter Wert
 * keinen zweiten Pfad aufreisst.
 */
export function teilenLink(basis: string, token: string): string {
  return `${basis.replace(/\/+$/, "")}/teilen/${encodeURIComponent(token)}`;
}
