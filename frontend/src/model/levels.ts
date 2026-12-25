// Rooms a few steps up or down from their storey, and storeys that start part way up another (a
// split-level house). A room's level moves its floor and everything standing on it; its ceiling
// stays where it is. A wall between two levels reaches down to the lower floor, and a door or
// opening between them sits on the higher one, with steps down into the lower room.
import type { Floor, Room, Vec2 } from "./plan";
import { labelPoint, norm, pointInPolygon, sub } from "./geom";

/** Rooms nearer their storey's level than this get no steps (m). */
export const STEP_MIN = 0.05;
/** A step's rise and its depth (m). */
export const RISE = 0.18;
export const GOING = 0.28;

/** A room's floor above its storey's (m; 0 when unset). */
export const levelOf = (r: Pick<Room, "level"> | undefined | null): number => r?.level ?? 0;

/** The floor level at a plan point: its room's, or the storey's own (0) outside the rooms. */
export function levelAt(floor: Floor, p: Vec2): number {
  for (const r of floor.rooms) if (pointInPolygon(p, r.points)) return levelOf(r);
  return 0;
}

/** The lowest floor of a storey (0, or a room stepped down). */
export const lowestLevel = (floor: Floor): number => floor.rooms.reduce((m, r) => Math.min(m, levelOf(r)), 0);

/** How many steps make up a difference in level (0 when it is too small for one). */
export function stepCount(delta: number): number {
  const d = Math.abs(delta);
  return d < STEP_MIN ? 0 : Math.max(1, Math.round(d / RISE));
}

/** One step: a block standing on the lower floor. */
export interface StepBlock {
  /** Its corners on the plan: along the opening, then back towards the wall. */
  corners: [Vec2, Vec2, Vec2, Vec2];
  /** Where its two ends start, back towards the wall: the first step's at the wall's face (inside the wall, the opening's own sides). */
  back: [Vec2, Vec2];
  /** Its top above the storey's floor. */
  top: number;
}

/**
 * Steps from an opening between two levels down into the lower room, as wide as the opening: the
 * first one under the doorway's lower half and a step's depth out, level with the higher floor,
 * then one rise lower each. `a` and `b` are the opening's ends on the wall's middle line, `out`
 * points into the lower room and `half` is half the wall's thickness.
 */
export function openingSteps(a: Vec2, b: Vec2, out: Vec2, half: number, high: number, low: number): StepBlock[] {
  const n = stepCount(high - low);
  const rise = (high - low) / Math.max(1, n);
  const blocks: StepBlock[] = [];
  const at = (p: Vec2, d: number): Vec2 => [p[0] + out[0] * d, p[1] + out[1] * d];
  for (let k = 0; k < n; k++) {
    const d0 = k ? half + k * GOING : 0, d1 = half + (k + 1) * GOING;
    const e = Math.max(d0, half);
    blocks.push({ corners: [at(a, d1), at(b, d1), at(b, d0), at(a, d0)], back: [at(a, e), at(b, e)], top: high - k * rise });
  }
  return blocks;
}

/** Which way is along an opening, from `a` to `b`. */
export const along = (a: Vec2, b: Vec2): Vec2 => norm(sub(b, a));

/** Points well inside a room: where its label goes, and halfway from there to each corner. */
function inner(points: Vec2[]): Vec2[] {
  const c = labelPoint(points);
  return [c, ...points.map((p): Vec2 => [(p[0] + c[0]) / 2, (p[1] + c[1]) / 2])].filter((p) => pointInPolygon(p, points));
}

/** Whether two storeys' rooms overlap on the plan (one over the other), not just side by side. */
export function overlaps(a: Pick<Floor, "rooms">, b: Pick<Floor, "rooms">): boolean {
  const over = (x: Pick<Floor, "rooms">, y: Pick<Floor, "rooms">) => x.rooms.some((r) => inner(r.points).some((p) => y.rooms.some((q) => pointInPolygon(p, q.points))));
  return over(a, b) || over(b, a);
}

/** Whether storey `upper` starts part way up storey `lower`: a half storey of a split-level house. */
export const partWayUp = (upper: Floor, lower: Floor): boolean =>
  upper.elevation > lower.elevation + 0.3 && upper.elevation < lower.elevation + lower.height - 0.3;
