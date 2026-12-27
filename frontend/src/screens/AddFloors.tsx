import { useEffect, useState } from "react"
import { X } from "lucide-react"

import { AddPreview, fieldCls, Labelled } from "../components/AddPreview"
import { Button } from "../components/ui/button"
import { getCurrentProperty } from "../lib/api"
import { useT } from "../lib/i18n"
import { createResource, listResource, serverError } from "../lib/resource"
import { cn } from "../lib/utils"

const MOST = 50

/** What someone changed on a row of the preview. */
interface Edit { name?: string; order?: number; gone?: boolean }

/** Several floors at once: a name with {n} in it, numbered upwards, and
 *  their place in the order. A floor that exists is left alone. */
export default function AddFloors({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t, tn } = useT()
  const [f, setF] = useState({ count: "3", first: "", pattern: `${t("Floor")} {n}`, order: "", step: "10" })
  const [edits, setEdits] = useState<Record<number, Edit>>({})
  const [names, setNames] = useState<Set<string> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    listResource("Floor", {
      fields: ["floor_name", "sort_order"], filters: [["property", "=", getCurrentProperty()]], limit: 500,
    })
      .then((rows) => {
        setNames(new Set(rows.map((r) => String(r.floor_name).toLowerCase())))
        // they start above the highest floor there is
        const top = Math.max(0, ...rows.map((r) => Number(r.sort_order) || 0))
        const last = Math.max(0, ...rows.map((r) => Number(/\d+/.exec(String(r.floor_name))?.[0]) || 0))
        setF((was) => ({ ...was, first: was.first || String(last + 1), order: was.order || String(top + 10) }))
      })
      .catch((e) => setError(serverError(e)))
  }, [])

  const count = Math.min(MOST, Math.max(0, Math.floor(Number(f.count) || 0)))
  const numbered = f.pattern.includes("{n}")
  const floors = numbered && f.first !== "" ? Array.from({ length: count }, (_, i) => {
    const typed = edits[i]?.name ?? f.pattern.replaceAll("{n}", String(Number(f.first) + i))
    const name = typed.trim()
    return {
      i, typed, name, gone: edits[i]?.gone,
      order: edits[i]?.order ?? (Number(f.order) || 0) + i * (Number(f.step) || 0),
      exists: !!names?.has(name.toLowerCase()),
    }
  }).filter((x) => !x.gone) : []
  const fresh = floors.filter((x) => !x.exists)
  const twice = new Set(fresh.map((x) => x.name.toLowerCase())).size < fresh.length

  async function create() {
    setBusy(true)
    setError(null)
    let made = 0
    try {
      for (const x of fresh) {
        await createResource("Floor", { property: getCurrentProperty(), floor_name: x.name, sort_order: x.order })
        made += 1
      }
      onDone()
    } catch (e) {
      // what was made before the refusal stays, and now counts as existing
      const done = fresh.slice(0, made).map((x) => x.name.toLowerCase())
      setNames((was) => new Set([...(was ?? []), ...done]))
      setError(serverError(e))
    } finally {
      setBusy(false)
    }
  }

  const field = (key: keyof typeof f, label: string, hint?: string, required?: boolean) => (
    <Labelled label={label} hint={hint} required={required}>
      <input type={key === "pattern" ? "text" : "number"} className={fieldCls} value={f[key]}
        {...(key === "count" ? { min: 1, max: MOST } : {})}
        onChange={(e) => {
          setF((was) => ({ ...was, [key]: e.target.value }))
          setEdits({}) // a new pattern starts the rows over
        }} />
    </Labelled>
  )
  const edit = (i: number, change: Edit) => setEdits((was) => ({ ...was, [i]: { ...was[i], ...change } }))
  const made = tn(fresh.length, "Create {n} floor", "Create {n} floors")
  return (
    <AddPreview
      title={`${t("Add a floor")} · ${t("Several floors").toLocaleLowerCase()}`}
      description={t("A pattern, a preview, then create")}
      error={error}
      busy={busy}
      onClose={onClose}
      onCreate={() => void create()}
      create={{ label: made, ready: !!names && fresh.length > 0 && fresh.every((x) => x.name) && !twice }}
      summary={twice ? t("Two floors have the same name.") : fresh.length ? t("Will create {n}", { n: fresh.length }) : ""}
      badges={[
        ...(fresh.length ? [{ text: t("{n} new", { n: fresh.length }), tone: "green" as const }] : []),
        ...(floors.length > fresh.length ? [{ text: t("{n} skipped", { n: floors.length - fresh.length }), tone: "amber" as const }] : []),
      ]}
      note={t("Edit any name or order before you create. Floors that already exist are left alone.")}
      form={
        <>
          <div className="grid grid-cols-2 gap-3">
            {field("count", "How many floors", undefined, true)}
            {field("first", "Number of the first floor", undefined, true)}
          </div>
          <div>
            {field("pattern", "Name each floor", "{n} becomes the floor number.")}
            {!numbered && <span className="mt-1 block text-xs text-rose-700">{t("Put {n} in the name, so each floor gets its own.")}</span>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field("order", "Order starts at", "Lower numbers come first (for example 0, 10, 20).")}
            {field("step", "Step between floors")}
          </div>
        </>
      }
      preview={floors.length > 0 && (
        <div className="max-h-80 overflow-y-auto rounded-xl border border-zinc-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-xs text-zinc-500">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{t("Floor")}</th>
                <th className="px-3 py-2 text-start font-medium">{t("Floor order")}</th>
                <th><span className="sr-only">{t("Remove")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 border-t border-zinc-100">
              {floors.map((x) => (
                <tr key={x.i}>
                  <td className="px-3 py-1.5">
                    <input aria-label={t("Floor")} className={cn(fieldCls, "py-1.5", x.exists && "text-zinc-400 line-through")}
                      value={x.typed} onChange={(e) => edit(x.i, { name: e.target.value })} />
                    {x.exists && <span className="mt-0.5 block text-xs text-amber-700">{t("Already exists")}</span>}
                  </td>
                  <td className="w-24 px-3 py-1.5 align-top">
                    <input aria-label={t("Floor order")} type="number" className={cn(fieldCls, "py-1.5")}
                      value={x.order} onChange={(e) => edit(x.i, { order: Number(e.target.value) || 0 })} />
                  </td>
                  <td className="w-10 pe-2 align-top">
                    <Button variant="ghost" className="mt-1.5 px-2" aria-label={t("Remove")} onClick={() => edit(x.i, { gone: true })}>
                      <X className="size-4" aria-hidden />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    />
  )
}
