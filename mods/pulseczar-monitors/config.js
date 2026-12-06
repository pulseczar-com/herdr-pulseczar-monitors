// Reads config.json. Pure: no Herdr calls.

const DEFAULTS = { refreshSeconds: 60, demo: false, cliPath: "pulseczar" };

// The shortest interval allowed, so a typo cannot flood the API.
const MIN_REFRESH_SECONDS = 30;

// A missing, unreadable or wrong-typed value gives the default. Never throws.
export function readConfig(text) {
  let parsed = null;
  try {
    parsed = JSON.parse(text ?? "");
  } catch {
    return { ...DEFAULTS };
  }
  return {
    refreshSeconds: readRefreshSeconds(parsed?.refreshSeconds),
    demo: parsed?.demo === true,
    cliPath: readCliPath(parsed?.cliPath),
  };
}

function readRefreshSeconds(value) {
  if (!Number.isFinite(value)) return DEFAULTS.refreshSeconds;
  return Math.max(MIN_REFRESH_SECONDS, value);
}

// The Herdr app has a short PATH, so a CLI outside it needs its full path here.
const readCliPath = (value) => (typeof value === "string" && value !== "" ? value : DEFAULTS.cliPath);
