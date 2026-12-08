"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { farbeVonSprache, nameVonSprache, type SpracheInfo } from "@/lib/sprachen";
import { holeJson, ApiFehler } from "@/lib/api-client";
import { xpFormatieren } from "@/lib/profil";
import type { ProfilDaten } from "@/components/navbar/profil-karte";
import type { TagesXpTyp } from "@/lib/types";
import { IconFlamme, IconLoeschen } from "@/components/icone";
import styles from "./uebersicht.module.css";

type SetZeile = {
  id: string;
  name: string;
  /** Seit 0.1 ein Objekt aus public.sprachen, kein Freitext. */
  sprache: SpracheInfo;
  kartenGesamt: number;
  kartenGelernt: number;
  kartenFaellig: number;
  /**
   * Stufe des Sets, 1–7. Aus 017: der Durchschnitt der Kartenstufen, mit
   * `setLevelAnteil` (0–1) bis zur naechsten Stufe. 0 heisst "keine
   * Karten", nicht "noch nichts gelernt" – die Kachel unterscheidet das.
   *
   * Was hier NICHT mehr steht: `fortschrittProzent`. Der alte Prozentbalken
   * war das Einzige, was es las, und er zaehlt erst ab Stufe 2 – ein Set mit
   * 1500 einmal gesehenen Karten und keinem gelernten zeigte 0 %. Die
   * Route schickt den Wert weiter (andere Seiten lesen ihn), die Kachel
   * braucht ihn nicht mehr.
   */
  setLevel: number;
  setLevelAnteil: number;
  eigenesSet?: boolean;
  /** true, wenn das Set dieser Person gehoert. Aus 003. */
  eigen?: boolean;
  /** Karten dieses Sets mit mindestens einem Fehler (fehler >= 1). */
  quaelAnzahl?: number;
};

type Meldung = { text: string; fehler: boolean } | null;

/**
 * Uebersicht nach Mockup-Screen #0: Begruessung mit echten XP- und
 * Streak-Badges, grosse Karteikarten-Karte, darunter das Raster aller Sets.
 *
 * Zwei Dinge, die vorher fest verdrahtet waren und jetzt nicht mehr:
 *   - "Hallo Theo" und "6777 XP / 18 Tage Streak" kommen aus /api/profil.
 *   - "Lerne heute 10 neue Wörter" wird aus der Zahl der faelligen Karten
 *     gebildet. Die 10 waren ein Mockup-Wert; niemand mit drei faelligen
 *     Karten soll vorgesetzt bekommen werden, sich zehn vorzunehmen.
 */
