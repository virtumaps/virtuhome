import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lengthField, spoken, type LengthOptions } from "../src/editor/length-field";
import { lengths, movedBy, onGrid, parseLength, unitsOf, type Unit } from "../src/editor/units";
import { useLanguage } from "../src/i18n";
import { DEFAULT_SETTINGS, normalizePlan, splitEdge, type Floor, type Plan, type Vec2 } from "../src/model/plan";
import { resizeRect } from "../src/scene/areas";

const metric = lengths("metric"), imperial = lengths("imperial");
const INCH = 0.0254, FOOT = 0.3048;

describe("parseLength", () => {
  const reads = (text: string, metres: number | null, bare?: Unit) => {
    const got = parseLength(text, bare);
    if (metres === null) expect(got, text).toBeNull();
    else expect(got, text).toBeCloseTo(metres, 4);
  };

  it("reads feet and inches however they are written", () => {
    for (const text of ["11'4\"", "11' 4\"", "11'4", "11' 4", "11ft 4in", "11 ft 4 in", "11 ft. 4 in.", "11FT 4IN", "11 feet 4 inches", "11'-4\"", "11' - 4\"", "136in", "136 in", "136\"", "136 inches", " 11'  4\" "]) reads(text, 136 * INCH);
    reads("11'", 11 * FOOT);
    reads("1 foot", FOOT);
    reads("11.5 ft", 11.5 * FOOT);
    reads("0' 8\"", 8 * INCH);
  });

  it("reads the quotes and primes phones and papers put in", () => {
    for (const text of ["11’4”", "11‘ 4“", "11′ 4″", "11´4''", "11`4\"", "11'\u00a04\"", "11’ 4’’"]) reads(text, 136 * INCH);
  });

  it("reads fractions of an inch", () => {
    for (const text of ["11' 4 1/2\"", "11' 4-1/2\"", "11'4½\"", "11' 4 ½", "11' 4.5\"", "11' 4,5\"", "136 1/2 in", "136½\"", "11' 4 1⁄2\""]) reads(text, 136.5 * INCH);
    reads("½\"", 0.5 * INCH);
    reads("3/4 in", 0.75 * INCH);
    reads("5 1/2'", 5.5 * FOOT);
    reads("7⅞ in", 7.875 * INCH);
  });

  it("reads metric with its unit, and a decimal comma", () => {
    for (const text of ["3.45 m", "3,45 m", "3,45m", "345 cm", "345cm", "3450 mm", "3.45 metres", "3.45 meters"]) reads(text, 3.45);
    reads(".5 m", 0.5);
    reads("3. m", 3);
  });

  it("reads feet and inches in German and Dutch", () => {
    reads("11 Fuß 4 Zoll", 136 * INCH);
    reads("11 voet 4 duim", 136 * INCH);
  });

  it("takes a number on its own in the unit the box names", () => {
    reads("3.45", 3.45);
    reads("36", 0.36, "cm");
    reads("1722", 1.722, "mm");
    reads("11", 11 * FOOT, "ft");
    reads("11,5", 11.5 * FOOT, "ft");
    reads("14", 14 * INCH, "in");
    reads("14 1/2", 14.5 * INCH, "in");
    // a unit that is typed always counts, whichever the home has
    for (const bare of ["m", "cm", "mm", "ft", "in"] as Unit[]) {
      reads("3.45 m", 3.45, bare);
      reads("11' 4\"", 136 * INCH, bare);
      reads("136 in", 136 * INCH, bare);
    }
  });

  it("reads a minus sign, any of them", () => {
    reads("-36", -0.36, "cm");
    reads("\u221214\"", -14 * INCH);
    reads("–1' 2\"", -14 * INCH);
    reads("- 14 in", -14 * INCH);
    reads("+18 cm", 0.18);
  });

  it("refuses what isn't a length", () => {
    for (const text of ["", " ", "about 3", "3 x 4", "abc", "3.4.5", "11' 4\" 2", "11' x", "4 m 5", "1/0 in", "'", "\"", "--3", "3 km", "1e3", "Infinity", "11'4'5"]) reads(text, null);
  });
});

