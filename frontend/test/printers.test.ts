import { describe, expect, it, vi } from "vitest";
import { applianceGlow, applianceNow, applianceText } from "../src/live/appliances";
import { HassLive } from "../src/live/live";
import type { Hass, HassEntity } from "../src/live/hass";
import { normalizePlan, type Furniture, type Plan } from "../src/model/plan";
import { autoPlace } from "../src/auto/placement";
import { buildFloor, hasMoving } from "../src/scene/build";
import { Moving } from "../src/scene/covers";
import { FURNITURE } from "../src/scene/furniture-lib";
import { Geo } from "../src/scene/geo";
import { demoHass, onTheClock } from "../src/demo/hass";
import { DEMO_PLAN } from "../src/demo/plan";
import { DAY } from "../src/scene/palette";

// Cupboards whose door opens with a contact sensor, and 3D printers whose print grows with its
// progress. The printers' entities are named as each integration names them (Bambu Lab, OctoPrint,
// PrusaLink, Moonraker), on one device each.
const NOW = Date.parse("2026-12-08T18:00:00Z");
const at = "2026-12-08T17:00:00Z";
const state = (entity_id: string, s: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state: s, attributes, last_changed: at, last_updated: at });
const hassOf = (states: HassEntity[], device = "printer", platform = "bambu_lab"): Hass => ({
  states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
  entities: Object.fromEntries(states.map((s) => [s.entity_id, { entity_id: s.entity_id, device_id: device, platform, area_id: "office" }])),
  areas: { office: { area_id: "office", name: "Office" } },
  devices: { [device]: { id: device, name: "P1S", area_id: "office" } },
  callService: async () => undefined,
  callWS: async () => undefined as never,
  connection: { subscribeMessage: async () => async () => undefined },
} as unknown as Hass);
const temp = { device_class: "temperature", unit_of_measurement: "°C" };

const bambu = (status: string, progress: string, bed = "60", target = "60") => [
  state("sensor.p1s_01p00a123456789_print_status", status, { device_class: "enum", options: ["failed", "finish", "idle", "init", "offline", "pause", "prepare", "running", "slicing", "unknown"] }),
  state("sensor.p1s_01p00a123456789_current_stage", status === "running" ? "printing" : "idle"),
  state("sensor.p1s_01p00a123456789_print_progress", progress, { unit_of_measurement: "%" }),
  state("sensor.p1s_01p00a123456789_remaining_time", "1.08", { device_class: "duration", unit_of_measurement: "h" }),
  state("sensor.p1s_01p00a123456789_bed_temperature", bed, temp),
  state("sensor.p1s_01p00a123456789_bed_target_temperature", target, temp),
  state("sensor.p1s_01p00a123456789_nozzle_temperature", "220", temp),
];

