import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_SETTINGS, normalizePlan, type Floor, type Plan } from "../src/model/plan";
import { layoutWalls, OUTSIDE } from "../src/model/walls";
import { GOING, levelAt, lowestLevel, openingSteps, overlaps, partWayUp, RISE, stepCount } from "../src/model/levels";
import { buildFloor, pieceBottom, SLAB, splitLevels, stairwells, standAt } from "../src/scene/build";
import { cameraRig } from "../src/scene/cameras";
import { baseHeight } from "../src/scene/furniture-lib";
import type { Geo } from "../src/scene/geo";
import { WALL_HANG, WALL_LIFT, WALL_TRIM } from "../src/scene/materials";
import { DAY } from "../src/scene/palette";

// two rooms side by side: A level with the storey, B two steps (36 cm) down; a door between them,
// a window in B's top wall
const floor = (b = -0.36): Floor => ({
  id: "g", name: "Ground", elevation: 0, height: 2.5, walls: [], furniture: [], devices: [],
  rooms: [
    { id: "a", name: "A", area_id: null, points: [[0, 0], [3, 0], [3, 3], [0, 3]] },
    { id: "b", name: "B", area_id: null, points: [[3, 0], [6, 0], [6, 3], [3, 3]], level: b },
  ],
  openings: [
    { id: "d", room_id: "a", edge: 1, offset: 1.5, width: 0.9, height: 2, sill: 0, kind: "door" },
    { id: "w", room_id: "b", edge: 0, offset: 1.5, width: 1.2, height: 1.2, sill: 0.9, kind: "window" },
  ],
});
const plan = (f: Floor): Plan => normalizePlan({ version: 1, settings: { ...DEFAULT_SETTINGS }, floors: [f] });
const fixture = (): Plan => normalizePlan(JSON.parse(readFileSync(new URL("./fixtures/plans/levels.json", import.meta.url), "utf8")));

/** The body of a wall: its slot, how far its cut is raised (cm), and whether it is a door's or window's part. */
const slotOf = (w: number) => {
  const lift = Math.floor(w / WALL_LIFT);
  let rest = w - lift * WALL_LIFT;
  if (rest >= WALL_HANG - 0.5) rest -= WALL_HANG;
  const trim = rest >= WALL_TRIM - 0.5;
  if (trim) rest -= WALL_TRIM;
  return { slot: Math.floor(rest / 2 + 0.01), lift, trim };
};

/** The heights of a wall's own vertices (not its doors' and windows'). */
function wallHeights(g: Geo, slot: number): number[] {
  const ys: number[] = [];
  g.wall.forEach((w, v) => {
    if (w < 0) return;
    const s = slotOf(w);
    if (s.slot === slot && !s.trim) ys.push(g.pos[v * 3 + 1]);
  });
  return ys;
}

