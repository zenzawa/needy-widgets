import app from "ags/gtk4/app";
import Gtk from "gi://Gtk?version=4.0";
import Gdk from "gi://Gdk?version=4.0";
import GdkPixbuf from "gi://GdkPixbuf";
import GLib from "gi://GLib";
import { chat, Msg } from "./llm";
import {
  STICKERS,
  EMOJI,
  EMOJI_RE,
  OTHER_EMOJI,
  normalize,
  findEmoji,
} from "./emoji";

declare const SRC: string;
const asset = (f: string) => `${SRC}/assets/${f}`;
const cache = new Map<string, Gdk.Texture>();

// nearest-neighbour upscale keeps the pixel art crisp
function picture(key: string, load: () => GdkPixbuf.Pixbuf, scale = 1) {
  let tex = cache.get(key + scale);
  if (!tex) {
    const p = load();
    tex = Gdk.Texture.new_for_pixbuf(
      p.scale_simple(
        p.width * scale,
        p.height * scale,
        GdkPixbuf.InterpType.NEAREST,
      )!,
    );
    cache.set(key + scale, tex);
  }
  return new Gtk.Image({
    paintable: tex,
    pixel_size: Math.max(tex.width, tex.height),
    halign: Gtk.Align.CENTER,
    valign: Gtk.Align.CENTER,
  });
}
const image = (f: string, scale = 1) =>
  picture(f, () => GdkPixbuf.Pixbuf.new_from_file(asset(f)), scale);
let sheet: GdkPixbuf.Pixbuf;
const emoji = (i: number) =>
  picture(
    `e${i}`,
    () =>
      (sheet ??= GdkPixbuf.Pixbuf.new_from_file(
        asset("icon_emoji.png"),
      )).new_subpixbuf((i % 12) * 20, Math.floor(i / 12) * 20, 20, 20),
    1,
  );

// GtkLabel can't embed images, so wrap lines by hand
function richText(text: string) {
  const col = new Gtk.Box({
    orientation: Gtk.Orientation.VERTICAL,
    spacing: 2,
  });
  const width = (s: string) =>
    [...s].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e80 ? 2 : 1), 0);
  for (const para of normalize(text).split("\n")) {
    let row!: Gtk.Box,
      run = "",
      used = 0;
    const flush = () => {
      if (run) row.append(new Gtk.Label({ label: run }));
      run = "";
    };
    const newRow = () => {
      if (row) flush();
      row = new Gtk.Box({ valign: Gtk.Align.CENTER });
      col.append(row);
      used = 0;
    };
    newRow();
    for (const tok of para
      .split(EMOJI_RE)
      .flatMap((s, i) =>
        i % 2
          ? [s]
          : (s.replace(OTHER_EMOJI, "").match(/\s+|[^\s]{1,30}/g) ?? []),
      )) {
      const e = findEmoji(tok);
      const w = e >= 0 ? 2 : width(tok);
      if (used + w > 32 && used) newRow();
      if (!used && !tok.trim()) continue;
      if (e >= 0) {
        flush();
        const ew = emoji(e);
        ew.margin_start = ew.margin_end = 2;
        row.append(ew);
      } else run += tok;
      used += w;
    }
    flush();
  }
  return col;
}

const stateDir = `${GLib.get_user_state_dir()}/jine`;
const historyFile = `${stateDir}/history.json`;
let history: Msg[] = [];
try {
  history = JSON.parse(
    new TextDecoder().decode(GLib.file_get_contents(historyFile)[1]),
  );
} catch {
  /* first run */
}
const save = () => {
  GLib.mkdir_with_parents(stateDir, 0o700);
  GLib.file_set_contents(historyFile, JSON.stringify(history));
};

const date = (ms: number) =>
  GLib.DateTime.new_from_unix_local(Math.floor(ms / 1000))!;
const dayNumber = (ms: number) => {
  const d = date(ms);
  return Math.round(
    Date.UTC(d.get_year(), d.get_month() - 1, d.get_day_of_month()) / 864e5,
  );
};
const period = (ms: number) => {
  const h = date(ms).get_hour();
  return h < 5
    ? "Midnight"
    : h < 11
      ? "Morning"
      : h < 16
        ? "Noon"
        : h < 19
          ? "Dusk"
          : "Night";
};

const MAX_LEN = 256;

