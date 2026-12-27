import GLib from "gi://GLib"
import { readFile } from "ags/file"

let lastIdle = 0
let lastTotal = 0

export function cpuUsage(): number {
  const f = readFile("/proc/stat").split("\n")[0].trim().split(/\s+/).slice(1, 9).map(Number)
  const idle = f[3] + f[4]
  const total = f.reduce((a, b) => a + b, 0)
  const dTotal = total - lastTotal
  const usage = lastTotal && dTotal > 0 ? 100 * (1 - (idle - lastIdle) / dTotal) : 0
  lastIdle = idle
  lastTotal = total
  return usage
}

export function ramUsage(): number {
  const mem = readFile("/proc/meminfo")
  const get = (key: string) => Number(mem.match(new RegExp(`${key}:\\s+(\\d+)`))?.[1])
  return 100 * (1 - get("MemAvailable") / get("MemTotal"))
}

function findSensor(): string | null {
  const root = "/sys/class/hwmon"
  const dir = GLib.Dir.open(root, 0)
  let name: string | null
  while ((name = dir.read_name()) !== null) {
    const chip = readFile(`${root}/${name}/name`).trim()
    const path = `${root}/${name}/temp1_input`
    if (["coretemp", "k10temp", "zenpower", "cpu_thermal"].includes(chip)) return path
  }
  const zone = "/sys/class/thermal/thermal_zone0/temp"
  return GLib.file_test(zone, GLib.FileTest.EXISTS) ? zone : null
}

const sensor = findSensor()

export function cpuTemp(): number | null {
  const value = sensor ? parseInt(readFile(sensor), 10) : NaN
  return Number.isNaN(value) ? null : value / 1000
}

export function uptime(): string {
  const s = Math.floor(Number(readFile("/proc/uptime").split(" ")[0]))
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
}
