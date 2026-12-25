// Bay windows. A bay is not stored: it is corners of its room's outline, found again by their shape, so a
// wall it stands on can be dragged and the bay goes along, and one pulled out of shape is just a room with
// corners. Its windows are ordinary windows, one on each face wide enough, and its roof a roof of its own.
import { cross, dist, dot, norm, outwardNormal, pointInPolygon, sub } from "../model/geom";
import { BAY_KINDS, newId, type BayKind, type Floor, type Opening, type Plan, type Roof, type Room, type Vec2 } from "../model/plan";
import { bayCorners } from "../scene/roofs";

export interface Bay {
  kind: BayKind;
  /** Along the wall between its feet, and how far its front stands out (along the middle of the walls). */
  w: number;
  d: number;
  /** The room's edge that is its first face, and how many faces it has. */
  edge: number;
  faces: number;
  /** The middle between its feet, along the wall, and out of the room. */
  mid: Vec2;
  dir: Vec2;
  out: Vec2;
}

/** The sizes a bay can have (m). */
export const BAY_SIZE = { w: [1.2, 4.5], d: [0.3, 1.5] } as const;
/** Wall left between a bay and the room's corner. */
const NIB = 0.2;

const round = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const at = (b: Pick<Bay, "mid" | "dir" | "out">, u: number, v: number): Vec2 => [b.mid[0] + b.dir[0] * u + b.out[0] * v, b.mid[1] + b.dir[1] * u + b.out[1] * v];

/** A depth a bay of this kind and width can have: a curve stands out enough to turn at each corner. */
const depthFor = (kind: BayKind, w: number, d: number) => clamp(d, Math.max(BAY_SIZE.d[0], kind === "bow" ? 0.15 * w : 0), Math.min(BAY_SIZE.d[1], w));

/** The bays in a room's outline. */
export function findBays(pts: Vec2[]): Bay[] {
  const n = pts.length;
  const p = (i: number) => pts[((i % n) + n) % n];
  const out: Bay[] = [];
  for (let i = 0; i < n; i++) {
    for (const faces of [3, 5]) {
      if (n < faces + 3) continue;
      const a = p(i), b = p(i + faces), w = dist(a, b);
      if (w < BAY_SIZE.w[0] - 0.05 || w > BAY_SIZE.w[1] + 0.05) continue;
      // the wall carries on in line on both sides
      const dir = norm(sub(b, a));
      const before = norm(sub(a, p(i - 1))), after = norm(sub(p(i + faces + 1), b));
      if (dot(before, dir) < 0.9999 || dot(after, dir) < 0.9999) continue;
      const normal = outwardNormal(pts, ((i - 1) % n + n) % n);
      const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const local = Array.from({ length: faces + 1 }, (_, k): Vec2 => [dot(sub(p(i + k), mid), dir), dot(sub(p(i + k), mid), normal)]);
      const d = Math.max(...local.map((q) => q[1]));
      if (d < BAY_SIZE.d[0] - 0.05 || d > BAY_SIZE.d[1] + 0.05) continue;
      const kind = BAY_KINDS.find((k) => {
        const c = bayCorners(k, w, d);
        return c.length === local.length && c.every((q, j) => dist(q, local[j]) < 0.03);
      });
      if (kind) out.push({ kind, w, d, edge: i, faces, mid, dir, out: normal });
    }
  }
  return out;
}

/** The outline with its bays taken off: the wall runs straight past them. */
export function withoutBays(pts: Vec2[], bays = findBays(pts)): Vec2[] {
  const gone = new Set(bays.flatMap((b) => Array.from({ length: b.faces + 1 }, (_, k) => (b.edge + k) % pts.length)));
  return pts.filter((_, i) => !gone.has(i));
}

/** The window for a bay's face, as wide as fits between its corners; null when too little does. */
function faceWidth(plan: Plan, pts: Vec2[], edge: number): number {
  const n = pts.length;
  const [z, a, b, c] = [-1, 0, 1, 2].map((k) => pts[(((edge + k) % n) + n) % n]);
  const dir = norm(sub(b, a));
  // the walls meeting it take more of its inside the more they turn, and the window boards meet there
  const taken = (o: Vec2) => (plan.settings.wall_exterior / 2) * Math.tan(Math.acos(clamp(dot(dir, o), 0, 1)) / 2) + 0.06;
  const w = round(dist(a, b) - 2 * Math.max(taken(norm(sub(a, z))), taken(norm(sub(c, b)))));
  return w >= 0.25 ? w : 0;
}

