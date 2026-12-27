import { useState } from "react"
import { Banknote, Clock, CreditCard, Landmark, QrCode } from "lucide-react"
import { useT } from "../lib/i18n"
import { cn } from "../lib/utils"

const MODE_ICON: Record<string, typeof Clock> = {
  UPI: QrCode, Cash: Banknote, Card: CreditCard, "Bank Transfer": Landmark,
}
/** The desk's everyday ways to pay first, then the property's others. */
const EVERYDAY = ["UPI", "Cash", "Card"]
export const byUse = (modes: string[]) =>
  [...EVERYDAY.filter((m) => modes.includes(m)), ...modes.filter((m) => !EVERYDAY.includes(m))]

/** One tap picks how the guest pays. `later` adds a first choice, with no
 *  mode, for taking nothing now. The less usual ways wait behind Other. */
export function PayModeSwitch(props: {
  modes: string[]
  value: string
  onChange: (mode: string) => void
  later?: string
}) {
  const { t } = useT()
  const [all, setAll] = useState(false)
  const rest = props.modes.filter((m) => !EVERYDAY.includes(m))
  const showAll = all || rest.includes(props.value)
  const shown = byUse(props.modes).filter((m) => showAll || EVERYDAY.includes(m))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label={t("Payment mode")} className="flex flex-wrap gap-0.5 rounded-lg bg-zinc-100 p-0.5">
        {[...(props.later ? [""] : []), ...shown].map((m) => {
          const Icon = m ? MODE_ICON[m] : Clock
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={props.value === m}
              onClick={() => props.onChange(m)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium",
                props.value === m ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900",
              )}
            >
              {Icon && <Icon className="size-3.5" aria-hidden />}
              {m ? t(m) : props.later}
            </button>
          )
        })}
      </div>
      {rest.length > 0 && !showAll && (
        <button type="button" className="text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:underline"
          onClick={() => setAll(true)}>
          {t("Other")}
        </button>
      )}
    </div>
  )
}
