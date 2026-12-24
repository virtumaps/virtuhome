// ?plan=stairs: a two-storey hall for every way stairs turn, with their stairwells, to check how each
// one looks and that none of it flickers (test/stairs.test.ts builds it too).
import type { Furniture, Plan, Room } from "../src/model/plan";
import { normalizePlan } from "../src/model/plan";

const RISE = 2.6, WIDE = 3.8, DEEP = 4.2, WALL = 0.1;

export const STAIR_VARIANTS: [string, Partial<Furniture> & { type: string; w: number; d: number }][] = [
  ["Quarter landing", { type: "stairs_l", w: 2.25, d: 2.45, balustrade: "spindles", balustrade_material: "oak" }],
  ["Quarter landing, left", { type: "stairs_l", w: 2.6, d: 2, mirror: true, balustrade: "glass", balustrade_side: "both" }],
  ["Half landing", { type: "stairs_u", w: 1.8, d: 2.5, balustrade: "spindles", balustrade_side: "both" }],
  ["Half landing, uneven", { type: "stairs_u", w: 2.3, d: 2.7, flight: 0.9, turn_at: 8, mirror: true, balustrade: "bars" }],
  ["Winders at the foot", { type: "stairs_winder", w: 3.1, d: 1.1, balustrade: "spindles", balustrade_side: "both" }],
  ["Winders half way", { type: "stairs_winder", w: 2, d: 2.2, mirror: true, balustrade: "panel" }],
  ["Winders at the top", { type: "stairs_winder", w: 0.85, d: 3.3, balustrade: "spindles", balustrade_side: "both" }],
  ["Spiral", { type: "stairs_spiral", w: 1.6, d: 1.6 }],
];

export function stairsPlan(): Plan {
  const rooms = (name: (s: string) => string, id: string): Room[] => STAIR_VARIANTS.map(([label], i) => ({
    id: `${id}_${i}`, name: name(label), area_id: null, floor: "oak",
    points: [[i * WIDE, 0], [(i + 1) * WIDE, 0], [(i + 1) * WIDE, DEEP], [i * WIDE, DEEP]],
  }));
  const furniture = STAIR_VARIANTS.map(([, v], i): Furniture => ({
    // in the back corner on the side they turn away from
    id: `s_${i}`, rotation: 0, h: RISE, x: v.mirror ? (i + 1) * WIDE - WALL - v.w / 2 : i * WIDE + WALL + v.w / 2, z: WALL + v.d / 2, ...v,
  }));
  return normalizePlan({
    version: 1, name: "Stairs",
    settings: { wall_exterior: 0.2, wall_interior: 0.1, north: 0, theme: "day", exterior_finish: "render" },
    floors: [
      { id: "g", name: "Ground floor", elevation: 0, height: RISE, rooms: rooms((s) => s, "g"), openings: [], furniture, devices: [], walls: [] },
      { id: "f", name: "First floor", elevation: RISE, height: RISE, rooms: rooms((s) => `Over ${s}`, "f"), openings: [], furniture: [], devices: [], walls: [] },
    ],
  });
}
