import { describe, expect, it } from "vitest";
import { baysPlan, FOLD_VARIANTS } from "../dev/bays-plan";
import { addBay, changeBay, findBays, nextStorey, removeBay } from "../src/auto/bays";
import { suggestRoofs } from "../src/auto/roof";
import { importSimple } from "../src/import/simple";
import { area } from "../src/model/geom";
import { BAY_KINDS, normalizePlan, type Opening, type Plan } from "../src/model/plan";
import { layoutWalls } from "../src/model/walls";
import { controlsFor, FOLD_LEAVES, foldLeaves, foldLine } from "../src/scene/joinery";
import { eaveLines, floorRoofs, planeHeight } from "../src/scene/roofs";

const door = (o: Partial<Opening>): Opening => ({ id: "d", room_id: "r", edge: 0, offset: 2, width: 2.4, height: 2.1, sill: 0, kind: "door", style: "bifold", ...o });

describe("bifold doors", () => {
  it("have leaves of about 85 cm, or as many as picked", () => {
    expect([1, 1.8, 2.4, 3.4, 4.2, 9].map((width) => foldLeaves(door({ width })))).toEqual([2, 2, 3, 4, 5, 6]);
    expect(foldLeaves(door({ leaves: 5 }))).toBe(5);
    expect(foldLeaves(door({ leaves: null }))).toBe(3);
    // whatever a file says
    for (const leaves of [0, -3, 400, NaN, "x" as unknown as number]) {
      const n = foldLeaves(door({ leaves }));
      expect(n).toBeGreaterThanOrEqual(FOLD_LEAVES[0]);
      expect(n).toBeLessThanOrEqual(FOLD_LEAVES[1]);
    }
  });

  it("stand in one line when shut, and stay joined as they fold to their side", () => {
    for (const n of [2, 3, 4, 7]) {
      const shut = foldLine(0.8, n, 0);
      expect(shut.map((l) => l.p[0])).toEqual(Array.from({ length: n }, (_, i) => i * 0.8));
      expect(shut.every((l) => Math.abs(l.p[1]) < 1e-9 && Math.abs(l.angle) < 1e-9)).toBe(true);
      for (const open of [0.2, 0.5, 1]) {
        const leaves = foldLine(0.8, n, open);
        const end = (l: (typeof leaves)[number]) => [l.p[0] + 0.8 * Math.cos(l.angle), l.p[1] + 0.8 * Math.sin(l.angle)];
        leaves.slice(1).forEach((l, i) => {
          expect(l.p[0]).toBeCloseTo(end(leaves[i])[0], 9);
          expect(l.p[1]).toBeCloseTo(end(leaves[i])[1], 9);
        });
        // on one side of the track only
        for (const l of leaves) for (const v of [l.p[1], end(l)[1]]) expect(v).toBeGreaterThan(-1e-9);
      }
      // folded away, most of the gap is free
      const last = foldLine(0.8, n, 1)[n - 1];
      expect(last.p[0] + 0.8 * Math.cos(last.angle)).toBeLessThan(0.2 * n * 0.8);
    }
  });

  it("offer their leaves, the way they fold and glazing bars, but no hinge or slide", () => {
    expect(controlsFor(door({}))).toMatchObject({ folds: true, swing: true, bars: true, hinge: false, slide: false });
    expect(controlsFor(door({ style: "sliding" }))).toMatchObject({ folds: false, slide: true });
    expect(baysPlan().floors[0].openings.filter((o) => o.style === "bifold")).toHaveLength(FOLD_VARIANTS.length);
  });

  it("come in from the simple plan format", () => {
    const d = importSimple({ floors: [{ name: "G", rooms: [{ name: "A", points: [[0, 0], [6, 0], [6, 4], [0, 4]] }], doors: [{ at: [3, 4], width: 3, style: "bifold" }] }] });
    expect(d.floors[0].openings[0]).toMatchObject({ kind: "door", style: "bifold", width: 3 });
  });
});

