"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { holeJson } from "@/lib/api-client";
import styles from "../teilen.module.css";

export default function KopierenClient({ token }: { token: string }) {
  const router = useRouter();
  const [fehler, setFehler] = useState<string | null>(null);
  const [versuch, setVersuch] = useState(0);

  useEffect(() => {
    let aktiv = true;
    (async () => {
      try {
        const antwort = await holeJson<{ set: { slug: string } }>(
          `/api/teilen/${encodeURIComponent(token)}/kopieren`,
          undefined,
          { method: "POST" },
        );
        if (!aktiv) return;
        router.replace(`/wortschatz/${encodeURIComponent(antwort.set.slug)}`);
      } catch (e) {
        if (!aktiv) return;
        setFehler(e instanceof Error ? e.message : "Set konnte nicht kopiert werden.");
      }
    })();
    return () => { aktiv = false; };
  }, [router, token, versuch]);

  return (
    <main className={styles.seite}>
      <div className={`${styles.karte} ${styles.kopierenKarte}`}>
        <p className={styles.marke}>Lexio</p>

        {fehler ? (
          <>
            <h1 className={styles.titel}>Das hat nicht geklappt</h1>
            <p className={styles.text}>{fehler}</p>
            <div className={styles.aktionen}>
              <button
                type="button"
                className={styles.knopf}
                onClick={() => {
                  setFehler(null);
                  setVersuch((v) => v + 1);
                }}
              >
                Erneut versuchen
              </button>
              <Link href="/" className={styles.knopfLeise}>Zur Startseite</Link>
            </div>
          </>
        ) : (
          <>
            <div className={styles.ladeKreis} aria-hidden="true" />
            <h1 className={styles.titel}>Set wird kopiert…</h1>
            <p className={styles.text}>
              Einen Moment – das Set wird in dein Konto übernommen und gleich geöffnet.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
