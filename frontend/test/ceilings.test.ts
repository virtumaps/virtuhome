import { describe, expect, it } from "vitest";
import { normalizePlan, type Plan } from "../src/model/plan";
import { buildCeilings, SLAB, stairwells } from "../src/scene/build";
import { pointInPolygon } from "../src/model/geom";

const room = (id: string, x: number, w: number, extra = {}) => ({ id, name: id, area_id: null, points: [[x, 0], [x + w, 0], [x + w, 4], [x, 4]], ...extra });
const house = (upstairs: object[], furniture: object[] = []): Plan => normalizePlan({
  version: 1,
  settings: { wall_exterior: 0.3, wall_interior: 0.12, north: 0, theme: "day" },
  floors: [
    { id: "g", name: "Ground", elevation: 0, height: 2.6, rooms: [room("hall", 0, 4), room("annex", 4, 3)], openings: [], furniture, devices: [], walls: [] },
    { id: "f", name: "First", elevation: 2.6, height: 2.4, rooms: upstairs, openings: [], furniture: [], devices: [], walls: [] },
  ],
});
/** The heights of a room's ceiling, and its area. */
const ceiling = (plan: Plan, fi: number, ri: number) => {
  const g = buildCeilings(plan, fi, [1, 1, 1]);
  const ys = new Set<number>();
  let area = 0;
  for (let i = 0; i < g.idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => g.idx[i + k]);
    if (g.room[a] !== ri) continue;
    const [p, q, r] = [a, b, c].map((v) => g.pos.slice(v * 3, v * 3 + 3));
    ys.add(+p[1].toFixed(3));
    area += Math.abs((q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2])) / 2;
  }
  return { ys: [...ys], area, geo: g };
};

describe("ceilings, for looking out of a lens", () => {
  it("hang under the floor above, and at the tops of the walls where there is none", () => {
    const plan = house([room("bed", 0, 4)]);
    expect(ceiling(plan, 0, 0).ys).toEqual([+(2.6 - SLAB - 0.005).toFixed(3)]);
    expect(ceiling(plan, 0, 1).ys).toEqual([2.595]);
    expect(ceiling(plan, 1, 0).ys).toEqual([4.995]);
    expect(ceiling(plan, 0, 0).area).toBeCloseTo(16);
    // they face down
    const { geo } = ceiling(plan, 0, 0);
    for (let i = 1; i < geo.nrm.length; i += 3) expect(geo.nrm[i]).toBe(-1);
  });

  it("keep below a room stepped down above them, and are open over stairs", () => {
    expect(ceiling(house([room("bed", 0, 4, { level: -0.3 })]), 0, 0).ys).toEqual([+(2.3 - SLAB - 0.005).toFixed(3)]);
    const plan = house([room("landing", 0, 4)], [{ id: "s", type: "stairs", x: 2, z: 2, w: 0.9, d: 3, h: 2.6, rotation: 0 }]);
    const wells = stairwells(plan, 1);
    expect(wells.length).toBeGreaterThan(0);
    const { area, geo } = ceiling(plan, 0, 0);
    expect(area).toBeLessThan(14.5);
    for (let i = 0; i < geo.idx.length; i += 3) {
      const mid = [0, 2].map((k) => [0, 1, 2].reduce((s, j) => s + geo.pos[geo.idx[i + j] * 3 + k] / 3, 0)) as [number, number];
      for (const w of wells) expect(pointInPolygon(mid, w.hole)).toBe(false);
    }
  });

  it("close again where a room upstairs keeps its floor over the lower steps", () => {
    const stairs = [{ id: "s", type: "stairs", x: 2, z: 2, w: 0.9, d: 3, h: 2.6, rotation: 0 }];
    const part = (id: string, z0: number, z1: number) => ({ id, name: id, area_id: null, points: [[0, z0], [4, z0], [4, z1], [0, z1]] });
    const open = ceiling(house([room("landing", 0, 4)], stairs), 0, 0).area;
    const plan = house([part("a", 0, 2), part("b", 2, 4)], stairs);
    const [well] = stairwells(plan, 1);
    expect(well.room).toBeGreaterThanOrEqual(0);
    const { area, ys } = ceiling(plan, 0, 0);
    expect(area).toBeGreaterThan(open + 0.3);
    expect(area).toBeLessThan(15.9);
    expect(ys).toEqual([+(2.6 - SLAB - 0.005).toFixed(3)]);
  });
});