describe("showing lengths", () => {
  it("rounds to the nearest half inch", () => {
    expect(imperial.text(136 * INCH)).toBe("11' 4\"");
    expect(imperial.text(3.45)).toBe("11' 4\"");
    expect(imperial.text(3.47)).toBe("11' 4½\"");
    expect(imperial.text(136.24 * INCH)).toBe("11' 4\"");
    expect(imperial.text(136.26 * INCH)).toBe("11' 4½\"");
    // never 11' 12"
    expect(imperial.text(143.9 * INCH)).toBe("12' 0\"");
    expect(imperial.text(143.6 * INCH)).toBe("11' 11½\"");
    expect(imperial.text(84.5 * INCH)).toBe("7' 0½\"");
    expect(imperial.text(8.5 * INCH)).toBe("8½\"");
    expect(imperial.text(0.5 * INCH)).toBe("½\"");
    expect(imperial.text(0)).toBe("0\"");
    expect(imperial.text(-0.001)).toBe("0\"");
    expect(imperial.box(-14 * INCH)).toBe("-1' 2\"");
    expect(imperial.box(-14 * INCH, "cm")).toBe("-14\"");
    expect(imperial.small(18.5 * INCH, "cm")).toBe("18½\"");
    expect(imperial.size(3.45, 2)).toBe("11' 4\" × 6' 6½\"");
    expect(imperial.pair(1.722, 1.134, "mm")).toBe("68\" × 44½\"");
  });

  it("gives areas in square feet, distances in feet", () => {
    expect(imperial.area(20)).toBe("215 ft²");
    expect(imperial.area(100 * FOOT * FOOT)).toBe("100 ft²");
    expect(imperial.far(23)).toBe("75 ft");
  });

  it("shows metres as before", () => {
    expect(metric.text(3.456)).toBe("3.46 m");
    expect(metric.text(12.34, 1)).toBe("12.3 m");
    expect(metric.area(20)).toBe("20.0 m²");
    expect(metric.small(0.36, "cm")).toBe("36 cm");
    expect(metric.size(9.8, 6.5)).toBe("9.8 × 6.5 m");
    expect(metric.pair(1.722, 1.134, "mm")).toBe("1722 × 1134");
    expect(metric.box(2.6)).toBe("2.6");
    expect(metric.box(3)).toBe("3");
    expect(metric.box(3, "m", 2)).toBe("3.00");
    expect(metric.box(-0.36, "cm")).toBe("-36");
    expect(metric.box(0.29, "cm")).toBe("29");
    expect(metric.box(1.134, "mm")).toBe("1134");
    // a length typed in feet, to the millimetre
    expect(metric.box(3.4544)).toBe("3.454");
  });

  it("reads back what it shows, to half an inch", () => {
    for (let halves = -60; halves < 700; halves++) {
      const m = halves * INCH / 2;
      expect(parseLength(imperial.box(m), imperial.unit())).toBeCloseTo(m, 4);
      expect(parseLength(imperial.box(m, "cm"), imperial.unit("cm"))).toBeCloseTo(m, 4);
      expect(imperial.tidy(m)).toBeCloseTo(m, 9);
    }
    for (const m of [0.01, 0.82, 2.6, 3.454, 12]) for (const u of ["m", "cm", "mm"] as const) expect(parseLength(metric.box(m, u), metric.unit(u))).toBeCloseTo(m, 4);
  });

  it("names the unit a number on its own is in", () => {
    expect([metric.unit(), metric.unit("cm"), metric.unit("mm")]).toEqual(["m", "cm", "mm"]);
    expect([imperial.unit(), imperial.unit("cm"), imperial.unit("mm")]).toEqual(["ft", "in", "in"]);
  });

  it("writes metres the language's way", async () => {
    await useLanguage({ language: "de" });
    expect(metric.text(3.45)).toBe("3,45 m");
    expect(parseLength(metric.box(3.45))).toBe(3.45);
    await useLanguage({ language: "en" });
  });
});

