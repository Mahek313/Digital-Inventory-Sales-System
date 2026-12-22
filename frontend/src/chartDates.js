export function periodRange(period) {
  const iso = date => date.toISOString().slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) return { from: period, to: period }
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [year, month] = period.split('-').map(Number)
    return { from: period + '-01', to: iso(new Date(Date.UTC(year, month, 0))) }
  }
  const match = /^(\d{4})-W(\d{2})$/.exec(period)
  if (match) {
    const year = Number(match[1]), week = Number(match[2])
    const jan = new Date(Date.UTC(year, 0, 1))
    const firstMonday = new Date(jan.getTime() + ((8 - jan.getUTCDay()) % 7) * 86400000)
    const start = week === 0 ? jan : new Date(firstMonday.getTime() + (week - 1) * 7 * 86400000)
    const end = new Date(Math.min(start.getTime() + (week === 0 ? (firstMonday - jan) / 86400000 - 1 : 6) * 86400000, Date.UTC(year, 11, 31)))
    return { from: iso(start), to: iso(end) }
  }
  return null
}

export function inPeriod(timestamp, range) {
  if (!range) return true
  if (!timestamp) return false
  const date = String(timestamp).slice(0, 10)
  return date >= range.from && date <= range.to
}
