import { test } from "node:test";
import assert from "node:assert/strict";
import { withPanel } from "../mods/pulseczar-monitors/panels.js";

const ID = "pulseczar-monitors";
const CASES = [
  ["an unset list gets the stock panels and this one", undefined, ["files", "changes", ID]],
  ["a null list gets the stock panels and this one", null, ["files", "changes", ID]],
  ["a list without this panel keeps the others", ["changes"], ["changes", ID]],
  ["an empty list gets this panel", [], [ID]],
  ["a list with this panel needs no save", ["files", ID], null],
  ["a value that is not a list is left alone", "files", null],
];

for (const [name, current, expected] of CASES) {
  test(`panels: ${name}`, () => assert.deepEqual(withPanel(current, ID), expected));
}