describe("steps and grids", () => {
  it("steps metric boxes as number boxes do", () => {
    expect(metric.stepped(2.6, 0.05, 1)).toBe(2.65);
    expect(metric.stepped(2.6, 0.05, -1)).toBe(2.55);
    expect(metric.stepped(2.62, 0.05, 1)).toBe(2.65);
    expect(metric.stepped(2.62, 0.05, -1)).toBe(2.6);
    expect(metric.stepped(-0.36, 0.01, 1)).toBe(-0.35);
    expect(metric.stepped(1.722, 0.001, 1)).toBe(1.723);
  });

  it("steps feet and inches by half inches and inches, onto round ones", () => {
    expect(imperial.text(imperial.stepped(96 * INCH, 0.05, 1))).toBe("8' 1\"");
    expect(imperial.text(imperial.stepped(96 * INCH, 0.05, -1))).toBe("7' 11\"");
    // 2.6 m shows as 8' 6½": up is 8' 7", down 8' 6"
    expect(imperial.text(imperial.stepped(2.6, 0.05, 1))).toBe("8' 7\"");
    expect(imperial.text(imperial.stepped(2.6, 0.05, -1))).toBe("8' 6\"");
    expect(imperial.text(imperial.stepped(14 * INCH, 0.01, 1))).toBe("1' 2½\"");
    expect(imperial.text(imperial.stepped(10 * FOOT, 0.1, 1))).toBe("10' 3\"");
    expect(imperial.text(imperial.stepped(10 * FOOT, 0.5, 1))).toBe("11' 0\"");
  });

  it("starts new things at sizes people know", () => {
    expect(imperial.text(imperial.nice(1.8))).toBe("6' 0\"");
    expect(imperial.text(imperial.nice(3))).toBe("10' 0\"");
    expect(imperial.text(imperial.nice(2, 8))).toBe("6' 8\"");
    expect(imperial.text(imperial.nice(0.82, 1))).toBe("2' 8\"");
    for (const m of [0.82, 1.8, 2.6]) expect(metric.nice(m)).toBe(m);
  });

  it("keeps the metric grid as it was", () => {
    const was = (v: number, grid: number) => Math.round(Math.round(v / grid) * grid * 100) / 100;
    for (const [s, grid] of [[200, 0.01], [121, 0.01], [120, 0.05], [51, 0.05], [50, 0.1], [10, 0.1]]) {
      expect(metric.grid(s, false)).toBe(grid);
      for (const v of [0, 0.123, -4.567, 12.345]) expect(onGrid(metric, v, metric.grid(s, false), 1.2345)).toBe(was(v, grid));
    }
    expect([200, 91, 90, 26, 25, 5].map((s) => metric.lines(s))).toEqual([0.5, 0.5, 1, 1, 5, 5]);
    expect([metric.drag(), metric.drag(true), metric.nudge(false), metric.nudge(true)]).toEqual([0.05, 0.01, 0.01, 0.1]);
  });

  it("draws walls of round inches in imperial, also from a corner measured in metres", () => {
    for (const from of [0, 1.23, -4.567]) for (const s of [200, 80, 20]) for (const v of [0.8, 3.456, -7.89]) {
      const len = Math.abs(onGrid(imperial, v, imperial.grid(s, false), from) - imperial.tidy(from)) / INCH;
      expect(Math.abs(len - Math.round(len))).toBeLessThan(0.01);
    }
  });
});

