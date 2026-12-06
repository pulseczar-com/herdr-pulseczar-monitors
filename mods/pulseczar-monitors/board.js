// The board of `pulseczar monitors --json`: how it is fetched, kept, headed and judged fresh.
// Pure: no Herdr calls. `exec` and the clock are passed in.

const COMMAND_TIMEOUT_MS = 15000;
const EXIT_NOT_SIGNED_IN = 4;
const INSTALL_URL = "https://github.com/pulseczar-com/cli#install";
const SIGN_IN_HINT = "Run `pulseczar auth login`.";
const CLI_PATH_HINT = "In the mod's config.json (create it if there is none), set cliPath to the output of `command -v pulseczar`.";
const ERROR_PREFIX = "error: ";
// A board stays fresh for this many refresh intervals, so one refresh in progress does not gray it.
const FRESH_INTERVALS = 2;

// The web app's summary words for an account with nothing wrong, and the panel's.
const WEB_ALL_UP = "All up";
const ALL_UP = "All Monitors Up";

const NOTHING_KEPT = { board: null, at: null, problem: null };

// Runs the one command, on this computer. Returns { board } or { problem }. Never throws.
export async function fetchBoard(exec, cliPath) {
  let result;
  try {
    result = await exec(cliPath, ["monitors", "--json"], { timeout: COMMAND_TIMEOUT_MS });
  } catch {
    return { problem: { message: "PulseCzar CLI not found or not answering", hint: CLI_PATH_HINT, link: INSTALL_URL } };
  }
  return readResult(result);
}

// Good data is exit code 0 with a board on stdout. Anything else is a problem line.
export function readResult({ code, stdout, stderr }) {
  if (code !== 0) return { problem: failureOf(code, stderr) };
  const board = parseBoard(stdout);
  return board ? { board } : { problem: { message: "Unexpected output from pulseczar" } };
}

// The CLI words its own errors, so the panel shows its `error:` line as it is.
function failureOf(code, stderr) {
  const lines = String(stderr).split("\n").map((line) => line.trim()).filter(Boolean);
  const errorLine = lines.find((line) => line.startsWith(ERROR_PREFIX));
  const message = errorLine?.slice(ERROR_PREFIX.length) ?? lines[0] ?? `pulseczar exited with code ${code}`;
  return code === EXIT_NOT_SIGNED_IN ? { message, hint: SIGN_IN_HINT } : { message };
}

function parseBoard(text) {
  try {
    const board = JSON.parse(text);
    return isBoard(board) ? board : null;
  } catch {
    return null;
  }
}

const isObject = (value) => typeof value === "object" && value !== null;

const isBoard = (value) => isObject(value?.counts) && Array.isArray(value.monitors) && value.monitors.every(isObject);

// The kept state after one fetch. A failure keeps the last good board and its time.
export function keepOutcome(kept, { board, problem }, now) {
  if (board) return { board, at: now, problem: null };
  return { ...kept, problem };
}

// Reads the kept state back from storage. Anything unreadable counts as nothing kept.
export function readKept(text) {
  try {
    const { board, at, problem } = JSON.parse(text);
    if (board !== null && !isBoard(board)) return NOTHING_KEPT;
    return { board, at, problem };
  } catch {
    return NOTHING_KEPT;
  }
}

// Fresh: the last fetch worked and its board is recent. A time in the future is never fresh,
// so a clock set back cannot keep old data in color.
export function isFresh({ board, at, problem }, now, refreshSeconds) {
  if (!board || problem) return false;
  const age = now - at;
  return age >= 0 && age < FRESH_INTERVALS * refreshSeconds * 1000;
}

// The server's summary line, with the panel's words for the all-clear.
export function headlineOf(board) {
  const text = board?.summary?.text;
  return text === WEB_ALL_UP ? ALL_UP : text;
}

export function ago(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

const twoDigits = (number) => String(number).padStart(2, "0");

// The local time of day, such as "04:02".
function clockTime(at) {
  const time = new Date(at);
  return `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;
}

export const staleLine = (at, now) => `Not updated since ${clockTime(at)} (${ago(now - at)})`;
