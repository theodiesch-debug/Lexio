/**
 * Tests fuer lib/ereignisse.ts.
 *
 * Warum: die Liste steht an drei Stellen im Spiel – hier, im Check der
 * Tabelle (Migration 020) und in der Auswertung (scripts/ereignis-funnel.mjs).
 * Die Migration kann man nicht importieren, aber wenigstens die
 * TypeScript-Seite soll auffallen, wenn ein Name fehlt oder doppelt ist:
 * ein Ereignis, das der Server nicht kennt, wäre ein stiller 400 und eine
 * Lücke im Funnel.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { EREIGNISSE, istEreignis } from "../lib/ereignisse.ts";

test("jeder Ereignisname kommt genau einmal vor", () => {
  assert.equal(new Set(EREIGNISSE).size, EREIGNISSE.length);
});

test("die Namen sind kleingeschrieben und ohne Leerzeichen", () => {
  for (const name of EREIGNISSE) {
    assert.match(name, /^[a-z]+$/);
  }
});

test("istEreignis akzeptiert nur die eigene Liste", () => {
  for (const name of EREIGNISSE) {
    assert.equal(istEreignis(name), true);
  }
  assert.equal(istEreignis("kauf"), false);
  assert.equal(istEreignis(""), false);
  assert.equal(istEreignis(null), false);
  assert.equal(istEreignis(42), false);
});
