// An invented board for demo mode (config.json "demo": true), in the shape of
// `pulseczar monitors --json`. Only the keys the panel reads.

const monitor = (name, type, word, uptime) => {
  const url = type === "http" ? `https://example.com/${name.toLowerCase().replaceAll(" ", "-")}` : null;
  return { name, type, url, word, uptime_24h: uptime };
};

// A heartbeat, with the web footer's last ping words.
const heartbeat = (name, word, lastPing) => ({
  ...monitor(name, "heartbeat", word, null), foot_right_label: "last ping", foot_right: lastPing,
});

export const DEMO_BOARD = {
  summary: { text: "1 monitor down" },
  counts: { up: 4, down: 1, stale: 1, paused: 1, new: 1, total: 8 },
  monitors: [
    monitor("Checkout API", "http", "DOWN", 87.5),
    monitor("Docs site", "http", "UP", 99.98),
    monitor("Marketing site", "http", "UP", 100),
    heartbeat("Nightly backup", "STALE", "1d 2h ago"),
    monitor("Old blog", "http", "PAUSED", 100),
    heartbeat("Report job", "UP", "3m ago"),
    monitor("Sign-in page", "http", "UP", 99.84),
    monitor("Status page", "http", "NEW", null),
  ],
};