function main() {
  const log = new Gtk.Box({
    orientation: Gtk.Orientation.VERTICAL,
    spacing: 12,
    css_classes: ["log"],
  });
  const scroll = new Gtk.ScrolledWindow({
    child: log,
    vexpand: true,
    hscrollbar_policy: Gtk.PolicyType.NEVER,
    overlay_scrolling: false,
    css_classes: ["chat"],
  });
  const adj = scroll.vadjustment;
  adj.connect("changed", () => adj.set_value(adj.upper));

  let first = 0,
    last = 0;
  let lastReceipt: Gtk.Label | null = null;
  const setReceipt = (text: string) => {
    if (!lastReceipt) return;
    lastReceipt.label = text;
    lastReceipt.visible = Boolean(text);
  };

  const banner = (label: string, css: string, width: number) =>
    log.append(
      new Gtk.Label({
        label,
        css_classes: [css],
        halign: Gtk.Align.CENTER,
        width_request: width,
      }),
    );
  function timeline(t: number) {
    first ||= t;
    const newDay = !last || dayNumber(t) !== dayNumber(last);
    if (newDay) {
      banner(`DAY ${dayNumber(t) - dayNumber(first) + 1}`, "day", 380);
      banner(date(t).format("%a, %-d %b %Y")!, "pill", 240);
    }
    if (newDay || period(t) !== period(last)) banner(period(t), "pill", 240);
    last = t;
  }

  function add(mine: boolean, child: Gtk.Widget, t?: number, sticker = false) {
    if (t) timeline(t);
    const row = new Gtk.Box({
      spacing: 8,
      halign: mine ? Gtk.Align.END : Gtk.Align.START,
    });
    if (!mine) {
      const face = image("icon_jine_ame.png");
      face.halign = Gtk.Align.START;
      face.valign = Gtk.Align.START;
      row.append(face);
    }
    const bubble = new Gtk.Box({
      css_classes: sticker ? ["sticker"] : mine ? ["bubble", "mine"] : ["bubble"],
      valign: Gtk.Align.START,
    });
    bubble.append(child);
    const column = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    column.append(bubble);
    if (t)
      column.append(
        new Gtk.Label({
          label: date(t).format("%H:%M")!,
          css_classes: ["time"],
          halign: mine ? Gtk.Align.END : Gtk.Align.START,
        }),
      );
    if (mine) {
      if (lastReceipt) lastReceipt.visible = false;
      const receipt = new Gtk.Label({
        css_classes: ["receipt"],
        halign: Gtk.Align.END,
        visible: false,
      });
      column.append(receipt);
      lastReceipt = receipt;
    }
    row.append(column);
    log.append(row);
    return { row, bubble, column };
  }
  const addSticker = (mine: boolean, id: string, t?: number) =>
    add(mine, image(`${id}.png`, 2), t, true);

  for (const m of history) {
    if (m.sticker) addSticker(m.role === "user", m.sticker, m.t);
    else if (m.content && m.role !== "tool")
      add(m.role === "user", richText(m.content), m.t);
    if (m.role === "assistant" && lastReceipt) setReceipt("Read");
  }

  const createThinking = () => {
    const label = new Gtk.Label({
      label: "ame is thinking...",
      css_classes: ["thinking"],
      xalign: 0,
      width_chars: 18,
    });
    const { row, bubble, column } = add(false, label);
    let dots = 3;
    let timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 400, () => {
      dots = (dots % 3) + 1;
      label.label = `ame is thinking${".".repeat(dots)}`;
      return GLib.SOURCE_CONTINUE;
    });
    let done = false;
    const stop = () => {
      if (timer) {
        GLib.source_remove(timer);
        timer = 0;
      }
    };
    return {
      replace(child: Gtk.Widget, t?: number) {
        if (done) return false;
        done = true;
        stop();
        bubble.remove(label);
        bubble.append(child);
        if (t)
          column.append(
            new Gtk.Label({
              label: date(t).format("%H:%M")!,
              css_classes: ["time"],
              halign: Gtk.Align.START,
            }),
          );
        return true;
      },
      discard() {
        if (done) return;
        done = true;
        stop();
        log.remove(row);
      },
    };
  };

  let busy = false;

  async function send(msg: Msg) {
    if (busy) return false;
    busy = true;
    msg.t = Date.now();
    history.push(msg);
    if (msg.sticker) addSticker(true, msg.sticker, msg.t);
    else add(true, richText(msg.content!), msg.t);
    const thinking = createThinking();
    try {
      await chat(
        history,
        (text) => {
          const now = Date.now();
          if (!thinking.replace(richText(text), now))
            add(false, richText(text), now);
        },
        (id) => {
          thinking.discard();
          addSticker(false, id, Date.now());
        },
      );
      thinking.discard();
      setReceipt("Read");
      save();
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      const err = new Gtk.Label({
        label: "Failed",
        css_classes: ["failed"],
        tooltip_text: detail,
      });
      if (!thinking.replace(err)) add(false, err);
    } finally {
      busy = false;
    }
    return true;
  }

  const buffer = new Gtk.TextBuffer();
  let clamping = false;
  buffer.connect("changed", () => {
    if (clamping || buffer.get_char_count() <= MAX_LEN) return;
    clamping = true;
    buffer.delete(buffer.get_iter_at_offset(MAX_LEN), buffer.get_end_iter());
    clamping = false;
  });

  const input = new Gtk.TextView({
    buffer,
    hexpand: true,
    wrap_mode: Gtk.WrapMode.WORD_CHAR,
    input_hints: Gtk.InputHints.NO_EMOJI,
    top_margin: 6,
    bottom_margin: 6,
    left_margin: 8,
    right_margin: 8,
  });
  const submit = () => {
    const text = buffer.text.replace(OTHER_EMOJI, "").trim();
    if (!text || busy) return;
    buffer.text = "";
    send({ role: "user", content: text });
  };
  const keyCtrl = new Gtk.EventControllerKey({
    propagation_phase: Gtk.PropagationPhase.CAPTURE,
  });
  keyCtrl.connect("key-pressed", (_, keyval, _keycode, state) => {
    if (
      (keyval === Gdk.KEY_Return || keyval === Gdk.KEY_KP_Enter) &&
      !(state & Gdk.ModifierType.SHIFT_MASK)
    ) {
      submit();
      return true;
    }
    return false;
  });
  input.add_controller(keyCtrl);

  const entry = new Gtk.ScrolledWindow({
    child: input,
    hexpand: true,
    height_request: 80,
    hscrollbar_policy: Gtk.PolicyType.NEVER,
    vscrollbar_policy: Gtk.PolicyType.AUTOMATIC,
    overlay_scrolling: false,
  });

  const grid = (columns: number) =>
    new Gtk.FlowBox({
      min_children_per_line: columns,
      max_children_per_line: columns,
      selection_mode: Gtk.SelectionMode.NONE,
    });
  const button = (child: Gtk.Widget, tip: string, onClick: () => void) => {
    const b = new Gtk.Button({ child, tooltip_text: tip });
    b.connect("clicked", onClick);
    return b;
  };

  const stickers = grid(4);
  for (const s of STICKERS.filter((s) => !s.ame))
    stickers.append(
      button(image(`${s.id}.png`, 2), "", () =>
        send({ role: "user", content: `[sticker: ${s.text}]`, sticker: s.id }),
      ),
    );

  const panel = new Gtk.Stack({ css_classes: ["panel"], vhomogeneous: false });
  const inputRow = new Gtk.Box({ spacing: 6 });
  for (const w of [
    entry,
    button(new Gtk.Label({ label: "send" }), "Send", submit),
  ])
    inputRow.append(w);
  panel.add_named(inputRow, "chat");
  panel.add_named(stickers, "stickers");

  const bar = new Gtk.Box({ spacing: 6, css_classes: ["bar"] });
  for (const mode of ["chat", "stickers"])
    bar.append(
      button(new Gtk.Label({ label: mode }), `${mode} mode`, () =>
        panel.set_visible_child_name(mode),
      ),
    );
  bar.append(new Gtk.Box({ hexpand: true }));
  bar.append(
    button(new Gtk.Label({ label: "clear" }), "Forget the conversation", () => {
      if (busy) return;
      history = [];
      first = last = 0;
      lastReceipt = null;
      save();
      while (log.get_first_child()) log.remove(log.get_first_child()!);
    }),
  );

  const root = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
  for (const w of [bar, scroll, panel]) root.append(w);

  Gtk.IconTheme.get_for_display(Gdk.Display.get_default()!).add_search_path(
    `${SRC}/icons`,
  );

  const win = new Gtk.ApplicationWindow({
    application: app,
    title: "JINE",
    icon_name: "io.Astal.jine",
    default_width: 720,
    default_height: 800,
    child: root,
  });
  // AGS apps keep running without a window, and a new launch would only reach
  // that hidden process, so quit when the window closes
  win.connect("close-request", () => {
    app.quit();
    return false;
  });
  win.present();
}

