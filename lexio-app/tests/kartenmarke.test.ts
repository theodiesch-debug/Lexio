import assert from "node:assert/strict";
import test from "node:test";

import { problemMarke } from "../src/lib/kartenmarke.ts";

test("Problemkarte gewinnt gegen Quael-Wort", () => {
  assert.equal(problemMarke({ leech: true, fehler: 4 }), "Problemskarte");
  assert.equal(problemMarke({ leech: true, fehler: 0 }), "Problemskarte");
});

test("ein Fehler macht die Karte zum Quael-Wort", () => {
  assert.equal(problemMarke({ leech: false, fehler: 1 }), "Quäl-Wort");
  assert.equal(problemMarke({ leech: false, fehler: 7 }), "Quäl-Wort");
});

test("ohne Fehler und ohne leech gibt es keine Marke", () => {
  assert.equal(problemMarke({ leech: false, fehler: 0 }), null);
  assert.equal(problemMarke({ leech: false }), null);
});
