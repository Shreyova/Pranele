import { Gauge } from "lucide-react"
import { Link } from "react-router-dom"

import { useT } from "../../lib/i18n"
import { cn } from "../../lib/utils"
import type { PlanUsage } from "./api"
import { SettingsCard } from "./SettingsCard"

/** What the hosted plan includes and how much is used. Backend:
 *  kamra.plan_limits. A site without limits shows neither of these. */

const ROW: Record<PlanUsage["kind"], { name: string; used: string; full: string }> = {
  storage: {
    name: "File storage",
    used: "{used} of {limit} MB used",
    full: "New files can't be added. Guest documents and bills still save.",
  },
  users: {
    name: "Staff logins",
    used: "{used} of {limit} in use",
    full: "Switch off a login you no longer need to add another person.",
  },
  ai: {
    name: "AI this month",
    used: "{used} of {limit} tokens used",
    full: "Pranele Agent answers again on the 1st.",
  },
}

const BAR = { ok: "bg-brand-600", near: "bg-amber-500", full: "bg-rose-600" }

export function PlanUsageCard({ usage }: { usage: PlanUsage[] }) {
  const { t } = useT()
  if (!usage.length) return null
  return (
    <SettingsCard id="card-plan-usage" icon={Gauge} tone={1} title="Your plan"
      tip="What your plan includes. Bookings, check-in and billing keep working when a limit is reached.">
      {usage.map((u) => {
        const row = ROW[u.kind]
        return (
          <div key={u.kind} className="space-y-1.5 px-5 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <p className="text-sm font-medium text-zinc-800">{t(row.name)}</p>
              <p className="text-xs tabular-nums text-zinc-600">
                {t(row.used, { used: u.used.toLocaleString(), limit: u.limit.toLocaleString() })}
              </p>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-100" role="progressbar"
              aria-label={t(row.name)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(u.percent, 100)}>
              <div className={cn("h-full rounded-full", BAR[u.state])} style={{ width: `${Math.min(u.percent, 100)}%` }} />
            </div>
            {u.state === "full" && <p className="text-xs text-rose-700">{t(row.full)}</p>}
          </div>
        )
      })}
    </SettingsCard>
  )
}

/** On the Settings home, from 80% on. */
export function PlanUsageNotice({ usage }: { usage: PlanUsage[] }) {
  const { t } = useT()
  const short = usage.filter((u) => u.state !== "ok")
  if (!short.length) return null
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      {short.map((u) => t("{name}: {percent}% of your plan used.", { name: t(ROW[u.kind].name), percent: u.percent })).join(" ")}{" "}
      <Link to="/settings/modules" className="font-medium underline">{t("See your plan")}</Link>
    </p>
  )
}
