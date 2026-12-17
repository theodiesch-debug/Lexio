/**
 * Karteikarten – Web: app/(app)/karteikarten/karteikarten-seite.tsx.
 *
 * Die Set-Übersicht mit Fortschritt, Suche und den Aktionen je Set
 * (Duplizieren, Bearbeiten, Löschen). Der Endpunkt ist `/api/karteikarten`.
 *
 * Abweichung zum Web: die Tabelle wird zum Kartenstapel. Das Web macht das
 * unterhalb 700px genauso (`@media (max-width: 700px)`); auf dem Telefon wäre
 * eine Tabelle mit vier Zahlenspalten nicht bedienbar. Jede Zahl trägt ihr
 * eigenes Label, wie dort die `::before`-Pseudo-Elemente.
 *
 * XP gibt es je Sprache, nicht je Set – die Spalte zeigt daher in jeder Zeile
 * den Sprachwert, wie im Web. Ein Fehler in der Sprachabfrage bleibt still:
 * die Zahl wäre dann 0, dieselbe wie bei einem Set ohne XP.
 */

import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import { nameVonSprache, type Sprache, type SpracheInfo } from "@lexio/sprachen";
import { kopieName } from "@lexio/kopie-name";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { Feld } from "@/components/feld";
import { Karte } from "@/components/karte";
import { Knopf } from "@/components/knopf";
import { Sprachpunkt } from "@/components/sprachpunkt";
import { Skelett } from "@/components/zustand";
import { CAVEAT, MONO, SANS, SERIF } from "@/design/schrift";
import { useDesign } from "@/design/theme";
import { ABSTAND, MASS, RADIUS } from "@/design/tokens";
import { holeJson, holeText } from "@/lib/api";
import { listeAusCache, listeCachen } from "@/lib/offline";
import { teilenLink } from "@/lib/teilen";
import { apiBasisUrl } from "@/lib/umgebung";

type SetZeile = {
  id: string;
  name: string;
  sprache: SpracheInfo;
  kartenGesamt: number;
  kartenGelernt: number;
  kartenFaellig: number;
  /** Karten, die gerade im Minus stehen – für den Quäl-Link je Set. */
  quaelAnzahl?: number;
  fortschrittProzent: number;
  eigenesSet?: boolean;
  eigen?: boolean;
  zuletztGelernt: string | null;
};

type SprachStat = { code: string | null; xp: number };

/** Antwort von `/api/sets/[slug]/teilen` – GET und POST liefern dieselbe Form. */
type TeilenStand = {
  aktiv: boolean;
  token: string | null;
  geteiltAm: string | null;
};

/** "vor 3 Tagen" statt "2026-09-23" – der Abstand ist die interessantere Zahl. */
function zeitHer(text: string | null): string {
  if (!text) return "–";
  const datum = new Date(text);
  if (Number.isNaN(datum.getTime())) return "–";
  const tage = Math.floor((Date.now() - datum.getTime()) / 86_400_000);
  if (tage <= 0) return "heute";
  if (tage === 1) return "gestern";
  if (tage < 7) return `vor ${tage} Tagen`;
  if (tage < 30) return `vor ${Math.floor(tage / 7)} Wo.`;
  return datum.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}