describe("3D printers", () => {
  const read = (states: HassEntity[]) => applianceNow(hassOf(states), states.map((s) => s.entity_id), NOW);

  it("reads Bambu Lab's progress, time left and bed", () => {
    const a = read(bambu("running", "62"))!;
    expect([a.state, a.entity, a.progress, a.heat]).toEqual(["running", "sensor.p1s_01p00a123456789_print_status", 62, 1]);
    expect(a.ends).toBe(NOW + 1.08 * 3_600_000);
    expect(applianceText(a, NOW)).toBe("62% · 1 h 05 left");
    expect(read(bambu("finish", "100", "45", "0"))!.state).toBe("done");
    expect(read(bambu("pause", "40"))!.state).toBe("paused");
    expect(read(bambu("failed", "40"))!.state).toBe("error");
    expect(read(bambu("prepare", "0", "30", "60"))!.state).toBe("waiting");
    expect(read(bambu("idle", "0", "22", "0"))!.heat).toBeNull();
  });

  it("reads OctoPrint, PrusaLink and Moonraker as their integrations name them", () => {
    const octo = read([
      state("sensor.octoprint_current_state", "printing", { device_class: "enum" }),
      state("sensor.octoprint_job_percentage", "25.5", { unit_of_measurement: "%" }),
      state("sensor.octoprint_estimated_finish_time", "2026-12-08T19:30:00+00:00", { device_class: "timestamp" }),
      state("sensor.octoprint_actual_bed_temp", "30", temp),
      state("sensor.octoprint_target_bed_temp", "60", temp),
      state("binary_sensor.octoprint_printing", "on"),
    ])!;
    expect([octo.state, octo.progress, octo.ends, octo.heat]).toEqual(["running", 25.5, Date.parse("2026-12-08T19:30:00Z"), 0.5]);
    const prusa = read([
      state("sensor.prusa_mk4", "printing", { device_class: "enum" }),
      state("sensor.prusa_mk4_progress", "80", { unit_of_measurement: "%" }),
      state("sensor.prusa_mk4_print_finish", "2026-12-08T18:20:00+00:00", { device_class: "timestamp" }),
    ])!;
    expect([prusa.state, prusa.progress, prusa.heat]).toEqual(["running", 80, null]);
    expect(applianceText(prusa, NOW)).toBe("80% · 20 min left");
    const moon = read([
      state("sensor.voron_current_print_state", "printing", { device_class: "enum" }),
      state("sensor.voron_printer_state", "ready", { device_class: "enum" }),
      state("sensor.voron_progress", "10", { unit_of_measurement: "%" }),
      state("sensor.voron_print_time_left", "2.5", { device_class: "duration", unit_of_measurement: "h" }),
      state("sensor.voron_bed_temperature", "100", temp),
      state("number.voron_bed_target", "110"),
    ])!;
    expect([moon.state, moon.entity, moon.progress, moon.ends]).toEqual(["running", "sensor.voron_current_print_state", 10, NOW + 9_000_000]);
    expect(moon.heat).toBeCloseTo(100 / 110);
    expect(read([state("sensor.voron_current_print_state", "complete")])!.state).toBe("done");
    expect(read([state("sensor.voron_current_print_state", "standby")])!.state).toBe("idle");
  });

  const room = (furniture: Furniture[]): Plan => normalizePlan({
    version: 1, settings: {},
    floors: [{ id: "g", name: "Ground", elevation: 0, height: 2.6, devices: [], walls: [], openings: [], furniture,
      rooms: [{ id: "o", name: "Office", area_id: "office", points: [[0, 0], [3, 0], [3, 3], [0, 3]] }] }],
  });
  const printer = (entity?: string): Furniture => ({ id: "pr", type: "printer_3d", x: 1, z: 1, rotation: 0, w: 0.4, d: 0.4, h: 0.5, ...(entity ? { entity } : {}) });

  it("opens up behind its glass when linked, its bed glowing as it heats; unlinked it stays as it was", () => {
    expect(FURNITURE.printer_3d.build(0.4, 0.4, 0.5).length).toBe(2);
    const fb = buildFloor(room([printer("sensor.p1s_01p00a123456789_print_status")]), 0, DAY, { low: true });
    expect(fb.glows.filter((g) => g.type === "printer_3d").length).toBe(1);
    expect(fb.movers.length).toBe(1);
    expect(hasMoving(room([printer("sensor.p1s_01p00a123456789_print_status")]))).toBe(true);
    expect(hasMoving(room([printer()]))).toBe(false);
    const live = new HassLive(room([printer("sensor.p1s_01p00a123456789_print_status")]));
    live.update(hassOf(bambu("running", "50", "30", "60")));
    const glow = live.glowColor(fb.glows[0])!;
    expect(glow[0]).toBeCloseTo(0.65);
    expect(glow[1] / glow[0]).toBeCloseTo(0.28);
    live.update(hassOf(bambu("finish", "100", "40", "0")));
    expect(live.glowColor(fb.glows[0])).toEqual(applianceGlow({ state: "done", programme: null, ends: null, entity: "" }));
    expect(live.pieceReading(printer("sensor.p1s_01p00a123456789_print_status"))?.icon).toBe("printer-3d");
  });

  it("grows the print with its progress, swells once when done, and jumps with reduced motion", () => {
    const plan = room([printer("sensor.p1s_01p00a123456789_print_status")]);
    const m = new Moving(buildFloor(plan, 0, DAY, { low: true }), null);
    let now: { at: number; done: boolean } | null = null;
    const states = (id: string) => (id ? state(id, "running") : undefined);
    const drawn = () => {
      const g = new Geo();
      m.draw(g, new Geo(), DAY, true, false);
      return g.vertexCount;
    };
    m.retarget(states, false, () => now);
    expect(drawn()).toBe(0);
    now = { at: 0.5, done: false };
    expect(m.retarget(states, false, () => now)).toBe(true);
    while (m.step(0.1, false, false));
    expect(drawn()).toBeGreaterThan(0);
    // a frame only while something moves
    expect(m.retarget(states, false, () => now)).toBe(false);
    now = { at: 1, done: true };
    expect(m.retarget(states, false, () => now)).toBe(true);
    let frames = 0;
    while (m.step(0.05, false, false)) frames++;
    expect(frames).toBeGreaterThan(10);
    expect(m.retarget(states, false, () => now)).toBe(false);
    // with reduced motion it is there at once, without the swell
    const calm = new Moving(buildFloor(plan, 0, DAY, { low: true }), null);
    calm.retarget(states, true, () => ({ at: 0.5, done: false }));
    expect(calm.retarget(states, true, () => ({ at: 1, done: true }))).toBe(true);
    expect(calm.step(0.05, true, false)).toBe(false);
  });

  it("goes in its area's room with Smart Setup, on the printer drawn there or against a wall", () => {
    const hass = hassOf([...bambu("running", "62"), state("light.p1s_01p00a123456789_chamber_light", "on")]);
    const placed = autoPlace(room([]), hass).plan.floors[0].furniture;
    expect(placed.map((x) => [x.type, x.entity])).toEqual([["printer_3d", "sensor.p1s_01p00a123456789_print_status"]]);
    expect(placed[0].x).toBeGreaterThan(0);
    expect(placed[0].x).toBeLessThan(3);
    const linked = autoPlace(room([printer()]), hass).plan.floors[0].furniture;
    expect(linked.map((x) => [x.id, x.entity])).toEqual([["pr", "sensor.p1s_01p00a123456789_print_status"]]);
  });
});

