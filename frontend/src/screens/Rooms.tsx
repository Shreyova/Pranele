/*  Room Board: every room today. Every room as a tile by floor, with what is
    happening in it today. Tap a room for its full story (RoomDrawer);
    Insights shows which rooms sell, earn and get cleaned, and how fast.
    For the desk and housekeeping supervisors; sized for a tablet. */

import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useOutletContext, useSearchParams } from "react-router-dom"
import {
  Brush, ChartNoAxesColumn, CircleAlert, CircleCheck, CircleDot, CircleX, LayoutGrid, List, Lock, LogIn,
  Plus, RefreshCw, Search, SprayCan, UserRound, Users, type LucideIcon,
} from "lucide-react"
import type { ShellContext } from "../AppShell"
import { getRoomsBoard, type BoardRoom, type HkStatus, type RoomPermissions, type RoomsBoard } from "../lib/rooms"
import { serverError } from "../lib/resource"
import { useT, t as translate, uiDateLocale } from "../lib/i18n"
import { pushDone } from "../lib/notifications"
import { numberLabel } from "../lib/roomLabel"
import { LoadFailedBanner } from "../components/ui/load-failed"
import NoRooms from "../components/NoRooms"
import { cn } from "../lib/utils"
import { Button } from "../components/ui/button"
import RoomDrawer from "../components/RoomDrawer"
import { Badge } from "../components/ui/badge"
import { PageActions, PageTitle } from "../components/ui/page-title"
import { HK_BADGE, HK_BAR, HK_WASH } from "../lib/hkTone"
import {
  boardStatus, byCleaner, overstayed, roomAction, roomCount, type BoardStatus, type RoomAction,
} from "../lib/roomBoard"
import { setHousekeepingStatus } from "../lib/api"
import { moneyLocale } from "../lib/money"
import RoomInsights from "../components/RoomInsights"
import CheckOutDialog from "../components/CheckOutDialog"
import CheckInDialog from "../components/CheckInDialog"
import RoomChangeDialog from "../components/RoomChangeDialog"
import { sortFloors } from "../lib/floors"


const NO_FLOOR = "__none__"

const controlCls = "h-9 min-w-0 rounded-lg border border-zinc-300 bg-white text-sm max-lg:h-11 max-lg:text-base"

type StatusFilter =
  | "all"
  | "vacant_ready"
  | "dirty"
  | "occupied"
  | "arriving"
  | "departing"
  | "out"
  | "task"
  | "clean"
  | "problem"

/** How the rooms are laid out. */
const VIEWS = [
  { id: "board", label: "Status", icon: LayoutGrid },
  { id: "cleaner", label: "By cleaner", icon: Users },
  { id: "list", label: "List", icon: List },
] as const
type View = (typeof VIEWS)[number]["id"] | "insights"

/** The badge says the housekeeping state in words, beside its icon. */
const HK_ICON: Record<HkStatus, LucideIcon> = {
  Clean: CircleCheck,
  Ready: CircleCheck,
  Inspected: CircleDot,
  Dirty: CircleAlert,
  "Out of Order": Lock,
}

/** What the tile says under the room; a dirty room's badge says Dirty. */
const BOARD_LABEL: Record<BoardStatus, string> = {
  vacant: "Vacant",
  occupied: "Occupied",
  dirty: "Vacant",
  inspection: "Awaiting inspection",
  maintenance: "Under maintenance",
  arrival: "Guest arrival",
}

const ACTION_LABEL: Record<RoomAction, string> = {
  check_out: "Check out",
  check_in: "Check in",
  mark_clean: "Mark clean",
  mark_ready: "Mark ready",
  mark_inspected: "Inspect",
  resolve: "Resolve",
  open: "Open",
}

const STATUS_OF: Partial<Record<RoomAction, HkStatus>> = {
  mark_clean: "Clean",
  mark_ready: "Ready",
  mark_inspected: "Inspected",
}

