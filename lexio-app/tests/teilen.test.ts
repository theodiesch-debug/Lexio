import assert from "node:assert/strict";
import test from "node:test";

import { teilenLink } from "../src/lib/teilen.ts";

test("baut den Link aus Basis und Token", () => {
  assert.equal(
    teilenLink("https://lexio.example.com", "abc-123"),
    "https://lexio.example.com/teilen/abc-123",
  );
});

test("ein Schraegstrich am Ende der Basis wird nicht verdoppelt", () => {
  assert.equal(
    teilenLink("https://lexio.example.com/", "abc"),
    "https://lexio.example.com/teilen/abc",
  );
  assert.equal(
    teilenLink("https://lexio.example.com///", "abc"),
    "https://lexio.example.com/teilen/abc",
  );
});

test("der Token wird fuer den Pfad kodiert", () => {
  assert.equal(
    teilenLink("https://lexio.example.com", "a/b"),
    "https://lexio.example.com/teilen/a%2Fb",
  );
});