describe("cupboards that open", () => {
  const plan = (x: Partial<Furniture>): Plan => normalizePlan({
    version: 1, settings: {},
    floors: [{ id: "g", name: "Ground", elevation: 0, height: 2.6, devices: [], walls: [], openings: [],
      furniture: [{ id: "c", type: "wardrobe", x: 1.5, z: 1.5, rotation: 0, w: 1.5, d: 0.6, h: 2.1, entity: "binary_sensor.wardrobe_door", ...x }],
      rooms: [{ id: "b", name: "Bedroom", area_id: null, points: [[0, 0], [3, 0], [3, 3], [0, 3]] }] }],
  });
  const opened = (p: Plan, open: string) => {
    const m = new Moving(buildFloor(p, 0, DAY, { low: true }), null);
    m.retarget((id) => state(id, open), true);
    const g = new Geo();
    m.draw(g, new Geo(), DAY, true, false);
    return g;
  };

  it("open as their sensor opens", () => {
    const p = plan({});
    const live = new HassLive(p);
    const shut = hassOf([state("binary_sensor.wardrobe_door", "off", { device_class: "door" })]);
    live.update(shut);
    const changes = live.update({ ...shut, states: { "binary_sensor.wardrobe_door": state("binary_sensor.wardrobe_door", "on", { device_class: "door" }) } });
    expect([...changes]).toContain("openings");
  });

  it("are drawn as before, with nothing moving until the sensor opens", () => {
    const fb = buildFloor(plan({}), 0, DAY, { low: true });
    const unlinked = buildFloor(plan({ entity: null }), 0, DAY, { low: true });
    expect(fb.opaque.vertexCount).toBe(unlinked.opaque.vertexCount);
    expect(opened(plan({}), "off").vertexCount).toBe(0);
  });

  it("swing a door out to the front about its hinges", () => {
    const g = opened(plan({}), "on");
    expect(g.vertexCount).toBeGreaterThan(0);
    // the first door (half a metre wide) swings out in front, from its hinges on the left, a little past square
    const xs: number[] = [], zs: number[] = [];
    for (let i = 0; i < g.pos.length; i += 3) {
      xs.push(g.pos[i]);
      zs.push(g.pos[i + 2]);
    }
    expect(Math.min(...xs)).toBeGreaterThan(0.6);
    expect(Math.max(...xs)).toBeLessThan(1.3);
    expect(Math.max(...zs)).toBeGreaterThan(1.8 + 0.4);
    // mirrored, the right-hand door opens from the right
    const m = opened(plan({ mirror: true }), "on");
    const mx: number[] = [];
    for (let i = 0; i < m.pos.length; i += 3) mx.push(m.pos[i]);
    expect(Math.max(...mx)).toBeGreaterThan(2.2);
  });

  it("pull a chest of drawers' top drawer out, and open fridges and kitchen units", () => {
    const drawer = opened(plan({ type: "dresser", w: 1, d: 0.45, h: 0.85 }), "on");
    const zs: number[] = [];
    for (let i = 2; i < drawer.pos.length; i += 3) zs.push(drawer.pos[i]);
    expect(Math.max(...zs)).toBeCloseTo(1.5 + 0.225 + 0.27, 2);
    for (const type of ["fridge", "kitchen", "kitchen_wall", "fridge_american", "sideboard"]) {
      const [w, d, h] = FURNITURE[type].size;
      expect(opened(plan({ type, w, d, h }), "on").vertexCount, type).toBeGreaterThan(0);
    }
  });
});

