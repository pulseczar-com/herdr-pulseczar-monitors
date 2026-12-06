// How one monitor reads in the list: its colors, marks, texts and web page. Pure: no Herdr calls.
import { ago } from "./board.js";

// The web app's status colors (https://pulseczar.com/css/app.css): light, then dark. A new monitor
// takes the stale color, as its card does on the web. RECIPE.md's status bar snippet has the same
// values.
const STALE_COLORS = ["#8A9691", "#6F8078"];
const STATUS_COLORS = {
  UP: ["#17924F", "#3DDC84"],
  DOWN: ["#C9333B", "#E5484D"],
  STALE: STALE_COLORS,
  NEW: STALE_COLORS,
  PAUSED: ["#6B7A72", "#6F8078"],
};

// The CLI's status marks: hollow for paused, dotted for new, filled for every other word.
const MARKS = { PAUSED: "○", NEW: "◌" };
const FILLED_MARK = "●";
// The CLI's text for a value that is missing.
const NO_VALUE = "-";
// The web app's page for one monitor.
const MONITOR_PAGES = "https://pulseczar.com/monitors/";
// The web footer's text for "nothing to say".
const NO_FOOTER = "—";
// The web footer's label for a heartbeat's last ping (pulseczar.com lang/en/monitor.php).
const LAST_PING = "last ping";

// A monitor's `word` decides, never its `status`: a new monitor has status "up".
export const wordOf = (monitor) => String(monitor.word ?? "");

// null for data that is not fresh and for a word the panel does not know: the view then shows the
// theme's gray-blue "unknown".
export function colorOf(word, fresh, dark) {
  if (!fresh || !Object.hasOwn(STATUS_COLORS, word)) return null;
  return STATUS_COLORS[word][dark ? 1 : 0];
}

export const markOf = (word) => MARKS[word] ?? FILLED_MARK;

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

// A status word as the CLI writes it: "Up", "Down".
export const titleOf = (word) => (word ? capitalize(word.toLowerCase()) : NO_VALUE);

// The 24 hour uptime as the CLI writes it, such as "99.84%". A heartbeat has none, as on the web
// board (a daily job gives one data point), so it shows the age of its last ping instead.
export function uptimeOf(monitor, fresh) {
  // The ping age counts from the fetch, so an old board does not repeat it, as its tooltip does not.
  if (monitor.type === "heartbeat") return fresh ? pingAgeOf(monitor) : NO_VALUE;
  const uptime = monitor.uptime_24h;
  return Number.isFinite(uptime) ? `${uptime}%` : NO_VALUE;
}

// The largest unit of the web footer's "last ping 5h 12m ago": "5h ago", or "now" under a minute.
// The board has no ping time, only these words.
function pingAgeOf({ foot_right_label: label, foot_right: words }) {
  if (label !== LAST_PING) return NO_VALUE;
  const [, count, unit] = /^(\d+)([smhd])\b/.exec(String(words)) ?? [];
  if (!unit) return NO_VALUE;
  return unit === "s" ? "now" : `${count}${unit} ago`;
}

// The web app's two type glyphs: a pulse line for a heartbeat, a globe for an http check.
export const iconOf = (type) => (type === "heartbeat" ? "heartbeat.svg" : "globe.svg");

export const pageOf = ({ public_id: id }) => (id ? `${MONITOR_PAGES}${encodeURIComponent(id)}` : null);

// The tooltip of a row: when a web monitor was last checked, or a heartbeat's footer on the web
// board. null for no tooltip.
export function detailOf(monitor, now, fresh) {
  if (monitor.type !== "heartbeat") return lastCheckOf(monitor.last_checked_at, now);
  // The footer's times count from the fetch, so an old board does not repeat them.
  return fresh ? footerOf(monitor) : null;
}

function lastCheckOf(at, now) {
  if (at === null) return "Not checked yet";
  const time = Date.parse(at);
  return Number.isFinite(time) ? `Last checked ${ago(now - time)}` : null;
}

// The footer's words, such as "last ping 3m ago".
function footerOf({ foot_right_label: label, foot_right: value }) {
  if (!value || value === NO_FOOTER) return null;
  return capitalize([label, value].filter(Boolean).join(" "));
}
