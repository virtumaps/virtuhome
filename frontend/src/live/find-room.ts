// Which room a name stands for: in a link (?room=), on a dashboard's room card, in Check my setup.
import { spaces, type Plan, type Space } from "../model/plan";
import type { Hass } from "./hass";
import { slug } from "./presence";

/** Where something is: a room (-1: only its floor is known), or nowhere in the plan (null). */
export type Where = { floor: number; room: number } | null;

/**
 * The room (or floor) a link names: a room's id, its area's id or name, or the room's or floor's
 * name, in any case and with spaces or underscores. Null: none of them.
 */
export function findRoom(plan: Plan, hass: Hass | null, value: string): Where {
  const want = slug(value);
  if (!want) return null;
  const areaName = (id: string | null) => (id ? hass?.areas?.[id]?.name ?? "" : "");
  const tests: ((s: Space) => boolean)[] = [
    (s) => s.id === value || s.area_id === value,
    (s) => slug(s.name) === want || slug(areaName(s.area_id)) === want || slug(s.area_id ?? "") === want,
  ];
  for (const test of tests) {
    for (let fi = 0; fi < plan.floors.length; fi++) {
      const ri = spaces(plan.floors[fi]).findIndex(test);
      if (ri >= 0) return { floor: fi, room: ri };
    }
  }
  const fi = plan.floors.findIndex((f) => f.id === value || slug(f.name) === want);
  return fi >= 0 ? { floor: fi, room: -1 } : null;
}

/** The floor an option names: its id, its name or its number; -1 when it names none. */
export function findFloor(plan: Plan, value: unknown): number {
  if (typeof value === "number") return value >= 0 && value < plan.floors.length ? value : -1;
  const want = String(value ?? "").trim();
  if (!want) return -1;
  const fi = plan.floors.findIndex((f) => f.id === want || f.name.toLowerCase() === want.toLowerCase());
  return fi >= 0 ? fi : /^\d+$/.test(want) && Number(want) < plan.floors.length ? Number(want) : -1;
}

/**
 * The room a room card shows (its `room`, and its `floor` where two rooms share a name): a room or
 * a garden area, never a floor. Null: the plan has none by that name.
 */
export function findCardRoom(plan: Plan, hass: Hass | null, room: unknown, floor?: unknown): Where {
  const value = String(room ?? "").trim();
  const on = findFloor(plan, floor);
  const at = findRoom(on < 0 ? plan : { ...plan, floors: [plan.floors[on]] }, hass, value);
  return at && at.room >= 0 ? { floor: on < 0 ? at.floor : on, room: at.room } : null;
}
