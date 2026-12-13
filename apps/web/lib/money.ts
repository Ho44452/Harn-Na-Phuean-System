export function toSatang(baht: number) {
  if (!Number.isFinite(baht) || baht <= 0) return 0
  return Math.round(baht * 100)
}

export function formatSatang(satang: number) {
  const negative = satang < 0
  const abs = Math.abs(satang)
  const baht = Math.trunc(abs / 100)
  const fraction = abs % 100
  return `${negative ? "-" : ""}${baht.toLocaleString("th-TH")}.${fraction.toString().padStart(2, "0")}`
}

export function formatThaiDate(isoDate: string) {
  const parts = isoDate.split("-")
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  if (!year || !month || !day) return isoDate
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day))
}

export function sanitizeAmount(value: string) {
  const cleaned = value.replace(/[^\d.]/g, "")
  const dot = cleaned.indexOf(".")
  if (dot === -1) return cleaned
  const whole = cleaned.slice(0, dot)
  const fraction = cleaned.slice(dot + 1).replace(/\./g, "").slice(0, 2)
  return `${whole}.${fraction}`
}

export function parseAmount(value: string) {
  if (!value || value === ".") return 0
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0) return 0
  return Math.round(amount * 100) / 100
}

export function localDateInput() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}
