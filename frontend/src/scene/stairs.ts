// Stairs: straight, with a quarter landing (L), a half landing (U), kite winders, or spiral. One layout
// (stairLayout) says where every step is; the 3D steps, the stairwell in the floor above (scene/build.ts),
// the 2D plan's symbol and the balustrade all follow it. Loaded with the furniture library.
import type { Furniture, Vec2 } from "../model/plan";
import type { Key, PlainKey } from "../i18n";
import type { FurnitureType, Part, Role } from "./furniture-lib";

/** How stairs turn on their way up. */
export type StairShape = "straight" | "l" | "u" | "winder" | "spiral";

export const STAIR_SHAPES: Record<string, StairShape> = {
  stairs: "straight", stairs_l: "l", stairs_u: "u", stairs_winder: "winder", stairs_spiral: "spiral",
};

export const isStairs = (type: string): boolean => type in STAIR_SHAPES;

/** Balustrade styles and their names in the table. */
export const BALUSTRADES = {
  none: "balustrade.none", spindles: "balustrade.spindles", bars: "balustrade.bars", glass: "balustrade.glass", panel: "balustrade.panel",
} as const satisfies Record<string, Key>;

export const BALUSTRADE_MATERIALS = {
  primed: { label: "balustrade.primed", role: "primed", color: 0xf3f2ee },
  pine: { label: "balustrade.pine", role: "pine", color: 0xd9a865 },
  softwood: { label: "balustrade.softwood", role: "softwood", color: 0xe6cfa3 },
  oak: { label: "balustrade.oak", role: "oak", color: 0xc39a6c },
  walnut: { label: "balustrade.walnut", role: "walnut", color: 0x6e4f38 },
  black: { label: "balustrade.black", role: "blackMetal", color: 0x2a2b2e },
  steel: { label: "balustrade.steel", role: "metal", color: 0xb9bec4 },
} as const satisfies Record<string, { label: Key; role: Role; color: number }>;

export type BalustradeStyle = keyof typeof BALUSTRADES;
export type BalustradeMaterial = keyof typeof BALUSTRADE_MATERIALS;

/** The material a balustrade style comes in unless changed. */
export const BALUSTRADE_DEFAULT: Record<Exclude<BalustradeStyle, "none">, BalustradeMaterial> = {
  spindles: "primed", bars: "black", glass: "steel", panel: "primed",
};

/** The balustrade stairs have: a spiral comes with slim bars, the others with none until one is picked. */
export function balustradeOf(type: string, item?: Pick<Furniture, "balustrade">): BalustradeStyle {
  const style = item?.balustrade ?? (STAIR_SHAPES[type] === "spiral" ? "bars" : "none");
  return style in BALUSTRADES ? style : "none";
}

/** The side of the balustrade going up: the right, or for stairs that turn the inside of the turn. */
export function balustradeSide(x: Pick<Furniture, "type" | "mirror" | "balustrade_side">): "left" | "right" | "both" {
  return x.balustrade_side ?? (x.type !== "stairs" && x.mirror ? "left" : "right");
}

// -------------------------------------------------------------------- where the steps are

/** One step: its outline seen from above, and how high its top is. */
export interface Step {
  pts: Vec2[];
  top: number;
  /** Rectangular steps: their middle, width across the flight and going, and which way their front faces (degrees, as Part.yaw). */
  rect?: { x: number; z: number; w: number; d: number; yaw: number };
  /** Winders and spiral treads: the way back down, across their front edge. */
  back?: Vec2;
}

export interface StairLayout {
  shape: StairShape;
  /** Every step, bottom to top. In the piece's own frame: up starts at the front (+z), and turns right. */
  steps: Step[];
  rise: number;
  /** Steps in the flight before the turn and after it, and those the turn itself takes (a landing is one). */
  before: number;
  after: number;
  turn: number;
  /** The going (depth) of a step before the turn and after it (m). */
  going: [number, number];
  /** How wide the stairs are across a flight (a spiral's radius). */
  flight: number;
  /** What the floor above opens over: convex outlines side by side, with room at the sides for the balustrade. */
  wells: Vec2[][];
  /** Where you step off at the top, and a point over the top step. */
  off: Vec2;
  over: Vec2;
  /** The way up along the middle of the steps, for the 2D plan's arrow. */
  path: Vec2[];
}

