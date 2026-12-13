# PulseCzar Monitors for Herdr

[![Test](https://github.com/pulseczar-com/herdr-pulseczar-monitors/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/pulseczar-com/herdr-pulseczar-monitors/actions/workflows/test.yml)

A [Herdr](https://herdr.dev) sidebar panel for people who watch their websites and scheduled jobs with [PulseCzar](https://pulseczar.com) uptime monitoring.

![PulseCzar Monitors](preview.png)

## Quick start

1. Install the [PulseCzar CLI](https://github.com/pulseczar-com/cli#install).
2. Sign in with `pulseczar auth login`. Read only is enough.

Then paste this to your Herdr agent:

```
Read ~/.config/herdr-app/AGENTS.md,
then add the mod in
github.com/pulseczar-com/herdr-pulseczar-monitors.
Follow its RECIPE.md.
```

The panel only reads. It runs `pulseczar monitors --json` on your computer, with the CLI's sign-in, and holds no token. To install by hand, follow [RECIPE.md](RECIPE.md).

## Features

- Every monitor by name, with its status and 24 hour uptime. A heartbeat shows its last ping instead, such as "3m ago".
- The status colors of the PulseCzar dashboard, in a light or a dark Herdr.
- Filter by status or monitor type, or search by name or URL.
- Click a monitor to open it on pulseczar.com.
- If the panel doesn't know, it doesn't say "up". When a refresh fails or the data gets old, the panel drops its colors and says why.
- Optional: a status line in the tab bar and a status dot in your status bar.

## Use

Click **PulseCzar** in the tab bar. The panel refreshes every 60 seconds, and when you click its refresh button.

| Status | Color |
| --- | --- |
| Up | green |
| Down | red |
| Stale, New, Paused | gray |

Colors show only while the data is fresh: the last refresh worked and is less than two refresh intervals old. Otherwise the panel keeps the last data in the theme's "unknown" color, under "Not updated since" and the time.

## Settings

The panel needs no settings. To change one, create `config.json` in the installed mod folder (`mods/pulseczar-monitors/`):

```json
{ "refreshSeconds": 60, "demo": false, "cliPath": "pulseczar" }
```

- `refreshSeconds` (default `60`, at least `30`): the time between refreshes.
- `demo` (default `false`): show invented monitors, for screenshots. No command runs.
- `cliPath` (default `"pulseczar"`): the program the panel runs. The Herdr app has a short PATH (`/usr/bin:/bin:/usr/sbin:/sbin`). If your CLI is somewhere else, such as `~/go/bin`, set `cliPath` to the output of `command -v pulseczar`. Write the full path: `~` does not expand.

A missing file or a wrong value gives the default. Herdr reloads the mod when you save the file.

## Customize

- Panel title: `title` in `mods/pulseczar-monitors/mod.json`. The same name is the fallback header text in `TITLE` in `main.js`, so change both.
- Refresh interval, demo mode and CLI path: `config.json`, as in [Settings](#settings).
- Status colors: `row.js`. Each color is a light and a dark value.

## Tab bar line and status bar dot

Both are optional and work without the panel.

- **Tab bar line:** the output of `pulseczar status --line`, such as `PulseCzar ● 1 down`. [Steps](RECIPE.md#tab-bar-line) for the Herdr app and the terminal Herdr.
- **Status bar dot:** a dot and a short word in your status bar: green "All Monitors Up", red "1 down", gray for the rest. [Steps](RECIPE.md#status-bar-dot).

## Update

Pull this repo again. If you copied the mod folder, copy the new files over it. Your `config.json` stays, because the repo has none. Herdr reloads the mod.

## Development

- `npm test` runs the tests.
- `herdr-app check mods/pulseczar-monitors` checks the mod.
- [docs/design.md](docs/design.md) describes the data contract and the display.
- [CONTRIBUTING.md](CONTRIBUTING.md) says what a pull request needs.

## License

[MIT](LICENSE)