describe("no drift", () => {
  it("leaves a coordinate alone that isn't moved", () => {
    for (const L of [metric, imperial]) {
      expect(movedBy(L, 1.23456789, 0)).toBe(1.23456789);
      expect(movedBy(L, 1.23456789, 1e-12)).toBe(1.23456789);
    }
    expect(movedBy(metric, 1.2, 0.01)).toBe(1.21);
  });

  it("resizes an area along one side only", () => {
    const rect: Vec2[] = [[0.12345, 0.98765], [4.12345, 0.98765], [4.12345, 3.98765], [0.12345, 3.98765]];
    const out = resizeRect(rect, 0, 10 * FOOT);
    expect(out[0]).toEqual(rect[0]);
    expect(out[1][1]).toBe(0.98765);
    expect(out[1][0] - out[0][0]).toBeCloseTo(3.048, 3);
  });

  it("splits a wall exactly on it", () => {
    const floor = (): Floor => ({ id: "f", name: "F", elevation: 0, height: 2.6, openings: [], furniture: [], devices: [], rooms: [{ id: "r", name: "R", area_id: null, floor: "wood", points: [[0, 0.12345], [4, 0.12345], [4, 3], [0, 3]] }] } as unknown as Floor);
    const a = floor(), b = floor();
    splitEdge(a, "r", false, 0, 1.2345);
    expect(a.rooms[0].points[1]).toEqual([1.23, 0.12345]);
    splitEdge(b, "r", false, 0, 1.2345, imperial.tidy);
    expect(b.rooms[0].points[1]).toEqual([1.2345, 0.12345]);
  });
});

describe("the home's units", () => {
  const plan = (units?: unknown) => normalizePlan({ version: 1, floors: [], settings: { ...DEFAULT_SETTINGS, ...(units === undefined ? {} : { units }) } });
  const ha = (length?: string) => ({ config: { unit_system: { length } } });

  it("are Home Assistant's until one is chosen", () => {
    expect(unitsOf(plan(), ha("km"))).toBe("metric");
    expect(unitsOf(plan(), ha("mi"))).toBe("imperial");
    expect(unitsOf(plan(), {})).toBe("metric");
    expect(unitsOf(plan(), undefined)).toBe("metric");
    expect(unitsOf(plan("metric"), ha("mi"))).toBe("metric");
    expect(unitsOf(plan("imperial"), ha("km"))).toBe("imperial");
  });

  it("stay out of plans that have none, and unknown ones go", () => {
    expect("units" in plan().settings).toBe(false);
    expect("units" in plan("furlongs").settings).toBe(false);
    expect("units" in plan(null).settings).toBe(false);
    expect(plan("imperial").settings.units).toBe("imperial");
  });
});

// ------------------------------------------------------------------ the box, on as much of a page as it needs

class FakeInput {
  value = ""; className = ""; type = ""; title = ""; placeholder = ""; inputMode = ""; autocomplete = ""; spellcheck = true;
  attributes: Record<string, string> = {};
  private on: Record<string, ((e: unknown) => void)[]> = {};
  setAttribute(k: string, v: string): void { this.attributes[k] = v; }
  removeAttribute(k: string): void { delete this.attributes[k]; }
  addEventListener(k: string, fn: (e: unknown) => void): void { (this.on[k] ??= []).push(fn); }
  fire(k: string, e: object = {}): boolean {
    let stopped = false;
    for (const fn of this.on[k] ?? []) fn({ preventDefault: () => (stopped = true), ...e });
    return stopped;
  }
  /** Types a text and leaves the box. */
  enter(text: string): void { this.value = text; this.fire("input"); this.fire("change"); }
}

