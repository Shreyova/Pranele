#!/usr/bin/env node
/** The room board's rules (src/lib/roomBoard.ts): a room's state and the
 *  one action its tile offers. */
import assert from "node:assert/strict"
import fs from "node:fs"
import ts from "typescript"

const filename = new URL("../src/lib/roomBoard.ts", import.meta.url)
const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const mod = {}
new Function("exports", code)(mod)
const { boardStatus, roomAction, roomCount, byCleaner } = mod

const room = (hk, o = {}) => ({
  housekeeping_status: hk, occupancy_status: o.stay ? "Occupied" : "Vacant",
  stay: null, arrival: null, block: null, task: null, ...o,
})
const stay = (departing_today) => ({ stay: { reservation: "R1", departing_today } })
const arrival = { arrival: { reservation: "R2" } }
const block = { block: { name: "B1" } }
const manager = { supervise: true, block: true, desk: true, money: true }
const desk = { ...manager, supervise: false }
const cleaner = { supervise: true, block: false, desk: false, money: false }
const viewer = { supervise: false, block: false, desk: false, money: false }

assert.equal(boardStatus(room("Dirty", stay(false))), "occupied")
assert.equal(boardStatus(room("Clean", { ...block, ...arrival })), "maintenance")
assert.equal(boardStatus(room("Dirty", arrival)), "arrival")
assert.equal(boardStatus(room("Clean")), "vacant")
assert.equal(boardStatus(room("Clean"), true), "inspection")

assert.equal(roomAction(room("Clean", stay(true)), manager), "check_out")
assert.equal(roomAction(room("Dirty", stay(true)), manager), "check_out", "the guest first, then the clean")
assert.equal(roomAction(room("Dirty", stay(true)), cleaner), "mark_clean", "housekeeping never checks out")
assert.equal(roomAction(room("Clean", stay(false)), manager), "open")
assert.equal(roomAction(room("Dirty"), manager), "mark_clean")

// a guest who should have left yesterday
const late = { stay: { reservation: "R3", departing_today: true, check_out_date: "2026-01-09" } }
assert.equal(roomAction(room("Dirty", late), manager, false, "2026-01-10"), "resolve")
assert.equal(roomAction(room("Dirty", late), cleaner, false, "2026-01-10"), "mark_clean")
assert.equal(roomAction(room("Clean", late), manager, false, "2026-01-09"), "check_out", "leaving today is no overstay")

// the counts: an overstay is the problem, a room out of service is none of them
const counts = [room("Clean"), room("Inspected"), room("Dirty"), room("Dirty", late), room("Clean", block), room("Out of Order")]
  .map((r) => roomCount(r, "2026-01-10"))
assert.deepEqual(counts, ["ready", "ready", "dirty", "problem", null, null])

// by cleaner: names in order, then a task with nobody on it, then nothing to do
const work = (assignee) => ({ task: { assignee } })
assert.deepEqual(
  byCleaner([room("Clean"), room("Dirty", work(null)), room("Dirty", work("Meena")), room("Dirty", work("Asha")), room("Clean", work("Meena"))])
    .map((g) => [g.cleaner, g.rooms.length]),
  [["Asha", 1], ["Meena", 2], ["", 1], [null, 1]])
assert.equal(roomAction(room("Dirty", arrival), manager), "mark_clean", "no check-in into a dirty room")
assert.equal(roomAction(room("Clean", arrival), desk), "check_in")
assert.equal(roomAction(room("Clean", arrival), manager, true), "mark_ready", "inspected first where the hotel asks for it")
assert.equal(roomAction(room("Ready", arrival), manager, true), "check_in")
assert.equal(roomAction(room("Clean"), manager), "mark_inspected")
assert.equal(roomAction(room("Inspected"), manager), "open")
assert.equal(roomAction(room("Out of Order"), manager), "open")
assert.equal(roomAction(room("Dirty", block), manager), "open")

// nobody is offered what their role cannot do
for (const r of [room("Dirty"), room("Clean"), room("Clean", arrival), room("Dirty", stay(true)), room("Clean", block)])
  for (const inspect of [false, true]) assert.equal(roomAction(r, viewer, inspect), "open")

console.log("room-board: ok")
