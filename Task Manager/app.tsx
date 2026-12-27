import app from "ags/gtk4/app"
import { Gtk } from "ags/gtk4"
import Gdk from "gi://Gdk?version=4.0"
import GdkPixbuf from "gi://GdkPixbuf"
import Pango from "gi://Pango"
import PangoCairo from "gi://PangoCairo"
import { interval } from "ags/time"
import css from "./style.css"
import { cpuUsage, cpuTemp, ramUsage, uptime } from "./stats"

declare const DATADIR: string

// everything is drawn on this virtual canvas, then scaled to fit the window
const WIDTH = 368
const HEIGHT = 276
const START_SCALE = 1.5 // opening size; drag the window to change it
const ICON_UPSCALE = 8 // matches -resize 800% in flake.nix
const HISTORY = 60
const HOT = 80 // value turns red from here

type Cairo = any

function color(cr: Cairo, hex: string) {
  const n = parseInt(hex.slice(1), 16)
  cr.setSourceRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

// draws text with its baseline at y and returns its width
function text(cr: Cairo, str: string, x: number, y: number, size: number, hex: string) {
  const layout = PangoCairo.create_layout(cr)
  // the font family set in your GTK settings
  const system = Gtk.Settings.get_default()?.gtkFontName ?? "Sans"
  const font = Pango.FontDescription.from_string(system)
  font.set_absolute_size(size * Pango.SCALE)
  font.set_weight(Pango.Weight.BOLD)
  layout.set_font_description(font)
  layout.set_text(str, -1)
  color(cr, hex)
  cr.moveTo(x, y - layout.get_baseline() / Pango.SCALE)
  PangoCairo.show_layout(cr, layout)
  return layout.get_pixel_size()[0]
}

const loadIcon = (name: string) =>
  GdkPixbuf.Pixbuf.new_from_file(`${DATADIR}/icons/icon_status_${name}.png`)

function icon(cr: Cairo, image: GdkPixbuf.Pixbuf, x: number, y: number) {
  cr.save()
  cr.translate(x, y)
  cr.scale(1 / ICON_UPSCALE, 1 / ICON_UPSCALE)
  Gdk.cairo_set_source_pixbuf(cr, image, 0, 0)
  cr.paint()
  cr.restore()
}

function stat(title: string, image: string, unit: string, read: () => number | null) {
  const history: number[] = new Array(HISTORY).fill(0)
  const picture = loadIcon(image)
  let value: number | null = null

  return {
    update() {
      value = read()
      history.push(Math.min(100, Math.max(0, value ?? 0)))
      history.shift()
    },
    draw(cr: Cairo, top: number) {
      icon(cr, picture, 5, top + 6)
      text(cr, title, 63, top + 15, 12, "#6fbcdc")
      const shown = value === null ? "--" : String(Math.round(value))
      const hot = value !== null && value >= HOT
      const w = text(cr, shown, 74, top + 46, 24, hot ? "#d9544d" : "#4a24b8")
      text(cr, unit, 74 + w + 2, top + 46, 12, "#a59aa8")

      color(cr, "#e2c6ee")
      cr.rectangle(228, top, 128, 54)
      cr.fill()
      color(cr, "#66b8e0")
      const step = 128 / HISTORY
      history.forEach((v, i) => {
        const bar = (54 * v) / 100
        // slight overlap avoids hairline gaps between bars
        cr.rectangle(228 + i * step, top + 54 - bar, i === HISTORY - 1 ? step : step + 0.3, bar)
      })
      cr.fill()
    },
  }
}

app.start({
  instanceName: "pc-status",
  css,
  // a second launch just raises the existing window
  requestHandler(_argv, respond) {
    app.get_windows()[0]?.present()
    respond("ok")
  },
  main() {
    const follower = loadIcon("follower")
    const stats = [
      stat("CPU", "stress", "/100%", cpuUsage),
      stat("RAM", "love", "/100%", ramUsage),
      stat("Temperature", "yami", "/100°C", cpuTemp),
    ]
    let up = ""
    let canvas: Gtk.DrawingArea

    const win = (
      <Gtk.Window
        application={app}
        title="Task Manager"
        iconName="io.Astal.pc-status"
        defaultWidth={WIDTH * START_SCALE}
        defaultHeight={HEIGHT * START_SCALE}
        onCloseRequest={() => app.quit()}
      >
        <Gtk.DrawingArea
          hexpand
          vexpand
          widthRequest={WIDTH / 2}
          heightRequest={HEIGHT / 2}
          $={(self) => {
            canvas = self
            self.set_draw_func((_, cr: Cairo, w, h) => {
              const scale = Math.min(w / WIDTH, h / HEIGHT)
              cr.translate((w - WIDTH * scale) / 2, (h - HEIGHT * scale) / 2)
              cr.scale(scale, scale)

              icon(cr, follower, 5, 15)
              text(cr, "Uptime", 63, 23, 12, "#6fbcdc")
              text(cr, up, 68, 62, 32, "#4a24b8")
              stats.forEach((s, i) => s.draw(cr, 73 + i * 70))
              cr.$dispose()
            })
          }}
        />
      </Gtk.Window>
    ) as Gtk.Window

    interval(1000, () => {
      up = uptime()
      stats.forEach((s) => s.update())
      canvas.queue_draw()
    })
    win.present()
  },
})