export default function Karteikarten() {
  const { farben } = useDesign();

  const [sets, setSets] = useState<SetZeile[]>([]);
  const [xpJeSprache, setXpJeSprache] = useState<SprachStat[]>([]);
  const [suche, setSuche] = useState("");
  const [laden, setLaden] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [dialogZiel, setDialogZiel] = useState<SetZeile | null>(null);

  // Nach Bearbeiten/Löschen lädt die Liste denselben Weg erneut – und zwar den,
  // der `null` von `[]` unterscheidet. `laden` wird bewusst nicht zurückgesetzt:
  // die Liste ist bereits da, ein Ladeblinken verriete nur die Hintergrundarbeit.
  const [ladeNr, setLadeNr] = useState(0);
  const neuLaden = useCallback(() => setLadeNr((n) => n + 1), []);

  useEffect(() => {
    let abgebrochen = false;

    void (async () => {
      const daten = await holeJson<SetZeile[] | null>("/api/karteikarten", null).catch(
        () => null,
      );
      if (abgebrochen) return;

      if (daten !== null) {
        setSets(daten);
        setFehler(null);
        void listeCachen(daten);
      } else {
        /*
         * Ohne Netz (oder mit einem Fehler) zaehlt die letzte bekannte
         * Liste. Sie ist ehrlich als solche gekennzeichnet: wer offline
         * Sets sieht, soll wissen, dass die Zahlen von gestern sein koennen.
         */
        const zwischen = await listeAusCache<SetZeile[]>();
        if (abgebrochen) return;
        if (zwischen) {
          setSets(zwischen);
          setFehler("Offline · die Liste ist vom letzten Laden.");
        } else {
          setFehler("Karteikarten konnten nicht geladen werden.");
          setSets([]);
        }
      }
      setLaden(false);
    })();

    return () => {
      abgebrochen = true;
    };
  }, [ladeNr]);

  useEffect(() => {
    let abgebrochen = false;
    holeJson<SprachStat[] | null>("/api/sprachen-stats", null)
      .then((daten) => {
        if (!abgebrochen) setXpJeSprache(daten ?? []);
      })
      .catch(() => undefined);
    return () => {
      abgebrochen = true;
    };
  }, []);

  const xpNachSprache = useMemo(() => {
    const karte: Record<string, number> = {};
    for (const eintrag of xpJeSprache) {
      if (!eintrag.code) continue;
      karte[eintrag.code] = eintrag.xp ?? 0;
    }
    return karte;
  }, [xpJeSprache]);

  const gefiltert = useMemo(() => {
    const begriff = suche.trim().toLowerCase();
    if (!begriff) return sets;
    return sets.filter(
      (set) =>
        set.name.toLowerCase().includes(begriff) ||
        set.sprache.name.toLowerCase().includes(begriff),
    );
  }, [sets, suche]);

  return (
    <View style={[styles.rahmen, { backgroundColor: farben.background }]}>
      <ScrollView contentContainerStyle={styles.seite} keyboardShouldPersistTaps="handled">
        <View style={styles.kopf}>
          <View style={styles.kopfText}>
            <Text style={[styles.titel, { color: farben.textPrimary }]}>Karteikarten</Text>
            <Text style={[styles.untertitel, { color: farben.textMuted }]}>
              {sets.length} {sets.length === 1 ? "Set" : "Sets"} im Wortschatz
            </Text>
          </View>
          <View style={styles.kopfKnoepfe}>
            <Knopf
              titel="Wortschatz"
              variante="rand"
              form="eckig"
              hoehe={MASS.knopf}
              onPress={() => router.push("/wortschatz")}
            />
            <Knopf
              titel="Vokabeln hinzufügen"
              variante="gold"
              form="eckig"
              hoehe={MASS.knopf}
              onPress={() => router.push("/hinzufuegen")}
            />
          </View>
        </View>

        <View
          style={[
            styles.suchfeld,
            { backgroundColor: farben.bgElevated, borderColor: farben.line },
          ]}
        >
          <FontAwesome6 name="magnifying-glass" size={15} color={farben.textMuted} />
          <Feld
            value={suche}
            onChangeText={setSuche}
            placeholder="Set oder Sprache suchen"
            accessibilityLabel="Karteikarten durchsuchen"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.suchEingabe}
          />
        </View>

        {laden ? (
          <Skelett style={styles.skelett} />
        ) : fehler ? (
          <Text style={[styles.leer, { color: farben.terracotta }]}>{fehler}</Text>
        ) : gefiltert.length === 0 ? (
          <Text style={[styles.leer, { color: farben.textMuted }]}>
            {sets.length === 0
              ? "Noch keine Sets vorhanden."
              : `Nichts gefunden für „${suche.trim()}“.`}
          </Text>
        ) : (
          gefiltert.map((set) => (
            <SetKarte
              key={set.id}
              set={set}
              xp={set.sprache.code ? (xpNachSprache[set.sprache.code] ?? 0) : 0}
              onAktionen={() => setDialogZiel(set)}
            />
          ))
        )}
      </ScrollView>

      {dialogZiel ? (
        <SetDialog
          set={dialogZiel}
          onSchliessen={() => setDialogZiel(null)}
          onGeaendert={neuLaden}
        />
      ) : null}
    </View>
  );
}