export default function Uebersicht() {
  const router = useRouter();

  const [sets, setSets] = useState<SetZeile[]>([]);
  const [profil, setProfil] = useState<ProfilDaten | null>(null);
  const [tages, setTages] = useState<TagesXpTyp | null>(null);
  const [laden, setLaden] = useState(true);
  /*
   * Ein eigener Fehlerzustand fuer die Set-Liste. Vorher landete ein
   * fehlgeschlagener Abruf nur in der verschwindenden Meldung, und darunter
   * stand die Leer-Ansicht "Starte in unter 2 Minuten" – ein Netzfehler sah
   * damit aus wie ein frisches Konto. Der Fehler braucht eine eigene Flaeche
   * und einen Knopf, der ihn noch einmal versucht.
   */
  const [ladeFehler, setLadeFehler] = useState<string | null>(null);
  const [ladeAnlass, setLadeAnlass] = useState(0);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [loescht, setLoescht] = useState<string | null>(null);

  const ladeSets = useCallback(async () => {
    try {
      /*
       * Bewusst ohne Ersatzwert: mit `[]` wuerde ein Serverfehler als leere
       * Liste durchgehen, und die Uebersicht zeigte wieder das frische Konto
       * statt des Fehlers. Ohne Ersatzwert wirft holeJson, und der catch
       * setzt die Fehlerflaeche.
       */
      const daten = await holeJson<SetZeile[]>("/api/karteikarten");
      setSets(Array.isArray(daten) ? daten : []);
      setLadeFehler(null);
    } catch (fehler) {
      setLadeFehler(
        fehler instanceof ApiFehler
          ? fehler.message
          : "Die Sets konnten nicht geladen werden. Bitte Verbindung prüfen.",
      );
    }
  }, []);

  function erneutLaden() {
    setLaden(true);
    setLadeFehler(null);
    setLadeAnlass((n) => n + 1);
  }

  useEffect(() => {
    let abgebrochen = false;

    /*
     * Nur die Set-Liste ist Pflicht. Profil und Tagesziel sind Beiwerk und
     * bekommen ihren eigenen catch: faellt eine der beiden Routen aus, soll
     * das nicht die gesamte Uebersicht samt Sets verhindern.
     */
    Promise.all([
      holeJson<SetZeile[]>("/api/karteikarten"),
      holeJson<ProfilDaten | null>("/api/profil", null).catch(() => null),
      holeJson<TagesXpTyp | null>("/api/tages-xp", null).catch(() => null),
    ])
      .then(([setDaten, profilDaten, tagesDaten]) => {
        if (abgebrochen) return;
        setSets(Array.isArray(setDaten) ? setDaten : []);
        setProfil(profilDaten);
        setTages(tagesDaten);
        setLadeFehler(null);
      })
      .catch((fehler) => {
        /*
         * 401 behandelt holeJson selbst: der Browser wird zur Anmeldung
         * geschickt, es gibt nichts anzuzeigen. Alles andere ist ein echter
         * Ladefehler und bekommt die Fehlerflaeche mit Wiederholen-Knopf.
         */
        if (abgebrochen) return;
        if (fehler instanceof ApiFehler && fehler.status === 401) return;
        setLadeFehler(
          fehler instanceof ApiFehler
            ? fehler.message
            : "Die Sets konnten nicht geladen werden. Bitte Verbindung prüfen.",
        );
      })
      .finally(() => {
        if (!abgebrochen) setLaden(false);
      });

    return () => {
      abgebrochen = true;
    };
  }, [ladeAnlass]);

  // Meldung verschwindet von selbst, sonst bleibt sie bis zum Neuladen stehen.
  useEffect(() => {
    if (!meldung) return;
    const t = setTimeout(() => setMeldung(null), 4000);
    return () => clearTimeout(t);
  }, [meldung]);

  const [loeschZiel, setLoeschZiel] = useState<SetZeile | null>(null);
  const loeschRef = useRef<HTMLDivElement>(null);

  // Fokus in den Dialog, damit Escape und Tab dort wirken und die Kacheln
  // nicht weiter bedienbar sind, waehrend das Fenster offen steht.
  useEffect(() => {
    if (!loeschZiel) return;

    loeschRef.current?.focus();

    const aufTaste = (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Escape" && !loescht) {
        ereignis.preventDefault();
        setLoeschZiel(null);
      }
    };
    document.addEventListener("keydown", aufTaste);
    return () => document.removeEventListener("keydown", aufTaste);
  }, [loeschZiel, loescht]);

  async function setLoeschen(set: SetZeile) {
    /*
     * Der Bestaetigungsdialog ist die eigene Frage "Wirklich loeschen?" –
     * kein window.confirm. Der Browser-Dialog waere von der Seite geloest,
     * haette die Schrift des Systems statt des Designs und liesse sich nicht
     * mit der Karte abstimmen, auf die er sich bezieht.
     *
     * Kein Loesch-Knopf fuer fremde oder globale Sets: die Datenbank lehnt es
     * ab, aber ein Knopf, der immer einen Fehler produziert, ist eine
     * Beleidigung der Bedienung.
     */
    if (!set.eigen) return;

    setLoeschZiel(set);
  }

  async function loeschenBestaetigt(set: SetZeile) {
    setLoescht(set.id);
    try {
      await holeJson(`/api/sets/${encodeURIComponent(set.id)}`, null, { method: "DELETE" });
      setLoeschZiel(null);
      setMeldung({ text: `„${set.name}" geloescht.`, fehler: false });
      await ladeSets();
    } catch (fehler) {
      setMeldung({
        text:
          fehler instanceof ApiFehler
            ? fehler.message
            : "Set konnte nicht geloescht werden. Bitte Verbindung pruefen.",
        fehler: true,
      });
    } finally {
      setLoescht(null);
    }
  }

  // Das Set mit den meisten faelligen Karten gewinnt: "Weiter lernen" soll
  // dort landen, wo es etwas zu tun gibt.
  const naechstes = [...sets]
    .filter((s) => s.kartenFaellig > 0)
    .sort((a, b) => b.kartenFaellig - a.kartenFaellig)[0];

  const faelligGesamt = sets.reduce((sum, s) => sum + (s.kartenFaellig || 0), 0);

  // "Lerne heute 12 Wörter" oder "Alles gelernt" – die Zahl kommt aus den
  // Daten, nicht aus dem Mockup. Bei einem Ladefehler darf hier nicht der
  // Leer-Text stehen: "Starte mit deinem ersten Set" waere eine falsche
  // Aussage ueber ein Konto, dessen Sets nur gerade nicht ankommen.
  const lernText = ladeFehler
    ? "Die Sets konnten gerade nicht geladen werden."
    : faelligGesamt
      ? `Lerne heute ${faelligGesamt} ${faelligGesamt === 1 ? "Wort" : "Wörter"}.`
      : naechstes
        ? `Du bist auf dem neuesten Stand. ${naechstes.kartenGelernt} von ${naechstes.kartenGesamt} Karten gelernt.`
        : "Starte mit deinem ersten Set – in unter 2 Minuten bist du in der ersten Lernrunde.";

  // Der Quael-Einstieg erscheint nur, wenn es ueberhaupt Quael-Woerter gibt.
  // Fuehren soll das Set mit den meisten: dort gibt es am meisten zu holen.
  const quaelGesamt = sets.reduce((sum, s) => sum + (s.quaelAnzahl ?? 0), 0);
  const quaelSet = [...sets]
    .filter((s) => (s.quaelAnzahl ?? 0) > 0)
    .sort((a, b) => (b.quaelAnzahl ?? 0) - (a.quaelAnzahl ?? 0))[0];

  /*
   * Tagesziel: dieselbe Zahl, die auch die Statistikseite zeigt. Auf der
   * Uebersicht ist sie der Grund, heute ueberhaupt anzufangen – dort steht
   * sie deshalb direkt neben "Weiter lernen", nicht zwei Klicks entfernt.
   */
  const tagesZiel = tages && tages.ziel > 0 ? tages.ziel : 0;
  const tagesErreicht = tages?.erreicht ?? 0;
  const tagesProzent = tagesZiel > 0 ? Math.min(100, Math.round((tagesErreicht / tagesZiel) * 100)) : 0;
  const tagesFertig = tagesZiel > 0 && tagesErreicht >= tagesZiel;

  return (
    <div className={styles.seite}>
      {/*
       * Die vier Bloecke oben laufen nacheinander von links herein
       * (`.rein` in CSS, Versatz ueber --reinVersatz): Begruessung, Karte,
       * Quael-Banner, Test-Banner. Die Reihenfolge folgt dem Lesefluss,
       * nicht der Dateianordnung – wer die Seite oeffnet, soll erst
       * begruessungs-, dann handlungsorientiert blicken.
       */}
      <header
        className={`${styles.begruessung} ${styles.rein}`}
        style={{ ["--reinVersatz" as string]: "0ms" } as React.CSSProperties}
      >
        <div className={styles.begruessungText}>
          <h1 className={styles.begruessungHallo}>
            {profil ? `Hallo ${profil.vorname},` : "Hallo,"}
          </h1>
          <p className={styles.begruessungUnter}>Schön, dass du wieder da bist!</p>
        </div>
        {profil ? (
          <div className={styles.abzeichen}>
            <span className={styles.abzeichenEintrag}>
              <i className="fa-solid fa-bolt" aria-hidden="true" />
              <span className={styles.abzeichenZahl}>{xpFormatieren(profil.xp)}</span> XP
            </span>
            <span className={styles.abzeichenEintrag}>
              <i className="fa-solid fa-fire" aria-hidden="true" />
              {profil.streak} {profil.streak === 1 ? "Tag" : "Tage"} Streak
            </span>
          </div>
        ) : laden ? (
          <div className={styles.abzeichen} aria-hidden="true">
            <span className={`${styles.skelettPille} ${styles.skelettPilleBreit}`} />
            <span className={styles.skelettPille} />
          </div>
        ) : null}
      </header>

      <section
        className={`${styles.karte} ${styles.rein}`}
        style={{ ["--reinVersatz" as string]: "80ms" } as React.CSSProperties}
      >
        <div className={styles.karteText}>
          <h2 className={styles.karteTitel}>Karteikarten</h2>
          {/*
           * Solange Sets und Profil unterwegs sind, steht hier kein Text:
           * `lernText` wuerde aus dem leeren Zustand „Lege dein erstes Set
           * an" zaehlen – eine Anweisung an jemanden, der noch gar nicht
           * weiss, ob er Sets hat. Zwei Balken mit der spaeteren Zeilenlaenge
           * halten die Flaeche, bis die Zahl da ist.
           */}
          {laden ? (
            <div aria-hidden="true">
              <div className={`${styles.skelettZeile} ${styles.skelettZeileLang}`} />
              <div className={`${styles.skelettZeile} ${styles.skelettZeileKurz}`} />
            </div>
          ) : (
            <p className={styles.karteText2}>{lernText}</p>
          )}
        </div>
        <div className={styles.karteAktion}>
          {ladeFehler ? (
            <button type="button" className={styles.knopf} onClick={erneutLaden}>
              Erneut versuchen
              <i className="fa-solid fa-rotate-right" aria-hidden="true" />
            </button>
          ) : naechstes ? (
            <button
              type="button"
              className={styles.knopf}
              onClick={() => router.push(`/lernen/${naechstes.id}`)}
            >
              Weiter lernen
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className={styles.knopf}
              onClick={() => router.push("/karteikarten-hinzufuegen")}
            >
              Erstes Set anlegen
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </button>
          )}
        </div>

        {laden ? (
          <div className={styles.tagesziel} aria-hidden="true">
            <div className={`${styles.tageszielBalken} ${styles.tageszielSkelett}`} />
          </div>
        ) : tagesZiel > 0 ? (
          <div
            className={styles.tagesziel}
            role="group"
            aria-label={`Tagesziel: ${tagesErreicht} von ${tagesZiel} XP`}
          >
            <div className={styles.tageszielKopf}>
              <span className={styles.tageszielLabel}>
                {tagesFertig ? "Tagesziel erreicht" : "Tagesziel"}
              </span>
              <span className={styles.tageszielZahl}>
                {Math.min(tagesErreicht, tagesZiel)} / {tagesZiel} XP
              </span>
            </div>
            <div
              className={styles.tageszielBalken}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={tagesZiel}
              aria-valuenow={Math.min(tagesErreicht, tagesZiel)}
              aria-valuetext={`${Math.min(tagesErreicht, tagesZiel)} von ${tagesZiel} XP`}
            >
              <span className={styles.tageszielFuellung} style={{ width: `${tagesProzent}%` }} />
            </div>
            {tagesFertig && (
              <p className={styles.tageszielFertig}>
                <i className="fa-solid fa-circle-check" aria-hidden="true" /> Für heute geschafft – alles Weitere ist Bonus.
              </p>
            )}
          </div>
        ) : null}
      </section>

      {/*
       * Die beiden Einstiege, die vorher nirgends zu finden waren.
       *
       * Der Quael-Modus stand nur auf der Setseite und dort nur, wenn das Set
       * schon Fehler hatte – wer noch keinen Fehler gemacht hatte, sah ihn nie.
       * Er steht jetzt auf der Uebersicht, sobald es Quael-Woerter gibt, und
       * fuehrt direkt in eine Runde mit dem Set, in dem die meisten liegen.
       *
       * Bis die Daten da sind, steht dort dieselbe Form als Skelett – sonst
       * schiebt sich der Banner spaeter um eine ganze Zeile nach unten.
       */}
      {laden ? (
        <div
          className={`${styles.skelettBanner} ${styles.rein}`}
          style={{ ["--reinVersatz" as string]: "160ms" } as React.CSSProperties}
          aria-hidden="true"
        />
      ) : (
        !ladeFehler &&
        quaelSet && (
          <section
            className={`${styles.banner} ${styles.bannerQuael} ${styles.rein}`}
            style={{ ["--reinVersatz" as string]: "0ms" } as React.CSSProperties}
          >
            <span className={styles.bannerSymbol} aria-hidden="true">
              <IconFlamme />
            </span>
            <div className={styles.bannerText}>
              <h2 className={styles.bannerTitel}>Quäl-Wörter</h2>
              <p className={styles.bannerText2}>
                {quaelGesamt === 1 ? "Ein Wort" : `${quaelGesamt} Wörter`} hast du dir
                noch nicht gemerkt. Eine kurze Runde nur mit diesen Wörtern holt sie
                zurück.
              </p>
            </div>
            <div className={styles.bannerAktion}>
              <button
                type="button"
                className={styles.bannerKnopf}
                onClick={() => router.push(`/lernen/${quaelSet.id}?modus=quaelen`)}
              >
                <IconFlamme aria-hidden="true" />
                Quäl-Wörter üben
              </button>
            </div>
          </section>
        )
      )}

      {/*
       * Der Wortschatz-Test lag bisher ausserhalb der App und war ueber keinen
       * Weg von innen erreichbar. Hier steht er dauerhaft – aber er fuehrt
       * NICHT auf die oeffentliche Werbeseite, sondern auf /mein-wortschatz:
       * dort gibt es dieselbe Mechanik ohne Anmeldungs-Werbung, dafuer am Ende
       * ein Set aus den Woertern, die man nicht kannte.
       */}
      <section
        className={`${styles.banner} ${styles.rein}`}
        style={{ ["--reinVersatz" as string]: "240ms" } as React.CSSProperties}
      >
        <span className={styles.bannerSymbol} aria-hidden="true">
          <i className="fa-solid fa-clipboard-question" />
        </span>
        <div className={styles.bannerText}>
          <h2 className={styles.bannerTitel}>Wortschatz-Test</h2>
          <p className={styles.bannerText2}>
            Wie viele Wörter kennst du schon? In wenigen Minuten schätzt du deinen
            Wortschatz – und die Wörter, die du nicht kanntest, werden direkt ein Set.
          </p>
        </div>
        <div className={styles.bannerAktion}>
          <button
            type="button"
            className={styles.bannerKnopf}
            onClick={() => router.push("/mein-wortschatz")}
          >
            Test starten
            <i className="fa-solid fa-arrow-right" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section
        className={`${styles.abschnitt} ${styles.rein}`}
        style={{ ["--reinVersatz" as string]: "320ms" } as React.CSSProperties}
      >
        <div className={styles.abschnittKopf}>
          <h2 className={styles.abschnittTitel}>Deine Sprachen</h2>
          <span className={styles.abschnittHinweis}>
            {laden ? "…" : ladeFehler ? "nicht verfügbar" : `${sets.length} ${sets.length === 1 ? "Set" : "Sets"}`}
          </span>
        </div>

        {laden ? (
          <div className={styles.raster}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className={styles.skelett} />
            ))}
          </div>
        ) : ladeFehler ? (
          <div className={styles.ladeFehler} role="alert">
            <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
            <div className={styles.ladeFehlerText}>
              <p className={styles.ladeFehlerTitel}>Sets konnten nicht geladen werden</p>
              <p className={styles.ladeFehlerGrund}>{ladeFehler}</p>
            </div>
            <button type="button" className={styles.ladeFehlerKnopf} onClick={erneutLaden}>
              Erneut versuchen
            </button>
          </div>
        ) : sets.length === 0 ? (
          <div className={styles.leer}>
            <p className={styles.leerTitel}>Starte in unter 2 Minuten</p>
            <p className={styles.leerText}>
              Lege dein erstes Set an oder importiere Wörter. Danach kannst du sofort lernen.
            </p>
            <div className={styles.leerAktionen}>
              <button
                type="button"
                className={styles.leerKarte}
                onClick={() => router.push("/karteikarten-hinzufuegen")}
              >
                <span className={styles.leerKarteTitel}><i className="fa-solid fa-plus" aria-hidden="true" /> Set anlegen</span>
                <span className={styles.leerKarteText}>Erstelle ein eigenes Set und füge deine ersten Vokabeln hinzu.</span>
              </button>
              <button
                type="button"
                className={styles.leerKarte}
                onClick={() => router.push("/vokabeln-aus-text")}
              >
                <span className={styles.leerKarteTitel}><i className="fa-solid fa-file-lines" aria-hidden="true" /> Aus Text importieren</span>
                <span className={styles.leerKarteText}>Füge Text ein oder importiere Wörter, statt alles abzutippen.</span>
              </button>
              <button
                type="button"
                className={styles.leerKarte}
                onClick={() => router.push("/wortschatz-test")}
              >
                <span className={styles.leerKarteTitel}><i className="fa-solid fa-clipboard-question" aria-hidden="true" /> Wortschatz testen</span>
                <span className={styles.leerKarteText}>Finde heraus, wo du stehst, und bekomme passende Wörter.</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.raster}>
            <button
              type="button"
              className={`${styles.neuKachel} ${styles.kachelEingang}`}
              onClick={() => router.push("/karteikarten-hinzufuegen")}
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              Neues Set
            </button>

            {sets.map((set, kachelIndex) => {
              const farbe = farbeVonSprache(set.sprache);
              /* Ein Set ohne Karten hat Level 0 – das waere eine Zahl, die
                 nichts bedeutet, deshalb steht dort "keine Karten" und die
                 Leiter bleibt leer. */
              const ohneKarten = set.kartenGesamt === 0;
              const anteil = Math.min(1, Math.max(0, set.setLevelAnteil));
              return (
                <div
                  key={set.id}
                  className={`${styles.kachel} ${styles.kachelEingang}`}
                  style={
                    {
                      backgroundColor: farbe.flaeche,
                      ["--kachelAkzent" as string]: farbe.akzent,
                      /* Erste Kacheln nacheinander, ab der neunten alle
                         gleichzeitig – sonst waere das Erscheinen einer
                         langen Liste spaeter als der Nutzer. */
                      ["--kachelVersatz" as string]: `${Math.min(kachelIndex, 8) * 45}ms`,
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    className={styles.kachelLernen}
                    onClick={() => router.push(`/lernen/${set.id}`)}
                    /* Die Kachel kuerzt lange Namen auf zwei Zeilen – der volle
                       Name steht hier als Tooltip und im aria-label darunter. */
                    title={set.name}
                    aria-label={
                      ohneKarten
                        ? `${set.name} lernen, keine Karten`
                        : `${set.name} lernen, Level ${set.setLevel} von 7, ` +
                          `${set.kartenGelernt} von ${set.kartenGesamt} gelernt`
                    }
                  >
                    <span className={styles.kachelSprache}>{nameVonSprache(set.sprache)}</span>
                    <span className={styles.kachelName}>{set.name}</span>
                    <span className={styles.kachelFortschritt}>
                      {ohneKarten ? "Noch keine Karten" : `Level ${set.setLevel}`}
                    </span>
                    {!ohneKarten && (
                      <span className={styles.kachelGelernt}>
                        {set.kartenGelernt}/{set.kartenGesamt} gelernt
                      </span>
                    )}

                    {/* aria-hidden: die Stufen stehen auch im aria-label,
                        und sieben Einzelmeldungen "1, 2, 3 …" zaehlen dem
                        Screenreader nur auf. */}
                    <span className={styles.kachelStufen} aria-hidden="true">
                      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                        <span key={i} className={styles.kachelStufe}>
                          {i < set.setLevel ? (
                            <span className={styles.kachelStufeVoll} />
                          ) : i === set.setLevel ? (
                            <span
                              className={styles.kachelStufeTeil}
                              style={{ width: `${Math.round(anteil * 100)}%` }}
                            />
                          ) : null}
                        </span>
                      ))}
                    </span>
                  </button>

                  {set.kartenFaellig > 0 && (
                    <span className={styles.kachelFaellig}>{set.kartenFaellig} fällig</span>
                  )}

                  {/* Nur eigene Sets. Bei Demosets gibt es nichts zu loeschen,
                      und die Route wuerde es auch ablehnen. */}
                  {set.eigen && (
                    <button
                      type="button"
                      className={styles.kachelLoeschen}
                      onClick={() => void setLoeschen(set)}
                      disabled={loescht === set.id}
                      aria-label={`Set ${set.name} loeschen`}
                    >
                      {/* Ohne Wort: der Knopf ist 44x44 px gross und legt
                          sich sonst ueber die Fortschrittszeile. Ueber die
                          Aktion entscheidet der Bestaetigungsdialog. */}
                      <i
                        className={
                          loescht === set.id
                            ? "fa-solid fa-spinner fa-spin"
                            : "fa-solid fa-trash-can"
                        }
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {meldung && (
        <div
          className={`${styles.meldung} ${meldung.fehler ? styles.meldungFehler : ""}`}
          role="status"
        >
          <i
            className={meldung.fehler ? "fa-solid fa-circle-exclamation" : "fa-solid fa-circle-check"}
            aria-hidden="true"
          />
          <span>{meldung.text}</span>
        </div>
      )}

      {loeschZiel && (
        <div className={styles.schleier} onClick={() => !loescht && setLoeschZiel(null)}>
          <div
            ref={loeschRef}
            className={styles.loeschDialog}
            role="dialog"
            aria-modal="true"
            aria-label={`Set ${loeschZiel.name} löschen`}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <span className={styles.loeschZeichen} aria-hidden="true">
              <IconLoeschen />
            </span>
            <h2 className={styles.loeschTitel}>Set wirklich löschen?</h2>
            <p className={styles.loeschText}>
              &quot;{loeschZiel.name}&quot;
              {loeschZiel.kartenGesamt === 0
                ? " wird gelöscht."
                : ` wird mit ${loeschZiel.kartenGesamt} ${
                    loeschZiel.kartenGesamt === 1 ? "Vokabel" : "Vokabeln"
                  } gelöscht.`}{" "}
              Das lässt sich nicht rückgängig machen.
            </p>
            <div className={styles.loeschKnopfZeile}>
              <button
                type="button"
                className={styles.loeschAbbrechen}
                onClick={() => setLoeschZiel(null)}
                disabled={loescht !== null}
              >
                Abbrechen
              </button>
              <button
                type="button"
                className={styles.loeschBestaetigen}
                onClick={() => void loeschenBestaetigt(loeschZiel)}
                disabled={loescht === loeschZiel.id}
              >
                {loescht === loeschZiel.id ? "Löscht…" : "Wirklich löschen"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