/** The stairwell reaches this far past the stairs' sides and foot (m). */
const WELL = 0.04;
/** U-shaped stairs' two flights are this far apart unless their width says otherwise (m). */
const GAP = 0.04;
const SPIRAL_POLE = 0.05;
/** The usual width of a flight in stairs that turn (m). */
export const FLIGHT = 0.85;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const num = (v: unknown): number | null => (typeof v === "number" && isFinite(v) ? v : null);

/** How far round each step of a spiral goes: up to 30°, and in all five sixths of a turn, to step off where you came in. */
const spiralStep = (n: number): number => Math.min(Math.PI / 6, (Math.PI * 5) / 3 / n);

/** How many steps climb h: about 19 cm each. */
export const stepsFor = (h: number): number => Math.max(3, Math.round(h / 0.19));

const rectangle = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A piece's size, never so small that its steps have no depth. */
const sizeOf = (x: { w: number; d: number; h: number }): [number, number, number] => [Math.max(0.1, x.w), Math.max(0.1, x.d), Math.max(0.1, x.h)];

/** Where a piece's steps are, in its own frame (not mirrored). */
export function stairLayout(x: Pick<Furniture, "type" | "w" | "d" | "h" | "turn_at" | "flight">): StairLayout {
  const shape = STAIR_SHAPES[x.type] ?? "straight";
  const [w, d, h] = sizeOf(x);
  const n = stepsFor(h), rise = h / n;
  // the top step stops a centimetre short, so it does not fight the floor of the storey above for pixels
  const top = (i: number) => (i >= n - 1 ? h - 0.01 : rise * (i + 1));
  const x0 = -w / 2, z0 = -d / 2;
  const steps: Step[] = [];
  const rect = (a: number, b: number, c: number, e: number, yaw: number) => {
    const across = yaw === 90 ? [e - b, c - a] : [c - a, e - b];
    steps.push({ pts: rectangle(a, b, c, e), top: top(steps.length), rect: { x: (a + c) / 2, z: (b + e) / 2, w: across[0], d: across[1], yaw } });
  };
  const wells: Vec2[][] = [];
  const well = (a: number, b: number, c: number, e: number) => {
    if (c - a > 0.001 && e - b > 0.001) wells.push(rectangle(a, b, c, e));
  };

  if (shape === "straight") {
    const g = d / n;
    for (let i = 0; i < n; i++) rect(x0, d / 2 - g * (i + 1), -x0, d / 2 - g * i, 0);
    // longer at the foot, flush with the top step, where the landing begins
    well(x0 - WELL, z0, -x0 + WELL, d / 2 + WELL);
    return { shape, steps, rise, before: n, after: 0, turn: 0, going: [g, g], flight: w, wells, off: [0, z0 - 0.25], over: [0, z0 + 0.1], path: [[0, d / 2 - g / 2], [0, z0 + g / 2]] };
  }

  if (shape === "spiral") {
    const r = Math.min(w, d) / 2;
    const a = spiralStep(n);
    const at = (q: number, t: number): Vec2 => [-Math.cos(t) * q, -Math.sin(t) * q];
    for (let i = 0; i < n; i++) {
      // its front reaches a little over the step below
      const from = i * a - 0.02 / r, mid = (i + 0.5) * a, to = (i + 1) * a;
      const pts = [at(SPIRAL_POLE * 0.6, from), at(r, from), at(r, mid), at(r, to), at(SPIRAL_POLE * 0.6, to)];
      steps.push({ pts, top: top(i), back: [-Math.sin(from), Math.cos(from)] });
    }
    const out = r + WELL, last = (n - 0.5) * a;
    wells.push(Array.from({ length: 16 }, (_, k) => at(out / Math.cos(Math.PI / 16), (k * Math.PI) / 8)));
    // the well goes all the way round, so it opens the room the top step is in, whichever way it is turned
    const over = at(r * 0.7, last);
    return { shape, steps, rise, before: n, after: 0, turn: 0, going: [a * r * 0.67, a * r * 0.67], flight: r, wells, off: over, over, path: steps.map((_, i) => at(r * 0.6, (i + 0.5) * a)) };
  }

  if (shape === "u") {
    const flight = clamp(num(x.flight) ?? (w - GAP) / 2, 0.3, w / 2);
    const landing = Math.min(flight, d * 0.6);
    const free = n - 1;
    const before = clamp(Math.round(num(x.turn_at) ?? free / 2), 0, free), after = free - before;
    const g = (d - landing) / Math.max(before, after, 1);
    const x1 = x0 + flight, x2 = -x0 - flight, z1 = z0 + landing;
    for (let i = 0; i < before; i++) rect(x0, z1 + g * (before - i - 1), x1, z1 + g * (before - i), 0);
    rect(x0, z0, -x0, z1, 0);
    for (let i = 0; i < after; i++) rect(x2, z1 + g * i, -x0, z1 + g * (i + 1), 180);
    // both flights and the landing back to where the shorter one ends, then the longer one's rest
    const foot = z1 + g * before + WELL, end = z1 + g * after;
    const both = Math.min(foot, end);
    well(x0 - WELL, z0 - WELL, -x0 + WELL, both);
    if (foot > both + WELL + 0.001) well(x0 - WELL, both, x1 + Math.min(WELL, (x2 - x1) / 2), foot);
    if (end > both + 0.001) well(x2 - Math.min(WELL, (x2 - x1) / 2), both, -x0 + WELL, end);
    const mid = (x2 - x0) / 2, turnAt = z0 + landing / 2;
    const path: Vec2[] = [[-mid, before ? foot - WELL - g / 2 : turnAt], [-mid, turnAt], [mid, turnAt], [mid, after ? end - g / 2 : turnAt]];
    return { shape, steps, rise, before, after, turn: 1, going: [g, g], flight, wells, off: [mid, end + 0.25], over: [mid, end - 0.1], path };
  }

  // a quarter turn: up the left side from the front, then along the back to the right
  const turn = shape === "l" ? 1 : 3;
  const flight = clamp(num(x.flight) ?? FLIGHT, 0.3, Math.min(w, d));
  const free = n - turn;
  const l1 = d - flight, l2 = w - flight;
  // as many steps before the turn as there is room for: the piece's width and depth say where it turns
  const before = l1 < 0.05 ? 0 : l2 < 0.05 ? free : Math.round((free * l1) / (l1 + l2));
  const after = free - before;
  const g1 = before ? l1 / before : 0, g2 = after ? l2 / after : 0;
  const x1 = x0 + flight, z1 = z0 + flight;
  for (let i = 0; i < before; i++) rect(x0, z1 + g1 * (before - i - 1), x1, z1 + g1 * (before - i), 0);
  if (turn === 1) rect(x0, z0, x1, z1, 0);
  else {
    // three kite winders round the inside corner, 30° each
    const edge = (t: number, over = 0): Vec2 => (t < Math.PI / 4 ? [x0, z1 - flight * Math.tan(t) + over / Math.cos(t)] : [x1 - flight / Math.tan(t) - over / Math.sin(t), z0]);
    for (let i = 0; i < 3; i++) {
      const from = (i * Math.PI) / 6, to = ((i + 1) * Math.PI) / 6;
      steps.push({ pts: [[x1, z1], edge(from), ...(i === 1 ? [[x0, z0] as Vec2] : []), i === 2 ? [x1, z0] : edge(to)], top: top(steps.length), back: [-Math.sin(from), Math.cos(from)] });
    }
  }
  for (let i = 0; i < after; i++) rect(x1 + g2 * i, z0, x1 + g2 * (i + 1), z1, 90);
  const foot = z1 + g1 * before + WELL, end = x1 + g2 * after;
  if (after) {
    well(x0 - WELL, z0 - WELL, x1 + WELL, foot);
    well(x1 + WELL, z0 - WELL, end, z1 + WELL);
  } else {
    // the turn is at the top: flush with the last winder there
    well(x0 - WELL, z0 - WELL, x1, z1);
    well(x0 - WELL, z1, x1 + WELL, foot);
  }
  const mid = (z0 + z1) / 2, lane = (x0 + x1) / 2;
  const path: Vec2[] = [[lane, before ? foot - WELL - g1 / 2 : (z1 + mid) / 2], [lane, mid], [after ? end - g2 / 2 : (lane + x1) / 2, mid]];
  return { shape, steps, rise, before, after, turn, going: [g1, g2], flight, wells, off: [end + 0.25, mid], over: [end - 0.1, mid], path };
}

