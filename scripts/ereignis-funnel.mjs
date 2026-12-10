/**
 * Ereignis-Funnel auslesen (Backlog H1).
 *
 *   npm run funnel
 *
 * Warum ein Skript und keine Seite in der App: der Funnel zeigt Zahlen über
 * alle Konten. Dafuer einen Zugang in der App zu bauen hiesse, eine
 * Betreiberrolle zu erfinden, die es sonst nirgends gibt. Die Management-API
 * ist der Ort, an dem dieses Recht ohnehin schon liegt (Migrationen laufen
 * dort).
 *
 * Gelesen wird die View `ereignis_uebersicht` aus Migration 020. Sie ist
 * bewusst nicht an anon/authenticated freigegeben: sie läuft mit den Rechten
 * ihres Eigentümers und würde sonst alle Konten offenlegen.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const token = process.env.SUPABASE_ACCESS_TOKEN;

if (!url || !token) {
  console.error("NEXT_PUBLIC_SUPABASE_URL und SUPABASE_ACCESS_TOKEN fehlen. .env laden.");
  process.exit(1);
}

const ref = new URL(url).hostname.split(".")[0];

async function frage(sql) {
  const antwort = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  if (!antwort.ok) {
    throw new Error(`Management-API antwortet mit ${antwort.status}: ${await antwort.text()}`);
  }
  return antwort.json();
}

const reihenfolge = [
  "registrierung",
  "aktivierung",
  "lernrunde",
  "import",
  "podcast",
  "export",
  "fehler",
];

let zeilen;
try {
  zeilen = await frage(
    "select name, letzte_7_tage, letzte_30_tage, gesamt, konten from public.ereignis_uebersicht",
  );
} catch (fehler) {
  if (/ereignis_uebersicht|does not exist/i.test(String(fehler))) {
    console.error("Die Ereignis-View fehlt. Zuerst `npm run db:migrieren` ausführen.");
    process.exit(1);
  }
  throw fehler;
}

if (!Array.isArray(zeilen) || zeilen.length === 0) {
  console.log("Noch keine Ereignisse. Sobald jemand lernt, füllt sich die Tabelle.");
  process.exit(0);
}

const nachName = new Map(zeilen.map((z) => [z.name, z]));
const basis = Number(nachName.get("registrierung")?.konten ?? 0) || 0;

const kopf = ["Ereignis", "Konten", "7 Tage", "30 Tage", "gesamt", "von Registrierten"];
const breiten = [15, 8, 8, 9, 8, 19];

function zeile(werte) {
  return werte
    .map((wert, i) => (i === 0 ? String(wert).padEnd(breiten[i]) : String(wert).padStart(breiten[i])))
    .join("  ");
}

console.log(zeile(kopf));
console.log(breiten.map((b) => "-".repeat(b)).join("  "));

for (const name of reihenfolge) {
  const eintrag = nachName.get(name);
  if (!eintrag) continue;
  const konten = Number(eintrag.konten ?? 0);
  const anteil = basis > 0 ? `${Math.round((konten / basis) * 100)} %` : "–";
  console.log(
    zeile([
      name,
      konten,
      eintrag.letzte_7_tage ?? 0,
      eintrag.letzte_30_tage ?? 0,
      eintrag.gesamt ?? 0,
      basis > 0 && name !== "registrierung" ? anteil : name === "registrierung" ? "100 %" : "–",
    ]),
  );
}

console.log(
  "\nKonten = verschiedene Konten mit mindestens einem Ereignis. " +
    "Einmal-Ereignisse (registrierung, aktivierung) zählen auch dann, " +
    "wenn der Browser nie eine Sitzung bekommen hat.",
);
