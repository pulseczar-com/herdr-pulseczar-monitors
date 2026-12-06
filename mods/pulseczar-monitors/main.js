// A sidebar panel that lists the monitors of `pulseczar monitors --json`, run on this computer.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, theme, settings, appHome, readTextFile, shared, setShared, checking } from "herdr";
import { ago, fetchBoard, headlineOf, isFresh, keepOutcome, readKept, staleLine } from "./board.js";
import { readConfig } from "./config.js";
import { DEMO_BOARD } from "./demo.js";
import { NO_FILTERS, TYPES, filterBar, filterMonitors, filteredLine, isFiltered, toggleFilter } from "./filters.js";
import { withPanel } from "./panels.js";
import { colorOf, detailOf, iconOf, markOf, pageOf, titleOf, uptimeOf, wordOf } from "./row.js";

const MOD_DIR = "mods/pulseczar-monitors";
const PANEL_ID = "pulseczar-monitors";
const TITLE = "PulseCzar Monitors";
const KEPT_STORE = "kept";
// Dense, like the CLI's lines: about 25 monitors fit in the sidebar without a scroll.
const ROW_HEIGHT = 21;
// Every control in the filter row.
const FILTER_HEIGHT = 22;
// Redraws the age and the fresh or unknown colors. It runs no command.
const CLOCK_EVERY_MS = 15000;

export default class PulseCzarMonitors extends View {
  init(_props, cx) {
    this.config = readConfig(null);
    // Kept in storage: the panel is built again on a space switch and after a restart.
    this.kept = readKept(localStorage.getItem(KEPT_STORE));
    this.running = false;
    this.configRead = false;
    this.initFilters();
    // `herdr-app check` runs init for real: it must not run the CLI or write shared state.
    if (checking()) return;
    this.rememberOpenPanel();
    cx.timer.every(CLOCK_EVERY_MS, (cx) => cx.notify());
    this.startRefreshing(cx);
  }

  // The input state is made here, never in render.
  initFilters() {
    this.filters = NO_FILTERS;
    this.searchInput = InputState.new({ placeholder: "Filter monitors" });
    this.searchInput.on("change", (_e, cx) => this.setFilters({ query: this.searchInput.value() }, cx));
  }

  // The tab bar remembers an open panel per space only if its id is in "workspace.panels".
  rememberOpenPanel() {
    const panels = withPanel(shared("workspace.panels"), PANEL_ID);
    if (panels) setShared("workspace.panels", panels);
  }

  // The interval comes from config.json, so the timer starts after the read. One read is enough:
  // Herdr reloads the mod when a file in its folder is saved.
  startRefreshing(cx) {
    cx.spawn(async (cx) => {
      this.config = readConfig(await readTextFile(`${appHome()}/${MOD_DIR}/config.json`).catch(() => null));
      this.configRead = true;
      cx.notify();
      this.refresh(cx);
      cx.timer.every(this.config.refreshSeconds * 1000, (cx) => this.refresh(cx));
    });
  }

  // One run at a time. Demo mode runs no command, so none runs before the config says which mode it is.
  refresh(cx) {
    if (!this.configRead || this.running || this.config.demo) return;
    this.running = true;
    cx.spawn(async (cx) => {
      try {
        this.keep(await fetchBoard(exec, this.config.cliPath));
      } finally {
        this.running = false;
        cx.notify();
      }
    });
    cx.notify();
  }

  keep(outcome) {
    this.kept = keepOutcome(this.kept, outcome, Date.now());
    try {
      localStorage.setItem(KEPT_STORE, JSON.stringify(this.kept));
    } catch {
      // Storage can be full or blocked; the board then holds for this view only.
    }
  }

  // The demo board is never kept, so it cannot show up as real data later.
  shownState(now) {
    return this.config.demo ? { board: DEMO_BOARD, at: now, problem: null } : this.kept;
  }

