// ?plan=bays: bifold doors of every kind along the front, and little houses with bay windows of every
// kind behind them, to check how each one looks and that none of it flickers (test/bays.test.ts and
// test/flicker.test.ts build it too).
import { addBay } from "../src/auto/bays";
import { suggestRoofs, type RoofChoice } from "../src/auto/roof";
import type { BayKind, Floor, Opening, Plan, Room } from "../src/model/plan";
import { normalizePlan } from "../src/model/plan";

const HIGH = 2.6, WIDE = 6, DEEP = 4;

/** Bifold doors: what they are, whether they stand open, and how they fold. */
export const FOLD_VARIANTS: [string, boolean, Partial<Opening> & { width: number }][] = [
  ["Three leaves", false, { width: 2.4, swing: "out" }],
  ["Folded outside", true, { width: 3.4, swing: "out", finish: "aluminium", color: "#3a3d42" }],
  ["Folded inside", true, { width: 4.2, swing: "in", hinge: "right", finish: "oak" }],
  ["Six leaves with bars", true, { width: 4.8, swing: "out", hinge: "right", leaves: 6, bars: true }],
];

/** Houses with a bay: its shape and size, how many storeys the house and the bay have, and the roof. */
export const BAY_VARIANTS: [string, { kind: BayKind; w: number; d: number }, number, number, RoofChoice][] = [
  ["Angled, two storeys", { kind: "canted", w: 2.6, d: 0.7 }, 2, 2, { kind: "detached", shape: "hip" }],
  ["Curved, downstairs", { kind: "bow", w: 3, d: 0.7 }, 2, 1, { kind: "detached", shape: "gable" }],
  ["Square, two storeys", { kind: "square", w: 2.4, d: 0.8 }, 2, 2, { kind: "detached", shape: "gable" }],
  ["Angled, one storey", { kind: "canted", w: 2.4, d: 0.6 }, 1, 1, { kind: "detached", shape: "hip" }],
];

export function baysPlan(): Plan {
  const rooms: Room[] = FOLD_VARIANTS.map(([name], i) => ({
    id: `f_${i}`, name, area_id: null, floor: "oak",
    points: [[i * WIDE, 0], [(i + 1) * WIDE, 0], [(i + 1) * WIDE, DEEP], [i * WIDE, DEEP]],
  }));
  const openings = FOLD_VARIANTS.map(([, open, o], i): Opening => ({
    id: `d_${i}`, room_id: `f_${i}`, edge: 2, offset: WIDE / 2, height: 2.1, sill: 0, kind: "door", style: "bifold",
    entity: `binary_sensor.fold_${i}_${open ? "open" : "closed"}`, ...o,
  }));
  const floors: Floor[] = [0, 1].map((n) => ({ id: "gf"[n], name: ["Ground floor", "First floor"][n], elevation: n * HIGH, height: HIGH, rooms: n ? [] : rooms, openings: n ? [] : openings, furniture: [], devices: [], walls: [], roofs: [] }));
  const settings = { wall_exterior: 0.3, wall_interior: 0.12, north: 0, theme: "day" as const, exterior_finish: "brick" as const };
  BAY_VARIANTS.forEach(([name, bay, storeys, bays, roof], i) => {
    const x = i * 7, z = -12;
    const house = normalizePlan({
      version: 1, settings,
      floors: Array.from({ length: storeys }, (_, n) => ({
        ...floors[n], openings: [], roofs: [],
        rooms: [{ id: `b_${i}_${n}`, name, area_id: null, floor: "oak", points: [[x, z], [x + 5, z], [x + 5, z + 6], [x, z + 6]] }],
      })),
    });
    for (let n = 0; n < bays; n++) addBay(house, n, `b_${i}_${n}`, 2, 2.5, bay);
    for (const r of suggestRoofs(house, roof).roofs) floors[r.floor].roofs!.push(r.roof);
    house.floors.forEach((f, n) => {
      floors[n].rooms.push(...f.rooms);
      floors[n].openings.push(...f.openings);
    });
  });
  return normalizePlan({ version: 1, name: "Bays", settings, floors });
}