type Look = Partial<Opening>;
const usual = (floor: Floor, size: { height: number; sill: number }): Look => {
  const height = Math.min(size.height, round(floor.height - size.sill - 0.2));
  return { kind: "window", height, sill: size.sill, hinge: "left", swing: "in" };
};

/**
 * What a bay's face had: where along the bay it was, its opening (null: none) and any more beside it, and
 * its length. `own`: the window had a width of its own, not the most that fits.
 */
interface Face {
  at: number;
  look: Look | null;
  more?: Opening[];
  len?: number;
  own?: boolean;
}

/** Puts a window on each face of a bay: like the one in `was` nearest it along the wall. */
function glaze(plan: Plan, floor: Floor, room: Room, edge: number, faces: number, was: Face[]): string | null {
  const [a, b] = [room.points[edge], room.points[(edge + faces) % room.points.length]];
  const dir = norm(sub(b, a)), w = dist(a, b);
  let front: string | null = null;
  const used = new Set<Look>();
  for (const k of [Math.floor(faces / 2), ...Array.from({ length: faces }, (_, i) => i).filter((i) => i !== Math.floor(faces / 2))]) {
    const p = room.points[(edge + k) % room.points.length], q = room.points[(edge + k + 1) % room.points.length];
    const width = faceWidth(plan, room.points, (edge + k) % room.points.length);
    const mid = dot(sub([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a), dir) / w;
    const near = was.reduce((x, y) => (Math.abs(y.at - mid) < Math.abs(x.at - mid) - 1e-6 ? y : x));
    if (!width || !near.look) continue;
    const look = { ...near.look };
    // one sensor, one blind and one lock: on the first pane that takes after its window
    if (used.has(near.look)) look.entity = look.cover = look.lock = null;
    const first = !used.has(near.look);
    used.add(near.look);
    if (first && near.more?.length && near.len) {
      // several beside each other stay where they were along the face
      const r = Math.min(1, dist(p, q) / near.len);
      for (const o of [look as Opening, ...near.more]) floor.openings.push({ ...o, edge: (edge + k) % room.points.length, offset: round((o.offset * dist(p, q)) / near.len), width: round(o.width * r) });
      if (k === Math.floor(faces / 2)) front = look.id ?? null;
      continue;
    }
    const id = look.id && !floor.openings.some((o) => o.id === look.id) ? look.id : newId("op");
    floor.openings.push({ ...(look as Opening), id, room_id: room.id, edge: (edge + k) % room.points.length, offset: round(dist(p, q) / 2), width: look.kind === "window" && !near.own ? width : Math.min(look.width ?? width, width) });
    if (k === Math.floor(faces / 2)) front = id;
  }
  return front;
}

/** How much of a wall is free on each side of a point: up to its corners, and doors that stay (windows make way). */
function free(floor: Floor, room: Room, edge: number, t: number, windows: boolean): [number, number] {
  const a = room.points[edge], len = dist(a, room.points[(edge + 1) % room.points.length]);
  let lo = NIB, hi = len - NIB;
  for (const o of floor.openings) {
    if (o.room_id !== room.id || o.edge !== edge || (o.kind === "window" && !windows)) continue;
    if (o.offset < t) lo = Math.max(lo, o.offset + o.width / 2 + 0.05);
    else hi = Math.min(hi, o.offset - o.width / 2 - 0.05);
  }
  return [lo, hi];
}

/** Whether nothing of the storey (another room, or this one) is where a bay would stand. */
function clear(floor: Floor, b: Pick<Bay, "mid" | "dir" | "out">, w: number, d: number): boolean {
  for (let i = 0; i <= 8; i++) for (const v of [0.06, d / 2, d + 0.1]) {
    const p = at(b, (i / 8 - 0.5) * (w - 0.04), v);
    if (floor.rooms.some((r) => pointInPolygon(p, r.points))) return false;
  }
  return true;
}

/** Where a bay `w` wide and `d` deep would go on a room's edge, near `t` along it; null when there is no room for one. */
export function placeBay(floor: Floor, room: Room, edge: number, t: number, w: number, d: number): { t: number; w: number; mid: Vec2; dir: Vec2; out: Vec2 } | null {
  const a = room.points[edge], b = room.points[(edge + 1) % room.points.length];
  // never a bay on a bay
  if (findBays(room.points).some((x) => (edge - x.edge + room.points.length) % room.points.length < x.faces)) return null;
  const [lo, hi] = free(floor, room, edge, t, false);
  const width = round(Math.min(w, hi - lo));
  if (width < BAY_SIZE.w[0]) return null;
  const dir = norm(sub(b, a));
  const mt = round(clamp(t, lo + width / 2, hi - width / 2));
  const place = { t: mt, w: width, mid: [a[0] + dir[0] * mt, a[1] + dir[1] * mt] as Vec2, dir, out: outwardNormal(room.points, edge) };
  return clear(floor, place, width, d) ? place : null;
}

/** Builds a bay on a room's edge. Returns its front window (or null: nothing was built, or its front has none). */
export function addBay(plan: Plan, fi: number, roomId: string, edge: number, t: number, o: { kind: BayKind; w: number; d: number; height?: number; sill?: number }): { bay: Bay; front: string | null } | null {
  const floor = plan.floors[fi];
  const room = floor.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const place = placeBay(floor, room, edge, t, o.w, depthFor(o.kind, o.w, o.d));
  if (!place) return null;
  const w = place.w, from = place.t - w / 2, to = place.t + w / 2;
  const old = floor.openings.filter((x) => x.room_id === roomId && x.edge === edge && x.offset + x.width / 2 > from && x.offset - x.width / 2 < to);
  floor.openings = floor.openings.filter((x) => !old.includes(x));
  const corners = bayCorners(o.kind, w, depthFor(o.kind, w, o.d)).map(([u, v]) => at(place, u, v).map(round) as Vec2);
  room.points.splice(edge + 1, 0, ...corners);
  for (const x of floor.openings) {
    if (x.room_id !== roomId) continue;
    if (x.edge > edge) x.edge += corners.length;
    else if (x.edge === edge && x.offset > place.t) {
      x.edge += corners.length;
      x.offset = round(x.offset - to);
    }
  }
  // a window that was there stays as the front one, its look on the others too
  const look: Look = old[0] ?? usual(floor, { height: o.height ?? 1.5, sill: o.sill ?? 0.6 });
  const front = glaze(plan, floor, room, edge + 1, corners.length - 1, [{ at: 0.5, look }]);
  const bay = findBays(room.points).find((b) => b.edge === edge + 1);
  if (!bay) return null;
  roofBays(plan, bay);
  return { bay, front };
}

/** The bay a room's edge is a face of. */
export function bayAt(room: Room, edge: number): Bay | null {
  const n = room.points.length;
  return findBays(room.points).find((b) => (edge - b.edge + n) % n < b.faces) ?? null;
}

/** The same bay on every storey that has it: their fronts line up, so they change together. */
export function storeysOf(plan: Plan, bay: Bay): { fi: number; room: Room; bay: Bay }[] {
  return plan.floors.flatMap((f, fi) => f.rooms.flatMap((room) => findBays(room.points)
    .filter((b) => dist(b.mid, bay.mid) < 0.05 && dot(b.out, bay.out) > 0.99 && b.kind === bay.kind && Math.abs(b.w - bay.w) < 0.05 && Math.abs(b.d - bay.d) < 0.05)
    .map((b) => ({ fi, room, bay: b }))));
}

/** Takes a bay off its room; returns the edge the wall is then, where on it the bay stood, and what was on its faces. */
function takeOff(plan: Plan, floor: Floor, room: Room, bay: Bay): { edge: number; t: number; was: Face[] } {
  const n = room.points.length;
  // start the outline just before the bay, so its corners follow one another
  const shift = (bay.edge - 1 + n) % n;
  room.points = [...room.points.slice(shift), ...room.points.slice(0, shift)];
  const mine = floor.openings.filter((o) => o.room_id === room.id);
  for (const o of mine) o.edge = (o.edge - shift + n) % n;
  const [a, p0, p1] = [room.points[0], room.points[1], room.points[1 + bay.faces]];
  const on = Array.from({ length: bay.faces }, (_, k) => {
    const [p, q] = [room.points[1 + k], room.points[2 + k]];
    const [look, ...more] = mine.filter((o) => o.edge === 1 + k);
    const full = faceWidth(plan, room.points, 1 + k);
    return {
      at: dot(sub([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], p0), bay.dir) / bay.w, len: dist(p, q), more, own: !!look && Math.abs(look.width - full) > 0.02,
      // a face too narrow for a window may get one when it is wider; one left without stays so
      look: look ?? (full ? null : { id: undefined }),
    };
  });
  floor.openings = floor.openings.filter((o) => o.room_id !== room.id || o.edge < 1 || o.edge > bay.faces);
  for (const o of floor.openings) {
    if (o.room_id !== room.id || o.edge <= bay.faces) continue;
    if (o.edge === bay.faces + 1) o.offset = round(o.offset + dist(a, p1));
    o.edge = o.edge === bay.faces + 1 ? 0 : o.edge - bay.faces - 1;
  }
  room.points.splice(1, bay.faces + 1);
  return { edge: 0, t: dist(a, p0) + bay.w / 2, was: on };
}

/**
 * Gives a bay another shape or size, on every storey that has it, as far as there is room. Its windows
 * stay the ones they were, as wide as their new faces.
 */
export function changeBay(plan: Plan, bay: Bay, to: Partial<Pick<Bay, "kind" | "w" | "d">>): void {
  const kind = to.kind ?? bay.kind;
  for (const s of storeysOf(plan, bay)) {
    const floor = plan.floors[s.fi];
    const { t, was } = takeOff(plan, floor, s.room, s.bay);
    const like = was.find((x) => x.look?.kind === "window")?.look ?? usual(floor, { height: 1.5, sill: 0.6 });
    for (const x of was) if (x.look && !x.look.kind) x.look = { ...like, id: undefined, entity: null, cover: null, lock: null };
    const [lo, hi] = free(floor, s.room, 0, t, true);
    const w = round(clamp(to.w ?? s.bay.w, BAY_SIZE.w[0], Math.min(BAY_SIZE.w[1], 2 * Math.min(t - lo, hi - t))));
    const place = { mid: bay.mid, dir: s.bay.dir, out: s.bay.out };
    let d = depthFor(kind, w, to.d ?? s.bay.d);
    if (!clear(floor, place, w, d)) d = depthFor(kind, w, s.bay.d);
    const corners = bayCorners(kind, w, d).map(([u, v]) => at(place, u, v).map(round) as Vec2);
    s.room.points.splice(1, 0, ...corners);
    for (const o of floor.openings) {
      if (o.room_id !== s.room.id) continue;
      if (o.edge > 0) o.edge += corners.length;
      else if (o.offset > t) {
        o.edge = corners.length;
        o.offset = round(o.offset - t - w / 2);
      }
    }
    glaze(plan, floor, s.room, 1, corners.length - 1, was);
  }
  roofBays(plan, bay);
}

/** Takes a bay off, its front window back in the straight wall. */
export function removeBay(plan: Plan, fi: number, roomId: string, bay: Bay): void {
  const floor = plan.floors[fi];
  const room = floor.rooms.find((r) => r.id === roomId);
  if (!room) return;
  const { edge, t, was } = takeOff(plan, floor, room, bay);
  const look = was.reduce((x, y) => (Math.abs(y.at - 0.5) < Math.abs(x.at - 0.5) ? y : x)).look;
  if (look?.kind) floor.openings.push({ ...(look as Opening), id: look.id ?? newId("op"), room_id: roomId, edge, offset: round(t), width: Math.min(round(bay.w * 0.8), look.kind === "window" ? 99 : (look.width ?? 99)) });
  roofBays(plan, bay);
}

/** The wall of the storey above (or below) a bay could carry on to; null when there is none, or it has one. */
export function nextStorey(plan: Plan, fi: number, bay: Bay, step: 1 | -1): { room: Room; edge: number; t: number } | null {
  const floor = plan.floors[fi + step];
  for (const room of floor?.rooms ?? []) {
    for (let edge = 0; edge < room.points.length; edge++) {
      const a = room.points[edge], b = room.points[(edge + 1) % room.points.length];
      const dir = norm(sub(b, a));
      if (Math.abs(cross(dir, bay.dir)) > 0.01 || dot(outwardNormal(room.points, edge), bay.out) < 0.99 || Math.abs(dot(sub(bay.mid, a), bay.out)) > 0.05) continue;
      const t = dot(sub(bay.mid, a), dir);
      const place = t > 0 && t < dist(a, b) ? placeBay(floor, room, edge, t, bay.w, bay.d) : null;
      if (place && Math.abs(place.t - t) < 0.02 && Math.abs(place.w - bay.w) < 0.02) return { room, edge, t };
    }
  }
  return null;
}

// -------------------------------------------------------------------------- its roof

const RAD = Math.PI / 180;

/**
 * The roof over a bay: against the wall of the storey above, or, on the top storey, running back until
 * the roof of its storey (one of `beside`) is over it. Null when the storey above has the bay too. Covered
 * like `main`, the house's roof.
 */
export function bayRoof(plan: Plan, fi: number, bay: Bay, main: Roof | null, beside: Roof[]): Roof | null {
  const higher = (p: Vec2) => plan.floors.slice(fi + 1).some((f) => f.rooms.some((r) => pointInPolygon(p, r.points)));
  if (higher(at(bay, 0, bay.d * 0.6))) return null;
  const against = higher(at(bay, 0, -0.4));
  const [x, z] = at(bay, 0, -0.4);
  const over = against ? undefined : beside.find((r) => {
    const c = Math.cos(r.rotation * RAD), s = Math.sin(r.rotation * RAD);
    return Math.abs(c * (x - r.x) + s * (z - r.z)) < r.w / 2 && Math.abs(c * (z - r.z) - s * (x - r.x)) < r.d / 2;
  });
  const rises = !!over && over.shape !== "flat" && over.pitch > 1;
  const pitch = rises ? clamp(over.pitch, 20, 45) : 30;
  const back = rises ? Math.min(4, ((bay.w / 2 + plan.settings.wall_exterior / 2) * Math.tan(pitch * RAD)) / Math.tan(over.pitch * RAD)) : 0;
  const mid = at(bay, 0, (bay.d - back) / 2);
  return {
    id: newId("roof"), x: round(mid[0]), z: round(mid[1]), w: round(bay.w), d: round(bay.d + back),
    rotation: Math.round(((Math.atan2(-bay.out[0], bay.out[1]) / RAD + 360) % 360) * 10) / 10,
    shape: "bay", bay: { kind: bay.kind, depth: round(bay.d) }, pitch,
    covering: main && main.shape !== "flat" ? main.covering : "concrete_tiles", color: main?.color ?? null, trim: main?.trim ?? null, items: [],
  };
}

/** The house's roof nearest a bay: the biggest that isn't a bay's own. */
export const mainRoof = (plan: Plan): Roof | null => plan.floors.flatMap((f) => f.roofs ?? []).filter((r) => r.shape !== "bay").sort((a, b) => b.w * b.d - a.w * a.d)[0] ?? null;

/** Puts the roofs over a bay right after it changed, in a home that has roofs. They keep their covering and slope. */
function roofBays(plan: Plan, bay: Pick<Bay, "mid" | "out">): void {
  if (!plan.floors.some((f) => f.roofs?.length)) return;
  let had: Roof | null = null;
  for (const f of plan.floors) {
    f.roofs = f.roofs?.filter((r) => {
      if (r.shape !== "bay") return true;
      const a = r.rotation * RAD, v = r.d / 2 - (r.bay?.depth ?? r.d);
      const mine = dist([r.x - Math.sin(a) * v, r.z + Math.cos(a) * v], bay.mid) < 0.3 && dot([-Math.sin(a), Math.cos(a)], bay.out) > 0.99;
      if (mine) had = r;
      return !mine;
    });
  }
  plan.floors.forEach((f, fi) => {
    for (const room of f.rooms) for (const b of findBays(room.points)) {
      if (dist(b.mid, bay.mid) > 0.05 || dot(b.out, bay.out) < 0.99) continue;
      const roof = bayRoof(plan, fi, b, mainRoof(plan), (f.roofs ?? []).filter((r) => r.shape !== "bay"));
      if (!roof) continue;
      const { x, z, w, d, rotation, bay: shape } = roof;
      f.roofs = [...(f.roofs ?? []), had ? { ...(had as Roof), x, z, w, d, rotation, bay: shape } : roof];
    }
  });
}
