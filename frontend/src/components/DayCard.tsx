import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import { cn } from "../lib/utils"

type Tone = "lavender" | "peach" | "mint" | "sky"

/** The card's faint wash, and the ink of its icon and chip. */
const TONE: Record<Tone, { wash: string; ink: string }> = {
  lavender: {
    wash: "to-violet-50 dark:to-violet-400/10",
    ink: "bg-violet-100 text-violet-700 dark:bg-violet-400/20 dark:text-violet-300",
  },
  peach: { wash: "to-orange-50 dark:to-orange-400/10", ink: "bg-orange-100 text-orange-700 dark:bg-orange-400/20 dark:text-orange-300" },
  mint: { wash: "to-emerald-50", ink: "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300" },
  sky: { wash: "to-sky-50", ink: "bg-sky-100 text-sky-700" },
}

/** One of the four numbers of the day: a big figure on a white card with a
 *  faint colour in its corner, with a line and a chip that only show when
 *  they have something to say. */
export default function DayCard({ tone, icon, label, value, sub, chip, to }: {
  tone: Tone
  icon: ReactNode
  label: string
  value: ReactNode
  sub?: string
  chip?: string
  to?: string
}) {
  const { wash, ink } = TONE[tone]
  const box = cn(
    "flex min-w-0 flex-col gap-1.5 rounded-xl border border-zinc-200/70 bg-linear-160 from-white from-55% p-4 shadow-sm",
    wash,
  )
  const inside = (
    <>
      <span className="flex items-center gap-2 text-[13px] font-medium text-zinc-700">
        <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-[7px] [&_svg]:size-3.5", ink)}>{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      <span className="truncate text-xl font-semibold tracking-tight tabular-nums @md:text-2xl @3xl:text-3xl text-zinc-900">{value}</span>
      {sub ? <span className="text-xs text-zinc-600">{sub}</span> : null}
      {chip ? (
        <span className={cn("mt-auto self-start rounded-md px-2 py-0.5 text-xs font-medium", ink)}>{chip}</span>
      ) : null}
    </>
  )
  return to
    ? <Link to={to} className={cn(box, "transition-shadow hover:shadow-md")}>{inside}</Link>
    : <div className={box}>{inside}</div>
}
