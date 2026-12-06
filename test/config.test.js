import { test } from "node:test";
import assert from "node:assert/strict";
import { readConfig } from "../mods/pulseczar-monitors/config.js";

const DEFAULTS = { refreshSeconds: 60, demo: false, cliPath: "pulseczar" };

const CASES = [
  ["no file", null, DEFAULTS],
  ["text that is not JSON", "not json", DEFAULTS],
  ["JSON that is not an object", "null", DEFAULTS],
  ["an empty object", "{}", DEFAULTS],
  ["wrong types", '{ "refreshSeconds": "90", "demo": "yes" }', DEFAULTS],
  ["a number that is not finite", '{ "refreshSeconds": 1e999 }', DEFAULTS],
  ["a longer interval and demo on", '{ "refreshSeconds": 300, "demo": true }', { ...DEFAULTS, refreshSeconds: 300, demo: true }],
  ["a full CLI path", '{ "cliPath": "/opt/tools/bin/pulseczar" }', { ...DEFAULTS, cliPath: "/opt/tools/bin/pulseczar" }],
  ["an empty CLI path", '{ "cliPath": "" }', DEFAULTS],
  ["a CLI path that is not text", '{ "cliPath": 5 }', DEFAULTS],
  ["one second under the floor", '{ "refreshSeconds": 29 }', { ...DEFAULTS, refreshSeconds: 30 }],
  ["at the floor", '{ "refreshSeconds": 30 }', { ...DEFAULTS, refreshSeconds: 30 }],
  ["one second over the floor", '{ "refreshSeconds": 31 }', { ...DEFAULTS, refreshSeconds: 31 }],
];

for (const [name, text, expected] of CASES) {
  test(`config: ${name}`, () => assert.deepEqual(readConfig(text), expected));
}