/** The most steps there can be before the turn. */
export function turnRange(x: Pick<Furniture, "type" | "w" | "d" | "h">): [number, number] {
  const shape = STAIR_SHAPES[x.type];
  const free = stepsFor(x.h) - (shape === "winder" ? 3 : 1);
  // winders may start or end the stairs; a landing always has a step up to it and one from it
  return shape === "winder" ? [0, free] : [1, free - 1];
}

/**
 * Moves the turn to after `before` steps. U-shaped stairs keep their size and are told where; L-shaped
 * and winder stairs keep the depth of their steps and grow on one side as they shrink on the other,
 * with the corner they turn in staying where it is.
 */
export function moveTurn(x: Furniture, before: number): void {
  const [lo, hi] = turnRange(x);
  const was = stairLayout(x);
  const k = clamp(Math.round(before), lo, hi);
  if (was.shape === "u") x.turn_at = k;
  if (was.shape !== "l" && was.shape !== "winder") return;
  const free = was.before + was.after;
  const g = (was.going[0] * was.before + was.going[1] * was.after) / Math.max(1, free);
  const w = was.flight + g * (free - k), d = was.flight + g * k;
  const r = (x.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const dx = ((w - x.w) / 2) * (x.mirror ? -1 : 1), dz = (d - x.d) / 2;
  x.x += c * dx - s * dz;
  x.z += s * dx + c * dz;
  x.w = Math.round(w * 1000) / 1000;
  x.d = Math.round(d * 1000) / 1000;
}

// -------------------------------------------------------------------- the parts

const box = (x: number, y: number, z: number, w: number, h: number, d: number, role: Role): Part => ({ shape: "box", x, y, z, w, h, d, role });

/** An outline seen from above, y to y + h. */
function plate(pts: Vec2[], y: number, h: number, role: Role): Part {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const w = x1 - x0 || 1, d = z1 - z0 || 1;
  return { shape: "plate", x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, w, h, d, role, outline: pts.map(([x, z]) => [(x - x0) / w, (z - z0) / d]) };
}

const POST = 0.09, RAIL = 0.9;
/** Left between two stretches of rail that carry on into each other, so their ends don't overlap (m). */
const JOINT = 0.005;

/** Stairs of any shape, with their balustrade. */
function build(type: string, w: number, d: number, h: number, item?: Furniture): Part[] {
  [w, d, h] = sizeOf({ w, d, h });
  const lay = stairLayout({ type, w, d, h, turn_at: item?.turn_at, flight: item?.flight });
  const parts: Part[] = [];
  const thick = Math.min(0.03, lay.rise / 3);
  const lip = (going: number) => Math.min(0.025, going / 6);
  for (const s of lay.steps) {
    // a wooden tread on each step, its nosing over the painted riser below; solid down to the floor
    if (s.rect) {
      const { x, z, w: across, d: going, yaw } = s.rect;
      const turned = yaw ? { yaw } : {};
      const nosing = lip(going), r = (yaw * Math.PI) / 180;
      const [bx, bz] = yaw ? [-Math.sin(r), Math.cos(r)] : [0, 1];
      parts.push({ ...box(x, 0, z, across, s.top - thick, going, "primed"), ...turned });
      parts.push({ ...box(x + (bx * nosing) / 2, s.top - thick, z + (bz * nosing) / 2, across, thick, going + nosing, "wood"), ...turned });
    } else if (lay.shape === "spiral") {
      parts.push(plate(s.pts, s.top - 0.04, 0.04, "wood"));
    } else {
      parts.push(plate(s.pts, 0, s.top - thick, "primed"));
      parts.push(plate(overStep(s, lay, -w / 2, -d / 2), s.top - thick, thick, "wood"));
    }
  }
  const style = item || lay.shape === "spiral" ? balustradeOf(type, item) : "none";
  const role = style === "none" ? "metal" : BALUSTRADE_MATERIALS[item?.balustrade_material ?? BALUSTRADE_DEFAULT[style]]?.role ?? "primed";
  if (lay.shape === "spiral") {
    // the pole, up to the landing's rail
    parts.push({ shape: "cyl", x: 0, y: 0, z: 0, w: SPIRAL_POLE * 2, h: h + RAIL, d: SPIRAL_POLE * 2, role, seg: 12 });
  }
  if (style === "none") return parts;
  if (lay.shape === "straight") parts.push(...straightBalustrade(w, d, h, lay.steps.length, style, role, item!));
  else if (lay.shape === "spiral") parts.push(...spiralBalustrade(lay, style, role));
  else parts.push(...turningBalustrade(lay, w, d, h, style, role, item!));
  return parts;
}

/** A winder's tread: its outline with the front edge moved out over the step below, within the stairs. */
function overStep(s: Step, lay: StairLayout, x0: number, z0: number): Vec2[] {
  // a little less than the other steps', whose front would lie in the face of the newel they turn round
  const nose = Math.min(0.022, lay.flight / 20);
  const [px, pz] = s.pts[0], [bx, bz] = s.back!;
  const [ex, ez] = s.pts[1];
  // where the moved edge meets the side of the stairs its end is on
  const end: Vec2 = Math.abs(ex - x0) < 1e-6 && ez > z0 + 1e-6 ? [ex, ez + nose / bz] : [ex + nose / bx, ez];
  return [[px, pz], [px + bx * nose, pz + bz * nose], end, ...s.pts.slice(1)];
}

/** A stretch of balustrade from a (the lower end) to b, and the height of the line through the nosings at each. */
interface Run {
  a: Vec2;
  b: Vec2;
  ya: number;
  yb: number;
  /** The side its string stands out on, looking at it with the way down towards you: right (+1) or left. */
  out: number;
}

/** A closed string over the ends of the steps, a handrail 90 cm above the nosings, and the infill between them. */
function railing(out: Part[], run: Run, style: Exclude<BalustradeStyle, "none">, role: Role, string = true): void {
  const dx = run.a[0] - run.b[0], dz = run.a[1] - run.b[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.06) return;
  const yaw = (Math.atan2(-dx, dz) * 180) / Math.PI;
  const turned = Math.abs(yaw) > 1e-6 ? { yaw } : {};
  const ux = dx / len, uz = dz / len;
  const mx = (run.a[0] + run.b[0]) / 2, mz = (run.a[1] + run.b[1]) / 2;
  const slope = -(run.yb - run.ya) / len;
  const mid = (run.ya + run.yb) / 2;
  const pitch = (t: number) => mid + slope * t;
  /** A part `t` along the run towards its lower end, `side` to its right. */
  const part = (side: number, t: number, y: number, w: number, h: number, l: number, r: Role, shear = slope): Part => ({
    ...box(mx + ux * t + uz * side, y, mz + uz * t - ux * side, w, h, l, r), ...turned, ...(shear ? { shear } : {}),
  });
  // the string covers the ends of the steps and carries the balustrade; the handrail caps it
  if (string) out.push(part(run.out * 0.0175, 0, mid - 0.3, 0.065, 0.36, len, role));
  out.push(part(0, 0, mid + RAIL - 0.06, 0.065, 0.06, len, role));
  if (style === "spindles" || style === "bars") {
    const t = style === "spindles" ? 0.035 : 0.016;
    const k = Math.max(string ? 2 : 1, Math.round(len / (style === "spindles" ? 0.12 : 0.11)));
    for (let i = 0; i < k; i++) {
      const at = -len / 2 + (len * (i + 0.5)) / k;
      // from inside the string, or standing on the tread, to inside the handrail
      const y = string ? pitch(at) + 0.03 : run.ya - 0.01;
      out.push(part(0, at, y, t, pitch(at) + RAIL - 0.03 - y, t, role, 0));
    }
  } else if (style === "glass") {
    const k = Math.max(1, Math.ceil(len / 1.2));
    const gap = 0.03;
    const l = (len - gap * (k + 1)) / k;
    for (let i = 0; i < k; i++) out.push(part(0, -len / 2 + gap + l / 2 + i * (l + gap), pitch(-len / 2 + gap + l / 2 + i * (l + gap)) + 0.08, 0.012, RAIL - 0.16, l, "glass"));
  } else {
    out.push(part(0, 0, mid + 0.04, 0.03, RAIL - 0.1, len, role));
  }
}

/** Newels at both ends of straight stairs and the balustrade between them. Going up the stairs, "right" is +x. */
function straightBalustrade(w: number, d: number, h: number, n: number, style: Exclude<BalustradeStyle, "none">, role: Role, item: Furniture): Part[] {
  const run = d / n, rise = h / n;
  /** Height of the line through the nosings. */
  const pitch = (z: number) => rise + (d / 2 - z) * (rise / run);
  const side = balustradeSide(item);
  const flip = item.mirror ? -1 : 1;
  const out: Part[] = [];
  const zb = d / 2 - 0.04; // bottom newel, 5 mm proud of the first step
  const zt = -d / 2 + run - 0.04; // top newel, at the top step's nosing
  const z0 = zt + POST / 2, z1 = zb - POST / 2;
  for (const s of side === "both" ? [1, -1] : [side === "left" ? -flip : flip]) {
    const x = s * (w / 2 - 0.02);
    out.push(box(x, 0, zb, POST, pitch(zb) + RAIL + 0.08, POST, role));
    // the top newel rises through the stairwell to the landing's rail height
    out.push(box(x, h - rise - 0.02, zt, POST, rise + RAIL + 0.1, POST, role));
    railing(out, { a: [x, z1], b: [x, z0], ya: pitch(z1), yb: pitch(z0), out: s }, style, role);
  }
  return out;
}

/** Round the inside of the turn, its outside, or both: newels where the rail turns or changes height. */
function turningBalustrade(lay: StairLayout, w: number, d: number, h: number, style: Exclude<BalustradeStyle, "none">, role: Role, item: Furniture): Part[] {
  const out: Part[] = [];
  const { rise, before, after, turn, flight } = lay;
  const [g1, g2] = lay.going;
  const o = 0.02, half = POST / 2;
  const u = lay.shape === "u";
  const x0 = -w / 2, z0 = -d / 2, x1 = x0 + flight, x2 = -x0 - flight;
  const z1 = lay.steps[before].pts.reduce((m, p) => Math.max(m, p[1]), -Infinity);
  const foot = z1 + g1 * before;
  /** The nosing line as the turn begins, and as the flight after it does. */
  const low = rise * (before + 1), high = rise * (before + turn + 1);
  const newel = (x: number, z: number, y0: number, y1: number, pw = POST) => out.push(box(x, y0, z, pw, y1 - y0, POST, role));
  const cap = RAIL + 0.08;
  // up the flight after the turn: along the back (L, winders) or towards the front (U)
  const along = (side: number, t: number): Vec2 => (u ? [side, z1 + t] : [x1 + t, side]);
  const upper = (side: number, from: number, face: number) => {
    // to a newel at the top step's nosing, through the stairwell to the landing's rail height
    const to = g2 * (after - 1) + 0.04;
    const at = (t: number) => high + (t / g2) * rise;
    if (after < 2 || to - half - from < 0.06) return;
    railing(out, { a: along(side, from), b: along(side, to - half), ya: at(from), yb: at(to - half), out: face }, style, role);
    const [ex, ez] = along(side, to);
    newel(ex, ez, h - rise - 0.02, h + RAIL + 0.08);
  };
  const lower = (x: number, to: number, face: number) => {
    // from a newel at the foot, 5 mm proud of the first step
    if (!before) return;
    const from = foot - 0.04;
    const at = (z: number) => rise + ((foot - z) / g1) * rise;
    newel(x, from, 0, at(from) + cap);
    railing(out, { a: [x, from - half], b: [x, to], ya: at(from - half), yb: at(to), out: face }, style, role);
  };
  // the stairs are drawn turning right; mirrored ones turn left, their right-hand side on the outside
  const side = balustradeSide(item);
  const inside = side === "both" || (side === "right") !== !!item.mirror;
  const outside = side === "both" || !inside;
  /** A newel at the turn is as tall as the rail that leaves it: the landing above's when nothing does. */
  const turnTop = Math.min(high, h) + cap;

  if (inside && u) {
    const a = x1 - o, b = x2 + o;
    if (x2 - x1 <= 0.06) {
      // flights side by side share one newel
      newel((a + b) / 2, z1 - o, 0, turnTop, b - a + 0.075);
      lower(a, z1 - o + half, 1);
      upper(b, half - o, 1);
    } else {
      newel(a, z1 - o, 0, low + cap);
      newel(b, z1 - o, 0, turnTop);
      lower(a, z1 - o + half, 1);
      railing(out, { a: [a + half, z1 - o], b: [b - half, z1 - o], ya: low, yb: low, out: 1 }, style, role);
      upper(b, half - o, 1);
    }
  } else if (inside) {
    newel(x1 - o, z1 - o, 0, turnTop);
    lower(x1 - o, z1 - o + half, 1);
    upper(z1 - o, o * -1 + half, 1);
  }

  if (outside) {
    const x = x0 + o, z = z0 + o;
    // winders climb round the corner; a landing is level
    const step = turn === 3 ? rise * 1.5 : 0;
    if (before) lower(x, z1, -1);
    else newel(x, z1 - 0.04, 0, low + cap);
    const from = before ? z1 - JOINT : z1 - 0.04 - half;
    railing(out, { a: [x, from], b: [x, z + half], ya: low, yb: low + step, out: -1 }, style, role);
    newel(x, z, 0, low + step + cap);
    if (u) {
      railing(out, { a: [x + half, z], b: [-x - half, z], ya: low, yb: low, out: -1 }, style, role);
      newel(-x, z, 0, low + cap);
      railing(out, { a: [-x, z + half], b: [-x, z1 - half], ya: low, yb: low, out: -1 }, style, role);
      newel(-x, z1, 0, turnTop);
      upper(-x, half, -1);
    } else {
      // winders' rail carries on up the flight after them; from a landing's it starts higher, at a newel
      const on = turn === 3 && after > 0, last = on ? x1 - JOINT : x1 - half;
      railing(out, { a: [x + half, z], b: [last, z], ya: low + step, yb: low + step * 2, out: -1 }, style, role);
      if (!on) newel(x1, z, 0, turnTop);
      upper(z, on ? 0 : half, -1);
    }
  }
  return out;
}

/** Round the outside of a spiral, up to the top step, which is the way off. */
function spiralBalustrade(lay: StairLayout, style: Exclude<BalustradeStyle, "none">, role: Role): Part[] {
  const out: Part[] = [];
  const n = lay.steps.length, r = lay.flight - 0.03;
  const a = spiralStep(n);
  const at = (i: number): Vec2 => [-Math.cos(i * a) * r, -Math.sin(i * a) * r];
  const pitch = (i: number) => lay.rise * (i + 1);
  const post = 0.05;
  for (let i = 0; i < n - 1; i++) railing(out, { a: at(i), b: at(i + 1), ya: pitch(i), yb: pitch(i + 1), out: 1 }, style, role, false);
  const [bx, bz] = at(0), [tx, tz] = at(n - 1);
  out.push({ shape: "cyl", x: bx, y: 0, z: bz, w: post, h: pitch(0) + RAIL + 0.03, d: post, role, seg: 8 });
  out.push({ shape: "cyl", x: tx, y: pitch(n - 2), z: tz, w: post, h: lay.rise + RAIL + 0.03, d: post, role, seg: 8 });
  return out;
}

const stairs = (type: string, label: PlainKey, size: [number, number, number]): FurnitureType => ({
  label, category: "structure", family: "stairs", size, build: (w, d, h, item) => build(type, w, d, h, item),
});

/** The stairs in the furniture library, by type. */
export const STAIR_FURNITURE: Record<string, FurnitureType> = {
  stairs: stairs("stairs", "furniture.stairs", [0.9, 3.0, 2.6]),
  stairs_l: stairs("stairs_l", "furniture.stairs_l", [2.25, 2.45, 2.6]),
  stairs_u: stairs("stairs_u", "furniture.stairs_u", [1.8, 2.5, 2.6]),
  // the winders at the foot, as in most terraces
  stairs_winder: stairs("stairs_winder", "furniture.stairs_winder", [3.1, 1.1, 2.6]),
  stairs_spiral: stairs("stairs_spiral", "furniture.stairs_spiral", [1.6, 1.6, 2.6]),
};
