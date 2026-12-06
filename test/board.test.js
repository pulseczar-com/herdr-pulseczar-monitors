import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ago, fetchBoard, headlineOf, isFresh, keepOutcome, readKept, readResult, staleLine,
} from "../mods/pulseczar-monitors/board.js";
import { DEMO_BOARD } from "../mods/pulseczar-monitors/demo.js";

const FIXTURE = readFileSync(new URL("./fixtures/board.json", import.meta.url), "utf8");
const BOARD = JSON.parse(FIXTURE);
const NOTHING = { board: null, at: null, problem: null };
const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const failed = (code, stderr) => ({ code, stdout: "", stderr });
const UNEXPECTED = { message: "Unexpected output from pulseczar" };

test("the command is one local read of the board, run from the set CLI path", async () => {
  const calls = [];
  const exec = async (...call) => { calls.push(call); return ok(FIXTURE); };
  const outcome = await fetchBoard(exec, "/opt/tools/bin/pulseczar");
  assert.deepEqual(calls, [["/opt/tools/bin/pulseczar", ["monitors", "--json"], { timeout: 15000 }]]);
  assert.deepEqual(outcome, { board: BOARD });
});

test("a program that cannot start or does not answer says how to set its path, with the install link", async () => {
  const outcome = await fetchBoard(async () => { throw new Error("No such file or directory"); }, "pulseczar");
  assert.deepEqual(outcome, {
    problem: {
      message: "PulseCzar CLI not found or not answering",
      hint: "In the mod's config.json (create it if there is none), set cliPath to the output of `command -v pulseczar`.",
      link: "https://github.com/pulseczar-com/cli#install",
    },
  });
});

const RESULTS = [
  ["not signed in adds the sign-in hint", failed(4, "error: not signed in\ncode: not_signed_in\nhint: run `pulseczar auth login`, or set PULSECZAR_TOKEN\n"),
    { problem: { message: "not signed in", hint: "Run `pulseczar auth login`." } }],
  ["offline shows the CLI's own error line", failed(1, "error: dial tcp: connection refused\ncode: network_error\n"),
    { problem: { message: "dial tcp: connection refused" } }],
  ["stderr with no error line shows its first line", failed(2, "\nsomething broke\nmore\n"), { problem: { message: "something broke" } }],
  ["an empty stderr shows the exit code", failed(1, ""), { problem: { message: "pulseczar exited with code 1" } }],
  ["output that is not JSON", ok("monitor  status\n"), { problem: UNEXPECTED }],
  ["no output", ok(""), { problem: UNEXPECTED }],
  ["JSON with no monitors", ok('{ "counts": {} }'), { problem: UNEXPECTED }],
  ["JSON with no counts", ok('{ "monitors": [] }'), { problem: UNEXPECTED }],
  ["a monitor that is not an object", ok('{ "counts": {}, "monitors": [null] }'), { problem: UNEXPECTED }],
  ["an account with no monitors", ok('{ "counts": {}, "monitors": [] }'), { board: { counts: {}, monitors: [] } }],
  ["unknown keys are ignored", ok('{ "counts": {}, "monitors": [], "extra": 1 }'), { board: { counts: {}, monitors: [], extra: 1 } }],
];

for (const [name, result, expected] of RESULTS) {
  test(`result: ${name}`, () => assert.deepEqual(readResult(result), expected));
}

const AT = Date.UTC(2026, 10, 1, 10, 0, 0);
const GOOD = { board: BOARD, at: AT, problem: null };
const FRESHNESS = [
  ["just fetched", GOOD, 0, true],
  ["just under two intervals", GOOD, 119999, true],
  ["at two intervals", GOOD, 120000, false],
  ["just over two intervals", GOOD, 120001, false],
  ["dated in the future", GOOD, -1, false],
  ["the last attempt failed", { ...GOOD, problem: { message: "offline" } }, 0, false],
  ["nothing fetched yet", NOTHING, 0, false],
];

for (const [name, kept, age, expected] of FRESHNESS) {
  test(`fresh: ${name}`, () => assert.equal(isFresh(kept, AT + age, 60), expected));
}

test("a good fetch replaces the kept board and clears the problem", () => {
  const before = { board: null, at: null, problem: { message: "offline" } };
  assert.deepEqual(keepOutcome(before, { board: BOARD }, AT), GOOD);
});

test("a failed fetch keeps the last board and its time", () => {
  const problem = { message: "offline" };
  assert.deepEqual(keepOutcome(GOOD, { problem }, AT + 60000), { board: BOARD, at: AT, problem });
});

const STORED = [
  ["nothing stored", null, NOTHING],
  ["text that is not JSON", "{", NOTHING],
  ["a kept board", JSON.stringify(GOOD), GOOD],
  ["a board of the wrong shape", JSON.stringify({ board: { monitors: 1 }, at: AT, problem: null }), NOTHING],
  ["a first fetch that failed", JSON.stringify({ board: null, at: null, problem: { message: "offline" } }), { board: null, at: null, problem: { message: "offline" } }],
];

for (const [name, text, expected] of STORED) {
  test(`kept: ${name}`, () => assert.deepEqual(readKept(text), expected));
}

const AGES = [[0, "0s ago"], [59400, "59s ago"], [60000, "1m ago"], [3599000, "59m ago"], [3600000, "1h ago"], [-5000, "0s ago"]];

for (const [ms, expected] of AGES) {
  test(`age: ${ms} ms is ${expected}`, () => assert.equal(ago(ms), expected));
}

test("the stale line names the local time and the age", () => {
  const at = new Date(2026, 10, 1, 4, 2, 0).getTime();
  assert.equal(staleLine(at, at + 360000), "Not updated since 04:02 (6m ago)");
});

// The web app words an account with nothing wrong "All up"; the panel spells it out.
const HEADLINES = [
  [{ summary: { text: "All up" } }, "All Monitors Up"],
  [{ summary: { text: "1 down \u00b7 1 stale" } }, "1 down \u00b7 1 stale"],
  [{ summary: { text: "All paused" } }, "All paused"],
  [{}, undefined],
  [null, undefined],
];

for (const [board, expected] of HEADLINES) {
  test(`headline: ${JSON.stringify(board)} is ${expected}`, () => assert.equal(headlineOf(board), expected));
}

test("the demo board is a good board with one monitor of each word and true counts", () => {
  assert.deepEqual(readResult(ok(JSON.stringify(DEMO_BOARD))), { board: DEMO_BOARD });
  const count = (word) => DEMO_BOARD.monitors.filter((m) => m.word === word).length;
  for (const word of ["DOWN", "STALE", "NEW", "PAUSED", "UP"]) {
    assert.ok(count(word) > 0, word);
    assert.equal(DEMO_BOARD.counts[word.toLowerCase()], count(word), word);
  }
  assert.equal(DEMO_BOARD.counts.total, DEMO_BOARD.monitors.length);
});

test("the demo board has both monitor types, listed by name as the CLI lists them", () => {
  assert.deepEqual([...new Set(DEMO_BOARD.monitors.map((m) => m.type))].sort(), ["heartbeat", "http"]);
  const names = DEMO_BOARD.monitors.map((m) => m.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});
