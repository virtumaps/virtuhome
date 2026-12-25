import { describe, expect, it } from "vitest";
import { STAIR_VARIANTS, stairsPlan } from "../dev/stairs-plan";
import { Collider } from "../src/editor/collide";
import { furnitureFor } from "../src/import/names";
import { area, pointInPolygon } from "../src/model/geom";
import type { Furniture, Plan, Vec2 } from "../src/model/plan";
import { buildFloor, stairwells } from "../src/scene/build";
import { FURNITURE } from "../src/scene/furniture-lib";
import { DAY } from "../src/scene/palette";
import { balustradeOf, balustradeSide, moveTurn, stairLayout, STAIR_SHAPES, stepsFor, turnRange } from "../src/scene/stairs";

const TYPES = Object.keys(STAIR_SHAPES);
const piece = (type: string, o: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = FURNITURE[type].size;
  return { id: "s", type, x: 0, z: 0, rotation: 0, w, d, h, ...o };
};
/** A point of the piece's own frame on the plan. */
const onPlan = (x: Furniture, [lx, lz]: Vec2): Vec2 => {
  const r = (x.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), m = x.mirror ? -1 : 1;
  return [x.x + c * lx * m - s * lz, x.z + s * lx * m + c * lz];
};
const middle = (pts: Vec2[]): Vec2 => [pts.reduce((m, p) => m + p[0], 0) / pts.length, pts.reduce((m, p) => m + p[1], 0) / pts.length];

/** Whether a floor's mesh has floor at a point: a triangle facing up at the floor's height. */
function floorAt(plan: Plan, fi: number): (p: Vec2) => boolean {
  const g = buildFloor(plan, fi, DAY, { low: false }).opaque, y = plan.floors[fi].elevation;
  const tris: Vec2[][] = [];
  for (let i = 0; i < g.idx.length; i += 3) {
    const v = [g.idx[i], g.idx[i + 1], g.idx[i + 2]];
    if (v.every((k) => Math.abs(g.pos[k * 3 + 1] - y) < 1e-4 && g.nrm[k * 3 + 1] > 0.9)) tris.push(v.map((k) => [g.pos[k * 3], g.pos[k * 3 + 2]]));
  }
  return (p) => tris.some((t) => pointInPolygon(p, t));
}

describe("the steps of stairs", () => {
  it("climb the whole height evenly, whatever the shape", () => {
    for (const type of TYPES) for (const h of [2.4, 2.6, 3.1]) {
      const { steps, rise, before, after, turn } = stairLayout(piece(type, { h }));
      expect(steps.length, type).toBe(stepsFor(h));
      expect(before + turn + after, type).toBe(steps.length);
      steps.forEach((s, i) => expect(s.top, `${type} step ${i}`).toBeCloseTo(i === steps.length - 1 ? h - 0.01 : rise * (i + 1)));
    }
  });

  it("stay within the piece, and none lies over another", () => {
    for (const type of TYPES.filter((t) => t !== "stairs_spiral")) {
      const x = piece(type), { steps } = stairLayout(x);
      for (const p of steps.flatMap((s) => s.pts)) {
        expect(Math.abs(p[0]), type).toBeLessThanOrEqual(x.w / 2 + 1e-9);
        expect(Math.abs(p[1]), type).toBeLessThanOrEqual(x.d / 2 + 1e-9);
      }
      steps.forEach((s, i) => steps.forEach((o, j) => i !== j && expect(pointInPolygon(middle(s.pts), o.pts), `${type} ${i} in ${j}`).toBe(false)));
    }
  });

  it("follow one another: every step touches the next", () => {
    for (const type of TYPES) {
      const { steps } = stairLayout(piece(type));
      for (let i = 1; i < steps.length; i++) {
        const near = steps[i].pts.some((p) => steps[i - 1].pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06)) || steps[i].pts.some((p) => pointInPolygon(p, steps[i - 1].pts));
        expect(near, `${type} step ${i}`).toBe(true);
      }
    }
  });

  it("have three kite winders that fill the corner", () => {
    const { steps, before, flight } = stairLayout(piece("stairs_winder"));
    const winders = steps.slice(before, before + 3);
    expect(winders.reduce((m, s) => m + area(s.pts), 0)).toBeCloseTo(flight * flight);
  });

  it("stand up to sizes that make no sense", () => {
    for (const type of TYPES) for (const o of [{ w: 0, d: 0 }, { w: 0.1, d: 5 }, { h: 0 }, { flight: 9 }, { flight: Number.NaN, turn_at: -4 }, { turn_at: 99 }]) {
      const parts = FURNITURE[type].build(o.w ?? 1, o.d ?? 1, o.h ?? 2.6, piece(type, { ...o, balustrade: "spindles", balustrade_side: "both" } as Partial<Furniture>));
      for (const p of parts) for (const v of [p.x, p.y, p.z, p.w, p.h, p.d, p.shear ?? 0, p.yaw ?? 0]) expect(Number.isFinite(v), `${type} ${JSON.stringify(o)}`).toBe(true);
      expect(parts.length).toBeLessThan(2000);
    }
  });
});

