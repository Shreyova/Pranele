import { useId, useState } from "react"

import { useT, uiDateLocale } from "../lib/i18n"
import { cn } from "../lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"

/** Group rooms held but not picked up: a lighter step of the brand ramp. */
const HELD_SHADE = "color-mix(in oklab, var(--color-brand-600) 35%, var(--color-brand-50))"

/** One night on the books: kamra.dashboards.occupancy_forecast. */
export interface ForecastDay {
  date: string
  booked: number
  /** group block rooms not yet picked up (released blocks left out) */
  held: number
  available: number
  occupancy_pct: number
  occupancy_with_holds_pct: number
}

const RANGES = [14, 30, 90]

/** One column of the chart: a night, or a week of the 90 days. */
interface Point {
  date: string
  booked: number
  held: number
  total: number
}

const pct = (n: number, p: Point) => (p.total ? (100 * n) / p.total : 0)

/** How full the nights ahead are: a line for two weeks or a month, a bar a
 *  week for 90 days, with a table by week. Rooms only: the desk sees it, so
 *  no money. */
export default function OccupancyCard({ days }: { days: ForecastDay[] }) {
  const { t } = useT()
  const [range, setRange] = useState(RANGES[0])
  const wash = useId()
  const shown = days.slice(0, range)
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Date(d + "T00:00:00").toLocaleDateString(uiDateLocale(undefined), o)
  const add = (xs: ForecastDay[]): Point => ({
    date: xs[0]?.date ?? "",
    booked: xs.reduce((a, x) => a + x.booked, 0),
    held: xs.reduce((a, x) => a + x.held, 0),
    total: xs.reduce((a, x) => a + x.booked + x.held + x.available, 0),
  })
  const avg = (xs: ForecastDay[]) => {
    const all = add(xs)
    return Math.round(pct(all.booked, all))
  }
  const weeks = Array.from({ length: Math.ceil(shown.length / 7) }, (_, i) =>
    shown.slice(i * 7, i * 7 + 7),
  )
  const byWeek = range === 90
  const points = byWeek ? weeks.map(add) : shown.map((d) => add([d]))
  const cols = { gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }
  // a point sits in the middle of its column, over its day's letter
  const x = (i: number) => ((i + 0.5) / points.length) * 100
  const path = (of: (p: Point) => number) =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${(100 - of(p)).toFixed(2)}`).join(" ")
  const booked = path((p) => pct(p.booked, p))
  const label = (p: Point) => {
    const date = fmt(p.date, byWeek ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short" })
    return t("{date}: {booked} booked, {held} held for groups, of {total} rooms ({pct}%, {pctHolds}% with holds)", {
      date: byWeek ? `${t("Week of")} ${date}` : date,
      booked: p.booked,
      held: p.held,
      total: p.total,
      pct: Math.round(pct(p.booked, p)),
      pctHolds: Math.round(pct(p.booked + p.held, p)),
    })
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-zinc-200/70 bg-linear-90 from-sky-50 to-white to-65% pb-3">
        <CardTitle>{t("Occupancy")}</CardTitle>
        <div role="group" aria-label={t("Occupancy")} className="flex rounded-lg bg-zinc-100 p-0.5">
          {RANGES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={range === n}
              onClick={() => setRange(n)}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium",
                range === n ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700",
              )}
            >
              {t("{n} days", { n })}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-3">
        <div className="text-3xl font-semibold tracking-tight tabular-nums text-zinc-900">{avg(shown)}%</div>
        <div className="text-xs text-zinc-500">{t("Average, next {n} days", { n: range })}</div>
        <div aria-hidden className="mt-1 text-end text-xs text-zinc-400">100%</div>
        <div
          role="img"
          aria-label={t("Occupancy on the books: {summary}", { summary: `${t("{n} days", { n: range })} ${avg(shown)}%` })}
          className="relative h-32 border-b border-t border-zinc-200 border-t-zinc-100"
        >
          <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-zinc-100" />
          {byWeek ? null : (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible rtl:-scale-x-100">
              <defs>
                <linearGradient id={wash} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand-600)" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="var(--color-brand-600)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={`${booked} L${x(points.length - 1)} 100 L${x(0)} 100 Z`} fill={`url(#${wash})`} />
              {points.some((p) => p.held > 0) ? (
                <path d={path((p) => pct(p.booked + p.held, p))} fill="none" stroke={HELD_SHADE} strokeWidth="2"
                  strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              ) : null}
              <path d={booked} fill="none" stroke="var(--color-brand-600)" strokeWidth="2"
                strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <div className={cn("absolute inset-0 grid", byWeek && "gap-1.5")} style={cols}>
            {points.map((p) => (
              // the whole column answers the pointer, however low its point
              <div key={p.date} title={label(p)} className="group relative flex flex-col justify-end gap-0.5 rounded-t hover:bg-zinc-500/10">
                {byWeek ? (
                  <>
                    {p.held > 0 ? (
                      <div className="rounded-t" style={{ height: `${pct(p.held, p)}%`, background: HELD_SHADE }} />
                    ) : null}
                    <div className={cn("bg-brand-600", !p.held && "rounded-t")} style={{ height: `${pct(p.booked, p)}%` }} />
                  </>
                ) : (
                  <span
                    className="absolute start-1/2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-brand-600 opacity-0 ring-2 ring-white group-hover:opacity-100 rtl:translate-x-1/2"
                    style={{ bottom: `${pct(p.booked, p)}%` }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden className={cn("mt-1 grid text-xs text-zinc-500", byWeek && "gap-1.5")} style={cols}>
          {points.map((p, i) => (
            <div key={p.date} className={cn("whitespace-nowrap", range !== 30 && "text-center", range === 14 && !i && "font-semibold text-brand-700")}>
              {range === 14
                ? fmt(p.date, { weekday: "narrow" })
                : range === 30
                  ? i % 7 === 0 && i < 28 ? fmt(p.date, { day: "numeric", month: "short" }) : ""
                  : i % 3 === 0 ? fmt(p.date, { day: "numeric", month: "short" }) : ""}
            </div>
          ))}
        </div>
        {shown.some((d) => d.held > 0) ? (
          <div className="mt-2 flex gap-3 text-xs text-zinc-500">
            <span className="flex items-center gap-1">
              <span aria-hidden className="size-2 rounded-[2px] bg-brand-600" />
              {t("Booked")}
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="size-2 rounded-[2px]" style={{ background: HELD_SHADE }} />
              {t("Held for groups")}
            </span>
          </div>
        ) : null}
        <details className="mt-2 text-xs text-zinc-500">
          <summary className="cursor-pointer select-none">{t("By week")}</summary>
          <table className="mt-1 w-full tabular-nums">
            <thead>
              <tr className="text-zinc-400">
                <th className="py-0.5 text-start font-medium">{t("Week of")}</th>
                <th className="py-0.5 text-end font-medium">{t("Room nights booked")}</th>
                <th className="py-0.5 text-end font-medium">{t("Held for groups")}</th>
                <th className="py-0.5 text-end font-medium">{t("Occ %")}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w[0].date} className="text-zinc-700">
                  <td className="py-0.5">{fmt(w[0].date, { day: "numeric", month: "short" })}</td>
                  <td className="py-0.5 text-end">{w.reduce((a, x) => a + x.booked, 0)}</td>
                  <td className="py-0.5 text-end">{w.reduce((a, x) => a + x.held, 0)}</td>
                  <td className="py-0.5 text-end">{avg(w)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </CardContent>
    </Card>
  )
}
