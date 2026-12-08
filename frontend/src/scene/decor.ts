// Seasonal decorations (plan settings.decorations): fairy lights along the eaves and round
// Christmas trees, and pumpkins by the front door. The lights are points, four numbers each (x, y, z
// in the world, then a colour: 0.. round the lights' colours, -1 a pumpkin's candle); the viewer
// draws them all as halos in the night look, in the one instanced draw call the lamps' halos use.
import { outwardNormal, pointInPolygon } from "../model/geom";
import type { Floor, Furniture } from "../model/plan";
import { eaveLines, type RoofModel } from "./roofs";

/** Warm white, and the coloured lights in turn (linear RGB, as the halos add them up). */
export const WARM: [number, number, number] = [1, 0.66, 0.32];
export const COLOURS: [number, number, number][] = [[1, 0.1, 0.06], [0.14, 0.8, 0.22], [1, 0.5, 0.06], [0.18, 0.36, 1]];
export const CANDLE: [number, number, number] = [1, 0.42, 0.08];

/** Lights hanging under each eave's gutter, sagging a little between hooks. */
export function eaveLights(models: RoofModel[], out: number[]): void {
  let n = 0;
  for (const m of models) {
    for (const e of eaveLines(m)) {
      const count = Math.max(2, Math.round(e.len / 0.3));
      for (let i = 0; i <= count; i++) {
        const s = (e.len * i) / count;
        const sag = 0.05 * Math.sin(Math.PI * ((s / 1.2) % 1));
        out.push(e.a[0] + e.dir[0] * s + e.out[0] * 0.07, e.a[1] - 0.1 - sag, e.a[2] + e.dir[1] * s + e.out[1] * 0.07, n++ % 4);
      }
    }
  }
}

/** Lights wound round a Christmas tree (scene/furniture-lib.ts), from near its foot to its top. */
export function treeLights(item: Furniture, bottom: number, out: number[]): void {
  const { w, h } = item;
  // the outside of its three tiers of branches at a height above its foot
  const reach = (y: number) => {
    let r = 0;
    for (const [y0, th, r0, top] of [[0.35, 0.38, 0.5, 0.45], [0.35 + h * 0.3, 0.33, 0.375, 0.35], [0.35 + h * 0.56, 0, 0.25, 0]]) {
      const tall = th ? h * th : h - y0;
      if (y >= y0 && y <= y0 + tall) r = Math.max(r, w * r0 * (1 - ((y - y0) / tall) * (1 - top)));
    }
    return r;
  };
  const turns = 5.5;
  const count = Math.round(h * 26);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const y = 0.42 + (h - 0.55) * t;
    const a = t * turns * Math.PI * 2;
    const r = reach(y) + 0.03;
    out.push(item.x + Math.cos(a) * r, bottom + y, item.z + Math.sin(a) * r, i % 4);
  }
}

/**
 * Where the pumpkins go: just outside the front door (the storey's outside door lowest on the plan),
 * two on one side of it and one on the other, facing out. None without an outside door.
 */
export function frontPumpkins(floor: Floor): Furniture[] {
  let best: { p: [number, number]; n: [number, number]; dir: [number, number]; w: number } | null = null;
  for (const o of floor.openings) {
    const room = floor.rooms.find((r) => r.id === o.room_id);
    if (o.kind !== "door" || !room) continue;
    const a = room.points[o.edge], b = room.points[(o.edge + 1) % room.points.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dir: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p: [number, number] = [a[0] + dir[0] * o.offset, a[1] + dir[1] * o.offset];
    const n = outwardNormal(room.points, o.edge);
    if (floor.rooms.some((r) => pointInPolygon([p[0] + n[0] * 0.5, p[1] + n[1] * 0.5], r.points))) continue;
    if (!best || p[1] > best.p[1]) best = { p, n, dir, w: o.width };
  }
  if (!best) return [];
  const { p, n, dir, w } = best;
  const rotation = Math.round((Math.atan2(-n[0], n[1]) * 180) / Math.PI);
  return [[1, 0.36, 0.42], [1, 0.26, 0.82], [-1, 0.3, 0.45]].map(([side, size, along], i) => ({
    id: `pumpkin_${i}`, type: "pumpkin", rotation: rotation + i * 25, w: size, d: size, h: size * 0.8,
    x: p[0] + n[0] * 0.38 + dir[0] * side * (w / 2 + along), z: p[1] + n[1] * 0.38 + dir[1] * side * (w / 2 + along),
  }));
}
