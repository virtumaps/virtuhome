// The rooms the card's visual editor offers (Show one room).
import { findCardRoom } from "../live/find-room";
import type { Hass } from "../live/hass";
import { spaces, type Plan } from "../model/plan";

export interface Choice {
  value: string;
  label: string;
}

/**
 * The rooms and garden areas to pick from. Each goes into the card as its Home Assistant area where
 * only it has that area, else as its own id: both stay when the room is renamed. Two of one name say
 * which floor they are on.
 */
export function roomChoices(plan: Plan): Choice[] {
  const all = plan.floors.flatMap((f) => spaces(f).map((s) => ({ s, floor: f.name })));
  const count = (test: (x: (typeof all)[number]) => boolean) => all.filter(test).length;
  return all.map(({ s, floor }) => ({
    value: s.area_id && count((x) => x.s.area_id === s.area_id || x.s.id === s.area_id) === 1 ? s.area_id : s.id,
    label: count((x) => x.s.name === s.name) > 1 ? `${s.name} (${floor})` : s.name,
  }));
}

/** The room a card's YAML names, as the list's value; what is typed when the plan hasn't got it. */
export function chosenRoom(plan: Plan | null, hass: Hass | null, room: unknown, floor: unknown): string {
  const at = plan && room ? findCardRoom(plan, hass, room, floor) : null;
  if (!at) return String(room ?? "");
  return roomChoices(plan!)[plan!.floors.slice(0, at.floor).reduce((n, f) => n + spaces(f).length, 0) + at.room].value;
}