function SetKarte({
  set,
  xp,
  onAktionen,
}: {
  set: SetZeile;
  xp: number;
  onAktionen: () => void;
}) {
  const { farben } = useDesign();

  const meta = [
    nameVonSprache(set.sprache),
    set.eigen ? "eigenes Set" : null,
    set.kartenFaellig > 0 ? `${set.kartenFaellig} fällig` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Karte style={styles.setKarte}>
      <View style={styles.setKopf}>
        <Sprachpunkt sprache={set.sprache} />
        <View style={styles.setText}>
          <Pressable
            onPress={() => router.push(`/lernen/${set.id}`)}
            accessibilityRole="link"
            accessibilityLabel={`${set.name} lernen`}
            style={styles.nameKnopf}
          >
            <Text style={[styles.name, { color: farben.textPrimary }]} numberOfLines={1}>
              {set.name}
            </Text>
          </Pressable>
          <Text style={[styles.meta, { color: farben.textMuted }]} numberOfLines={1}>
            {meta}
          </Text>

          {set.kartenFaellig === 0 && set.kartenGesamt > 0 ? (
            <Pressable
              onPress={() => router.push(`/lernen/${set.id}?modus=ueben`)}
              accessibilityRole="link"
              style={styles.nebenLink}
            >
              <FontAwesome6 name="rotate-right" size={13} color={farben.textSecondary} />
              <Text style={[styles.nebenText, { color: farben.textSecondary }]}>
                Nochmal lernen
              </Text>
            </Pressable>
          ) : null}
          {(set.quaelAnzahl ?? 0) > 0 ? (
            <Pressable
              onPress={() => router.push(`/lernen/${set.id}?modus=quaelen`)}
              accessibilityRole="link"
              style={styles.nebenLink}
            >
              <FontAwesome6 name="fire" size={13} color={farben.terracotta} />
              <Text style={[styles.nebenText, { color: farben.terracotta }]}>
                Quäl-Wörter üben ({set.quaelAnzahl})
              </Text>
            </Pressable>
          ) : null}
          {set.kartenGesamt > 0 ? (
            <Pressable
              onPress={() => router.push("/wortschatz")}
              accessibilityRole="link"
              style={styles.nebenLink}
            >
              <FontAwesome6 name="list-ul" size={13} color={farben.textSecondary} />
              <Text style={[styles.nebenText, { color: farben.textSecondary }]}>
                Vokabeln ansehen
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={onAktionen}
          accessibilityRole="button"
          accessibilityLabel={
            set.eigen
              ? `Set ${set.name} bearbeiten, duplizieren oder löschen`
              : `Set ${set.name} in eine eigene Kopie übernehmen`
          }
          hitSlop={8}
          style={styles.aktionenKnopf}
        >
          <Text style={[styles.aktionenPunkte, { color: farben.textSecondary }]}>⋯</Text>
        </Pressable>
      </View>

      <View style={[styles.zahlen, { borderTopColor: farben.line }]}>
        <Zahl label="Gelernt" wert={String(set.kartenGelernt)} />
        <Zahl label="Total" wert={String(set.kartenGesamt)} />
        <Zahl label="XP" wert={String(xp)} gold />
        <Zahl label="Zuletzt" wert={zeitHer(set.zuletztGelernt)} />
      </View>
    </Karte>
  );
}

function Zahl({ label, wert, gold }: { label: string; wert: string; gold?: boolean }) {
  const { farben } = useDesign();
  return (
    <View style={styles.zahlZeile}>
      <Text style={[styles.zahlLabel, { color: farben.textMuted }]}>{label}</Text>
      <Text
        style={[
          styles.zahlWert,
          { color: gold ? farben.gold : farben.textSecondary },
        ]}
      >
        {wert}
      </Text>
    </View>
  );
}

type Ansicht = "start" | "bearbeiten" | "loeschen" | "duplizieren" | "teilen" | "podcast" | "export";

function SetDialog({
  set,
  onSchliessen,
  onGeaendert,
}: {
  set: SetZeile;
  onSchliessen: () => void;
  onGeaendert: () => void;
}) {
  // Bei einem Demo-Set gibt es kein Bearbeiten/Löschen (die Route gibt 403) –
  // der Dialog startet dort direkt beim Duplizieren.
  const { farben, schatten } = useDesign();
  const eigen = set.eigen ?? false;

  const [ansicht, setAnsicht] = useState<Ansicht>(eigen ? "start" : "duplizieren");
  const [nameEntwurf, setNameEntwurf] = useState(set.name);
  const [codeEntwurf, setCodeEntwurf] = useState<string | null>(set.sprache.code);
  const [sprachListe, setSprachListe] = useState<Sprache[]>([]);
  const [sprachFehler, setSprachFehler] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [arbeitet, setArbeitet] = useState(false);

  /*
   * Teilen: derselbe Endpunkt wie im Web (`/api/sets/[slug]/teilen`, GET,
   * POST, DELETE). Im Web sitzt das Panel auf der Vokabelseite des Sets; in
   * der App ist der Dialog die Stelle, an der ein Set seine Aktionen traegt.
   */
  const [teilen, setTeilen] = useState<TeilenStand | null>(null);
  const [teilenLaedt, setTeilenLaedt] = useState(false);
  const [teilenArbeitet, setTeilenArbeitet] = useState(false);
  const [teilenFehler, setTeilenFehler] = useState<string | null>(null);
  const [teilenHinweis, setTeilenHinweis] = useState<string | null>(null);

  /*
   * Podcast-Skript: im Web auf der Vokabel-Detailseite eines Sets. Die App
   * hat keine Set-Detailseite, aber denselben Set-Dialog – deshalb wohnt die
   * Funktion hier, direkt neben Teilen. Kein neuer Endpunkt, keine neue
   * Abhaengigkeit: nur Text anzeigen und teilen.
   */
  const [podcastGrundsprache, setPodcastGrundsprache] = useState("Deutsch");
  const [podcastLaeuft, setPodcastLaeuft] = useState(false);
  const [podcastFehler, setPodcastFehler] = useState<string | null>(null);
  const [podcastHinweis, setPodcastHinweis] = useState<string | null>(null);
  const [podcast, setPodcast] = useState<{
    titel: string;
    skript: string;
    grundsprache: string;
    kartenAnzahl: number;
    audioHinweis: string;
  } | null>(null);

  const [exportLaeuft, setExportLaeuft] = useState<"csv" | "tsv" | null>(null);
  const [exportFehler, setExportFehler] = useState<string | null>(null);

  const brauchtSprachListe = eigen && ansicht === "bearbeiten";

  useEffect(() => {
    if (ansicht !== "teilen") return;
    let abgebrochen = false;
    void (async () => {
      setTeilenLaedt(true);
      setTeilenFehler(null);
      try {
        // Der Name des Sets wird nicht mitgeschickt – die Route kennt ihn
        // ueber den Slug. `id` ist im Listen-Endpunkt bereits der Slug.
        const antwort = await holeJson<{ teilen: TeilenStand }>(
          `/api/sets/${encodeURIComponent(set.id)}/teilen`,
        );
        if (!abgebrochen) setTeilen(antwort.teilen);
      } catch (f) {
        if (!abgebrochen) {
          setTeilenFehler(
            f instanceof Error ? f.message : "Der Teilen-Status konnte nicht geladen werden.",
          );
        }
      } finally {
        if (!abgebrochen) setTeilenLaedt(false);
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [ansicht, set.id]);

  useEffect(() => {
    if (!brauchtSprachListe) return;
    let abgebrochen = false;
    holeJson<Sprache[]>("/api/sprachen")
      .then((liste) => {
        if (!abgebrochen) setSprachListe(liste);
      })
      .catch(() => {
        if (!abgebrochen) setSprachFehler("Die Sprachliste konnte nicht geladen werden.");
      });
    return () => {
      abgebrochen = true;
    };
  }, [brauchtSprachListe]);

  async function speichern() {
    const neuerName = nameEntwurf.trim();
    if (!neuerName) {
      setFehler("Der Name darf nicht leer sein.");
      return;
    }
    if (!codeEntwurf) {
      setFehler("Bitte eine Sprache wählen.");
      return;
    }
    setArbeitet(true);
    setFehler(null);
    try {
      await holeJson(`/api/sets/${set.id}`, undefined, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // Nur schicken, was sich geändert hat.
        body: JSON.stringify({
          ...(neuerName !== set.name ? { name: neuerName } : {}),
          ...(codeEntwurf !== set.sprache.code ? { spracheCode: codeEntwurf } : {}),
        }),
      });
      onSchliessen();
      onGeaendert();
    } catch (f) {
      setFehler(f instanceof Error ? f.message : "Das Set konnte nicht gespeichert werden.");
    } finally {
      setArbeitet(false);
    }
  }

  async function loeschen() {
    setArbeitet(true);
    setFehler(null);
    try {
      await holeJson(`/api/sets/${set.id}`, undefined, { method: "DELETE" });
      onSchliessen();
      onGeaendert();
    } catch (f) {
      setFehler(f instanceof Error ? f.message : "Das Set konnte nicht gelöscht werden.");
    } finally {
      setArbeitet(false);
    }
  }

  async function duplizieren() {
    setArbeitet(true);
    setFehler(null);
    try {
      await holeJson(`/api/sets/${set.id}/duplizieren`, undefined, { method: "POST" });
      onSchliessen();
      onGeaendert();
    } catch (f) {
      setFehler(f instanceof Error ? f.message : "Die Kopie konnte nicht erstellt werden.");
    } finally {
      setArbeitet(false);
    }
  }

  const link = teilen?.token ? teilenLink(apiBasisUrl(), teilen.token) : null;

  async function teilenAktivieren() {
    setTeilenArbeitet(true);
    setTeilenFehler(null);
    setTeilenHinweis(null);
    try {
      const antwort = await holeJson<{ teilen: TeilenStand }>(
        `/api/sets/${encodeURIComponent(set.id)}/teilen`,
        undefined,
        { method: "POST" },
      );
      setTeilen(antwort.teilen);
      setTeilenHinweis("Teilen ist aktiv. Jeder mit dem Link kann das Set ansehen.");
    } catch (f) {
      setTeilenFehler(
        f instanceof Error ? f.message : "Teilen konnte nicht aktiviert werden.",
      );
    } finally {
      setTeilenArbeitet(false);
    }
  }

  async function teilenDeaktivieren() {
    setTeilenArbeitet(true);
    setTeilenFehler(null);
    setTeilenHinweis(null);
    try {
      const antwort = await holeJson<{ teilen: TeilenStand }>(
        `/api/sets/${encodeURIComponent(set.id)}/teilen`,
        undefined,
        { method: "DELETE" },
      );
      setTeilen(antwort.teilen);
      setTeilenHinweis("Teilen ist deaktiviert. Der Link ist nicht mehr erreichbar.");
    } catch (f) {
      setTeilenFehler(
        f instanceof Error ? f.message : "Teilen konnte nicht deaktiviert werden.",
      );
    } finally {
      setTeilenArbeitet(false);
    }
  }

  async function teileLink() {
    if (!link) return;
    setTeilenHinweis(null);
    /*
     * Zuerst das System-Teilen: auf dem Telefon ist das der Weg, den Leute
     * erwarten (Nachricht, Mail, Messenger). Im Browser gibt es
     * `navigator.share` nicht ueberall; dann bleibt die Zwischenablage.
     * Klappt beides nicht, steht der Link als markierbarer Text im Dialog –
     * diese Rueckfallebene kostet nichts und ist die einzige, die nie
     * scheitert.
     */
    try {
      await Share.share({ message: link, url: link });
      setTeilenHinweis("Link geteilt.");
      return;
    } catch {
      // Kein System-Teilen: weiter mit der Zwischenablage.
    }
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(link);
        setTeilenHinweis("Link kopiert – jetzt in Nachricht oder E-Mail einfügen.");
        return;
      } catch {
        // Auch das kann der Browser verweigern (keine Berechtigung).
      }
    }
    setTeilenHinweis("Der Link steht oben – markiere ihn und kopiere ihn von Hand.");
  }

  async function podcastErzeugen() {
    const grundsprache = podcastGrundsprache.trim() || "Deutsch";
    setPodcastLaeuft(true);
    setPodcastFehler(null);
    setPodcastHinweis(null);
    try {
      const antwort = await holeJson<{
        titel?: string;
        skript?: string;
        grundsprache?: string;
        kartenAnzahl?: number;
        audioHinweis?: string;
      }>(`/api/podcast/skript`, undefined, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setSlug: set.id, grundsprache }),
      });
      const skript = typeof antwort.skript === "string" ? antwort.skript.trim() : "";
      if (!skript) throw new Error("Podcast-Skript war leer.");
      setPodcast({
        titel:
          typeof antwort.titel === "string" && antwort.titel.trim()
            ? antwort.titel.trim()
            : `Lern-Podcast: ${set.name}`,
        skript,
        grundsprache:
          typeof antwort.grundsprache === "string" && antwort.grundsprache.trim()
            ? antwort.grundsprache.trim()
            : grundsprache,
        kartenAnzahl:
          typeof antwort.kartenAnzahl === "number" ? antwort.kartenAnzahl : set.kartenGesamt,
        audioHinweis:
          typeof antwort.audioHinweis === "string" ? antwort.audioHinweis : "",
      });
      // Wie im Web: erst nach Erfolg melden. Tracking darf die Nutzung nicht
      // blockieren, deshalb ohne await und ohne Fehlermeldung.
      void holeJson("/api/ereignisse", undefined, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "podcast" }),
      }).catch(() => undefined);
    } catch (f) {
      setPodcastFehler(
        f instanceof Error ? f.message : "Der Podcast konnte nicht erzeugt werden.",
      );
    } finally {
      setPodcastLaeuft(false);
    }
  }

  async function podcastTeilen() {
    if (!podcast) return;
    const text = `${podcast.titel}\n\n${podcast.skript}`;
    setPodcastHinweis(null);
    try {
      await Share.share({ message: text, title: podcast.titel });
      setPodcastHinweis("Skript geteilt.");
      return;
    } catch {
      // Weiter mit Zwischenablage.
    }
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setPodcastHinweis("Skript kopiert.");
        return;
      } catch {
        // Kein Zugriff auf die Zwischenablage.
      }
    }
    setPodcastHinweis("Der Text steht oben – markiere ihn und kopiere ihn von Hand.");
  }

  async function exportieren(format: "csv" | "tsv") {
    setExportFehler(null);
    setExportLaeuft(format);
    try {
      const { text, dateiname } = await holeText(
        `/api/sets/${encodeURIComponent(set.id)}/export?format=${format}`,
      );
      const name = dateiname ?? `${set.id}.${format}`;

      if (Platform.OS === "web") {
        // Im Browser gibt es kein Dateisystem wie auf dem Geraet: Blob + Link
        // loest den Download aus, ohne neue Abhaengigkeit.
        const blob = new Blob([text], {
          type: format === "csv" ? "text/csv;charset=utf-8" : "text/tab-separated-values;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else {
        // Nativ: in den Cache schreiben und ueber das System-Teilen anbieten
        // (Speichern unter / an eine andere App senden).
        const ziel = new File(Paths.cache, name);
        ziel.create({ intermediates: true, overwrite: true });
        ziel.write(text);
        const verfuegbar = await Sharing.isAvailableAsync();
        if (!verfuegbar) throw new Error("Teilen ist auf diesem Geraet nicht verfuegbar.");
        await Sharing.shareAsync(ziel.uri, {
          mimeType: format === "csv" ? "text/csv" : "text/tab-separated-values",
          dialogTitle: `${set.name} exportieren`,
          UTI: format === "csv" ? "public.comma-separated-values-text" : "public.tab-separated-values-text",
        });
      }

      void holeJson("/api/ereignisse", undefined, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "export" }),
      }).catch(() => undefined);
    } catch (f) {
      setExportFehler(f instanceof Error ? f.message : "Der Export ist fehlgeschlagen.");
    } finally {
      setExportLaeuft(null);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onSchliessen}>
      <Pressable
        style={styles.schleier}
        onPress={arbeitet ? undefined : onSchliessen}
      >
        <Pressable
          onPress={() => undefined}
          style={[
            styles.dialog,
            {
              backgroundColor: farben.bgElevated,
              borderColor: farben.line,
              borderWidth: 1,
            },
            schatten.karte,
          ]}
        >
          <Text style={[styles.dialogTitel, { color: farben.textPrimary }]} numberOfLines={1}>
            {set.name}
          </Text>

          {ansicht === "start" ? (
            <View style={styles.aktionen}>
              <Knopf titel="Bearbeiten" onPress={() => setAnsicht("bearbeiten")} />
              <Knopf
                titel="Duplizieren"
                variante="rand"
                disabled={arbeitet}
                onPress={() => setAnsicht("duplizieren")}
              />
              <Knopf
                titel="Teilen"
                variante="rand"
                disabled={arbeitet}
                onPress={() => setAnsicht("teilen")}
              />
              {set.kartenGesamt > 0 ? (
                <Knopf
                  titel="Lern-Podcast"
                  variante="rand"
                  disabled={arbeitet}
                  onPress={() => setAnsicht("podcast")}
                />
              ) : null}
              {set.kartenGesamt > 0 ? (
                <Knopf
                  titel="Exportieren"
                  variante="rand"
                  disabled={arbeitet}
                  onPress={() => setAnsicht("export")}
                />
              ) : null}
              <Knopf
                titel="Löschen"
                variante="rand-terrakotta"
                disabled={arbeitet}
                onPress={() => setAnsicht("loeschen")}
              />
              <Knopf titel="Abbrechen" variante="rand" onPress={onSchliessen} />
            </View>
          ) : null}

          {ansicht === "bearbeiten" ? (
            <View style={styles.formular}>
              <Text style={[styles.beschriftung, { color: farben.textSecondary }]}>Name</Text>
              <Feld
                value={nameEntwurf}
                onChangeText={setNameEntwurf}
                maxLength={60}
                editable={!arbeitet}
              />

              <Text style={[styles.beschriftung, { color: farben.textSecondary }]}>Sprache</Text>
              {sprachFehler ? (
                <Text style={[styles.fehler, { color: farben.terracotta }]}>{sprachFehler}</Text>
              ) : (
                <View style={styles.sprachChips}>
                  {sprachListe.map((sprache) => {
                    const aktiv = sprache.code === codeEntwurf;
                    return (
                      <Pressable
                        key={sprache.code}
                        onPress={() => setCodeEntwurf(sprache.code)}
                        disabled={arbeitet}
                        accessibilityRole="button"
                        accessibilityState={{ selected: aktiv }}
                        style={[
                          styles.sprachChip,
                          {
                            borderColor: aktiv ? farben.gold : farben.line,
                            backgroundColor: aktiv ? farben.bgElevated2 : "transparent",
                          },
                        ]}
                      >
                        <Sprachpunkt sprache={sprache} groesse={9} />
                        <Text
                          style={[
                            styles.sprachChipText,
                            { color: aktiv ? farben.textPrimary : farben.textSecondary },
                          ]}
                        >
                          {sprache.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {fehler ? <Text style={[styles.fehler, { color: farben.terracotta }]}>{fehler}</Text> : null}

              <View style={styles.knopfZeile}>
                <Knopf
                  titel="Abbrechen"
                  variante="rand"
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={onSchliessen}
                />
                <Knopf
                  titel={arbeitet ? "Speichert…" : "Speichern"}
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={() => void speichern()}
                />
              </View>
            </View>
          ) : null}

          {ansicht === "duplizieren" ? (
            <View style={styles.formular}>
              <Text style={[styles.warnung, { color: farben.textSecondary }]}>
                {set.kartenGesamt === 0
                  ? `Es entsteht ein leeres eigenes Set mit dem Namen „${kopieName(set.name)}“.`
                  : `Es entsteht eine eigene Kopie mit allen ${set.kartenGesamt} ${
                      set.kartenGesamt === 1 ? "Karte" : "Karten"
                    }. Sie bekommt den Namen „${kopieName(set.name)}“ und ist danach deine.`}
              </Text>
              <Text style={[styles.hinweis, { color: farben.textMuted }]}>
                {eigen
                  ? "Der Lernstand wird nicht mitkopiert. Die Kopie startet bei Stufe 0."
                  : "So kannst du das vorgefertigte Set an deine Wörter und deinen Unterricht anpassen."}
              </Text>

              {fehler ? <Text style={[styles.fehler, { color: farben.terracotta }]}>{fehler}</Text> : null}

              <View style={styles.knopfZeile}>
                <Knopf
                  titel="Abbrechen"
                  variante="rand"
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={onSchliessen}
                />
                {eigen ? (
                  <Knopf
                    titel="Zurück"
                    variante="rand"
                    style={styles.knopfBreit}
                    disabled={arbeitet}
                    onPress={() => setAnsicht("start")}
                  />
                ) : null}
                <Knopf
                  titel={arbeitet ? "Kopiert…" : "Kopie erstellen"}
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={() => void duplizieren()}
                />
              </View>
            </View>
          ) : null}

          {ansicht === "loeschen" ? (
            <View style={styles.formular}>
              <Text style={[styles.warnung, { color: farben.textSecondary }]}>
                {set.kartenGesamt === 0
                  ? `„${set.name}“ wird gelöscht.`
                  : `„${set.name}“ wird mit ${set.kartenGesamt} ${
                      set.kartenGesamt === 1 ? "Karte" : "Karten"
                    } gelöscht.`}{" "}
                Das lässt sich nicht rückgängig machen.
              </Text>

              {fehler ? <Text style={[styles.fehler, { color: farben.terracotta }]}>{fehler}</Text> : null}

              <View style={styles.knopfZeile}>
                <Knopf
                  titel="Abbrechen"
                  variante="rand"
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={onSchliessen}
                />
                <Knopf
                  titel={arbeitet ? "Löscht…" : "Endgültig löschen"}
                  variante="terrakotta"
                  style={styles.knopfBreit}
                  disabled={arbeitet}
                  onPress={() => void loeschen()}
                />
              </View>
            </View>
          ) : null}
          {ansicht === "teilen" ? (
            <View style={styles.formular}>
              {teilenLaedt ? (
                <Text style={[styles.hinweis, { color: farben.textMuted }]}>
                  Status wird geladen…
                </Text>
              ) : (
                <Text style={[styles.warnung, { color: farben.textSecondary }]}>
                  {teilen?.aktiv
                    ? "Teilen ist aktiv. Jeder mit dem Link kann das Set ansehen – zum Lernen wird es in ein eigenes Konto kopiert. Deine anderen Sets und dein Konto bleiben privat."
                    : "Der Link ist öffentlich und schreibgeschützt: Andere sehen dieses Set und können es nach einer Anmeldung in ihr eigenes Konto kopieren. Deine anderen Sets und dein Konto bleiben privat."}
                </Text>
              )}

              {teilen?.aktiv && link ? (
                <Text
                  selectable
                  style={[
                    styles.teilenLink,
                    {
                      color: farben.textPrimary,
                      borderColor: farben.line,
                      backgroundColor: farben.bgElevated2,
                    },
                  ]}
                >
                  {link}
                </Text>
              ) : null}

              {teilenFehler ? (
                <Text style={[styles.fehler, { color: farben.terracotta }]}>{teilenFehler}</Text>
              ) : null}
              {teilenHinweis ? (
                <Text style={[styles.hinweis, { color: farben.gold }]}>{teilenHinweis}</Text>
              ) : null}

              <View style={styles.aktionen}>
                {!teilenLaedt && !teilen?.aktiv ? (
                  <Knopf
                    titel={teilenArbeitet ? "Link wird erstellt…" : "Teilen aktivieren"}
                    disabled={teilenArbeitet}
                    onPress={() => void teilenAktivieren()}
                  />
                ) : null}
                {!teilenLaedt && teilen?.aktiv ? (
                  <Knopf
                    titel="Link teilen"
                    disabled={teilenArbeitet}
                    onPress={() => void teileLink()}
                  />
                ) : null}
                {!teilenLaedt && teilen?.aktiv ? (
                  <Knopf
                    titel={teilenArbeitet ? "Deaktiviere…" : "Teilen deaktivieren"}
                    variante="rand-terrakotta"
                    disabled={teilenArbeitet}
                    onPress={() => void teilenDeaktivieren()}
                  />
                ) : null}
                <Knopf
                  titel="Zurück"
                  variante="rand"
                  disabled={teilenArbeitet}
                  onPress={() => setAnsicht("start")}
                />
              </View>

              <Text style={[styles.hinweis, { color: farben.textMuted }]}>
                Beim Deaktivieren wird der Link ungültig. Sets, die andere bereits kopiert
                haben, bleiben erhalten.
              </Text>
            </View>
          ) : null}

          {ansicht === "podcast" ? (
            <ScrollView style={styles.podcastScroll} contentContainerStyle={styles.formular}>
              <Text style={[styles.warnung, { color: farben.textSecondary }]}>
                Erzeugt ein kurzes Lern-Skript zu diesem Set (bis zu 12 Vokabeln). Audio gibt es noch
                nicht – du kannst den Text teilen oder kopieren.
              </Text>

              <Text style={[styles.beschriftung, { color: farben.textSecondary }]}>
                Grundsprache
              </Text>
              <Feld
                value={podcastGrundsprache}
                onChangeText={setPodcastGrundsprache}
                placeholder="z. B. Deutsch"
                maxLength={40}
                editable={!podcastLaeuft}
              />

              {podcastFehler ? (
                <Text style={[styles.fehler, { color: farben.terracotta }]}>{podcastFehler}</Text>
              ) : null}
              {podcastHinweis ? (
                <Text style={[styles.hinweis, { color: farben.gold }]}>{podcastHinweis}</Text>
              ) : null}

              <View style={styles.aktionen}>
                <Knopf
                  titel={podcastLaeuft ? "Skript wird erzeugt…" : "Skript erzeugen"}
                  disabled={podcastLaeuft}
                  onPress={() => void podcastErzeugen()}
                />
                {podcast ? (
                  <Knopf
                    titel="Skript teilen"
                    variante="rand"
                    disabled={podcastLaeuft}
                    onPress={() => void podcastTeilen()}
                  />
                ) : null}
                <Knopf
                  titel="Zurück"
                  variante="rand"
                  disabled={podcastLaeuft}
                  onPress={() => {
                    setPodcastFehler(null);
                    setPodcastHinweis(null);
                    setAnsicht("start");
                  }}
                />
              </View>

              {podcast ? (
                <View
                  style={[
                    styles.podcastKarte,
                    { borderColor: farben.line, backgroundColor: farben.bgElevated2 },
                  ]}
                >
                  <Text style={[styles.podcastTitel, { color: farben.textPrimary }]}>
                    {podcast.titel}
                  </Text>
                  <Text style={[styles.podcastMeta, { color: farben.textMuted }]}>
                    {podcast.kartenAnzahl} Vokabeln · Grundsprache {podcast.grundsprache}
                  </Text>
                  <Text selectable style={[styles.podcastText, { color: farben.textSecondary }]}>
                    {podcast.skript}
                  </Text>
                  {podcast.audioHinweis ? (
                    <Text style={[styles.hinweis, { color: farben.textMuted }]}>
                      {podcast.audioHinweis}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          ) : null}

          {ansicht === "export" ? (
            <View style={styles.formular}>
              <Text style={[styles.warnung, { color: farben.textSecondary }]}>
                Exportiert alle {set.kartenGesamt} {set.kartenGesamt === 1 ? "Karte" : "Karten"} als
                Datei. CSV passt zu Excel, TSV zu Anki oder Quizlet.
              </Text>

              {exportFehler ? (
                <Text style={[styles.fehler, { color: farben.terracotta }]}>{exportFehler}</Text>
              ) : null}

              <View style={styles.aktionen}>
                <Knopf
                  titel={exportLaeuft === "csv" ? "CSV wird erstellt…" : "Als CSV exportieren"}
                  disabled={exportLaeuft !== null}
                  onPress={() => void exportieren("csv")}
                />
                <Knopf
                  titel={exportLaeuft === "tsv" ? "TSV wird erstellt…" : "Als TSV exportieren"}
                  variante="rand"
                  disabled={exportLaeuft !== null}
                  onPress={() => void exportieren("tsv")}
                />
                <Knopf
                  titel="Zurück"
                  variante="rand"
                  disabled={exportLaeuft !== null}
                  onPress={() => {
                    setExportFehler(null);
                    setAnsicht("start");
                  }}
                />
              </View>
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  rahmen: { flex: 1 },
  seite: {
    paddingHorizontal: ABSTAND.lg,
    paddingTop: ABSTAND.md,
    paddingBottom: ABSTAND.xxl,
    gap: ABSTAND.md,
  },
  kopf: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: ABSTAND.md,
    flexWrap: "wrap",
  },
  kopfText: { flexShrink: 1 },
  kopfKnoepfe: { flexDirection: "row", gap: ABSTAND.md, flexWrap: "wrap" },
  titel: { fontFamily: SERIF.bold, fontSize: 30, lineHeight: 34 },
  untertitel: { fontFamily: SANS.regular, fontSize: 14, marginTop: 2 },

  suchfeld: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: RADIUS.standard,
  },
  suchEingabe: { flex: 1, minHeight: MASS.touch, fontSize: 15 },

  setKarte: { padding: ABSTAND.lg, gap: ABSTAND.md },
  setKopf: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  setText: { flex: 1, minWidth: 0 },
  nameKnopf: { minHeight: 30, justifyContent: "center" },
  name: { fontFamily: SANS.semibold, fontSize: 16 },
  meta: { fontFamily: SANS.regular, fontSize: 13, marginTop: 1 },
  nebenLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: MASS.touch,
  },
  nebenText: { fontFamily: SANS.semibold, fontSize: 14 },
  aktionenKnopf: { paddingHorizontal: 6, paddingVertical: 2 },
  aktionenPunkte: { fontSize: 24, fontFamily: SANS.bold, lineHeight: 26 },

  zahlen: {
    borderTopWidth: 1,
    paddingTop: ABSTAND.sm,
    gap: 6,
  },
  zahlZeile: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: ABSTAND.lg,
  },
  zahlLabel: {
    fontFamily: MONO.bold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  zahlWert: { fontFamily: MONO.regular, fontSize: 14 },

  leer: {
    fontFamily: SANS.regular,
    fontSize: 15,
    textAlign: "center",
    paddingVertical: ABSTAND.xxl,
  },
  skelett: { height: 220 },

  schleier: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: ABSTAND.xl,
    backgroundColor: "rgba(5,10,14,0.6)",
  },
  dialog: {
    width: "100%",
    maxWidth: 440,
    borderRadius: RADIUS.dialog,
    padding: ABSTAND.xl,
    gap: ABSTAND.lg,
  },
  dialogTitel: { fontFamily: CAVEAT.bold, fontSize: 28 },
  aktionen: { gap: ABSTAND.md },
  formular: { gap: ABSTAND.sm },
  beschriftung: {
    fontFamily: SANS.semibold,
    fontSize: 14,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: ABSTAND.sm,
  },
  sprachChips: { flexDirection: "row", flexWrap: "wrap", gap: ABSTAND.sm },
  sprachChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: RADIUS.pille,
  },
  sprachChipText: { fontFamily: SANS.medium, fontSize: 13 },
  warnung: { fontFamily: SANS.regular, fontSize: 14, lineHeight: 20 },
  hinweis: { fontFamily: SANS.regular, fontSize: 13, lineHeight: 18 },
  teilenLink: {
    fontFamily: MONO.regular,
    fontSize: 13,
    lineHeight: 18,
    borderWidth: 1,
    borderRadius: RADIUS.standard,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  podcastScroll: { maxHeight: 420 },
  podcastKarte: {
    borderWidth: 1,
    borderRadius: RADIUS.standard,
    padding: ABSTAND.md,
    gap: ABSTAND.sm,
  },
  podcastTitel: { fontFamily: SERIF.bold, fontSize: 20, lineHeight: 26 },
  podcastMeta: { fontFamily: MONO.regular, fontSize: 11, letterSpacing: 0.4 },
  podcastText: { fontFamily: SANS.regular, fontSize: 14, lineHeight: 22 },
  fehler: { fontFamily: SANS.medium, fontSize: 14 },
  knopfZeile: { flexDirection: "row", gap: ABSTAND.md, marginTop: ABSTAND.sm },
  knopfBreit: { flex: 1 },
});
