// Modified by Shreyova and contributors for Pranele PMS. See NOTICE.
import { useEffect, useState } from "react"
import { Plus } from "lucide-react"

import { ResourceScreen } from "../components/ResourceScreen"
import { AddPreview, fieldCls, Labelled } from "../components/AddPreview"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { call, getCurrentProperty } from "../lib/api"
import { listResource, serverError } from "../lib/resource"
import { useT } from "../lib/i18n"
import { useRental } from "../lib/rental"
import { cn } from "../lib/utils"
import { roomsConfig } from "./configs"

type Plan = { create: string[]; skipped: string[]; created: number }
type Opt = { value: string; label: string }
const HK = ["Clean", "Dirty", "Inspected", "Ready", "Out of Order"]

/** Several rooms: a floor, a room type and a run of numbers, with every room
 *  it makes shown beside the form. */
export function AddRooms({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t, tn } = useT()
  const rental = useRental()
  const [floors, setFloors] = useState<string[]>([])
  const [types, setTypes] = useState<Opt[]>([])
  const [f, setF] = useState({
    floor: "", start: "", end: "", prefix: "", skip: "", room_type: "", housekeeping_status: "Clean", accessible: 0,
  })
  const [plan, setPlan] = useState<Plan | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const property = getCurrentProperty()
  useEffect(() => {
    listResource("Floor", {
      fields: ["floor_name"], filters: [["property", "=", property], ["disabled", "=", 0]],
      orderBy: "sort_order asc, floor_name asc", limit: 200,
    }).then((r) => setFloors(r.map((x) => String(x.floor_name))))
    listResource("Room Type", {
      fields: ["name", "room_type_name"], filters: [["property", "=", property]],
      orderBy: "room_type_name asc", limit: 200,
    }).then((r) => setTypes(r.map((x) => ({ value: String(x.name), label: String(x.room_type_name) }))))
  }, [property])
  const set = (k: keyof typeof f, v: string | number) => {
    setF((p) => ({ ...p, [k]: v }))
    setPlan(null)
  }
  const ready = f.start !== "" && f.end !== "" && f.room_type !== ""
  // the preview follows the form, a moment after the last key
  useEffect(() => {
    if (!ready) {
      setErr(null)
      return
    }
    let on = true
    const wait = window.setTimeout(() => {
      call<Plan>("kamra.floors.add_rooms", { property, ...f, preview: 1 })
        .then((r) => { if (on) { setPlan(r); setErr(null) } })
        .catch((e) => { if (on) setErr(serverError(e)) })
    }, 350)
    return () => {
      on = false
      window.clearTimeout(wait)
    }
  }, [f, ready, property])
  async function create() {
    setBusy(true)
    setErr(null)
    try {
      await call<Plan>("kamra.floors.add_rooms", { property, ...f, preview: 0 })
      onDone()
    } catch (e) {
      setErr(serverError(e))
    } finally {
      setBusy(false)
    }
  }
  const n = plan?.create.length ?? 0
  const typeName = types.find((o) => o.value === f.room_type)?.label ?? ""
  const have = new Set(plan?.skipped)
  const rooms = plan ? [...plan.create, ...plan.skipped].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : []
  const made = rental ? tn(n, "Create {n} unit", "Create {n} units") : tn(n, "Create {n} room", "Create {n} rooms")
  return (
    <AddPreview
      title={`${t(rental ? "Add a unit" : "Add a room")} · ${t(rental ? "Several units" : "Several rooms").toLocaleLowerCase()}`}
      description={t("Type a range, check the preview, then create")}
      error={err}
      busy={busy}
      onClose={onClose}
      onCreate={() => void create()}
      create={{ label: made, ready: n > 0 }}
      summary={plan ? t("Will create {n}", { n }) : ""}
      badges={plan ? [
        { text: t("{n} new", { n }), tone: "green" },
        ...(plan.skipped.length ? [{ text: t("{n} skipped", { n: plan.skipped.length }), tone: "amber" as const }] : []),
      ] : []}
      note={t("Numbers that already exist are left alone.")}
      preview={rooms.length ? (
        <div className="max-h-80 overflow-y-auto rounded-xl border border-zinc-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-xs text-zinc-500">
              <tr>
                {[rental ? "Unit" : "Room", "Type", "Floor"].map((h) => (
                  <th key={h} className="px-3 py-2 text-start font-medium">{t(h)}</th>
                ))}
                <th><span className="sr-only">{t("Status")}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 border-t border-zinc-100">
              {rooms.map((r) => {
                const old = have.has(r)
                return (
                  <tr key={r} className={old ? "text-zinc-500" : "text-zinc-800"}>
                    <td className={cn("px-3 py-2 font-semibold", old && "line-through")}>{r}</td>
                    <td className="px-3 py-2">{typeName}</td>
                    <td className="px-3 py-2">{f.floor}</td>
                    <td className="px-3 py-1.5 text-end">
                      <Badge tone={old ? "amber" : "green"}>{t(old ? "Already exists" : "Will be created")}</Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-10 text-center text-sm text-zinc-500">
          {t("Choose a room type and the first and last number.")}
        </p>
      )}
      form={
        <>
          {!rental && (
            <Labelled label="Floor" hint="Pick a floor, or add a new one.">
              <input list="add-rooms-floors" className={fieldCls} value={f.floor}
                onChange={(e) => set("floor", e.target.value)} />
              <datalist id="add-rooms-floors">{floors.map((x) => <option key={x} value={x} />)}</datalist>
            </Labelled>
          )}
          <Labelled label={rental ? "Unit type" : "Room type"} required>
            <select className={fieldCls} value={f.room_type} onChange={(e) => set("room_type", e.target.value)}>
              <option value="">-</option>
              {types.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Labelled>
          <div className="grid grid-cols-2 gap-3">
            <Labelled label="From" required>
              <input type="number" className={fieldCls} value={f.start} onChange={(e) => set("start", e.target.value)} />
            </Labelled>
            <Labelled label="To" required>
              <input type="number" className={fieldCls} value={f.end} onChange={(e) => set("end", e.target.value)} />
            </Labelled>
            <Labelled label="Prefix" optional hint="Put in front of every number.">
              <input className={fieldCls} value={f.prefix} onChange={(e) => set("prefix", e.target.value)} />
            </Labelled>
            <Labelled label="Skip numbers" optional hint="Separated by commas.">
              <input className={fieldCls} value={f.skip} onChange={(e) => set("skip", e.target.value)} />
            </Labelled>
          </div>
          <div className="grid grid-cols-2 items-end gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <Labelled label="Housekeeping status">
              <select className={fieldCls} value={f.housekeeping_status} onChange={(e) => set("housekeeping_status", e.target.value)}>
                {HK.map((s) => <option key={s} value={s}>{t(s)}</option>)}
              </select>
            </Labelled>
            <label className="flex items-center gap-2 py-2 text-sm">
              <input type="checkbox" className="size-4 accent-brand-600" checked={!!f.accessible}
                onChange={(e) => set("accessible", e.target.checked ? 1 : 0)} />
              {t("Accessible room")}
            </label>
          </div>
        </>
      }
    />
  )
}

/** Admin > Rooms: the generic list plus the bulk Add rooms action. */
export default function AdminRooms() {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  // bumping the key remounts the list so new rooms show up
  const [key, setKey] = useState(0)
  return (
    <>
      <ResourceScreen
        key={key}
        config={roomsConfig}
        headerAction={
          <Button variant="outline" onClick={() => setOpen(true)}>
            <Plus className="size-4" aria-hidden />
            {t("Add rooms")}
          </Button>
        }
      />
      {open && (
        <AddRooms
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false)
            setKey((k) => k + 1)
          }}
        />
      )}
    </>
  )
}
