// Lengths and areas as people read and type them. The plan is always in metres; whether they show as
// metres or as feet and inches is the home's choice (Edit → Home → Units, `settings.units`), else Home
// Assistant's. Everything in the editor that shows, reads or steps a length does it with the Lengths
// here, and a box to type one in is a lengthField() (length-field.ts): a new one starts there.
import { fixed } from "../live/energy";
import type { Hass } from "../live/hass";
import type { Plan, Units } from "../model/plan";

/** What a number typed on its own is in. */
export type Unit = "m" | "cm" | "mm" | "ft" | "in";
/** The unit a box has in metric: metres, or centimetres or millimetres for small things (inches in imperial). */
export type MetricUnit = "m" | "cm" | "mm";

const METRES: Record<Unit, number> = { m: 1, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254 };
const INCH = METRES.in;
/** The finest an imperial length shows as and steps by. */
const HALF = INCH / 2;

/** To a tenth of a millimetre: every half inch exactly, without a sum's stray decimals. */
const tenth = (v: number) => Math.round(v * 1e4) / 1e4 || 0;
const cm = (v: number) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ reading what was typed

const FRACTIONS: Record<string, string> = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅓": "1/3", "⅔": "2/3" };
const FEET = /^([^']+?) ?(?:'|ft|feet|foot|fuß|fuss|voet)\.? ?-? ?(.*)$/;
const INCHES = / ?(?:"|in|inch|inches|zoll|duim)\.?$/;
const METRIC = / ?(mm|cm|m|met(?:re|er)s?)\.?$/;

/** "4", "4.5", "1/2" or "4 1/2" (or "4-1/2"); null for anything else. */
function amount(s: string): number | null {
  const f = /^(?:(\d+)[ -])?(\d+) ?\/ ?([1-9]\d*)$/.exec(s);
  if (f) return Number(f[1] ?? 0) + Number(f[2]) / Number(f[3]);
  return /^(?:\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

/**
 * A typed length in metres, read the same whatever the home's units are: "3.45 m", "3,45m", "345 cm",
 * "11'4\"", "11 ft 4 1/2 in", "136in", with the quotes, primes and fractions phones put in by
 * themselves. A number on its own is in `bare`. Null when it isn't a length.
 */
export function parseLength(text: string, bare: Unit = "m"): number | null {
  const s = text.toLowerCase().replace(/,/g, ".").replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[’‘‛ʼ′`´]/g, "'").replace(/''|[”“„‟″]/g, '"')
    .replace(/[½¼¾⅛⅜⅝⅞⅓⅔]/g, (c) => ` ${FRACTIONS[c]}`).replace(/⁄/g, "/")
    .replace(/\s+/g, " ").trim();
  const [, sign, body] = /^([-+]?) ?(.*)$/.exec(s)!;
  const metres = (v: number | null, unit: Unit) => (v === null ? null : tenth((sign === "-" ? -v : v) * METRES[unit]));
  const ft = FEET.exec(body);
  if (ft) {
    const feet = amount(ft[1]), inches = ft[2] ? amount(ft[2].replace(INCHES, "")) : 0;
    return feet === null || inches === null ? null : metres(feet * 12 + inches, "in");
  }
  if (INCHES.test(body)) return metres(amount(body.replace(INCHES, "")), "in");
  const m = METRIC.exec(body);
  if (!m) return metres(amount(body), bare);
  return metres(amount(body.slice(0, m.index)), m[1] === "mm" || m[1] === "cm" ? m[1] : "m");
}

// ------------------------------------------------------------------ showing, stepping and snapping

/** One way of showing lengths. All take and give metres. */
export interface Lengths {
  units: Units;
  /** What a number on its own means in a box that is in `metric` when metric: the unit its label names. */
  unit(metric?: MetricUnit): Unit;
  /** A measurement: "3.45 m" (with `digits` decimals), "11' 4½\"". */
  text(m: number, digits?: number): string;
  /** A small one: "30 cm", "145 mm", "12\"". */
  small(m: number, metric: MetricUnit): string;
  /** Two sides: "6.5 × 4.2 m", "21' 4\" × 13' 9½\"". */
  size(w: number, d: number, digits?: number): string;
  /** Two sides of something sold by its size, under a label with the unit: "1722 × 1134", "68\" × 44½\"". */
  pair(w: number, d: number, metric: MetricUnit): string;
  /** How far away: "23 m", "75 ft". */
  far(m: number): string;
  area(m2: number): string;
  /** What a box shows (its label names the unit): "3.45", "11' 4½\""; with `digits`, always that many decimals. */
  box(m: number, metric?: MetricUnit, digits?: number): string;
  /** Lengths typed as examples. */
  examples: string;
  /** The next length up or down (dir 1 or -1) from what shows, for a box that steps by `step` in metric. */
  stepped(m: number, step: number, dir: number): number;
  /** A usual size for something new: as given in metric, a round number of inches in imperial. */
  nice(m: number, inches?: number): number;
  /** Rounded as the plan keeps a worked out length. */
  tidy(m: number): number;
  /** Rounded to the finest step of a free drag: a centimetre, half an inch. */
  snap(m: number): number;
  /** The 2D plan's grid to draw to, at `s` pixels a metre; `free` with Alt held. */
  grid(s: number, free: boolean): number;
  /** How far apart the 2D plan's lines are. */
  lines(s: number): number;
  /** The steps furniture, devices, doors and roofs are dragged by; `free` with Alt held. */
  drag(free?: boolean): number;
  /** How far an arrow key moves a piece; `far` with Shift. */
  nudge(far: boolean): number;
}

const METRIC_LENGTHS: Lengths = {
  units: "metric",
  unit: (metric = "m") => metric,
  text: (m, digits = 2) => `${fixed(m, digits)} m`,
  small: (m, metric) => `${fixed(m / METRES[metric], 0)} ${metric}`,
  size: (w, d, digits = 1) => `${fixed(w, digits)} × ${fixed(d, digits)} m`,
  pair: (w, d, metric) => `${fixed(w / METRES[metric], 0)} × ${fixed(d / METRES[metric], 0)}`,
  far: (m) => `${fixed(m, 0)} m`,
  area: (m2) => `${fixed(m2, 1)} m²`,
  box: (m, metric = "m", digits) => {
    if (digits !== undefined) return fixed(m, digits);
    // to the millimetre, with no more decimals than it has
    const v = Math.round(m * 1000) / (METRES[metric] * 1000) || 0;
    return fixed(v, Math.min(3, (String(Math.round(v * 1000) / 1000).split(".")[1] ?? "").length));
  },
  examples: "3.45, 345 cm, 11' 4\"",
  stepped: (m, step, dir) => stepped(m, step, dir, 0.001),
  nice: (m) => m,
  tidy: cm,
  snap: cm,
  grid: (s, free) => (free || s > 120 ? 0.01 : s > 50 ? 0.05 : 0.1),
  lines: (s) => (s > 90 ? 0.5 : s > 25 ? 1 : 5),
  drag: (free) => (free ? 0.01 : 0.05),
  nudge: (far) => (far ? 0.1 : 0.01),
};

/** Half inches as inches: "4", "4½", "½" (after feet "0½"). */
const inches = (halves: number, feet = false) => (halves === 1 && !feet ? "½" : `${halves >> 1}${halves & 1 ? "½" : ""}`);
/** A length as whole half inches, and its sign. */
const halvesOf = (m: number): [number, string] => {
  const n = Math.round(Math.abs(m) / HALF);
  return [n, m < 0 && n ? "-" : ""];
};
function feetInches(m: number): string {
  const [n, sign] = halvesOf(m);
  return n < 24 ? `${sign}${inches(n)}"` : `${sign}${Math.floor(n / 24)}' ${inches(n % 24, true)}"`;
}
function inInches(m: number): string {
  const [n, sign] = halvesOf(m);
  return `${sign}${inches(n)}"`;
}

const IMPERIAL_LENGTHS: Lengths = {
  units: "imperial",
  unit: (metric = "m") => (metric === "m" ? "ft" : "in"),
  text: (m) => feetInches(m),
  small: (m) => inInches(m),
  size: (w, d) => `${feetInches(w)} × ${feetInches(d)}`,
  pair: (w, d) => `${inInches(w)} × ${inInches(d)}`,
  far: (m) => `${fixed(m / METRES.ft, 0)} ft`,
  area: (m2) => `${fixed(m2 / METRES.ft ** 2, 0)} ft²`,
  box: (m, metric = "m") => (metric === "m" ? feetInches(m) : inInches(m)),
  examples: "11' 4\", 136 in, 3.45 m",
  stepped: (m, step, dir) => stepped(m, step <= 0.01 ? HALF : step <= 0.05 ? INCH : step < 0.5 ? 3 * INCH : METRES.ft, dir, HALF),
  nice: (m, inch = 6) => tenth(Math.round(m / (inch * INCH)) * inch * INCH),
  tidy: tenth,
  snap: (m) => tenth(Math.round(m / HALF) * HALF),
  grid: (s, free) => (free ? HALF : s > 120 ? INCH : s > 50 ? 3 * INCH : 6 * INCH),
  lines: (s) => METRES.ft * (s > 90 ? 1 : s > 25 ? 5 : 20),
  drag: (free) => (free ? HALF : 2 * INCH),
  nudge: (far) => (far ? 6 * INCH : HALF),
};

/** To the next multiple of `step`, from the length as it shows (to the nearest `shown`). */
function stepped(m: number, step: number, dir: number, shown: number): number {
  const n = Math.round(m / shown), by = Math.round(step / shown);
  return tenth((dir > 0 ? Math.floor(n / by) + 1 : Math.ceil(n / by) - 1) * by * shown);
}

/** The home's units: its own choice, else Home Assistant's (kilometres or miles). */
export function unitsOf(plan: Pick<Plan, "settings">, hass: Pick<Hass, "config"> | null | undefined): Units {
  return plan.settings.units ?? (hass?.config?.unit_system?.length === "mi" ? "imperial" : "metric");
}

export const lengths = (units: Units): Lengths => (units === "imperial" ? IMPERIAL_LENGTHS : METRIC_LENGTHS);

/**
 * A coordinate on the grid counted from `from`: the other end of a wall, so its length comes out as
 * round inches even in a house measured in metres. Metric has one grid for the whole plan.
 */
export function onGrid(L: Lengths, v: number, grid: number, from = 0): number {
  const o = L.units === "imperial" ? from : 0;
  return L.tidy(o + Math.round((v - o) / grid) * grid);
}

/** A coordinate moved by `by`. Not moved, it stays exactly as it was: a wall going sideways isn't rounded lengthways. */
export const movedBy = (L: Lengths, v: number, by: number): number => (Math.abs(by) < 1e-6 ? v : L.tidy(v + by));
