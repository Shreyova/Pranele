import { useState } from "react"
import { useLocale, sellsAlcohol } from "../lib/money"
import { useT } from "../lib/i18n"
import { Button } from "./ui/button"

/** A last charge at check-out, typed at the desk. */
export type LastCharge = "Minibar" | "Late Checkout" | "Stolen / Damaged Items"

export interface ChargeDraft {
  charge_type: LastCharge
  description: string
  amount: number
  gst_rate: number
  is_alcohol: 0 | 1
  levy: 0 | 1
}

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm " +
  "focus:outline-2 focus:outline-offset-1 focus:outline-brand-600"

export function CheckOutCharge(props: {
  type: LastCharge
  label: string
  busy: boolean
  /** an amount is typed but not on the bill yet: check-out waits for it */
  onTyped: (typed: boolean) => void
  onAdd: (charge: ChargeDraft) => void
  onCancel: () => void
}) {
  const { t } = useT()
  const loc = useLocale()
  const [amount, setAmount] = useState("")
  const [what, setWhat] = useState("")
  const [rate, setRate] = useState(String(loc.tax_rates?.[0] ?? 0))
  const [alcohol, setAlcohol] = useState(false)
  const [levy, setLevy] = useState(true)
  const minibar = props.type === "Minibar"
  // the server puts the food tax rate on a minibar charge
  const askRate = !minibar && (loc.tax_rates ?? []).some((n) => n > 0)
  const canLevy = Boolean(loc.levy_choice) && props.type !== "Stolen / Damaged Items"
  return (
    <div className="mt-2 space-y-2 rounded-lg border border-zinc-200 p-3">
      <p className="text-sm font-medium text-zinc-800">{props.label}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-xs">
          <span className="mb-1 block text-zinc-500">{t("Amount (before tax)")}</span>
          <input autoFocus className={inputCls} type="number" min="0" inputMode="decimal" value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              props.onTyped(Number(e.target.value) > 0)
            }} />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block text-zinc-500">{t("What for")}</span>
          <input className={inputCls} value={what} placeholder={props.label}
            onChange={(e) => setWhat(e.target.value)} />
        </label>
        {askRate && (
          <label className="block text-xs">
            <span className="mb-1 block text-zinc-500">{t("Tax rate")}</span>
            <select className={inputCls} value={rate} onChange={(e) => setRate(e.target.value)}>
              {(loc.tax_rates ?? []).map((n) => <option key={n} value={String(n)}>{n}%</option>)}
            </select>
          </label>
        )}
      </div>
      {minibar && sellsAlcohol() && (
        <label className="flex items-center gap-1.5 text-xs text-zinc-600">
          <input type="checkbox" className="size-4 accent-brand-600" checked={alcohol}
            onChange={(e) => setAlcohol(e.target.checked)} />
          {t("Alcohol")}
        </label>
      )}
      {canLevy && (
        <label className="flex items-center gap-1.5 text-xs text-zinc-600">
          <input type="checkbox" className="size-4 accent-brand-600" checked={levy}
            onChange={(e) => setLevy(e.target.checked)} />
          {t("Add {levy}", { levy: loc.levy_choice ?? "" })}
        </label>
      )}
      <div className="flex gap-2">
        <Button disabled={props.busy || !(Number(amount) > 0)}
          onClick={() => props.onAdd({
            charge_type: props.type,
            description: what.trim() || props.label,
            amount: Number(amount),
            gst_rate: askRate ? Number(rate) : 0,
            is_alcohol: minibar && alcohol ? 1 : 0,
            levy: canLevy && levy ? 1 : 0,
          })}>
          {t("Add to the bill")}
        </Button>
        <Button variant="ghost" onClick={props.onCancel}>{t("Cancel")}</Button>
      </div>
    </div>
  )
}