const T = 0.14;
const home = (storeys = 2, roofs = false): Plan => {
  const p = normalizePlan({
    version: 1, settings: { wall_exterior: 2 * T, wall_interior: 0.1 },
    floors: Array.from({ length: storeys }, (_, n) => ({
      id: `f${n}`, name: `F${n}`, elevation: n * 2.6, height: 2.6, furniture: [], devices: [], walls: [],
      rooms: [
        { id: `a${n}`, name: "Front", area_id: null, points: [[0, 0], [5, 0], [5, 4], [0, 4]] },
        { id: `b${n}`, name: "Side", area_id: null, points: [[5, 0], [8, 0], [8, 4], [5, 4]] },
      ],
      openings: [{ id: `w${n}`, room_id: `a${n}`, edge: 2, offset: 2.4, width: 1.8, height: 1.3, sill: 0.8, kind: "window", style: "sash", entity: "binary_sensor.front", cover: "cover.front" }],
    })),
  });
  if (roofs) for (const { floor, roof } of suggestRoofs(p, { kind: "detached", shape: "hip" }).roofs) p.floors[floor].roofs!.push(roof);
  return p;
};
const room = (p: Plan, fi = 0) => p.floors[fi].rooms[0];
const windows = (p: Plan, fi = 0) => p.floors[fi].openings.filter((o) => o.room_id === room(p, fi).id);
/** Every opening of a storey sits on a wall, whole. */
const placed = (p: Plan, fi = 0) => {
  const { walls, orphans } = layoutWalls(p.floors[fi], p.settings);
  expect(orphans).toEqual([]);
  for (const w of walls) for (const o of w.openings) {
    expect(o.t0, o.opening.id).toBeGreaterThanOrEqual(-1e-6);
    expect(o.t1, o.opening.id).toBeLessThanOrEqual(w.length + 1e-6);
    expect(o.t1 - o.t0).toBeCloseTo(o.opening.width, 6);
  }
};

