import { ArrowDownUp, Check, ListFilter, X, type LucideIcon } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"

import { Drop } from "./DeskToolbar"
import { Button } from "./ui/button"
import type { Sort } from "../lib/bookingList"
import { useT } from "../lib/i18n"
import { cn } from "../lib/utils"

/** Two lists on one page: which one is open, and how many each holds. */
export function ListSwitch({ label, lists }: {
  label: string
  lists: { to: string; label: string; icon: LucideIcon; count: number | null; current: boolean }[]
}) {
  return (
    <nav aria-label={label} className="inline-flex h-9 items-center gap-0.5 rounded-lg bg-zinc-100 p-0.5 text-sm">
      {lists.map((l) => (
        <Link key={l.to} to={l.to} aria-current={l.current ? "page" : undefined}
          className={cn("inline-flex h-full items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 font-medium",
            l.current ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900")}>
          <l.icon className="size-4" aria-hidden />
          <span className="tabular-nums">{l.label}{l.count === null ? "" : ` · ${l.count}`}</span>
        </Link>
      ))}
    </nav>
  )
}

export interface FilterChoice {
  field: string
  label: string
  options: { value: string; label: string }[]
}

type Picked = Record<string, string>
const pickedIn = (value: Picked, field: string) => (value[field] ?? "").split(",").filter(Boolean)
const turned = (value: Picked, field: string, v: string): Picked => {
  const now = pickedIn(value, field)
  return { ...value, [field]: (now.includes(v) ? now.filter((x) => x !== v) : [...now, v]).join(",") }
}

/** The choices, tried out first: the list changes on Show, not on each click. */
function FilterPanel({ title, results, filters, value, count, onShow, onCancel }: {
  title: string
  results: [one: string, many: string]
  filters: FilterChoice[]
  value: Picked
  count: (value: Picked) => Promise<number>
  onShow: (next: Picked) => void
  onCancel: () => void
}) {
  const { t, tn } = useT()
  const [draft, setDraft] = useState(value)
  const [found, setFound] = useState<number | null>(null)
  const ask = useRef(count)
  ask.current = count
  useEffect(() => {
    let on = true
    setFound(null)
    ask.current(draft).then((n) => on && setFound(n)).catch(() => {})
    return () => { on = false }
  }, [draft])
  return (
    <div className="p-1.5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-zinc-900">{title}</span>
        <button type="button" onClick={() => setDraft({})} className="text-xs font-medium text-brand-700 hover:underline">
          {t("Clear all")}
        </button>
      </div>
      <div className="max-h-[50vh] space-y-3 overflow-y-auto">
        {filters.filter((f) => f.options.length).map((f) => (
          <div key={f.field} role="group" aria-label={t(f.label)}>
            <div className="mb-1.5 text-xs font-medium text-zinc-700">{t(f.label)}</div>
            <div className="flex flex-wrap gap-1.5">
              {f.options.map((o) => {
                const on = pickedIn(draft, f.field).includes(o.value)
                return (
                  <button key={o.value} type="button" aria-pressed={on} onClick={() => setDraft(turned(draft, f.field, o.value))}
                    className={cn("rounded-lg border px-2.5 py-1 text-sm",
                      on ? "border-brand-200 bg-brand-50 font-medium text-brand-700" : "border-zinc-200 text-zinc-700 hover:bg-zinc-50")}>
                    {o.label}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-end gap-2 border-t border-zinc-100 pt-3">
        <Button variant="outline" onClick={onCancel}>{t("Cancel")}</Button>
        <Button onClick={() => onShow(draft)}>
          {found === null ? t("Show") : tn(found, ...results)}
        </Button>
      </div>
    </div>
  )
}

/** Every filter of a list behind one button. What is picked shows beside it,
 *  each with an × of its own. Several values are kept as "a,b". */
export function FilterDrop({ title = "Filter", results = ["Show {n} result", "Show {n} results"], filters, value, onChange, count, children }: {
  title?: string
  results?: [one: string, many: string]
  filters: FilterChoice[]
  value: Picked
  onChange: (next: Picked) => void
  /** how many rows a choice would leave */
  count: (value: Picked) => Promise<number>
  /** what stands between the button and the picked filters */
  children?: ReactNode
}) {
  const { t } = useT()
  const chips = filters.flatMap((f) => f.options.filter((o) => pickedIn(value, f.field).includes(o.value)).map((o) => ({ f, o })))
  return (
    <>
      {filters.length ? <Drop end icon={ListFilter} wide label={chips.length ? t("Filter ({n})", { n: chips.length }) : t("Filter")} on={chips.length > 0}>
        {(close) => (
          <FilterPanel title={t(title)} results={results} filters={filters} value={value} count={count} onCancel={close}
            onShow={(next) => { onChange(next); close() }} />
        )}
      </Drop> : null}
      {children}
      {chips.map(({ f, o }) => (
        <button key={f.field + o.value} type="button" onClick={() => onChange(turned(value, f.field, o.value))}
          className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100">
          {t(f.label)}: {o.label}
          <X className="size-3" aria-hidden />
          <span className="sr-only">{t("Clear filter")}</span>
        </button>
      ))}
      {chips.length > 1 ? (
        <button type="button" onClick={() => onChange({})} className="text-sm font-medium text-brand-700 hover:underline">
          {t("Clear filters")}
        </button>
      ) : null}
    </>
  )
}

/** What the list is sorted by, and which way. */
export function SortDrop({ choices, value, onChange }: {
  choices: { field: string; label: string }[]
  value: Sort | null
  onChange: (next: Sort) => void
}) {
  const { t } = useT()
  const now = choices.find((c) => c.field === value?.field)
  const dir = value?.dir ?? "asc"
  const row = (on: boolean) => cn("flex w-full items-center rounded-lg px-2.5 py-1.5 text-start text-sm",
    on ? "bg-brand-50 font-medium text-brand-700" : "text-zinc-700 hover:bg-zinc-50")
  return (
    <Drop icon={ArrowDownUp} end label={now ? `${t("Sort: {name}", { name: now.label })} ${dir === "asc" ? "↑" : "↓"}` : t("Sort by")}>
      <div className="px-2.5 pb-1 pt-0.5 text-xs font-medium text-zinc-500" aria-hidden>{t("Sort by")}</div>
      <div role="group" aria-label={t("Sort by")}>
        {choices.map((c) => (
          <button key={c.field} type="button" aria-pressed={c === now} className={row(c === now)}
            onClick={() => onChange({ field: c.field, dir })}>
            {c.label}
            {c === now ? <Check className="ms-auto size-4" aria-hidden /> : null}
          </button>
        ))}
      </div>
      {value ? (
        <div className="mt-1.5 grid grid-cols-2 gap-1 border-t border-zinc-100 pt-1.5">
          {(["asc", "desc"] as const).map((d) => (
            <button key={d} type="button" aria-pressed={d === dir} className={cn(row(d === dir), "justify-center whitespace-nowrap px-1")}
              onClick={() => onChange({ field: value.field, dir: d })}>
              {t(d === "asc" ? "Ascending" : "Descending")} {d === "asc" ? "↑" : "↓"}
            </button>
          ))}
        </div>
      ) : null}
    </Drop>
  )
}