describe("where stairs turn", () => {
  it("moves a step at a time from one flight to the other, the corner staying where it is", () => {
    for (const type of ["stairs_l", "stairs_winder"]) for (const rotation of [0, 90, 200]) for (const mirror of [false, true]) {
      const x = piece(type, { x: 3, z: 2, rotation, mirror });
      const corner = () => onPlan(x, [-x.w / 2, -x.d / 2]);
      const was = corner(), depth = stairLayout(x).going[1];
      const { before } = stairLayout(x);
      for (const k of [before + 1, before + 2, before + 1]) {
        moveTurn(x, k);
        expect(stairLayout(x).before, type).toBe(k);
        const at = corner();
        expect(Math.hypot(at[0] - was[0], at[1] - was[1]), type).toBeLessThan(0.002);
        expect(Math.abs(stairLayout(x).going[0] - depth), type).toBeLessThan(0.02);
      }
      expect(x.turn_at).toBeUndefined();
    }
  });

  it("leaves a U-shaped stairs' size alone", () => {
    const x = piece("stairs_u"), { w, d } = x;
    moveTurn(x, 9);
    expect([x.w, x.d, x.turn_at, stairLayout(x).before]).toEqual([w, d, 9, 9]);
    moveTurn(x, 99);
    expect(x.turn_at).toBe(turnRange(x)[1]);
  });

  it("has its balustrade on the inside of the turn, unless told, and a spiral with slim bars", () => {
    expect(balustradeSide(piece("stairs_l"))).toBe("right");
    expect(balustradeSide(piece("stairs_l", { mirror: true }))).toBe("left");
    // straight stairs keep theirs on the right, mirrored or not, as older plans have it
    expect(balustradeSide(piece("stairs", { mirror: true }))).toBe("right");
    expect(balustradeSide(piece("stairs_l", { balustrade_side: "both" }))).toBe("both");
    expect(balustradeOf("stairs_spiral")).toBe("bars");
    expect(balustradeOf("stairs_spiral", { balustrade: "none" })).toBe("none");
    expect(balustradeOf("stairs_l")).toBe("none");
  });
});

describe("the stairwell over stairs that turn", () => {
  const plan = stairsPlan();
  const wells = stairwells(plan, 1);
  const hasFloor = floorAt(plan, 1);

  it("opens in the room they arrive in", () => {
    STAIR_VARIANTS.forEach(([name], i) => {
      const own = wells.filter((w) => w.stairs === `s_${i}`);
      expect(own.length, name).toBeGreaterThan(0);
      for (const w of own) expect(plan.floors[1].rooms[w.room].name, name).toBe(`Over ${name}`);
    });
  });

  it("is over every step, and nowhere else: the floor is whole up to the stairs' shape", () => {
    plan.floors[0].furniture.forEach((x, i) => {
      const name = STAIR_VARIANTS[i][0], lay = stairLayout(x);
      for (const s of lay.steps) expect(hasFloor(onPlan(x, middle(s.pts))), `${name}: floor over a step`).toBe(false);
      // a point of the room is open exactly where one of its wells is
      const own = wells.filter((w) => w.stairs === x.id);
      const [[x0, z0], , [x1, z1]] = plan.floors[1].rooms[i].points;
      const wrong: string[] = [];
      for (let px = x0 + 0.137; px < x1; px += 0.15) for (let pz = z0 + 0.131; pz < z1; pz += 0.15) {
        if (hasFloor([px, pz]) === own.some((w) => pointInPolygon([px, pz], w.hole))) wrong.push(`${px.toFixed(2)},${pz.toFixed(2)}`);
      }
      expect(wrong, name).toEqual([]);
      // and the wells are no bigger than the stairs need: 4 cm round them
      const steps = lay.steps.reduce((m, s) => m + area(s.pts), 0), open = own.reduce((m, w) => m + area(w.hole), 0);
      if (STAIR_SHAPES[x.type] !== "spiral") expect(open, name).toBeLessThan(steps * 1.25);
    });
  });

  it("has floor to step off onto", () => {
    plan.floors[0].furniture.forEach((x, i) => {
      if (STAIR_SHAPES[x.type] !== "spiral") expect(hasFloor(onPlan(x, stairLayout(x).off)), STAIR_VARIANTS[i][0]).toBe(true);
    });
  });
});

describe("furniture beside stairs that turn", () => {
  it("fits in the nook they leave, and not on their steps", () => {
    const plan = stairsPlan();
    const chest: Furniture = { id: "chest", type: "dresser", x: 0, z: 0, rotation: 0, w: 0.8, d: 0.5, h: 0.9 };
    plan.floors[0].furniture.push(chest);
    // in front of the upper flight, beside the lower one
    const nook: Vec2 = [1.7, 1.6];
    [chest.x, chest.z] = nook;
    const place = (to: Vec2) => new Collider(plan, 0, "chest").place(null, to);
    const [nx, nz] = place(nook);
    expect(Math.hypot(nx - nook[0], nz - nook[1])).toBeLessThan(0.01);
    const [sx, sz] = place([1.6, 0.4]);
    expect(Math.hypot(sx - 1.6, sz - 0.4)).toBeGreaterThan(0.2);
  });
});

describe("spiral stairs from other programs", () => {
  it("come in as spiral stairs", () => {
    for (const name of ["Spiral staircase", "Wendeltreppe", "Escalier en colimaçon", "Scala a chiocciola", "Spiltrap"]) expect(furnitureFor(name, {}), name).toBe("stairs_spiral");
    expect(furnitureFor("Staircase", {})).toBe("stairs");
  });
});
