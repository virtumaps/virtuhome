import { describe, expect, it } from "vitest";
import { decorShown, normalizePlan, type DecorationSettings, type Plan } from "../src/model/plan";
import { buildFloor } from "../src/scene/build";
import { frontPumpkins, treeLights } from "../src/scene/decor";
import { DAY, NIGHT } from "../src/scene/palette";
import { DEMO_PLAN } from "../src/demo/plan";

const demo = () => normalizePlan(structuredClone(DEMO_PLAN));
const decorated = (d: Partial<DecorationSettings>): Plan => {
  const p = demo();
  p.settings.decorations = { christmas: "off", halloween: "off", ...d };
  return normalizePlan(p);
};

describe("decorations in the plan", () => {
  it("are left out of plans that have none, and filled in where they are", () => {
    expect(normalizePlan({ version: 1, floors: [] }).settings.decorations).toBeUndefined();
    // the demo house's come out in their seasons
    expect(demo().settings.decorations).toEqual({ christmas: "season", halloween: "season", entity: null, colours: false, twinkle: true });
    const p = normalizePlan({ version: 1, floors: [], settings: { decorations: { christmas: "season", halloween: "always", twinkle: false } } });
    expect(p.settings.decorations).toEqual({ christmas: "season", halloween: "off", entity: null, colours: false, twinkle: false });
    expect(normalizePlan(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it("show in their season: Christmas 1 December to 6 January, Halloween 15 October to 1 November", () => {
    const xmas = (m: number, d: number) => decorShown("season", "christmas", m, d);
    const halloween = (m: number, d: number) => decorShown("season", "halloween", m, d);
    expect([xmas(10, 30), xmas(11, 1), xmas(11, 25), xmas(0, 6), xmas(0, 7)]).toEqual([false, true, true, true, false]);
    expect([halloween(9, 14), halloween(9, 15), halloween(9, 31), halloween(10, 1), halloween(10, 2)]).toEqual([false, true, true, true, false]);
    expect([decorShown("on", "christmas", 6, 1), decorShown("off", "christmas", 11, 24), decorShown(undefined, "halloween", 9, 31)]).toEqual([true, false, false]);
  });
});

describe("drawing them", () => {
  it("adds nothing while they are off", () => {
    const fb = buildFloor(decorated({}), 0, NIGHT, { low: false });
    expect(fb.lights.length + fb.eaveLights.length).toBe(0);
  });

  it("hangs lights under the eaves of each storey's roofs, four numbers each", () => {
    const plan = decorated({ christmas: "on" });
    const eaves = plan.floors.map((_, i) => buildFloor(plan, i, NIGHT, { low: true }).eaveLights);
    const all = eaves.flat();
    expect(all.length % 4).toBe(0);
    expect(all.length / 4).toBeGreaterThan(60);
    // under the gutters: above the ground floor's ceiling, below the roofs' ridges
    for (let i = 0; i < all.length; i += 4) {
      expect(all[i + 1]).toBeGreaterThan(2);
      expect(all[i + 1]).toBeLessThan(9);
      expect([0, 1, 2, 3]).toContain(all[i + 3]);
    }
  });

  it("winds lights round a Christmas tree, inside its spread and up to its top", () => {
    const out: number[] = [];
    treeLights({ id: "t", type: "christmas_tree", x: 2, z: 3, rotation: 0, w: 1.1, d: 1.1, h: 2 }, 0, out);
    expect(out.length / 4).toBe(52);
    for (let i = 0; i < out.length; i += 4) {
      expect(Math.hypot(out[i] - 2, out[i + 2] - 3)).toBeLessThan(0.6);
      expect(out[i + 1]).toBeGreaterThan(0.4);
      expect(out[i + 1]).toBeLessThan(2);
    }
  });

  it("puts three pumpkins outside the front door, on the ground floor only", () => {
    const plan = decorated({ halloween: "on" });
    const pumpkins = frontPumpkins(plan.floors[0]);
    expect(pumpkins.length).toBe(3);
    // the demo's front door is in the hall's front wall, at z 7.4: the pumpkins stand outside it
    for (const p of pumpkins) {
      expect(p.z).toBeGreaterThan(7.4);
      expect(plan.floors[0].rooms.some((r) => r.points.length && p.x > Math.min(...r.points.map((q) => q[0])) && p.x < Math.max(...r.points.map((q) => q[0])) && p.z > Math.min(...r.points.map((q) => q[1])) && p.z < Math.max(...r.points.map((q) => q[1])))).toBe(false);
    }
    const ground = buildFloor(plan, 0, DAY, { low: true });
    const upstairs = buildFloor(plan, 1, DAY, { low: true });
    expect(ground.lights.filter((_, i) => i % 4 === 3 && ground.lights[i] === -1).length).toBe(3);
    expect(upstairs.lights.length).toBe(0);
    // they are drawn into the storey's own mesh: no draw call of their own
    const off = buildFloor(demo(), 0, DAY, { low: true });
    expect(ground.opaque.idx.length).toBeGreaterThan(off.opaque.idx.length);
  });

  it("lights placed Christmas trees and pumpkins only while their decoration shows", () => {
    const p = decorated({ christmas: "on", halloween: "on" });
    p.floors[0].furniture.push({ id: "tree", type: "christmas_tree", x: -1, z: 1, rotation: 0, w: 1.1, d: 1.1, h: 2 });
    const on = buildFloor(p, 0, NIGHT, { low: false });
    expect(on.lights.filter((_, i) => i % 4 === 3 && on.lights[i] >= 0).length).toBe(52);
    p.settings.decorations!.christmas = "off";
    const off = buildFloor(p, 0, NIGHT, { low: false });
    expect(off.lights.filter((_, i) => i % 4 === 3 && off.lights[i] >= 0).length).toBe(0);
  });
});
