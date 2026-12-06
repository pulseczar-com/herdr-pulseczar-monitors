import { test } from "node:test";
import assert from "node:assert/strict";
import { colorOf, detailOf, iconOf, markOf, pageOf, titleOf, uptimeOf, wordOf } from "../mods/pulseczar-monitors/row.js";

// The status colors are the web app's tokens (https://pulseczar.com/css/app.css): --up, --down,
// --stale (which a new monitor takes too) and --ink-faint for paused.
const COLORS = [
  ["UP", "#17924F", "#3DDC84"],
  ["DOWN", "#C9333B", "#E5484D"],
  ["STALE", "#8A9691", "#6F8078"],
  ["NEW", "#8A9691", "#6F8078"],
  ["PAUSED", "#6B7A72", "#6F8078"],
  ["SOMETHING", null, null],
  ["", null, null],
];

for (const [word, light, dark] of COLORS) {
  test(`color: "${word}"`, () => assert.deepEqual([colorOf(word, true, false), colorOf(word, true, true)], [light, dark]));
}

test("data that is not fresh has no status color", () => {
  assert.equal(colorOf("UP", false, true), null);
  assert.equal(colorOf("DOWN", false, false), null);
});

test("a new monitor with status up takes the new color, never the up color", () => {
  assert.equal(colorOf(wordOf({ name: "example.com", status: "up", word: "NEW" }), true, true), "#6F8078");
});

test("a monitor with no word has an empty word, never its status", () => {
  assert.equal(wordOf({ status: "up" }), "");
});

// A row reads like a row of `pulseczar monitors` in a terminal: the CLI's dot and word.
const ROWS = [["UP", "●", "Up"], ["DOWN", "●", "Down"], ["STALE", "●", "Stale"], ["PAUSED", "○", "Paused"],
  ["NEW", "◌", "New"], ["SOMETHING", "●", "Something"], ["", "●", "-"]];

for (const [word, mark, title] of ROWS) {
  test(`row: "${word}" shows ${mark} ${title}`, () => assert.deepEqual([markOf(word), titleOf(word)], [mark, title]));
}

// Uptime as the CLI writes it. A heartbeat has none, as on the web, so it shows the age of its last
// ping in the largest unit of the web footer's words.
const beat = (foot_right_label, foot_right) => ({ type: "heartbeat", last_checked_at: null, foot_right_label, foot_right });
const UPTIMES = [
  [{ type: "http", uptime_24h: 100 }, true, "100%"],
  [{ type: "http", uptime_24h: 99.84 }, true, "99.84%"],
  [{ type: "http", uptime_24h: 0 }, true, "0%"],
  [{ type: "http", uptime_24h: null }, true, "-"],
  [{ type: "http" }, true, "-"],
  [{ type: "http", uptime_24h: 99.84 }, false, "99.84%"],
  [beat("last ping", "3m ago"), true, "3m ago"],
  [beat("last ping", "5h 12m ago"), true, "5h ago"],
  [beat("last ping", "3d 4h ago"), true, "3d ago"],
  [beat("last ping", "20s ago"), true, "now"],
  [beat("", "no ping yet"), true, "-"],
  [beat("", "\u2014"), true, "-"],
  [beat("down", "12m"), true, "-"],
  [{ type: "heartbeat" }, true, "-"],
  [beat("last ping", "3m ago"), false, "-"],
];

for (const [monitor, fresh, expected] of UPTIMES) {
  test(`uptime: ${JSON.stringify(monitor)}, fresh ${fresh}, is "${expected}"`, () => assert.equal(uptimeOf(monitor, fresh), expected));
}

// The web app's two type glyphs: a pulse line for a heartbeat, a globe for everything else.
const ICONS = [["heartbeat", "heartbeat.svg"], ["http", "globe.svg"], [undefined, "globe.svg"]];

for (const [type, expected] of ICONS) {
  test(`icon: type ${type} is ${expected}`, () => assert.equal(iconOf(type), expected));
}

// The web app's route is /monitors/{public_id}.
const PAGES = [
  [{ public_id: "7K3M9XQ2T4VB" }, "https://pulseczar.com/monitors/7K3M9XQ2T4VB"],
  [{ public_id: "../a?b" }, "https://pulseczar.com/monitors/..%2Fa%3Fb"],
  [{ public_id: "" }, null],
  [{}, null],
];

for (const [monitor, expected] of PAGES) {
  test(`page: ${JSON.stringify(monitor)} is ${expected}`, () => assert.equal(pageOf(monitor), expected));
}

const NOW = Date.parse("2026-11-01T10:00:00Z");
const http = (last_checked_at) => ({ type: "http", last_checked_at });
const DETAILS = [
  ["a web monitor checked two minutes ago", http("2026-11-01T09:58:00Z"), true, "Last checked 2m ago"],
  ["an old board keeps the check time true", http("2026-11-01T07:00:00Z"), false, "Last checked 3h ago"],
  ["a web monitor never checked", http(null), true, "Not checked yet"],
  ["a board without the field", http(undefined), true, null],
  ["a time that cannot be read", http("soon"), true, null],
  ["a heartbeat, in the web footer's words", beat("last ping", "3m ago"), true, "Last ping 3m ago"],
  ["a heartbeat in an outage", beat("down", "12m"), true, "Down 12m"],
  ["a heartbeat before its first ping", beat("", "no ping yet"), true, "No ping yet"],
  ["a heartbeat with only a dash", beat("", "\u2014"), true, null],
  ["a heartbeat with no footer", beat("", ""), true, null],
  ["an old board's relative ping time is not repeated", beat("last ping", "3m ago"), false, null],
];

for (const [name, monitor, fresh, expected] of DETAILS) {
  test(`detail: ${name}`, () => assert.equal(detailOf(monitor, NOW, fresh), expected));
}
