import type { BoardRoom, RoomPermissions } from "./rooms"

/** The guest should have left on an earlier day and is still in the room. */
export const overstayed = (r: Pick<BoardRoom, "stay">, today: string): boolean =>
  !!r.stay && r.stay.check_out_date < today

/** The count a room falls under at the top of the board. Out of service is
 *  none of them: nobody has to act on it today. */
export function roomCount(r: BoardRoom, today: string): "ready" | "dirty" | "problem" | null {
  if (overstayed(r, today)) return "problem"
  if (r.block || r.housekeeping_status === "Out of Order") return null
  return r.housekeeping_status === "Dirty" ? "dirty" : "ready"
}

/** The rooms under each cleaner: names in order, then rooms whose task has
 *  nobody on it (""), then rooms with nothing to do (null). */
export function byCleaner(rooms: BoardRoom[]): { cleaner: string | null; rooms: BoardRoom[] }[] {
  const groups = new Map<string | null, BoardRoom[]>()
  for (const r of rooms) {
    const key = r.task ? r.task.assignee ?? "" : null
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const rank = (k: string | null) => (k === null ? 2 : k === "" ? 1 : 0)
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b) || (a ?? "").localeCompare(b ?? ""))
    .map(([cleaner, list]) => ({ cleaner, rooms: list }))
}

/** One state per room, in this order: a guest in it, out of service,
    held for today's arrival, dirty, awaiting inspection, else vacant and
    sellable. Where every checkout clean is inspected, a Clean room is still
    waiting for the supervisor; Ready (or Inspected, passed before the
    setting was on) is vacant. */
export type BoardStatus = "occupied" | "maintenance" | "arrival" | "dirty" | "inspection" | "vacant"

export function boardStatus(r: BoardRoom, inspect = false): BoardStatus {
  if (r.occupancy_status === "Occupied" || r.stay) return "occupied"
  if (r.block || r.housekeeping_status === "Out of Order") return "maintenance"
  if (r.arrival) return "arrival"
  if (r.housekeeping_status === "Dirty") return "dirty"
  if (inspect && r.housekeeping_status === "Clean") return "inspection"
  return "vacant"
}

/** The one thing to do next in a room, on its tile. Anything else, and
 *  whatever this user may not do, is a tap away in the room itself. */
export type RoomAction = "check_out" | "check_in" | "mark_clean" | "mark_ready" | "mark_inspected" | "resolve" | "open"

export function roomAction(r: BoardRoom, can: RoomPermissions, inspect = false, today = ""): RoomAction {
  const st = boardStatus(r, inspect)
  if (st === "maintenance") return "open"
  if (overstayed(r, today) && can.desk) return "resolve"
  if (st === "occupied" && r.stay?.departing_today && can.desk) return "check_out"
  if (r.housekeeping_status === "Dirty") return can.supervise ? "mark_clean" : "open"
  if (st === "occupied") return "open"
  if (r.housekeeping_status === "Clean" && inspect) return can.supervise ? "mark_ready" : "open"
  if (r.arrival) return can.desk ? "check_in" : "open"
  return r.housekeeping_status === "Clean" && can.supervise ? "mark_inspected" : "open"
}
