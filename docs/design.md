# Design: PulseCzar Monitors

A Herdr app sidebar panel that lists the monitors of one PulseCzar account, read through the PulseCzar CLI on this computer.

## Data contract

- Only command: `exec(cliPath, ["monitors", "--json"], {timeout: 15000})`, never on another machine. `cliPath` is a setting, `pulseczar` by default.
- The CLI prints the board: `summary.text`, `counts {up, down, stale, paused, new, total}` and `monitors[]`.
- Each monitor is read for `name`, `type` (`http`, `heartbeat`), `word` (`UP`, `DOWN`, `STALE`, `PAUSED`, `NEW`), `url` (or null), `uptime_24h` (or null), `public_id`, `last_checked_at` (null for a heartbeat), `foot_right_label` and `foot_right`.
- The status comes from `word`, never `status`: a new monitor has `status: "up"` and `word: "NEW"`.
- Good data is exit code 0 and JSON with a `counts` object and a `monitors` list. Unknown keys are ignored.
- The mod holds no token. The CLI's sign-in is used, and Read only is enough.

## Errors

| What happened | The panel says |
| --- | --- |
| The CLI cannot start, or does not answer in time | "PulseCzar CLI not found or not answering", "In the mod's config.json (create it if there is none), set cliPath to the output of `command -v pulseczar`." and the install link |
| A non-zero exit | the CLI's own `error:` line |
| Exit code 4 | the same, plus "Run `pulseczar auth login`." |
| Exit code 0 with anything but a board | "Unexpected output from pulseczar" |

## Refresh

- A refresh runs when the panel is built, then every `refreshSeconds` (default 60, at least 30), and on the refresh button. One run at a time.
- A 15 second clock redraws the age and the colors. It runs no command.

## Fresh and unknown

- **Fresh:** the last attempt worked and its data is younger than two refresh intervals. Each monitor then has its color.
- **Unknown:** every other case, such as a failed or late refresh, or old data from before a restart. The last data stays, in the theme's `unknown` color, under "Not updated since 14:02 (6m ago)" and the error when there is one.
- With no data yet, only the error shows.
- The last good board, its time and the last error are kept in `localStorage`.

## Display

1. Header: the PulseCzar mark, the summary text ("All up" shows as "All Monitors Up"), "updated 12s ago" while fresh, and the refresh button. The tab bar button uses the same mark.
2. One filter row, as on the web app's board, above the list. Every control has one height and one text size. It wraps when the sidebar is narrow.
   - Status buttons Up, Down, Stale and New, each with its count from `counts`. A zero group is hidden. A status filter matches the monitor's `word`.
   - Type buttons: a globe for `http`, a pulse line for `heartbeat`.
   - A search over the name and the URL, in any case. A leading `http://` or `https://` in the search is ignored for the URL.
   - One status and one type at a time; a second tap clears it. Status, type and search combine. Nothing is saved.
3. While a filter is on: "Filtered by: down, HTTP, “docs” · 1 of 8" with "Clear", and "Nothing matches that." when no monitor matches.
4. One list in the CLI's order, which is by name, as in the web app.
5. Each monitor is one dense line, as in `pulseczar monitors`: the status dot (filled, hollow for paused, dotted for new), the name cut with an ellipsis, the type icon, the status word ("Up", "Down") and the 24 hour uptime as the CLI writes it ("100%", "99.84%", "-" when missing). A heartbeat has no uptime, as on the web board: the column shows the age of its last ping in one unit ("now" under a minute, "3m ago", "5h ago", "3d ago"), taken from the web footer `foot_right` when `foot_right_label` is "last ping". The board carries no ping time, so the age shows only while the data is fresh; with no ping yet, during an outage or on old data it is "-". No card, border or fill. A status word the panel does not know shows in the `unknown` color.
6. A click on a monitor with a `public_id` opens `https://pulseczar.com/monitors/{public_id}`. The row's tooltip says "Last checked 2m ago" or "Not checked yet". For a heartbeat it gives the web footer ("Last ping 3m ago"), only while the data is fresh.

The type icons are the web app's: a pulse line for `heartbeat`, a globe for every other type.

Status colors are the web app's tokens (https://pulseczar.com/css/app.css), chosen by the Herdr appearance:

| Status | Light | Dark |
| --- | --- | --- |
| Up | `#17924F` | `#3DDC84` |
| Down | `#C9333B` | `#E5484D` |
| Stale, New | `#8A9691` | `#6F8078` |
| Paused | `#6B7A72` | `#6F8078` |

Text and chrome use theme tokens. Data that is not fresh uses the theme's `unknown` color.

## Settings

An optional `config.json` in the mod folder holds `refreshSeconds`, `demo` and `cliPath`. The repo ships none: a missing file gives 60, `false` and `pulseczar`, and an update cannot replace the user's file. The Herdr app runs with a short PATH, so a CLI outside it needs its full path in `cliPath`; the panel searches no folders and runs no shell. It is read when the panel is built; Herdr reloads the mod when the file is saved. Demo mode shows the invented board in `demo.js`, runs no command and keeps nothing.

## Not built

Incidents; other machines; any action on a monitor; Paused and All filters; the web app's layout switch; saved filters; check bars and the last error; a log file.

## Code

- `mods/pulseczar-monitors/board.js`: the command, errors, kept data, the headline and freshness. No Herdr calls.
- `mods/pulseczar-monitors/row.js`: a monitor's colors, marks, texts, tooltip and web page. No Herdr calls.
- `mods/pulseczar-monitors/filters.js`: the status, type and search filters. No Herdr calls.
- `mods/pulseczar-monitors/config.js`, `panels.js`, `demo.js`: settings, the open-panel list and the demo board. No Herdr calls.
- `mods/pulseczar-monitors/main.js`: the view, the timers and storage.
