// The filters above the list, as on the web app's board: status counts, two monitor types and a
// search. Pure: no Herdr calls.
import { titleOf, wordOf } from "./row.js";

// Nothing is saved: a new panel starts here.
export const NO_FILTERS = { status: null, type: null, query: "" };

export const TYPES = [
  { type: "http", name: "HTTP" },
  { type: "heartbeat", name: "heartbeat" },
];

// The status buttons in their order. A word in lower case is its key in the board's `counts`.
const STATUS_WORDS = ["UP", "DOWN", "STALE", "NEW"];

// The status buttons that have a monitor, each with its count.
export const filterBar = (counts) =>
  STATUS_WORDS
    .map((word) => ({ word, count: counts[word.toLowerCase()] }))
    .filter((button) => button.count > 0);

// One status and one type at a time. A tap on the active button clears it.
export const toggleFilter = (active, tapped) => (active === tapped ? null : tapped);

export const isFiltered = ({ status, type, query }) => Boolean(status || type || query.trim());

// The monitors that pass every active filter, in the CLI's order, which is by name.
export function filterMonitors(monitors, { status, type, query }) {
  const search = query.trim().toLowerCase();
  return monitors.filter((monitor) =>
    (!status || wordOf(monitor) === status)
    && (!type || monitor.type === type)
    && matchesSearch(monitor, search));
}

// The name or the URL holds the search. For the URL, a leading http:// or https:// in the search
// is ignored, so a pasted address finds its monitor.
function matchesSearch({ name, url }, search) {
  if (!search || holds(name, search)) return true;
  const address = search.replace(/^https?:\/\//, "");
  return address !== "" && holds(url, address);
}

const holds = (text, search) => String(text ?? "").toLowerCase().includes(search);

// What is filtered, in the order status, type, search, then how many monitors show.
export function filteredLine(filters, shown, total) {
  return `Filtered by: ${termsOf(filters).join(", ")} · ${shown} of ${total}`;
}

function termsOf({ status, type, query }) {
  const search = query.trim();
  const terms = [
    status && titleOf(status).toLowerCase(),
    TYPES.find((entry) => entry.type === type)?.name,
    search && `“${search}”`,
  ];
  return terms.filter(Boolean);
}
