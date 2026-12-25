// ?plan=bays: bifold doors of every kind along the front, and bay windows, to check how each one looks
// and that none of it flickers (test/bays.test.ts builds it too).
import type { Opening, Plan, Room } from "../src/model/plan";
import { normalizePlan } from "../src/model/plan";

const HIGH = 2.6, WIDE = 6, DEEP = 4;

/** Bifold doors: what they are, their sensor's state in the harness, and how they fold. */
export const FOLD_VARIANTS: [string, boolean, Partial<Opening> & { width: number }][] = [
  ["Three leaves", false, { width: 2.4, swing: "out" }],
  ["Folded outside", true, { width: 3.4, swing: "out", finish: "aluminium", color: "#3a3d42" }],
  ["Folded inside", true, { width: 4.2, swing: "in", hinge: "right", finish: "oak" }],
  ["Six leaves with bars", true, { width: 4.8, swing: "out", hinge: "right", leaves: 6, bars: true }],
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
  return normalizePlan({
    version: 1, name: "Bays",
    settings: { wall_exterior: 0.3, wall_interior: 0.12, north: 0, theme: "day", exterior_finish: "brick" },
    floors: [{ id: "g", name: "Ground floor", elevation: 0, height: HIGH, rooms, openings, furniture: [], devices: [], walls: [] }],
  });
}