function matches(r: BoardRoom, f: StatusFilter, inspect: boolean, today: string) {
  switch (f) {
    case "vacant_ready":
      return boardStatus(r, inspect) === "vacant"
    case "dirty":
      return r.housekeeping_status === "Dirty"
    case "occupied":
      return r.occupancy_status === "Occupied"
    case "arriving":
      return !!r.arrival
    case "departing":
      return !!r.stay?.departing_today
    case "out":
      return !!r.block || r.housekeeping_status === "Out of Order"
    case "task":
      return !!r.task
    case "clean":
      return roomCount(r, today) === "ready"
    case "problem":
      return roomCount(r, today) === "problem"
    default:
      return true
  }
}

export default function Rooms() {
  const { t, tn } = useT()
  const { refreshKey } = useOutletContext<ShellContext>()
  const [params, setParams] = useSearchParams()
  const view: View = params.get("view") === "insights" ? "insights"
    : VIEWS.find((v) => v.id === params.get("view"))?.id ?? "board"
  const open = params.get("room")
  const [board, setBoard] = useState<RoomsBoard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState("")
  const [floor, setFloor] = useState("all")
  const [type, setType] = useState("all")
  const [status, setStatus] = useState<StatusFilter>("all")
  const [filtering, setFiltering] = useState(false)
  // dialogs the drawer hands off to (the drawer hides while one is open)
  const [checkingOut, setCheckingOut] = useState<string | null>(null)
  const [checkingIn, setCheckingIn] = useState<string | null>(null)
  const [moving, setMoving] = useState<{ res: string; number: string } | null>(null)
  const [drawerKey, setDrawerKey] = useState(0)
  // the tile whose status is being saved
  const [saving, setSaving] = useState<string | null>(null)

  const load = useCallback(() => {
    getRoomsBoard()
      .then((b) => {
        setBoard(b)
        setError(null)
      })
      .catch((e) => setError(serverError(e)))
  }, [])

  useEffect(() => {
    load()
    let id: ReturnType<typeof setInterval> | null = null
    const arm = () => {
      if (id) clearInterval(id)
      id = null
      if (document.visibilityState === "hidden") return
      id = setInterval(load, 60_000)
    }
    const onVis = () => {
      arm()
      if (document.visibilityState === "visible") load()
    }
    arm()
    document.addEventListener("visibilitychange", onVis)
    return () => {
      if (id) clearInterval(id)
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [load, refreshKey])

  /** The button on a room's tile: one housekeeping step in place, or the
   *  same sheet the room itself would open. */
  async function act(r: BoardRoom, action: RoomAction) {
    if (action === "check_out" && r.stay) return setCheckingOut(r.stay.reservation)
    if (action === "check_in" && r.arrival) return setCheckingIn(r.arrival.reservation)
    const status = STATUS_OF[action]
    if (!status) return setParam("room", r.name)
    setSaving(r.name)
    try {
      await setHousekeepingStatus(r.name, status)
      setError(null)
      pushDone(t("{room} is now {status}", { room: numberLabel(r.room_number, t), status: t(status) }))
      load()
    } catch (e) {
      setError(serverError(e))
    } finally {
      setSaving(null)
    }
  }

  const setParam = (k: string, v: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (v === null) n.delete(k)
        else n.set(k, v)
        return n
      },
      { replace: k !== "room" },
    )

  const rooms = board?.rooms ?? []
  const inspect = !!board?.requires_inspection
  const today = board?.date ?? ""
  const floorOf = (r: BoardRoom) => (r.floor || "").trim() || NO_FLOOR
  const floors = useMemo(() => {
    const names = Array.from(new Set(rooms.map(floorOf)))
    return [
      ...sortFloors(names.filter((n) => n !== NO_FLOOR), board?.floors),
      ...names.filter((n) => n === NO_FLOOR),
    ]
  }, [rooms, board?.floors])
  const shown = rooms.filter(
    (r) =>
      (floor === "all" || floorOf(r) === floor) &&
      (type === "all" || r.room_type === type) &&
      matches(r, status, inspect, today) &&
      (!q.trim() ||
        r.room_number.toLowerCase().includes(q.trim().toLowerCase()) ||
        (r.stay?.guest_name ?? "").toLowerCase().includes(q.trim().toLowerCase()) ||
        (r.arrival?.guest_name ?? "").toLowerCase().includes(q.trim().toLowerCase())),
  )
  const clearFilters = () => {
    setQ("")
    setFloor("all")
    setType("all")
    setStatus("all")
  }
  const count = (f: StatusFilter) => rooms.filter((r) => matches(r, f, inspect, today)).length
  const chips: { id: StatusFilter; label: string }[] = [
    { id: "all", label: t("All rooms") },
    { id: "vacant_ready", label: t("Ready to sell") },
    { id: "dirty", label: t("Dirty") },
    { id: "occupied", label: t("Occupied") },
    { id: "arriving", label: t("Arriving today") },
    { id: "departing", label: t("Departing today") },
    { id: "out", label: t("Out of service") },
    { id: "task", label: t("Open task") },
  ]
  const floorLabel = (f: string) =>
    f === NO_FLOOR ? t("No floor set") : /floor/i.test(f) ? f : t("Floor {f}", { f })
  const counts = [
    { id: "clean", label: t("ready"), icon: CircleCheck, cls: "text-emerald-700" },
    { id: "dirty", label: t("dirty"), icon: CircleAlert, cls: "text-rose-700" },
    { id: "problem", label: t("problem"), icon: CircleX, cls: "text-rose-700" },
  ] as const
  const nFilters = [q.trim(), type !== "all", status !== "all"].filter(Boolean).length
  const tile = (r: BoardRoom) => (
    <RoomTile
      key={r.name}
      r={r}
      today={today}
      can={board!.can}
      inspect={inspect}
      busy={saving === r.name}
      onOpen={() => setParam("room", r.name)}
      onAct={(a) => void act(r, a)}
    />
  )
  const dialogOpen = !!(checkingOut || checkingIn || moving)

  return (
    <div className="min-w-0">
      <PageTitle>
        {t("Room board")}
        {board && (
          <span className="ms-2 text-sm font-normal text-zinc-500">{t("{n} rooms", { n: rooms.length })}</span>
        )}
      </PageTitle>
      <PageActions>
        <Button variant="ghost" className="size-9 px-0 max-lg:size-11" onClick={load} aria-label={t("Refresh")} title={t("Refresh")}>
          <RefreshCw className="size-4" />
        </Button>
        <Button variant="outline" className="h-9 gap-1.5 max-lg:h-11" aria-pressed={view === "insights"}
          onClick={() => setParam("view", view === "insights" ? null : "insights")}>
          <ChartNoAxesColumn className="size-4" aria-hidden />
          {t("Insights")}
        </Button>
        {/* the tasks list hands ticked rooms to a cleaner */}
        {board?.can.supervise && (
          <Link
            to="/housekeeping"
            className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700 sm:inline-flex"
          >
            <Brush className="size-4" aria-hidden />
            {t("Assign cleaning")}
          </Link>
        )}
      </PageActions>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <div role="tablist" className="flex max-w-full overflow-x-auto rounded-lg bg-zinc-100 p-0.5">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={view === id}
              onClick={() => setParam("view", id === "board" ? null : id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium max-lg:h-10",
                view === id ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900",
              )}
            >
              <Icon className="size-4 max-sm:hidden" aria-hidden />
              {translate(label)}
            </button>
          ))}
        </div>
        {view !== "insights" && (
          <>
            <select value={floor} onChange={(e) => setFloor(e.target.value)} aria-label={t("Floor")}
              className={cn(controlCls, "px-3")}>
              <option value="all">{t("All floors")}</option>
              {floors.map((f) => (
                <option key={f} value={f}>
                  {floorLabel(f)}
                </option>
              ))}
            </select>
            <Button variant="outline" className="h-9 gap-1.5 max-lg:h-11" aria-expanded={filtering}
              onClick={() => setFiltering((v) => !v)}>
              <Plus className="size-4" aria-hidden />
              {t("Filter")}
              {nFilters > 0 && (
                <span className="rounded-full bg-brand-50 px-1.5 text-xs tabular-nums text-brand-700">{nFilters}</span>
              )}
            </Button>
          </>
        )}
        <div className="-me-1 ms-auto flex flex-wrap items-center">
          {board && view !== "insights" && counts.map(({ id, label, icon: Icon, cls }) => (
            <button key={id} type="button" aria-pressed={status === id}
              onClick={() => setStatus(status === id ? "all" : id)}
              className={cn("inline-flex h-8 items-center gap-1 rounded-md px-1 text-sm hover:bg-zinc-100 max-lg:h-11",
                status === id && "bg-zinc-100 font-medium")}>
              <Icon className={cn("size-4", cls)} aria-hidden />
              <span className="tabular-nums">{count(id)}</span> {label}
            </button>
          ))}
        </div>
      </div>

      {error && <LoadFailedBanner error={error} onRetry={load} />}

      {view === "insights" ? (
        <RoomInsights onOpenRoom={(r) => setParam("room", r)} />
      ) : (
        <>
          {filtering && (
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <label className="relative block w-full min-w-0 sm:w-56">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("Room number or guest")}
                aria-label={t("Room number or guest")}
                className={cn(controlCls, "w-full ps-9 pe-3")}
              />
            </label>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t("Room type")}
              className={cn(controlCls, "px-3")}>
              <option value="all">{t("All room types")}</option>
              {(board?.room_types ?? []).map((rt) => (
                <option key={rt.name} value={rt.name}>
                  {rt.room_type_name}
                </option>
              ))}
            </select>
            {chips.map((c) => (
              <button
                key={c.id}
                onClick={() => setStatus(c.id)}
                aria-pressed={status === c.id}
                className={cn(
                  "h-8 rounded-full border px-3 text-sm font-medium max-lg:h-10",
                  status === c.id
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400",
                )}
              >
                {translate(c.label)}
                <span className="ms-1.5 tabular-nums opacity-75">{count(c.id)}</span>
              </button>
            ))}
          </div>
          )}

          {!board ? (
            !error && (
              <div aria-busy="true" aria-label={t("Loading…")}
                className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 max-sm:grid-cols-2 max-sm:gap-2">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className="h-32 animate-pulse rounded-xl bg-zinc-100" />
                ))}
              </div>
            )
          ) : rooms.length === 0 ? (
            <NoRooms />
          ) : shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
              {t("No room matches these filters.")}{" "}
              <button type="button" onClick={clearFilters} className="font-medium text-brand-700 hover:underline">
                {t("Clear filters")}
              </button>
            </p>
          ) : view === "list" ? (
            <RoomList rooms={shown} today={today} can={board.can} inspect={inspect} saving={saving}
              floorLabel={(r) => floorLabel(floorOf(r))}
              onOpen={(r) => setParam("room", r.name)} onAct={(r, a) => void act(r, a)} />
          ) : (
            <div className="space-y-5">
              {(view === "cleaner"
                ? byCleaner(shown).map((g) => ({
                    id: `c:${g.cleaner}`,
                    label: g.cleaner === null ? t("No open task") : g.cleaner || t("Not assigned"),
                    rooms: g.rooms,
                  }))
                : floors.map((f) => ({ id: f, label: floorLabel(f), rooms: shown.filter((r) => floorOf(r) === f) }))
              ).filter((g) => g.rooms.length > 0).map((g) => (
                <section key={g.id} className="min-w-0">
                  <h2 className="mb-2 text-sm font-semibold text-zinc-600">
                    {g.label}
                    {view === "cleaner" && (
                      <span className="ms-2 font-normal text-zinc-500">
                        {tn(g.rooms.length, "{n} room", "{n} rooms")}
                      </span>
                    )}
                  </h2>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 max-sm:grid-cols-2 max-sm:gap-2">
                    {g.rooms.map(tile)}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {open && !dialogOpen && (
        <RoomDrawer
          room={open}
          reloadKey={drawerKey}
          onClose={() => setParam("room", null)}
          onChanged={load}
          onCheckOut={setCheckingOut}
          onCheckIn={setCheckingIn}
          onMove={(res, number) => setMoving({ res, number })}
        />
      )}
      {checkingOut && (
        <CheckOutDialog
          reservation={checkingOut}
          onClose={() => setCheckingOut(null)}
          onDone={() => {
            setCheckingOut(null)
            setDrawerKey((k) => k + 1)
            load()
          }}
          onOpenReservation={(name) => setCheckingOut(name)}
        />
      )}
      {checkingIn && (
        <CheckInDialog
          reservation={checkingIn}
          onClose={() => setCheckingIn(null)}
          onDone={() => {
            setCheckingIn(null)
            setDrawerKey((k) => k + 1)
            load()
          }}
        />
      )}
      {moving && (
        <RoomChangeDialog
          reservation={moving.res}
          currentRoomNumber={moving.number}
          onClose={() => setMoving(null)}
          onMoved={() => {
            setMoving(null)
            setDrawerKey((k) => k + 1)
            load()
          }}
        />
      )}
    </div>
  )
}

/** Who a room is about, then when: the guest in it, the hold on it or who
 *  comes next. */
function useRoomWords() {
  const { t } = useT()
  const day = (d: string) =>
    new Date(d + "T00:00:00").toLocaleDateString(uiDateLocale(moneyLocale()), { day: "numeric", month: "short" })
  return (r: BoardRoom, today: string): [string | null, string | null] => {
    if (r.stay) {
      const out = r.stay.check_out_date
      return [r.stay.guest_name,
        out === today ? t("Leaves today")
          : out < today ? t("Should have left {date}", { date: day(out) })
            : t("Leaves {date}", { date: day(out) })]
    }
    if (r.block) return [r.block.note || t(r.block.reason), t("Back on {date}", { date: day(r.block.to_date) })]
    if (r.arrival) return [r.arrival.guest_name, r.arrival.eta ? t("Expected {time}", { time: r.arrival.eta }) : null]
    return [null, null]
  }
}

/** The room's housekeeping state in words, or that its guest overstayed. */
function RoomBadge({ r, late }: { r: BoardRoom; late: boolean }) {
  const { t } = useT()
  const hk: HkStatus = r.block ? "Out of Order" : r.housekeeping_status
  const Icon = late ? CircleX : HK_ICON[hk]
  return (
    <Badge tone={late ? "rose" : HK_BADGE[hk]} className="shrink-0 gap-1">
      <Icon className="size-3" aria-hidden />
      {late ? t("Overstay") : r.block ? t("Out of service") : t(r.housekeeping_status)}
    </Badge>
  )
}

/** The same rooms as rows, for reading down one column. */
function RoomList({ rooms, today, can, inspect, saving, floorLabel, onOpen, onAct }: {
  rooms: BoardRoom[]
  today: string
  can: RoomPermissions
  inspect: boolean
  saving: string | null
  floorLabel: (r: BoardRoom) => string
  onOpen: (r: BoardRoom) => void
  onAct: (r: BoardRoom, a: RoomAction) => void
}) {
  const { t } = useT()
  const words = useRoomWords()
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200">
      <table className="w-full min-w-[44rem] text-sm">
        <thead className="bg-zinc-50 text-start text-xs text-zinc-500">
          <tr>
            {["Room", "Status", "Guest", "Cleaner"].map((h) => (
              <th key={h} scope="col" className="px-3 py-2 text-start font-medium">{translate(h)}</th>
            ))}
            <th className="px-3 py-2"><span className="sr-only">{t("Action")}</span></th>
          </tr>
        </thead>
        <tbody>
          {rooms.map((r) => {
            const [who, when] = words(r, today)
            const late = overstayed(r, today)
            const action = roomAction(r, can, inspect, today)
            return (
              <tr key={r.name} className="border-t border-zinc-200 hover:bg-zinc-50">
                <td className="px-3 py-2">
                  <button type="button" onClick={() => onOpen(r)} aria-label={t("Room {n}", { n: r.room_number })}
                    className="font-semibold tabular-nums text-zinc-900 hover:underline">
                    {r.room_number}
                  </button>
                  <div className="text-xs text-zinc-500">{r.room_type_name} · {floorLabel(r)}</div>
                </td>
                <td className="px-3 py-2">
                  <RoomBadge r={r} late={late} />
                  <div className="mt-0.5 text-xs text-zinc-600">{translate(BOARD_LABEL[boardStatus(r, inspect)])}</div>
                </td>
                <td className="px-3 py-2">
                  <div>{who}</div>
                  <div className={cn("text-xs", late ? "font-medium text-rose-700" : "text-zinc-500")}>{when}</div>
                </td>
                <td className="px-3 py-2">
                  {r.task && (
                    <>
                      <div>{r.task.assignee ?? t("Not assigned")}</div>
                      <div className="text-xs text-zinc-500">{t(r.task.status)}</div>
                    </>
                  )}
                </td>
                <td className="px-3 py-2 text-end">
                  <Button variant="outline" className="h-8 max-lg:h-11" disabled={saving === r.name}
                    aria-label={`${t(ACTION_LABEL[action])} · ${t("Room {n}", { n: r.room_number })}`}
                    onClick={() => onAct(r, action)}>
                    {saving === r.name ? t("Saving…") : t(ACTION_LABEL[action])}
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function RoomTile({ r, today, can, inspect, busy, onOpen, onAct }: {
  r: BoardRoom
  today: string
  can: RoomPermissions
  inspect: boolean
  busy: boolean
  onOpen: () => void
  onAct: (a: RoomAction) => void
}) {
  const { t } = useT()
  const st = boardStatus(r, inspect)
  const action = roomAction(r, can, inspect, today)
  const hk: HkStatus = r.block ? "Out of Order" : r.housekeeping_status
  const late = overstayed(r, today)
  const [who, when] = useRoomWords()(r, today)
  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200/70 bg-linear-165 from-white from-30% p-3.5 pt-4 shadow-sm transition-shadow hover:shadow-md",
        "before:absolute before:inset-x-0 before:top-0 before:h-[3px]",
        late ? "before:bg-rose-500 to-rose-50" : cn(HK_BAR[hk], HK_WASH[hk]),
      )}
    >
      {/* the whole tile opens the room; its button sits on top */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("Room {n}", { n: r.room_number })}
        className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      />
      <div className="flex items-start justify-between gap-1">
        <span className="text-[22px] font-semibold leading-6 tabular-nums text-zinc-900">{r.room_number}</span>
        <RoomBadge r={r} late={late} />
      </div>
      <div className="truncate text-xs text-zinc-500">{r.room_type_name}</div>
      <div className="mt-2 flex items-center gap-1.5 text-sm font-medium text-zinc-900">
        {r.stay && <UserRound className="size-3.5 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden />}
        {translate(BOARD_LABEL[st])}
      </div>
      <div className="min-h-9 text-xs text-zinc-600">
        {who && <div className="truncate">{who}</div>}
        {when && (
          <div className={cn("truncate", late && "font-medium text-rose-700")}>{when}</div>
        )}
      </div>
      <div className="mt-1 flex min-h-4 items-center gap-1.5 text-xs text-zinc-600">
        {r.task ? (
          <>
            <SprayCan className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {r.task.assignee ?? t("Not assigned")} · {t(r.task.status)}
            </span>
          </>
        ) : r.stay && r.arrival ? (
          <>
            <LogIn className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{t("Next: {name}", { name: r.arrival.guest_name })}</span>
          </>
        ) : null}
      </div>
      <div className="mt-2.5 border-t border-zinc-200/70 pt-2.5">
        <Button
          variant="outline"
          className="relative h-8 w-full justify-center max-lg:h-11"
          disabled={busy}
          aria-label={`${t(ACTION_LABEL[action])} · ${t("Room {n}", { n: r.room_number })}`}
          onClick={() => onAct(action)}
        >
          {busy ? t("Saving…") : t(ACTION_LABEL[action])}
        </Button>
      </div>
    </div>
  )
}
