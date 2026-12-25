import { describe, expect, it } from "vitest";
import { baysPlan, FOLD_VARIANTS } from "../dev/bays-plan";
import { importSimple } from "../src/import/simple";
import type { Opening } from "../src/model/plan";
import { controlsFor, FOLD_LEAVES, foldLeaves, foldLine } from "../src/scene/joinery";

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
