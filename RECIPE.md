# PulseCzar Monitors

A Herdr sidebar panel for [PulseCzar](https://pulseczar.com) uptime monitoring: your website monitors and cron job (heartbeat) monitors, with their status. This recipe installs the mod from this repo, for a Herdr agent.

![PulseCzar Monitors](preview.png)

## What you see

A **PulseCzar** button in the tab bar opens a sidebar panel: the account summary with "updated Ns ago" and a refresh button, a filter row (Up, Down, Stale and New with their counts, an HTTP and a heartbeat button, a search by name or URL), then one line for each monitor, by name: status dot, name, type icon, status and 24 hour uptime (for a heartbeat, the age of its last ping, such as "3m ago"). A click on a line opens the monitor on pulseczar.com; its tooltip says when it was last checked or pinged. With nothing wrong, the header says "All Monitors Up".

## How it behaves

- It runs one command on this computer: `exec(cliPath, ["monitors", "--json"])`, where `cliPath` comes from an optional `config.json` (default `pulseczar`), 15 second timeout, when the panel is built and then every `refreshSeconds`. One run at a time.
- It only reads, and holds no token. It uses the CLI's own sign-in.
- Stale or failed data shows in the theme's "unknown" color with "Not updated since", never green.
- [docs/design.md](docs/design.md) has the full contract.

## Install into the user's Herdr

1. Warn the user: this mod runs `pulseczar monitors --json` on this computer. Continue only if they agree.
2. Check the CLI: `pulseczar auth status`. If it is missing, point them to <https://github.com/pulseczar-com/cli#install>. If it is not signed in, ask them to run `pulseczar auth login`. Read only is enough.
3. Put `mods/pulseczar-monitors` in `~/.config/herdr-app/mods/`.
4. Run `command -v pulseczar` in the user's login shell. If the result is not in `/usr/bin`, `/bin`, `/usr/sbin` or `/sbin`, create `~/.config/herdr-app/mods/pulseczar-monitors/config.json` with `{ "cliPath": "<that full path>" }`, or set `cliPath` in the file if it exists. The Herdr app runs with that short PATH and finds no program outside it. Otherwise no config file is needed.
5. If the user has their own layout and tab bar, edit them. If they use Herdr's stock ones, first run `herdr-app do layout.clone '{"name":"main","as":"main-pulseczar"}'`. Clone the tab-bar mod that `content.mod` of the layout's `tabs` block names (`sheet-tabs` since Herdr 0.1.19, `tabs` before), for example `herdr-app do mod.clone '{"name":"sheet-tabs","as":"tabs-pulseczar"}'`, then edit the copies. A cloned layout keeps its mod references, so set `content.mod` of its `tabs` block to `tabs-pulseczar`.
6. In the layout, add this block to the `panel-body` stack: `{"id": "pulseczar-monitors", "type": "block", "content": {"mod": "pulseczar-monitors"}}`.
7. Ask the user for the button label (default "PulseCzar"). In the tab-bar mod, add a line like Herdr's Files button: `panelButton("pulseczar-monitors", "PulseCzar", "mods/pulseczar-monitors/icon.svg")`.
8. Ask whether they want the tab bar line. If yes, add it as below.
9. Ask whether they want the status bar dot. If yes, add it as below.
10. Check: `herdr-app check ~/.config/herdr-app/mods/pulseczar-monitors`

## Tab bar line

Optional. It shows the output of `pulseczar status --line`, such as `PulseCzar ● 1 down`. The line words every problem itself (`offline`, `signed out`).

### Herdr app

The app does not read the terminal Herdr's `config.toml`. Add a short timer to the user's copy of the tab-bar mod.

Import `exec` from `"herdr"`, if the file does not already. Add to `init(props, cx)`:

```js
this.pulse = "";
const cli = "pulseczar"; // the full path, if install step 4 set cliPath
const readPulse = (cx) => cx.spawn(async (cx) => {
  const result = await exec("env", ["NO_COLOR=1", cli, "status", "--line"], { timeout: 3000 }).catch(() => null);
  const line = result?.code === 0 ? result.stdout.trim().split("\n").pop() : "";
  this.pulse = line || "PulseCzar ?";
  cx.notify();
});
readPulse(cx);
cx.timer.every(30000, readPulse);
```

Add to the tab bar's row in `render`, next to the panel buttons:

```js
.child(div().flex_none().px(6).text_size(12).text_color(theme().muted).child(this.pulse))
```

`env NO_COLOR=1` turns the terminal colors off, which app text cannot draw.

To change the label, ask the user and edit the text before it is shown:

- Hide the word: `this.pulse = (line || "PulseCzar ?").replace(/^PulseCzar /, "");`
- Rename it: `this.pulse = (line || "PulseCzar ?").replace(/^PulseCzar/, "Sites");`

### Terminal Herdr

In `~/.config/herdr/config.toml`:

```toml
[ui]
tab_bar_right = [ { type = "command", command = "pulseczar status --line", interval_seconds = 30, timeout_seconds = 3 } ]
```

The command runs through a shell, so a pipe changes the label. To hide the word: `command = "pulseczar status --line | sed 's/^PulseCzar //'"`. Herdr strips the colors itself. Keep any other entries the list already has.

## Status bar dot

Optional. A small dot and a short word in the user's own status bar, read again every 30 seconds: green "All Monitors Up", red "1 down", gray for stale or new monitors, and gray "PulseCzar ?" when the status is unknown or the CLI fails. "All Monitors Up" means that no monitor is down, stale or new; paused monitors do not count.

Herdr 0.1.19 removed the stock status bar, the `workspace-status` mod. If the user's layout has no status bar, skip this section.

The user's status bar may differ from this. Edit the user's own copy. If they use the stock one, run `herdr-app do mod.clone '{"name":"workspace-status","as":"workspace-status-pulseczar"}'`, and set `content.mod` of that block in the user's own layout to `workspace-status-pulseczar`. If their layout is stock too, clone it first as in install step 5.

Add `exec`, `checking` and `settings` to the import from `"herdr"`. Add above the class:

```js
const PULSE_CLI = "pulseczar"; // the full path, if install step 4 set cliPath
// PulseCzar's status colors (https://pulseczar.com/css/app.css): light, then dark.
const PULSE_COLORS = { up: ["#17924F", "#3DDC84"], down: ["#C9333B", "#E5484D"], stale: ["#8A9691", "#6F8078"] };
const PULSE_UNKNOWN = { status: "unknown", word: "PulseCzar ?" };

// Red when a monitor is down. Green only when every monitor that runs is up. Gray for the rest.
function pulseOf({ counts }) {
  if (counts.down > 0) return { status: "down", word: `${counts.down} down` };
  if (counts.stale > 0) return { status: "stale", word: `${counts.stale} stale` };
  if (counts.new > 0) return { status: "stale", word: `${counts.new} new` };
  if (counts.up > 0) return { status: "up", word: "All Monitors Up" };
  return PULSE_UNKNOWN;
}

// The theme's gray-blue "unknown" when the status is not known.
function pulseColor(status) {
  const colors = PULSE_COLORS[status];
  return colors ? colors[settings().dark === false ? 0 : 1] : theme().unknown;
}

async function readPulse() {
  try {
    const result = await exec(PULSE_CLI, ["monitors", "--json"], { timeout: 15000 });
    return result.code === 0 ? pulseOf(JSON.parse(result.stdout)) : PULSE_UNKNOWN;
  } catch {
    return PULSE_UNKNOWN;
  }
}
```

Add to the class. If it has an `init` already, put these lines in it:

```js
init(_props, cx) {
  this.pulse = PULSE_UNKNOWN;
  if (checking()) return;
  const refresh = (cx) => cx.spawn(async (cx) => {
    this.pulse = await readPulse();
    cx.notify();
  });
  refresh(cx);
  cx.timer.every(30000, refresh);
}
```

Add to the bar's row in `render`, where it should show. In the stock bar, put it before `.child(div().flex_1())`:

```js
.child(h_flex().flex_none().gap(6).items_center()
  .child(div().size(7).rounded(4).bg(pulseColor(this.pulse.status)))
  .child(this.pulse.word))
```

## Watch out

- Open or closed state of the panel is the tab bar's, not the mod's. The tab bar remembers it per space only for ids in the shared `workspace.panels` list. The mod appends `pulseczar-monitors` to that list when the panel first loads, and removes nothing. If the panel still closes when you return to a space, add `"pulseczar-monitors"` to `workspace.panels` in `shared.json` in the Herdr config folder, with Herdr closed.
- The panel is one panel for the whole window, shown or hidden per space.
- The Herdr app runs with a short PATH, not the login shell's. If the panel says the CLI is not found, set `cliPath` as in install step 4.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/pulseczar-monitors` passes, and `node --test` passes in the repo.
- Opening the panel shows the filters and the monitors within 5 seconds, not "PulseCzar CLI not found".
- With `{ "demo": true }` in `config.json` (create the file if there is none), invented monitors show.
- With a signed-in CLI and demo off, a click on a monitor opens its page on pulseczar.com.
- A tap on a status or type button, or a search, shows only the matching monitors; "Clear" shows all.
- With the network off, the last data turns to the "unknown" color within two refresh intervals, with "Not updated since".
- Signed out, the panel says "not signed in" and how to sign in.
- After a Herdr restart, the last board shows at once, then refreshes.
