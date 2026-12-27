import { uiDateLocale } from "./i18n"

/** "22 Dec" */
export const shortDay = (d: string) =>
  d ? `${Number(d.slice(8))} ${new Date(`${d}T00:00:00`).toLocaleDateString(uiDateLocale(undefined), { month: "short" })}` : ""

/** "Sun 20 → Tue 22 Dec"; the month shows on both days when it changes. */
export function staySpan(from: string, to: string) {
  const weekday = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(uiDateLocale(undefined), { weekday: "short" })
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : shortDay(from)
  return `${weekday(from)} ${start} → ${weekday(to)} ${shortDay(to)}`
}
