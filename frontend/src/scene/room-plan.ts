// The plan of one room, for a dashboard's room card: a storey with only that room on it, its walls,
// doors and windows as they are in the house, and what stands in it. Everything that draws a plan or
// reads its devices then works on the room as it does on a house, and has only the room to do.
import { closeCorners, layoutWalls, OUTSIDE, type WallSegment } from "../model/walls";
import { dot, norm, pointInPolygon, segmentDistance, sub } from "../model/geom";
import { levelOf } from "../model/levels";
import type { Floor, Opening, OutdoorArea, Plan, Room, Vec2 } from "../model/plan";
import { openEdges } from "./areas";

/** What hangs on a room's wall may be drawn a little outside its outline (m). */
const ON_WALL = 0.3;

/** How far p is from an outline (0 inside it). */
function away(p: Vec2, points: Vec2[]): number {
  if (pointInPolygon(p, points)) return 0;
  return points.reduce((d, a, i) => Math.min(d, segmentDistance(p, a, points[(i + 1) % points.length]).d), Infinity);
}

/** A door or window put on the room's own edge: the room next door has it in the plan, and isn't there. */
function ownOpening(o: Opening, room: Room, centre: Vec2): Opening {
  if (o.room_id === room.id) return o;
  let edge = 0;
  let best = Infinity;
  room.points.forEach((a, i) => {
    const d = segmentDistance(centre, a, room.points[(i + 1) % room.points.length]).d;
    if (d < best) {
      best = d;
      edge = i;
    }
  });
  const a = room.points[edge];
  const dir = norm(sub(room.points[(edge + 1) % room.points.length], a));
  return { ...o, room_id: room.id, edge, offset: Math.max(0, dot(sub(centre, a), dir)) };
}

/** The room's own walls out of its storey's: nothing beyond them, so each counts as an outside wall. */
function ownWalls(floor: Floor, ri: number, plan: Plan): WallSegment[] {
  const room = floor.rooms[ri];
  const own = levelOf(room);
  const all = layoutWalls(floor, plan.settings).walls;
  // free-standing walls come last
  const free = all.length - floor.walls.length;
  const walls: WallSegment[] = [];
  all.forEach((w, i) => {
    if (w.roomA !== ri && w.roomB !== ri) return;
    const side = (r: number) => (r === ri ? 0 : OUTSIDE);
    // steps down into this room stay; steps out of it lead nowhere
    const level = (r: number, l: number) => (r === ri ? own : r === OUTSIDE ? l : Math.max(own, l));
    const stands = i >= free;
    walls.push({
      ...w,
      roomA: side(w.roomA), roomB: side(w.roomB), levelA: level(w.roomA, w.levelA), levelB: level(w.roomB, w.levelB),
      exterior: !stands,
      inner: !stands && w.roomA !== OUTSIDE && w.roomB !== OUTSIDE,
      openings: w.openings.map((po) => ({ ...po, opening: ownOpening(po.opening, room, po.centre) })),
    });
  });
  // the walls that met them next door are gone: the corners close without them
  closeCorners(walls);
  return walls;
}

/** An indoor room's storey: the room, its walls, and what is in it or on its walls. */
function indoors(plan: Plan, floor: Floor, ri: number): Partial<Floor> {
  const room = floor.rooms[ri];
  const inRoom = (p: Vec2): boolean => {
    const at = floor.rooms.findIndex((r) => pointInPolygon(p, r.points));
    if (at >= 0) return at === ri;
    // on a wall's middle line or face, in no room: with the nearest one
    const d = away(p, room.points);
    return d < ON_WALL && !(floor.outdoor ?? []).some((o) => pointInPolygon(p, o.points)) && floor.rooms.every((r, i) => i === ri || away(p, r.points) >= d);
  };
  const cut = ownWalls(floor, ri, plan);
  return {
    rooms: [room],
    openings: cut.flatMap((w) => w.openings.map((po) => po.opening)),
    furniture: floor.furniture.filter((x) => inRoom([x.x, x.z])),
    devices: floor.devices.filter((d) => inRoom([d.x, d.z])),
    outdoor: [], fences: [], cut,
  };
}

/** A garden area as a room: the area, those lying on it (a patio on the lawn), its fences and what stands there. */
function outdoors(plan: Plan, floor: Floor, k: number): Partial<Floor> {
  const all = floor.outdoor ?? [];
  const area = all[k];
  const lies = (o: OutdoorArea) => o !== area && o.points.every((p) => away(p, area.points) < 0.05);
  // the sides along the house stay shut: no railing where the doors are
  const alone = (o: OutdoorArea): OutdoorArea => ({ ...o, open: openEdges(floor, o, plan.settings.wall_exterior) });
  const inside = (p: Vec2) => pointInPolygon(p, area.points) && !floor.rooms.some((r) => pointInPolygon(p, r.points));
  return {
    rooms: [], openings: [], cut: [],
    outdoor: [area, ...all.filter(lies)].map(alone),
    fences: (floor.fences ?? []).filter((f) => f.points.every((p) => away(p, area.points) < 0.5)),
    furniture: floor.furniture.filter((x) => inside([x.x, x.z])),
    devices: floor.devices.filter((d) => inside([d.x, d.z])),
  };
}

/**
 * The plan with one room (or garden area) of it, at `at.floor`, numbered as in spaces(). It stands on
 * the ground whatever its storey. Links, settings and ids stay, so states find their way as in the
 * whole plan; `plan` isn't changed. Nothing here is ever saved.
 */
export function roomPlan(plan: Plan, at: { floor: number; room: number }): Plan {
  const floor = plan.floors[at.floor];
  const k = at.room - floor.rooms.length;
  const own = k < 0 ? indoors(plan, floor, at.room) : outdoors(plan, floor, k);
  const d = plan.settings.decorations;
  return {
    ...plan,
    // plain walls all round: most of them stand between two rooms in the house
    settings: { ...plan.settings, exterior_finish: "render", exterior_color: null, ...(d ? { decorations: { ...d, halloween: "off" } } : {}) },
    floors: [{
      ...floor, elevation: 0, exterior_finish: null, exterior_color: null, background: null, roofs: [], walls: [], ...own,
      // a robot is drawn at its dock: its way through the house would leave the room
      devices: own.devices!.map((x) => (x.robot ? { ...x, robot: null } : x)),
    }],
  };
}
