import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_FILTERS, filterBar, filterMonitors, filteredLine, isFiltered, toggleFilter } from "../mods/pulseczar-monitors/filters.js";

// The filters are the web app board's: status counts, two monitor types and a search.
const BARS = [
  ["Up, Down, Stale, New", { down: 1, stale: 2, up: 3, new: 4, paused: 5, total: 15 },
    [{ word: "UP", count: 3 }, { word: "DOWN", count: 1 }, { word: "STALE", count: 2 }, { word: "NEW", count: 4 }]],
  ["a zero group is hidden", { up: 3, down: 0, stale: 0, new: 0 }, [{ word: "UP", count: 3 }]],
  ["only paused monitors", { up: 0, down: 0, stale: 0, new: 0, paused: 1 }, []],
  ["a missing count is hidden", { down: 1 }, [{ word: "DOWN", count: 1 }]],
];

for (const [name, counts, expected] of BARS) {
  test(`filter bar: ${name}`, () => assert.deepEqual(filterBar(counts), expected));
}

const LIST = [
  { name: "Checkout API", type: "http", url: "https://api.example.com/Health", status: "down", word: "DOWN" },
  { name: "Docs", type: "http", url: "http://docs.example.org", status: "up", word: "UP" },
  { name: "Fresh site", type: "http", url: "https://new.example.net", status: "up", word: "NEW" },
  { name: "Nightly backup", type: "heartbeat", url: null, status: "stale", word: "STALE" },
  { name: "Report job", type: "heartbeat", url: null, status: "up", word: "UP" },
];
const ALL = LIST.map((m) => m.name);
const FILTERED = [
  ["no filter lists all, in the CLI's order", {}, ALL],
  ["Up leaves out a new monitor", { status: "UP" }, ["Docs", "Report job"]],
  ["New", { status: "NEW" }, ["Fresh site"]],
  ["Stale", { status: "STALE" }, ["Nightly backup"]],
  ["web type", { type: "http" }, ["Checkout API", "Docs", "Fresh site"]],
  ["heartbeat type", { type: "heartbeat" }, ["Nightly backup", "Report job"]],
  ["search a name in any case", { query: "NIGHTLY" }, ["Nightly backup"]],
  ["search a URL in any case", { query: "api.example.com/health" }, ["Checkout API"]],
  ["a pasted https address finds an http one", { query: "https://docs.example" }, ["Docs"]],
  ["a pasted http address finds an https one", { query: "HTTP://api.example" }, ["Checkout API"]],
  ["spaces around the search are ignored", { query: "  docs  " }, ["Docs"]],
  ["a search of only spaces is no filter", { query: "   " }, ALL],
  ["a search of only a scheme matches no URL", { query: "https://" }, []],
  ["a scheme in the middle is not ignored", { query: "api https://" }, []],
  ["status, type and search combine", { status: "UP", type: "heartbeat", query: "report" }, ["Report job"]],
  ["no match", { status: "DOWN", type: "heartbeat" }, []],
];

for (const [name, filters, expected] of FILTERED) {
  test(`filter: ${name}`, () => {
    assert.deepEqual(filterMonitors(LIST, { ...NO_FILTERS, ...filters }).map((m) => m.name), expected);
  });
}

const ACTIVE = [[{}, false], [{ query: "  " }, false], [{ status: "UP" }, true], [{ type: "http" }, true], [{ query: "a" }, true]];

for (const [filters, expected] of ACTIVE) {
  test(`filtered: ${JSON.stringify(filters)} is ${expected}`, () => assert.equal(isFiltered({ ...NO_FILTERS, ...filters }), expected));
}

const TOGGLES = [[null, "DOWN", "DOWN"], ["DOWN", "DOWN", null], ["DOWN", "UP", "UP"], ["http", "heartbeat", "heartbeat"]];

for (const [active, tapped, expected] of TOGGLES) {
  test(`tap ${tapped} with ${active} active gives ${expected}`, () => assert.equal(toggleFilter(active, tapped), expected));
}

// The web board's line: the terms in the order status, type, search, then how many show.
const LINES = [
  [{ status: "DOWN" }, "Filtered by: down \u00b7 1 of 8"],
  [{ type: "http" }, "Filtered by: HTTP \u00b7 1 of 8"],
  [{ type: "heartbeat" }, "Filtered by: heartbeat \u00b7 1 of 8"],
  [{ status: "NEW", type: "http", query: " Docs " }, "Filtered by: new, HTTP, \u201cDocs\u201d \u00b7 1 of 8"],
];

for (const [filters, expected] of LINES) {
  test(`filtered line: ${JSON.stringify(filters)}`, () => assert.equal(filteredLine({ ...NO_FILTERS, ...filters }, 1, 8), expected));
}