app.start({
  instanceName: "jine",
  main,
  css: `
    window { background: #ee99ee; color: #3a1fc4; font-size: 16px; }
    .chat { background: url("file://${asset("jine_bg.jpg")}") repeat; }
    .log { padding: 12px; }
    .bubble { background: #cde6fd; padding: 8px 12px; border-radius: 6px; }
    .bubble.mine { background: #49ee4d; }
    .panel { background: #cc99dd; padding: 8px; }
    .bar { background: #cde6fd; padding: 4px; border-bottom: 1px solid #3a1fc4; font-size: 20px; }
    .day { background: #cdd0fd; border-radius: 8px; padding: 6px 12px; font-weight: bold; }
    .pill { background: #cdd0fd; border-radius: 8px; padding: 2px 12px; }
    .time { font-size: 16px; }
    .receipt { font-size: 14px; opacity: 0.85; }
    .thinking { opacity: 0.75; }
    .failed { color: #c41f3a; }
    .time { font-size: 16px; margin-top: 4px; }
    button { background: transparent; color: #3a1fc4; border: none; box-shadow: none; }
    button:hover, button:active, button:checked, flowboxchild, flowboxchild:hover, flowboxchild:active { background: transparent; background-image: none; box-shadow: none; }
    textview, textview text { background: white; color: #3a1fc4; }
    scrollbar, scrollbar range, scrollbar trough { background: transparent; background-image: none; border: none; box-shadow: none; padding: 0; margin: 0; transition: none; }
    scrollbar.vertical trough { min-width: 10px; }
    scrollbar slider { background: #d2f0ff; background-image: none; border: none; border-radius: 0; box-shadow: none; min-width: 10px; min-height: 24px; margin: 0; padding: 0; transition: none; }
    scrollbar slider:hover, scrollbar slider:active { background: #bae6ff; }
  `,
});