  render(_cx) {
    const t = theme();
    const now = Date.now();
    const state = this.shownState(now);
    const fresh = isFresh(state, now, this.config.refreshSeconds);
    return v_flex().id(PANEL_ID).size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background)
      .border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(this.header(state, fresh, now, t))
      .when(Boolean(state.board), (el) => el.child(this.filterRow(state.board.counts, fresh, t)))
      .child(this.body(state, fresh, now, t));
  }

  header({ board, at }, fresh, now, t) {
    const title = headlineOf(board) ?? TITLE;
    return h_flex().h(42).flex_none().px(10).gap(8).items_center().border_b(1).border_color(t.border)
      .child(svg(`${MOD_DIR}/icon.svg`).size(16).flex_none().text_color(t.muted))
      .child(div().flex_1().min_w(0).truncate().font_bold().text_color(fresh ? t.foreground : t.muted).child(title))
      .when(fresh, (el) => el.child(div().flex_none().text_size(11).text_color(t.muted).child(`updated ${ago(now - at)}`)))
      .child(this.refreshButton(t));
  }

  // The spinner shows while a refresh runs.
  refreshButton(t) {
    const icon = this.running ? svg("mods/workspace-chrome/spinner.svg").spin(900) : svg(`${MOD_DIR}/refresh.svg`);
    return h_flex().id("pulseczar-refresh").size(26).flex_none().items_center().justify_center().rounded(6)
      .cursor_pointer().hover((s) => s.bg(t.hover)).tooltip("Refresh").on_click((_e, cx) => this.refresh(cx))
      .child(icon.size(14).flex_none().text_color(this.running ? t.working : t.foreground));
  }

  body({ board, at, problem }, fresh, now, t) {
    const notUpdated = board && !fresh ? [this.line(staleLine(at, now), t.muted)] : [];
    const problems = problem ? this.problemLines(problem, t) : [];
    const loading = !board && !problem ? [this.line("Loading…", t.dim)] : [];
    const monitors = board ? this.monitorList(board.monitors, fresh, now, t) : [];
    return v_flex().id("pulseczar-body").flex_1().min_h(0).overflow_y_scrollbar().py(4)
      .children([...notUpdated, ...problems, ...loading, ...monitors]);
  }

  line(text, color) {
    return div().flex_none().px(12).pt(6).text_size(12).text_color(color).child(text);
  }

  problemLines({ message, hint, link }, t) {
    const lines = [this.line(message, t.blocked)];
    if (hint) lines.push(this.line(hint, t.muted));
    if (link) lines.push(this.linkLine(link, t));
    return lines;
  }

  linkLine(url, t) {
    return this.line(url, t.accent).id("pulseczar-install").cursor_pointer()
      .hover((s) => s.opacity(0.8)).on_click((_e, cx) => cx.open_url(url));
  }

  // Status counts, type buttons and the search, all one height, in one row that wraps in a narrow
  // sidebar. It stays above the list, so the search keeps its place while the list scrolls.
  filterRow(counts, fresh, t) {
    return h_flex().flex_none().flex_wrap().items_center().px(10).py(4).gap(6).border_b(1).border_color(t.border).text_size(11)
      .children([
        ...filterBar(counts).map((button) => this.statusButton(button, fresh, t)),
        this.typeSwitch(t),
        this.searchBox(t),
      ]);
  }

  // The count in the status color, then the status, in one text size; a line under the active one.
  statusButton({ word, count }, fresh, t) {
    const color = this.statusColor(word, fresh, t);
    const underline = this.filters.status === word ? color : t.background;
    return h_flex().id(`pulseczar-status-${word}`).h(FILTER_HEIGHT).flex_none().items_center().gap(3).px(2)
      .border_b(2).border_color(underline)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.setFilters({ status: toggleFilter(this.filters.status, word) }, cx))
      .child(div().font_bold().text_color(color).child(String(count)))
      .child(div().text_color(t.muted).child(word));
  }

  // The two type buttons share one frame, as on the web board.
  typeSwitch(t) {
    return h_flex().h(FILTER_HEIGHT).flex_none().items_center().rounded(4).border_1().border_color(t.border).overflow_hidden()
      .children(TYPES.map((entry) => this.typeButton(entry, t)));
  }

  typeButton({ type, name }, t) {
    const active = this.filters.type === type;
    const background = active ? t.selected : t.background;
    const color = active ? t.foreground : t.muted;
    return h_flex().id(`pulseczar-type-${type}`).h_full().w(24).items_center().justify_center().bg(background)
      .cursor_pointer().hover((s) => s.bg(t.hover)).tooltip(`Show only ${name} monitors`)
      .on_click((_e, cx) => this.setFilters({ type: toggleFilter(this.filters.type, type) }, cx))
      .child(svg(`${MOD_DIR}/${iconOf(type)}`).size(12).flex_none().text_color(color));
  }

  searchBox(t) {
    return h_flex().flex_1().min_w(90).max_w(200).h(FILTER_HEIGHT).px(6).items_center().rounded(4)
      .border_1().border_color(t.border).bg(t.raised).overflow_hidden()
      .child(Input.new(this.searchInput).flex_1().min_w(0).text_size(11).text_color(t.foreground));
  }

  // PulseCzar's own color for a status; the theme's "unknown" when there is none to trust.
  statusColor(word, fresh, t) {
    return colorOf(word, fresh, settings().dark !== false) ?? t.unknown;
  }

  setFilters(changes, cx) {
    this.filters = { ...this.filters, ...changes };
    cx.notify();
  }

  clearFilters(cx) {
    this.searchInput.set_value("");
    this.setFilters(NO_FILTERS, cx);
  }

  // The note about the active filters, then the monitors they let through.
  monitorList(monitors, fresh, now, t) {
    const shown = filterMonitors(monitors, this.filters);
    const filtered = isFiltered(this.filters);
    const note = filtered ? [this.filterNote(shown.length, monitors.length, t)] : [];
    const none = filtered && shown.length === 0 ? [this.line("Nothing matches that.", t.dim)] : [];
    return [...note, ...none, ...shown.map((monitor) => this.monitorRow(monitor, fresh, now, t))];
  }

  // What is filtered out, and the way back.
  filterNote(shown, total, t) {
    const clear = div().id("pulseczar-clear").flex_none().text_color(t.accent).cursor_pointer()
      .hover((s) => s.opacity(0.8)).on_click((_e, cx) => this.clearFilters(cx)).child("Clear");
    return h_flex().flex_none().px(12).py(4).gap(8).text_size(12)
      .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(filteredLine(this.filters, shown, total)))
      .child(clear);
  }

  // One line, as in `pulseczar monitors`: dot, name and type icon, status word, 24 hour uptime or,
  // for a heartbeat, the age of its last ping.
  // A click opens the monitor's page on the website; the tooltip says when it was last checked.
  monitorRow(monitor, fresh, now, t) {
    const word = wordOf(monitor);
    const color = this.statusColor(word, fresh, t);
    const page = pageOf(monitor);
    const detail = detailOf(monitor, now, fresh);
    return h_flex().id(`pulseczar-monitor-${monitor.public_id ?? monitor.name}`).flex_none().h(ROW_HEIGHT).px(12).gap(8)
      .items_center().text_size(12)
      .when(detail !== null, (el) => el.tooltip(detail))
      .when(page !== null, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => cx.open_url(page)))
      .child(div().flex_none().w(10).text_color(color).child(markOf(word)))
      .child(this.monitorName(monitor, t))
      .child(div().flex_none().w(46).text_color(color).child(titleOf(word)))
      .child(div().flex_none().w(48).flex().justify_end().text_color(t.muted).child(uptimeOf(monitor, fresh)));
  }

  // The name, cut with an ellipsis when it is too long, then the type icon right after it.
  monitorName(monitor, t) {
    return h_flex().flex_1().min_w(0).gap(5).items_center()
      .child(div().min_w(0).truncate().child(String(monitor.name ?? "")))
      .child(svg(`${MOD_DIR}/${iconOf(monitor.type)}`).size(11).flex_none().text_color(t.muted));
  }
}