describe("bay windows", () => {
  for (const kind of BAY_KINDS) {
    it(`builds a ${kind} one, finds it again, and takes it off as it was`, () => {
      const p = home();
      const before = structuredClone(p);
      const made = addBay(p, 0, "a0", 2, 2.5, { kind, w: 2.6, d: 0.7 })!;
      const [bay, ...more] = findBays(room(p).points);
      expect(more).toEqual([]);
      expect(bay).toMatchObject({ kind, faces: kind === "bow" ? 5 : 3 });
      expect([bay.w, bay.d]).toEqual([expect.closeTo(2.6, 2), expect.closeTo(0.7, 2)]);
      expect(bay.out[1]).toBeCloseTo(1);
      placed(p);
      // the window that was there is its front one, sensor and blind with it; the others only look like it
      const panes = windows(p);
      expect(panes).toHaveLength(bay.faces);
      expect(made.front).toBe("w0");
      expect(panes.filter((o) => o.entity || o.cover).map((o) => o.id)).toEqual(["w0"]);
      expect(panes.every((o) => o.style === "sash" && o.sill === 0.8 && o.height === 1.3)).toBe(true);
      expect(new Set(panes.map((o) => o.id)).size).toBe(panes.length);

      removeBay(p, 0, "a0", bay);
      expect(findBays(room(p).points)).toEqual([]);
      expect(area(room(p).points)).toBeCloseTo(area(room(before).points), 6);
      expect(room(p).points).toHaveLength(4);
      expect(windows(p)).toEqual([expect.objectContaining({ id: "w0", entity: "binary_sensor.front", cover: "cover.front", style: "sash" })]);
      placed(p);
    });
  }

  it("works on a wall whichever way round the room was drawn, and on the outline's last edge", () => {
    for (const turn of [0, 1, 2, 3]) for (const back of [false, true]) {
      const p = home(1);
      const pts = room(p).points;
      room(p).points = [...pts.slice(turn), ...pts.slice(0, turn)];
      if (back) room(p).points.reverse();
      p.floors[0].openings = [];
      const edge = room(p).points.findIndex((a, i) => a[1] === 4 && room(p).points[(i + 1) % 4][1] === 4);
      expect(addBay(p, 0, "a0", edge, 2.5, { kind: "canted", w: 2.4, d: 0.6 }), `${turn} ${back}`).not.toBeNull();
      const bay = findBays(room(p).points)[0];
      expect(bay.out[1]).toBeCloseTo(1);
      expect(area(room(p).points)).toBeCloseTo(20 + 0.6 * 1.8, 6);
      changeBay(p, bay, { kind: "bow" });
      expect(findBays(room(p).points)[0]).toMatchObject({ kind: "bow" });
      placed(p);
    }
  });

  it("goes only where there is room for it", () => {
    const p = home();
    const size = { kind: "canted" as const, w: 2.4, d: 0.6 };
    // the wall to the next room, a short wall, a bay that is there already
    expect(addBay(p, 0, "a0", 1, 2, size)).toBeNull();
    p.floors[0].rooms.push({ id: "c", name: "C", area_id: null, points: [[0, 5], [5, 5], [5, 7], [0, 7]] });
    expect(addBay(p, 0, "a0", 2, 2.5, { ...size, d: 1.2 })).toBeNull();
    p.floors[0].rooms.pop();
    expect(addBay(p, 0, "a0", 2, 2.5, size)).not.toBeNull();
    const bay = findBays(room(p).points)[0];
    for (let k = 0; k < bay.faces; k++) expect(addBay(p, 0, "a0", bay.edge + k, 0.5, size)).toBeNull();
    // a door keeps its place: the bay is as wide as what is left
    const q = home();
    q.floors[0].openings = [{ id: "door", room_id: "a0", edge: 2, offset: 0.7, width: 0.9, height: 2, sill: 0, kind: "door" }];
    addBay(q, 0, "a0", 2, 2, { ...size, w: 4 });
    const [b] = findBays(room(q).points);
    expect(b.w).toBeCloseTo(5 - 0.2 - 1.2, 2);
    expect(q.floors[0].openings.find((o) => o.id === "door")).toMatchObject({ offset: 0.7, width: 0.9 });
    placed(q);
  });

  it("changes on every storey that has it, and keeps its panes", () => {
    const p = home(2, true);
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    const up = nextStorey(p, 0, findBays(room(p).points)[0], 1)!;
    expect(up.room.id).toBe("a1");
    addBay(p, 1, "a1", up.edge, up.t, { kind: "canted", w: 2.4, d: 0.6 });
    expect(nextStorey(p, 0, findBays(room(p).points)[0], 1)).toBeNull();
    // its left pane was taken out, its right one is a door
    const bay = findBays(room(p).points)[0];
    p.floors[0].openings = p.floors[0].openings.filter((o) => o.edge !== bay.edge);
    p.floors[0].openings.find((o) => o.edge === bay.edge + 2)!.kind = "door";
    const ids = windows(p).map((o) => o.id).sort();
    changeBay(p, bay, { w: 3, d: 0.9 });
    for (const fi of [0, 1]) {
      expect(findBays(room(p, fi).points)[0]).toMatchObject({ kind: "canted", w: expect.closeTo(3, 2), d: expect.closeTo(0.9, 2) });
      placed(p, fi);
    }
    expect(windows(p).map((o) => o.id).sort()).toEqual(ids);
    expect(windows(p).map((o) => o.kind).sort()).toEqual(["door", "window"]);
    // never wider than its wall, nor deeper than a bay is
    changeBay(p, findBays(room(p).points)[0], { w: 40, d: 40 });
    const big = findBays(room(p).points)[0];
    expect(big.w).toBeLessThanOrEqual(4.5);
    expect(big.d).toBeLessThanOrEqual(1.5);
    placed(p);
  });

  it("keeps panes made narrower, and two beside each other, when it changes", () => {
    const p = home(1);
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.6, d: 0.7 });
    const bay = findBays(room(p).points)[0];
    const on = (k: number) => p.floors[0].openings.filter((o) => o.edge === findBays(room(p).points)[0].edge + k);
    const [left, front] = [on(0)[0], on(1)[0]];
    left.width = 0.4;
    Object.assign(front, { width: 0.5, offset: 0.35 });
    p.floors[0].openings.push({ ...front, id: "second", offset: 0.95, entity: "binary_sensor.second" });
    changeBay(p, bay, { w: 3 });
    expect(on(0).map((o) => [o.id, o.width])).toEqual([[left.id, 0.4]]);
    expect(on(1).map((o) => [o.id, o.entity])).toEqual([["w0", "binary_sensor.front"], ["second", "binary_sensor.second"]]);
    expect(on(1)[1].offset).toBeGreaterThan(on(1)[0].offset + 0.5);
    placed(p);
    changeBay(p, findBays(room(p).points)[0], { kind: "bow" });
    expect(p.floors[0].openings.filter((o) => o.entity).map((o) => o.id).sort()).toEqual(["second", "w0"]);
    placed(p);
  });

  it("on a flat-roofed extension doesn't reach for the house's slope", () => {
    const p = home(1, true);
    p.floors[0].roofs = [{ ...p.floors[0].roofs![0], x: 20 }, { ...p.floors[0].roofs![0], id: "ext", shape: "flat", pitch: 0, covering: "epdm" }];
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    expect(p.floors[0].roofs!.at(-1)).toMatchObject({ shape: "bay", d: 0.6, pitch: 30 });
  });

  it("gets a roof where nothing is over it, and only one", () => {
    const bays = (p: Plan) => p.floors.map((f) => f.roofs!.filter((r) => r.shape === "bay").length);
    const p = home(2, true);
    const main = structuredClone(p.floors[1].roofs![0]);
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    expect(bays(p)).toEqual([1, 0]);
    // against the house's wall: as deep as the bay
    expect(p.floors[0].roofs!.at(-1)).toMatchObject({ z: 4.3, d: 0.6, w: 2.4, rotation: 0, covering: main.covering });
    Object.assign(p.floors[0].roofs!.at(-1)!, { covering: "slate", pitch: 40 });
    addBay(p, 1, "a1", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    expect(bays(p)).toEqual([0, 1]);
    // upstairs it runs back into the house's roof, and is still the one that was picked
    const roof = p.floors[1].roofs!.find((r) => r.shape === "bay")!;
    expect(roof).toMatchObject({ covering: "slate", pitch: 40, bay: { kind: "canted", depth: 0.6 } });
    expect(roof.z + roof.d / 2).toBeCloseTo(4.6, 2);
    expect(roof.d).toBeGreaterThan(1.5);
    changeBay(p, findBays(room(p).points)[0], { kind: "bow", w: 3 });
    expect(bays(p)).toEqual([0, 1]);
    expect(p.floors[1].roofs!.find((r) => r.shape === "bay")).toMatchObject({ id: roof.id, w: 3, bay: { kind: "bow" } });
    removeBay(p, 1, "a1", findBays(room(p, 1).points)[0]);
    expect(bays(p)).toEqual([1, 0]);
    removeBay(p, 0, "a0", findBays(room(p).points)[0]);
    expect(bays(p)).toEqual([0, 0]);
    expect(p.floors[1].roofs!).toEqual([main]);
    // a home without roofs stays without
    const q = home(1);
    addBay(q, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    expect(bays(q)).toEqual([0]);
  });

  it("is left out when a house's roof is worked out, and gets its own", () => {
    const flat = suggestRoofs(home(2), { kind: "detached", shape: "hip" }).roofs;
    const p = home(2);
    for (const fi of [0, 1]) addBay(p, fi, `a${fi}`, 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    const roofs = suggestRoofs(p, { kind: "detached", shape: "hip" }).roofs;
    const plain = ({ floor, roof: { id: _, ...r } }: (typeof roofs)[number]) => ({ floor, ...r });
    expect(roofs.slice(0, -1).map(plain)).toEqual(flat.map(plain));
    expect(roofs.at(-1)).toMatchObject({ floor: 1, roof: { shape: "bay" } });
  });

  it("has a roof that slopes up from every face, and stops the house's eaves on either side", () => {
    const p = home(1, true);
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    const [main, bay] = floorRoofs(p, 0);
    expect(bay.edges.filter((e) => !e.side)).toHaveLength(2);
    // level along the wall's outside face all the way round the front
    for (const e of bay.edges.filter((x) => x.side !== "back")) {
      expect(planeHeight(bay.faces.find((f) => f.plane.n[0] === e.n[0] && f.plane.n[1] === e.n[1])!.plane, e.wa[0], e.wa[1])).toBeCloseTo(0.002, 6);
    }
    const front = main.edges.find((e) => e.side === "front")!;
    expect(front.gaps).toHaveLength(1);
    expect(front.gaps[0][1] - front.gaps[0][0]).toBeCloseTo(2.4 + 2 * T * (Math.SQRT2 - 1), 2);
    expect(main.edges.filter((e) => e.gaps.length)).toEqual([front]);
    const whole = eaveLines(floorRoofs(home(1, true), 0)[0]), split = eaveLines(main);
    expect(split).toHaveLength(whole.length + 1);
  });

  it("isn't seen in rooms that merely have corners", () => {
    // an L, a wide wing, a room with one cut corner, and a bay pulled out of shape
    expect(findBays([[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]])).toEqual([]);
    expect(findBays([[0, 0], [8, 0], [8, 4], [6.5, 4], [6.5, 6], [1.5, 6], [1.5, 4], [0, 4]])).toEqual([]);
    expect(findBays([[0, 0], [5, 0], [5, 3], [4, 4], [0, 4]])).toEqual([]);
    const p = home(1);
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    room(p).points[findBays(room(p).points)[0].edge + 1][0] += 0.3;
    expect(findBays(room(p).points)).toEqual([]);
  });
});

describe("walls at a corner that isn't square", () => {
  it("reach to where their outside faces meet", () => {
    const p = home(1);
    p.floors[0].openings = [];
    addBay(p, 0, "a0", 2, 2.5, { kind: "canted", w: 2.4, d: 0.6 });
    const { walls } = layoutWalls(p.floors[0], p.settings);
    const front = walls.find((w) => Math.abs(w.a[1] - 4.6) < 1e-6 && Math.abs(w.b[1] - 4.6) < 1e-6)!;
    expect(front.extendStart).toBeCloseTo(T * Math.tan(Math.PI / 8), 6);
    expect(front.extendEnd).toBeCloseTo(T * Math.tan(Math.PI / 8), 6);
  });
});
