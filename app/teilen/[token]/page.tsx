import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import styles from "./teilen.module.css";

type Ctx = { params: Promise<{ token: string }> };

type Geteilt = {
  name: string;
  sprache: { name: string };
  kartenAnzahl: number;
  karten: Array<{ frage: string; antwort: string; beispielsatz?: string | null; beispielUebersetzung?: string | null }>;
};

/*
 * `cache` dedupliziert den Abruf innerhalb eines Requests: Metadaten und
 * Seite brauchen dieselben Daten, ohne dass die RPC zweimal läuft.
 */
const lade = cache(async (token: string): Promise<Geteilt | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("geteiltes_set_abrufen", { p_token: token });
  if (error || !data) return null;
  return data as Geteilt;
});

export async function generateMetadata({ params }: Ctx): Promise<Metadata> {
  const { token } = await params;
  const set = await lade(token);
  if (!set) return { title: "Geteiltes Set nicht gefunden · Lexio", robots: { index: false, follow: false } };
  const titel = `${set.name} – Vokabelset teilen`;
  const beschreibung = `${set.kartenAnzahl} Vokabeln (${set.sprache?.name ?? "Sprache"}) auf Lexio lernen oder ins eigene Konto kopieren.`;
  return {
    title: `${titel} · Lexio`,
    description: beschreibung,
    robots: { index: false, follow: false },
    openGraph: { title: `${titel} · Lexio`, description: beschreibung, type: "website" },
  };
}

export default async function GeteiltesSetSeite({ params }: Ctx) {
  const { token } = await params;
  const set = await lade(token);

  if (!set) {
    return (
      <main className={styles.seite}>
        <div className={styles.karte}>
          <p className={styles.marke}>Lexio</p>
          <h1 className={styles.titel}>Dieses geteilte Set wurde nicht gefunden</h1>
          <p className={styles.text}>Der Link ist ungültig oder das Teilen wurde deaktiviert.</p>
          <div className={styles.aktionen}>
            <Link href="/" className={styles.knopf}>Zu Lexio</Link>
          </div>
        </div>
      </main>
    );
  }

  const kopierenLink = `/teilen/${encodeURIComponent(token)}/kopieren`;
  const vorschau = set.karten.slice(0, 12);

  return (
    <main className={styles.seite}>
      <article className={styles.karte}>
        <header className={styles.kopf}>
          <Link href="/" className={styles.marke}>Lexio</Link>
          <span className={styles.badge}>Geteiltes Vokabelset</span>
        </header>

        <h1 className={styles.titel}>{set.name}</h1>
        <p className={styles.meta}>
          <span>{set.kartenAnzahl} Vokabeln</span>
          <span className={styles.metaPunkt} aria-hidden="true">·</span>
          <span>{set.sprache?.name ?? "Sprache"}</span>
        </p>

        <p className={styles.text}>
          Dieses Set wurde mit dir geteilt. Sieh dir die Vokabeln an oder kopiere sie in dein eigenes
          Lexio-Konto – dort kannst du sie lernen, bearbeiten und ergänzen.
        </p>

        <div className={styles.aktionen}>
          <Link href={kopierenLink} className={styles.knopf}>In mein Konto kopieren</Link>
          <Link href="/" className={styles.knopfLeise}>Lexio entdecken</Link>
        </div>
        <p className={styles.klein}>Kostenlos · Kein Abo nötig · Du brauchst nur ein Lexio-Konto.</p>

        <section className={styles.vorschau} aria-labelledby="vorschau-titel">
          <div className={styles.vorschauKopf}>
            <h2 id="vorschau-titel" className={styles.vorschauTitel}>Vorschau</h2>
            <span className={styles.vorschauZaehler}>
              {vorschau.length} von {set.kartenAnzahl}
            </span>
          </div>
          <ul className={styles.liste}>
            {vorschau.map((k, i) => (
              <li key={`${k.frage}-${i}`} className={styles.eintrag}>
                <span className={styles.frage}>{k.frage}</span>
                <span className={styles.pfeil} aria-hidden="true">→</span>
                <span className={styles.antwort}>{k.antwort}</span>
              </li>
            ))}
          </ul>
          {vorschau.length === 0 && (
            <p className={styles.mehr}>Dieses Set enthält noch keine Vokabeln.</p>
          )}
          {set.kartenAnzahl > vorschau.length && (
            <p className={styles.mehr}>+ {set.kartenAnzahl - vorschau.length} weitere Vokabeln im vollständigen Set.</p>
          )}
        </section>

        <footer className={styles.fuss}>
          <p className={styles.fussText}>Set kopieren und direkt loslernen.</p>
          <Link href={kopierenLink} className={styles.knopf}>Set kopieren</Link>
        </footer>
      </article>
    </main>
  );
}