describe("a room's floor level in the plan", () => {
  it("leaves a plan without levels as it was", () => {
    const saved = JSON.parse(readFileSync(new URL("./fixtures/plans/v0.22.0.json", import.meta.url), "utf8"));
    const p = normalizePlan(saved);
    expect(JSON.stringify(p)).not.toContain('"level"');
    expect(normalizePlan(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it("keeps a level to the centimetre, no further than 1.5 m up or down", () => {
    const levels = (v: unknown) => normalizePlan({ version: 1, floors: [{ ...floor(), rooms: [{ ...floor().rooms[0], level: v as number }] }] }).floors[0].rooms[0].level;
    expect(levels(-0.3649)).toBe(-0.36);
    expect(levels(0.181)).toBe(0.18);
    expect(levels(2)).toBe(1.5);
    expect(levels(-9)).toBe(-1.5);
    expect(levels("two steps")).toBeNull();
    expect(levels(null)).toBeNull();
    expect(levels(undefined)).toBeUndefined();
  });

  it("answers how high the floor is where something stands", () => {
    const f = floor();
    expect(levelAt(f, [1, 1])).toBe(0);
    expect(levelAt(f, [4, 1])).toBe(-0.36);
    expect(levelAt(f, [9, 9])).toBe(0);
    expect(lowestLevel(f)).toBe(-0.36);
    expect(standAt(f, [4, 1])).toBe(-0.36);
  });
});

describe("the wall between two levels", () => {
  it("knows the floor on each side, and puts a door on the higher one and a window over its own room's floor", () => {
    const { walls } = layoutWalls(floor(), DEFAULT_SETTINGS);
    const inner = walls.find((w) => !w.exterior)!;
    expect([inner.levelA, inner.levelB].sort()).toEqual([-0.36, 0]);
    const door = inner.openings[0];
    expect(door.bottom).toBe(0);
    expect(door.top).toBeCloseTo(2);
    const win = walls.find((w) => w.openings.some((o) => o.opening.id === "w"))!;
    expect(win.exterior).toBe(true);
    expect(win.levelA === -0.36 || win.levelB === -0.36).toBe(true);
    expect(win.levelA === 0 || win.levelB === 0).toBe(true);
    expect(win.openings[0].bottom).toBeCloseTo(-0.36 + 0.9);
    expect(win.openings[0].top).toBeCloseTo(-0.36 + 0.9 + 1.2);
  });

  it("puts a door between two rooms both stepped down on the higher of them, and an outside door on its room's floor", () => {
    const f = floor();
    f.rooms[0].level = -0.18;
    f.openings.push({ id: "out", room_id: "b", edge: 1, offset: 1.5, width: 0.9, height: 2, sill: 0, kind: "door" });
    const { walls } = layoutWalls(f, DEFAULT_SETTINGS);
    const at = (id: string) => walls.flatMap((w) => w.openings).find((o) => o.opening.id === id)!;
    expect(at("d").bottom).toBe(-0.18);
    expect(at("out").bottom).toBe(-0.36);
  });

  it("reaches down to the lower floor, keeps its top, and is cut no lower than the higher floor", () => {
    for (const b of [-0.36, 0.36]) {
      const p = plan(floor(b));
      const fb = buildFloor(p, 0, DAY, { low: false });
      const i = fb.layout.walls.findIndex((w) => !w.exterior);
      const ys = wallHeights(fb.opaque, i);
      expect(Math.min(...ys)).toBeCloseTo(Math.min(0, b) - SLAB);
      expect(Math.max(...ys)).toBeCloseTo(2.5);
      // the lift its cut carries: the higher floor beside it, in cm
      const lifts = new Set(fb.opaque.wall.filter((w) => w >= 0 && slotOf(w).slot === i).map((w) => slotOf(w).lift));
      expect([...lifts]).toEqual([Math.max(0, Math.round(b * 100))]);
    }
  });

  it("leaves a level house's walls as they were: no lift, down to the slab", () => {
    const p = plan(floor(0));
    delete p.floors[0].rooms[1].level;
    const fb = buildFloor(p, 0, DAY, { low: false });
    expect(fb.opaque.wall.every((w) => w < WALL_LIFT)).toBe(true);
    expect(fb.lowest).toBe(0);
    fb.layout.walls.forEach((_, i) => expect(Math.min(...wallHeights(fb.opaque, i))).toBeCloseTo(-SLAB));
  });

  it("stands the door's frame on the higher floor", () => {
    const fb = buildFloor(plan(floor(0.36)), 0, DAY, { low: false });
    const door = fb.doors.find((d) => d.opening.id === "d")!;
    expect(door.base[1]).toBeCloseTo(0.36);
    expect(door.bottom).toBe(0);
    expect(door.top).toBeCloseTo(2);
    expect(door.ceiling).toBeCloseTo(2.5 - 0.36);
    expect(slotOf(door.ws).lift).toBe(36);
  });
});

describe("steps at an opening between two levels", () => {
  it("counts a step for every 18 cm or so, none for a few centimetres", () => {
    expect(stepCount(0.04)).toBe(0);
    expect(stepCount(0.05)).toBe(1);
    expect(stepCount(-0.18)).toBe(1);
    expect(stepCount(0.36)).toBe(2);
    expect(stepCount(-0.5)).toBe(3);
  });

  it("go down from the higher floor into the lower room, as wide as the opening", () => {
    const blocks = openingSteps([3, 1], [3, 2], [1, 0], 0.05, 0, -0.36);
    expect(blocks).toHaveLength(2);
    expect(blocks.map((b) => b.top)).toEqual([0, -0.18]);
    // the first from the wall's middle a step's depth past its face, the next a step further on
    expect(blocks[0].corners.map((p) => p[0])).toEqual([3 + 0.05 + GOING, 3 + 0.05 + GOING, 3, 3]);
    expect(blocks[1].corners[0][0]).toBeCloseTo(3 + 0.05 + 2 * GOING);
    expect(blocks[0].back.map((p) => p[0])).toEqual([3.05, 3.05]);
    for (const b of blocks) expect(Math.abs(b.corners[1][1] - b.corners[0][1])).toBeCloseTo(1);
    expect(RISE).toBe(0.18);
  });

  it("are built into the lower room's part of the floor's one mesh, the top one level with the higher floor", () => {
    const p = plan(floor());
    const plain = buildFloor(plan({ ...floor(), rooms: floor().rooms.map((r) => ({ ...r, level: undefined })) }), 0, DAY, { low: false });
    const fb = buildFloor(p, 0, DAY, { low: false });
    // treads: faces looking up in room B, between the two floors, near the door (x 3..3.7)
    const treads = new Set<number>();
    const g = fb.opaque;
    for (let i = 0; i < g.idx.length; i += 3) {
      const [a, b, c] = [g.idx[i], g.idx[i + 1], g.idx[i + 2]];
      const ys = [a, b, c].map((v) => g.pos[v * 3 + 1]);
      const xs = [a, b, c].map((v) => g.pos[v * 3]);
      if (g.room[a] !== 1 || g.nrm[a * 3 + 1] < 0.99 || g.wall[a] >= 0) continue;
      if (Math.max(...ys) - Math.min(...ys) > 1e-6 || Math.min(...xs) < 3 - 1e-6 || Math.max(...xs) > 3.7) continue;
      if (ys[0] > -0.36 + 1e-6) treads.add(Math.round(ys[0] * 1000) / 1000);
    }
    expect([...treads].sort()).toEqual([-0.18, 0]);
    // no meshes of their own: the same storey, a few more triangles
    expect(fb.opaque.idx.length).toBeGreaterThan(plain.opaque.idx.length);
    expect(Object.keys(fb).sort()).toEqual(Object.keys(plain).sort());
  });
});

describe("what stands in a room a few steps up or down", () => {
  const p = fixture();
  const ground = p.floors[0];
  const piece = (id: string) => ground.furniture.find((x) => x.id === id)!;

  it("stands on its floor, but a ceiling lamp still hangs from the ceiling", () => {
    expect(pieceBottom(ground, piece("kitchen_table"))).toBeCloseTo(-0.36);
    expect(pieceBottom(ground, piece("units_3"))).toBeCloseTo(1.45 - 0.36);
    expect(pieceBottom(ground, piece("sofa"))).toBe(0);
    expect(pieceBottom(ground, piece("kitchen_pendant"))).toBeCloseTo(baseHeight(piece("kitchen_pendant"), ground.height));
  });

  it("puts a wall camera over its room's floor and lifts lamps and their light with it", () => {
    const layout = layoutWalls(ground, p.settings);
    const rig = cameraRig(ground, layout, ground.devices.find((d) => d.id === "kitchen_camera")!);
    expect(rig.y).toBeCloseTo(2.2 - 0.36);
    const fb = buildFloor(p, 0, DAY, { low: false });
    const pendant = fb.lamps.find((l) => l.id === "kitchen_pendant")!;
    expect(pendant.pos[1]).toBeGreaterThan(1.5);
    expect(fb.rooms.find((r) => r.id === "kitchen")!.level).toBe(-0.36);
    expect(fb.rooms.find((r) => r.id === "dining")!.level).toBe(0.18);
    expect(fb.lowest).toBe(-0.36);
  });

  it("gives a window in a stepped room its light at the window's own height", () => {
    const fb = buildFloor(p, 0, DAY, { low: false });
    const w = fb.windows.find((x) => x.opening.id === "dining_window")!;
    expect(w.centre[1]).toBeCloseTo(0.18 + 0.9 + 0.6);
  });
});

describe("a split-level house", () => {
  const p = fixture();
  const [ground, half, first] = p.floors;

  it("knows which storeys start part way up another, and which stand over one another", () => {
    expect(partWayUp(half, ground)).toBe(true);
    expect(partWayUp(first, half)).toBe(true);
    expect(partWayUp(first, ground)).toBe(false);
    expect(overlaps(ground, half)).toBe(false);
    expect(overlaps(ground, first)).toBe(true);
    expect(splitLevels(p, 1)!.down).toEqual([ground]);
    expect(splitLevels(p, 0)!.up).toEqual([half]);
    // a house of whole storeys has none
    expect(splitLevels(plan(floor()), 0)).toBeNull();
  });

  it("finds the stairs up to the half storey, and the stairs from a stepped room to the storey above", () => {
    const toHalf = stairwells(p, 1);
    expect(toHalf).toHaveLength(1);
    expect(toHalf[0].from).toBe(0);
    expect(half.rooms[toHalf[0].room].id).toBe("study");
    const toFirst = stairwells(p, 2);
    expect(toFirst).toHaveLength(1);
    expect(first.rooms[toFirst[0].room].id).toBe("bedroom");
  });

  it("stops the lower storey's wall under the half storey's floor, and takes the half storey's outside walls down to the ground", () => {
    const fb0 = buildFloor(p, 0, DAY, { low: false });
    // the living room's wall to the study: up to the study's floor
    const shared = fb0.layout.walls.findIndex((w) => w.exterior && Math.abs(w.a[0]) < 1e-6 && Math.abs(w.b[0]) < 1e-6);
    expect(Math.max(...wallHeights(fb0.opaque, shared))).toBeCloseTo(1.3 - 0.003);
    const fb1 = buildFloor(p, 1, DAY, { low: false });
    // the study's front wall has nothing under it: down to the ground
    const front = fb1.layout.walls.findIndex((w) => w.exterior && Math.abs(w.a[1] - 5) < 1e-6 && Math.abs(w.b[1] - 5) < 1e-6);
    expect(Math.min(...wallHeights(fb1.opaque, front))).toBeCloseTo(-SLAB);
    // its wall to the living room stands on its own floor, with an opening at the top of the stairs
    const own = fb1.layout.walls.findIndex((w) => w.exterior && Math.abs(w.a[0]) < 1e-6 && Math.abs(w.b[0]) < 1e-6);
    expect(Math.min(...wallHeights(fb1.opaque, own))).toBeCloseTo(1.3);
    expect(fb1.layout.walls[own].openings.map((o) => o.opening.id)).toEqual(["study_arch"]);
    expect(fb1.layout.walls[own].roomA === OUTSIDE || fb1.layout.walls[own].roomB === OUTSIDE).toBe(true);
  });
});
