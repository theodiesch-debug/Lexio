import { NextResponse } from "next/server";
import { mitUserOder401 } from "@/lib/supabase/user";
import { istEreignis } from "@/lib/ereignisse";

/**
 * Nimmt ein Ereignis aus dem Client entgegen.
 *
 * Die Konto-ID kommt aus der Sitzung, nie aus dem Rumpf – so kann niemand
 * Ereignisse für fremde Konten schreiben. Der Name wird gegen die feste
 * Liste geprüft; alles andere ist ein 400 und landet nicht in der Tabelle.
 *
 * „registrierung" und „aktivierung" kommen nicht hierher, sondern aus
 * Triggern in der Datenbank (Migration 020). Sie zaehlen damit auch dann,
 * wenn der Browser nie eine Sitzung bekommt.
 */
export async function POST(request: Request) {
  const { supabase, user, antwort: nichtAngemeldet } = await mitUserOder401();
  if (nichtAngemeldet) return nichtAngemeldet;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }

  const { name } = (body ?? {}) as { name?: unknown };
  if (!istEreignis(name)) {
    return NextResponse.json({ error: "Unbekanntes Ereignis" }, { status: 400 });
  }

  const { error } = await supabase.from("ereignisse").insert({ user_id: user.id, name });

  if (error) {
    // Einmal-Ereignis schon vorhanden: kein Fehler, nur nichts zu tun.
    if (error.code === "23505") return new NextResponse(null, { status: 204 });
    if (error.code === "42P01") {
      return NextResponse.json(
        { error: "Ereignisse sind nicht eingerichtet – Migration 020 fehlt." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