describe("the demo house's printer and wardrobe", () => {
  const at = (iso: string) => Object.fromEntries(onTheClock(Date.parse(iso)).map(([id, s]) => [id, s]));

  it("print mid-way through the pictures' afternoon and evening, and the wardrobe is shut on the minute", () => {
    for (const iso of ["2026-05-14T13:20:00Z", "2026-01-15T20:50:00Z", "2026-12-12T18:20:00Z"]) {
      const s = at(iso);
      expect(s["sensor.printer_print_status"], iso).toBe("running");
      expect(s["binary_sensor.bedroom_wardrobe"], iso).toBe("off");
    }
    expect(at("2026-05-14T13:20:00Z")["sensor.printer_print_progress"]).toBe("25");
    // done for the last hour of six, warming its bed for a new print after
    expect(at("2026-05-14T11:30:00Z")["sensor.printer_print_status"]).toBe("finish");
    expect(at("2026-05-14T12:02:00Z")["sensor.printer_print_status"]).toBe("prepare");
    // the wardrobe stands open for some seconds three times in ten minutes
    let open = 0;
    for (let s = 0; s < 600; s++) if (onTheClock(Date.parse("2026-05-14T13:20:00Z") + s * 1000)[0][1] === "on") open++;
    expect(open).toBe(12 + 9 + 16);
  });

  it("open and print by the clock in the online demo, the wardrobe shut once it stops", () => {
    vi.useFakeTimers({ now: Date.parse("2026-05-14T13:20:00Z") });
    try {
      const hass = demoHass(normalizePlan(structuredClone(DEMO_PLAN)), () => undefined, { lively: true });
      const now = (id: string) => hass.states[id].state;
      expect(now("binary_sensor.bedroom_wardrobe")).toBe("off");
      vi.advanceTimersByTime(45_000);
      expect(now("binary_sensor.bedroom_wardrobe")).toBe("on");
      vi.advanceTimersByTime(15_000);
      expect(now("binary_sensor.bedroom_wardrobe")).toBe("off");
      expect(now("sensor.printer_print_progress")).toBe("25");
      vi.advanceTimersByTime(3 * 60_000);
      expect(now("sensor.printer_print_progress")).toBe("26");
      expect(now("sensor.printer_bed_temperature")).toBe("60");
      vi.advanceTimersByTime(195_000);
      expect(now("binary_sensor.bedroom_wardrobe")).toBe("on");
      hass.stop();
      expect(now("binary_sensor.bedroom_wardrobe")).toBe("off");
    } finally {
      vi.useRealTimers();
    }
  });

  it("are linked in the demo house, and read as a printer at work", () => {
    vi.useFakeTimers({ now: Date.parse("2026-05-14T13:20:00Z") });
    try {
      const plan = normalizePlan(structuredClone(DEMO_PLAN));
      const hass = demoHass(plan, () => undefined, {});
      const printer = plan.floors[0].furniture.find((f) => f.type === "printer_3d")!;
      const live = new HassLive(plan);
      live.update(hass);
      expect(live.printing(printer)).toEqual({ at: 0.25, done: false });
      expect(live.glowColor(buildFloor(plan, 0, DAY, { low: true }).glows.find((g) => g.type === "printer_3d")!)![0]).toBeCloseTo(1);
      expect(hass.states["binary_sensor.bedroom_wardrobe"]).toMatchObject({ state: "off", attributes: { device_class: "door" } });
      expect(plan.floors[1].furniture.find((f) => f.type === "wardrobe")?.entity).toBe("binary_sensor.bedroom_wardrobe");
      hass.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