describe("lengthField", () => {
  beforeEach(() => vi.stubGlobal("document", { createElement: () => new FakeInput() }));
  afterEach(() => vi.unstubAllGlobals());

  const box = (L = imperial, o: Partial<LengthOptions> = {}) => {
    const set = vi.fn(), say = vi.fn();
    return { set, say, input: lengthField(L, { value: 2.6, step: 0.05, set, say, ...o }) as unknown as FakeInput };
  };

  it("never writes back what it shows rounded", () => {
    for (const L of [metric, imperial]) for (const value of [2.6, 1.23456, 0.0123, 3.4567, 11 * FOOT + 0.001]) for (const unit of ["m", "cm", "mm"] as const) {
      const { input, set } = box(L, { value, unit, step: 0.01 });
      input.fire("change");
      input.enter(input.value);
      input.enter(` ${input.value} `);
      expect(set).not.toHaveBeenCalled();
    }
  });

  it("keeps the metres of what is typed", () => {
    const { input, set, say } = box();
    expect(input.value).toBe("8' 6½\"");
    input.enter("11' 4\"");
    expect(set).toHaveBeenLastCalledWith(3.4544);
    input.enter("2.5 m");
    expect(set).toHaveBeenLastCalledWith(2.5);
    expect(input.value).toBe("8' 2½\"");
    input.enter("9");
    expect(set).toHaveBeenLastCalledWith(2.7432);
    expect(say).not.toHaveBeenCalled();
  });

  it("keeps the old length for nonsense, and says so", () => {
    for (const L of [metric, imperial]) for (const text of ["banana", "-3", "9999 m"]) {
      const { input, set, say } = box(L);
      const was = input.value;
      input.enter(text);
      expect(set).not.toHaveBeenCalled();
      expect(input.value).toBe(was);
      expect(input.attributes["aria-invalid"]).toBe("true");
      expect(say).toHaveBeenCalledOnce();
      input.fire("input");
      expect(input.attributes["aria-invalid"]).toBeUndefined();
    }
  });

  it("puts the old length back in a box that can't be empty", () => {
    const { input, set, say } = box();
    input.enter("");
    expect(input.value).toBe("8' 6½\"");
    expect(set).not.toHaveBeenCalled();
    expect(say).not.toHaveBeenCalled();
  });

  it("takes below zero and empty where they are allowed", () => {
    const level = box(imperial, { value: 0, unit: "cm", step: 0.01, min: -1.5, max: 1.5, optional: true });
    level.input.enter("-14");
    expect(level.set).toHaveBeenLastCalledWith(-0.3556);
    expect(level.input.value).toBe("-14\"");
    level.input.enter("");
    expect(level.set).toHaveBeenLastCalledWith(null);
  });

  it("shows the length it became when the owner fits it", () => {
    const { input } = box(metric, { set: (m) => Math.min(3, m!) });
    input.enter("7");
    expect(input.value).toBe("3");
    const refused = box(metric, { set: () => false });
    refused.input.enter("7");
    expect(refused.input.value).toBe("2.6");
    expect(refused.say).toHaveBeenCalledOnce();
  });

  it("steps with the arrow keys, within its limits", () => {
    const { input, set } = box(imperial, { value: 96 * INCH, max: 97 * INCH });
    expect(input.fire("keydown", { key: "ArrowUp" })).toBe(true);
    expect(set).toHaveBeenLastCalledWith(2.4638);
    expect(input.value).toBe("8' 1\"");
    input.fire("keydown", { key: "ArrowUp" });
    expect(set).toHaveBeenCalledOnce();
    expect(input.fire("keydown", { key: "4" })).toBe(false);
    // from the usual length when it has none
    const usual = box(metric, { value: null, usual: 1, optional: true });
    expect(usual.input.placeholder).toBe("1");
    usual.input.fire("keydown", { key: "ArrowDown" });
    expect(usual.set).toHaveBeenLastCalledWith(0.95);
  });

  it("asks a phone for digits only where they are enough", () => {
    expect(box(metric).input.inputMode).toBe("decimal");
    expect(box(metric, { min: -1 }).input.inputMode).toBe("");
    expect(box(imperial).input.inputMode).toBe("");
  });

  it("is read out in words", () => {
    expect(spoken(136.5 * INCH)).toBe("11 feet 4.5 inches");
    expect(spoken(FOOT)).toBe("1 foot");
    expect(spoken(INCH)).toBe("1 inch");
    expect(spoken(0)).toBe("0 inches");
    expect(spoken(-14 * INCH)).toBe("-1 foot 2 inches");
    expect(box(imperial).input.attributes["aria-valuetext"]).toBe("8 feet 6.5 inches");
  });
});

// a plan drawn in metres, opened in imperial and left alone
it("shows a plan without changing it", () => {
  const plan = normalizePlan({ version: 1, floors: [], settings: { ...DEFAULT_SETTINGS, units: "imperial" } }) as Plan;
  expect(normalizePlan(structuredClone(plan))).toEqual(plan);
});
