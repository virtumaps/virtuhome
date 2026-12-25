import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3, type WebGLRenderer } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DEMO_PLAN } from "../src/demo/plan";
import { findCardRoom } from "../src/live/find-room";
import type { Hass } from "../src/live/hass";
import { HassLive } from "../src/live/live";
import { quietSky } from "../src/live/sky";
import { levelOf } from "../src/model/levels";
import { normalizePlan, spaces, type Plan } from "../src/model/plan";
import { layoutWalls, OUTSIDE } from "../src/model/walls";
import { buildFloor } from "../src/scene/build";
import { DAY } from "../src/scene/palette";
import { RoomCamera } from "../src/scene/room-camera";
import { roomPlan } from "../src/scene/room-plan";
import { chosenRoom, roomChoices } from "../src/ui/room-choices";
import { lostRoomCards } from "../src/ui/checks";
import { roomConfig, stillSky } from "../src/ui/room-card";

/** What the page makes, by its tag: the parts tested here need only these. */
const made: Record<string, () => unknown> = {};
vi.stubGlobal("document", { createElement: (tag: string) => made[tag]() });

const fixture = (name: string) => normalizePlan(JSON.parse(readFileSync(new URL(`./fixtures/plans/${name}.json`, import.meta.url), "utf8")));
const demo = normalizePlan(DEMO_PLAN);
const levels = fixture("levels");
const at = (plan: Plan, name: string) => findCardRoom(plan, null, name)!;
const cut = (plan: Plan, name: string) => roomPlan(plan, at(plan, name));
const every = (plan: Plan) => plan.floors.flatMap((f, floor) => spaces(f).map((s, room) => ({ s, floor, room })));
const triangles = (plan: Plan) => plan.floors.reduce((n, _, fi) => {
  const fb = buildFloor(plan, fi, DAY, { low: true });
  return n + [fb.opaque, fb.glass, fb.roof, fb.roofGlass].reduce((m, g) => m + g.idx.length / 3, 0);
}, 0);

describe("the room a card asks for", () => {
  const two = structuredClone(levels);
  two.floors[2].rooms[0].name = "Study";
  const hass = { states: {}, areas: { snug: { area_id: "snug", name: "The Snug" } } } as unknown as Hass;

  it("is found by its name, its id or its area, in any case", () => {
    const plan = structuredClone(levels);
    plan.floors[1].rooms[0].area_id = "snug";
    for (const name of ["study", "STUDY", "snug", "the snug"]) expect(findCardRoom(plan, hass, name)).toEqual({ floor: 1, room: 0 });
    // renamed, its id and its area still find it
    plan.floors[1].rooms[0].name = "Office";
    expect(findCardRoom(plan, hass, "study")).toEqual({ floor: 1, room: 0 });
    expect(findCardRoom(plan, hass, "snug")).toEqual({ floor: 1, room: 0 });
  });

  it("is the first of two with its name, or the one on the floor given", () => {
    two.floors[1].rooms[0].id = "room_a";
    expect(findCardRoom(two, null, "Study")).toEqual({ floor: 1, room: 0 });
    for (const floor of [2, "2", "first", two.floors[2].name]) expect(findCardRoom(two, null, "Study", floor)).toEqual({ floor: 2, room: 0 });
    // a floor the plan hasn't got narrows nothing
    expect(findCardRoom(two, null, "Study", "attic")).toEqual({ floor: 1, room: 0 });
  });

  it("is never a floor, and is nothing when there is no such room", () => {
    expect(findCardRoom(demo, null, "First Floor")).toBeNull();
    expect(findCardRoom(demo, null, "Ballroom")).toBeNull();
    expect(findCardRoom(demo, null, undefined)).toBeNull();
  });
});

describe("a room cut out of the plan", () => {
  it("draws fewer triangles than the house, for every room and garden area at the Tablet level", () => {
    const house = triangles(demo);
    let most = 0;
    for (const { s, floor, room } of every(demo)) {
      const n = triangles(roomPlan(demo, { floor, room }));
      expect(n, s.name).toBeGreaterThan(0);
      expect(n, s.name).toBeLessThan(house / 2);
      most = Math.max(most, n);
    }
    console.info(`room cards at the Tablet level: ${most} triangles at most (the house: ${house})`);
  });

  it("holds the room alone, on the ground, with what is in it", () => {
    const p = cut(demo, "living room");
    expect(p.floors).toHaveLength(1);
    const f = p.floors[0];
    expect(f.rooms.map((r) => r.name)).toEqual(["Living Room"]);
    expect([f.elevation, f.roofs, f.outdoor, f.fences, f.background]).toEqual([0, [], [], [], null]);
    expect(f.furniture.map((x) => x.type)).toEqual(expect.arrayContaining(["sofa", "tv_wall", "fireplace"]));
    expect(f.furniture.map((x) => x.type)).not.toContain("stairs");
    expect(cut(demo, "bathroom").floors[0].elevation).toBe(0);
  });

  it("shares out all furniture and devices among the rooms, each to one", () => {
    for (const plan of [demo, levels, fixture("v0.23.0")]) {
      const f = plan.floors[0];
      const got = f.rooms.flatMap((_, room) => roomPlan(plan, { floor: 0, room }).floors[0].furniture.map((x) => x.id));
      expect(new Set(got).size).toBe(got.length);
      const inside = buildFloor(plan, 0, DAY, { low: true });
      expect(got.length).toBeGreaterThanOrEqual(f.furniture.filter((x) => inside.floor.rooms.some((r) => r && got.includes(x.id))).length);
    }
  });

  it("keeps its walls and every door and window in them, those of the room next door too", () => {
    const whole = layoutWalls(levels.floors[0], levels.settings).walls;
    levels.floors[0].rooms.forEach((_, ri) => {
      const own = whole.filter((w) => w.roomA === ri || w.roomB === ri);
      const f = roomPlan(levels, { floor: 0, room: ri }).floors[0];
      const walls = layoutWalls(f, levels.settings).walls;
      expect(walls.map((w) => [w.a, w.b, w.thickness])).toEqual(own.map((w) => [w.a, w.b, w.thickness]));
      expect(walls.every((w) => w.exterior && [w.roomA, w.roomB].sort().join() === "-1,0")).toBe(true);
      expect(walls.map((w) => w.inner)).toEqual(own.map((w) => w.roomA !== OUTSIDE && w.roomB !== OUTSIDE));
      expect(f.openings.map((o) => o.id).sort()).toEqual(own.flatMap((w) => w.openings.map((o) => o.opening.id)).sort());
      // each is the room's own now, in the same place
      expect(f.openings.every((o) => o.room_id === f.rooms[0].id)).toBe(true);
      expect(walls.flatMap((w) => w.openings.map((o) => o.centre))).toEqual(own.flatMap((w) => w.openings.map((o) => o.centre)));
    });
    // the living room's door, which it shares with the kitchen
    expect(cut(levels, "kitchen").floors[0].openings.map((o) => o.id)).toContain("kitchen_door");
  });

  it("draws steps down into the room, not out of it", () => {
    const steps = (name: string) => {
      const p = cut(levels, name);
      const flat = structuredClone(p);
      for (const w of flat.floors[0].cut!) w.inner = false;
      return triangles(p) > triangles(flat);
    };
    expect(steps("kitchen")).toBe(true);
    expect(steps("dining room")).toBe(false);
  });

  it("stands at its own level", () => {
    const f = cut(levels, "kitchen").floors[0];
    expect(levelOf(f.rooms[0])).toBeCloseTo(-0.36);
  });

  it("shows a garden area with those lying on it, and builds it where it is", () => {
    const p = cut(demo, "Garden");
    const f = p.floors[0];
    expect(f.rooms).toEqual([]);
    expect(f.outdoor!.map((o) => o.name)).toEqual(["Garden", "Patio"].concat(f.outdoor!.length > 2 ? ["Deck"] : []).sort((a, b) => f.outdoor!.findIndex((o) => o.name === a) - f.outdoor!.findIndex((o) => o.name === b)));
    const fb = buildFloor(p, 0, DAY, { low: true });
    expect(fb.bounds.minZ).toBeCloseTo(-10);
    expect(fb.layout.walls).toEqual([]);
    expect(cut(demo, "Deck").floors[0].outdoor).toHaveLength(1);
  });

  it("can be cut again, and leaves the plan as it was", () => {
    const before = JSON.stringify(demo);
    const once = cut(demo, "kitchen");
    expect(roomPlan(once, { floor: 0, room: 0 }).floors[0].openings).toEqual(once.floors[0].openings);
    expect(JSON.stringify(demo)).toBe(before);
    // the renamed entities of a copy follow into its walls too: they share the same openings
    const copy = structuredClone(once);
    copy.floors[0].openings[0].entity = "binary_sensor.renamed";
    expect(copy.floors[0].cut!.flatMap((w) => w.openings).some((o) => o.opening.entity === "binary_sensor.renamed")).toBe(true);
  });

  it("knows its own devices from the rest of the house", () => {
    const live = new HassLive(cut(demo, "living room"));
    expect(live.place("light.living_room_ceiling")).toEqual({ floor: 0, room: 0 });
    expect(live.place("light.stairs")).toBeNull();
    const all = every(demo).map(({ floor, room }) => new HassLive(roomPlan(demo, { floor, room })));
    const lights = demo.floors.flatMap((f) => f.furniture).filter((x) => x.entity?.startsWith("light.")).map((x) => x.entity!);
    for (const id of new Set(lights)) expect(all.filter((l) => l.place(id)).length, id).toBeGreaterThan(0);
  });
});

describe("a room card's camera", () => {
  const controls = () => ({ target: new Vector3(), addEventListener: vi.fn() }) as unknown as OrbitControls;
  /** How much of the view the floor's outline takes, on each side of its middle: 1 is the edge. */
  const extent = (cam: PerspectiveCamera, plan: Plan) => {
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const f = plan.floors[0];
    const y = levelOf(f.rooms[0]);
    const p = spaces(f)[0].points.map(([x, z]) => new Vector3(x, y, z).project(cam));
    return Math.max(...p.flatMap((v) => [Math.abs(v.x), Math.abs(v.y)]));
  };

  it("keeps the whole room in view however it is turned, on a wide, a square and a narrow card", () => {
    for (const { floor, room, s } of every(demo)) {
      const plan = roomPlan(demo, { floor, room });
      for (const aspect of [3, 1.4, 1, 0.5]) {
        const cam = new PerspectiveCamera(38, aspect, 0.1, 400);
        const c = controls();
        const rc = new RoomCamera(cam, c);
        rc.show(plan.floors[0], "smart", 1.15);
        const start = cam.position.clone();
        // nothing moved: following changes nothing
        rc.follow();
        expect(cam.position.distanceTo(start)).toBeLessThan(1e-6);
        for (let k = 0; k < 24; k++) {
          const from = cam.position.clone().sub(c.target).applyAxisAngle(new Vector3(0, 1, 0), 0.27);
          cam.position.copy(c.target).add(from);
          rc.follow();
          const e = extent(cam, plan);
          expect(e, `${s.name} at ${aspect}`).toBeLessThan(1);
          // and close up: never a speck in a big card
          if (!s.outdoor) expect(e, `${s.name} at ${aspect}`).toBeGreaterThan(0.45);
        }
      }
    }
  });

  it("keeps a pinch while turning, within bounds", () => {
    const cam = new PerspectiveCamera(38, 1.4, 0.1, 400);
    const c = controls();
    const rc = new RoomCamera(cam, c);
    const f = cut(demo, "kitchen").floors[0];
    rc.show(f, "smart", 1.15);
    const whole = cam.position.distanceTo(c.target);
    const pinch = (k: number) => {
      cam.position.sub(c.target).multiplyScalar(k).add(c.target);
      rc.follow();
      return cam.position.distanceTo(c.target) / whole;
    };
    expect(pinch(0.5)).toBeCloseTo(0.5, 5);
    expect(pinch(0.01)).toBeCloseTo(0.3, 5);
    expect(pinch(100)).toBeCloseTo(1.35, 5);
    rc.show(f, "smart", 1.15);
    expect(cam.position.distanceTo(c.target)).toBeCloseTo(whole, 5);
  });
});

describe("what a room card leaves out", () => {
  it("has no controls of the whole house, and keeps the values picked for it", () => {
    expect(roomConfig({ room: "x", walls: "low", alarm: "alarm_control_panel.home", floor_chips: true })).toEqual({
      room: "x", walls: "low", chips: [], floor_chips: false, alarm: "none", energy: false, roof: false, phone: false,
    });
    expect(roomConfig({ room: "x", chips: ["sensor.a"] }).chips).toEqual(["sensor.a"]);
  });

  it("has no falling rain or wind, which would draw it all day", () => {
    const sky = stillSky({ ...quietSky(0), rain: 1, snow: 1, storm: true, wind: 14, cloud: 0.9, wet: 1 });
    expect(sky).toMatchObject({ rain: 0, snow: 0, storm: false, wind: 2, cloud: 0.9, wet: 1 });
  });
});

describe("the visual editor's rooms", () => {
  it("offers each room by its area where only it has it, else by its id", () => {
    const plan = structuredClone(levels);
    plan.floors[0].rooms[0].area_id = "lounge";
    plan.floors[0].rooms[1].area_id = plan.floors[0].rooms[2].area_id = "downstairs";
    plan.floors[2].rooms[0].name = "Study";
    const choices = roomChoices(plan);
    expect(choices.map((c) => c.value)).toEqual(["lounge", "kitchen", "dining", "study", "bedroom"]);
    expect(choices.map((c) => c.label)).toEqual(["Living Room", "Kitchen", "Dining Room", `Study (${plan.floors[1].name})`, `Study (${plan.floors[2].name})`]);
    // what the YAML says shows as that room
    expect(chosenRoom(plan, null, "Living room", undefined)).toBe("lounge");
    expect(chosenRoom(plan, null, "Study", 2)).toBe("bedroom");
    expect(chosenRoom(plan, null, "Attic", undefined)).toBe("Attic");
    expect(chosenRoom(null, null, "Attic", undefined)).toBe("Attic");
    // and every choice finds its room
    choices.forEach((c, i) => {
      const w = findCardRoom(plan, null, c.value)!;
      expect(every(plan).findIndex((x) => x.floor === w.floor && x.room === w.room)).toBe(i);
    });
  });
});

describe("the visual editor's form", async () => {
  class Element extends EventTarget {
    schema: { name: string; schema?: { name: string; selector: { select?: { options: unknown[] } } }[] }[] = [];
    data: Record<string, unknown> = {};
    append(): void {}
    appendChild(): void {}
  }
  vi.stubGlobal("HTMLElement", Element);
  const form = new Element();
  made["ha-form"] = () => form;
  const { VirtuHomeCardEditor } = await import("../src/ui/card-editor");
  const editor = new VirtuHomeCardEditor();
  const saved: Record<string, unknown>[] = [];
  editor.addEventListener("config-changed", (e) => saved.push((e as CustomEvent).detail.config));
  const pick = (value: Record<string, unknown>) => form.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  const names = () => form.schema.flatMap((f) => [f.name, ...(f.schema ?? []).map((x) => x.name)]);

  it("offers the home's rooms, and with one picked leaves out what is about the house", async () => {
    editor.setConfig({ type: "custom:virtuhome-card" });
    editor.hass = { states: {}, callWS: async () => ({ plan: DEMO_PLAN }), language: "en" } as unknown as Hass;
    await new Promise((r) => setTimeout(r, 20));
    expect(form.schema[0].schema!.map((f) => f.name)).toEqual(["room", "room_sheet"]);
    expect(form.schema[0].schema![0].selector.select!.options).toHaveLength(every(demo).length);
    expect(names()).toEqual(expect.arrayContaining(["floor", "floor_chips", "alarm", "theme"]));
    pick({ ...form.data, room: "kitchen", room_sheet: true });
    expect(saved.at(-1)).toMatchObject({ type: "custom:virtuhome-card", room: "kitchen", room_sheet: true });
    editor.setConfig(saved.at(-1)!);
    for (const gone of ["floor", "floor_chips", "alarm", "energy", "roof", "phone"]) expect(names()).not.toContain(gone);
    expect(names()).toEqual(expect.arrayContaining(["theme", "walls", "quality", "height", "fill", "chips"]));
  });

  it("drops the floor of a room picked before, but not of the one in the YAML", () => {
    editor.setConfig({ type: "custom:virtuhome-card", room: "Bathroom", floor: 1 });
    pick({ ...form.data, theme: "day" });
    expect(saved.at(-1)).toMatchObject({ floor: 1, theme: "day" });
    pick({ ...form.data, room: "kitchen" });
    expect(saved.at(-1)).toMatchObject({ room: "kitchen" });
    expect(saved.at(-1)).not.toHaveProperty("floor");
    editor.setConfig(saved.at(-1)!);
  });

  it("goes back to the house when the room is cleared", () => {
    pick({ ...form.data, room: "" });
    expect(saved.at(-1)).not.toHaveProperty("room");
    expect(saved.at(-1)).not.toHaveProperty("room_sheet");
  });
});

describe("room cards in Check my setup", () => {
  it("lists those whose room the plan hasn't got, each once", () => {
    const hass = { states: {} } as unknown as Hass;
    const cards = [
      { room: "Kitchen", dashboard: null }, { room: "Kitchn", dashboard: null }, { room: "Kitchn", dashboard: null },
      { room: "Attic", dashboard: "Wall tablet" }, { room: "First Floor", dashboard: null },
    ];
    expect(lostRoomCards(demo, hass, cards)).toEqual(["Kitchn", "Attic (Wall tablet)", "First Floor"]);
    expect(lostRoomCards(demo, hass, undefined)).toEqual([]);
    expect(lostRoomCards(normalizePlan({ version: 1, floors: [] }), hass, cards)).toEqual([]);
  });
});

describe("the renderer room cards share", async () => {
  const canvas = () => {
    const el = new EventTarget() as unknown as Record<string, unknown>;
    return Object.assign(el, { width: 300, height: 150, style: {}, drawn: [] as unknown[][], getContext: () => ({ drawImage: (...a: unknown[]) => (el.drawn as unknown[][]).push(a.slice(1)) }) });
  };
  made.canvas = canvas;
  const { lease, sharing } = await import("../src/scene/shared-renderer");
  const make = () => {
    const domElement = canvas();
    return { domElement, toneMapping: 4, shadowMap: { enabled: true }, setPixelRatio: vi.fn(), setViewport: vi.fn(), setScissor: vi.fn(), setScissorTest: vi.fn(), setSize: vi.fn(), dispose: vi.fn(), forceContextLoss: vi.fn() } as unknown as WebGLRenderer;
  };
  const drawn = (l: { canvas: HTMLCanvasElement }) => (l.canvas as unknown as { drawn: number[][] }).drawn;

  it("is one for all of a graphics level, as big as the largest card, and goes with the last", () => {
    const made = vi.fn(make);
    const a = lease("low", made, vi.fn()), b = lease("low", made, vi.fn()), c = lease("high", made, vi.fn());
    expect(made).toHaveBeenCalledTimes(2);
    expect(a.renderer).toBe(b.renderer);
    expect(sharing()).toEqual({ renderers: 2, cards: 3 });
    a.resize(300, 200, 1);
    b.resize(100, 400, 1.5);
    expect(a.renderer.setSize).toHaveBeenLastCalledWith(300, 600, false);
    a.begin(true);
    expect(a.renderer.setViewport).toHaveBeenLastCalledWith(0, 0, 300, 200);
    expect([a.renderer.toneMapping, a.renderer.shadowMap.enabled]).toEqual([0, false]);
    a.end();
    // from the buffer's bottom corner, where WebGL counts from, to the whole of the card's canvas
    expect(drawn(a)).toEqual([[0, 400, 300, 200, 0, 0, 300, 200]]);
    expect([a.canvas.width, a.canvas.height]).toEqual([300, 200]);
    b.release();
    b.release();
    expect(a.renderer.setSize).toHaveBeenLastCalledWith(300, 200, false);
    expect(a.renderer.dispose).not.toHaveBeenCalled();
    a.release();
    c.release();
    expect(a.renderer.dispose).toHaveBeenCalledTimes(1);
    expect(a.renderer.forceContextLoss).toHaveBeenCalledTimes(1);
    expect(sharing()).toEqual({ renderers: 0, cards: 0 });
  });

  it("is made anew when its context was lost, and a card keeps its last picture meanwhile", () => {
    const a = lease("low", make, vi.fn()), b = lease("low", make, vi.fn());
    a.resize(10, 10, 1);
    const event = (name: string) => a.renderer.domElement.dispatchEvent(new Event(name));
    event("webglcontextlost");
    a.end();
    expect(drawn(a)).toEqual([]);
    const c = lease("low", make, vi.fn());
    expect(c.renderer).not.toBe(a.renderer);
    // the cards that were on it leave it one by one, and the new one stays
    a.release();
    b.release();
    expect(a.renderer.dispose).toHaveBeenCalledTimes(1);
    const d = lease("low", make, vi.fn());
    expect(d.renderer).toBe(c.renderer);
    c.release();
    d.release();
    expect(sharing()).toEqual({ renderers: 0, cards: 0 });
  });

  it("is used again when the browser gives the context back", () => {
    const a = lease("low", make, vi.fn());
    a.renderer.domElement.dispatchEvent(new Event("webglcontextlost"));
    a.renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
    const b = lease("low", make, vi.fn());
    expect(b.renderer).toBe(a.renderer);
    a.release();
    b.release();
  });

  it("draws a card again when its own canvas lost its picture, until it goes", () => {
    const redraw = vi.fn();
    const a = lease("low", make, redraw);
    a.canvas.dispatchEvent(new Event("contextrestored"));
    expect(redraw).toHaveBeenCalledTimes(1);
    a.release();
    a.canvas.dispatchEvent(new Event("contextrestored"));
    expect(redraw).toHaveBeenCalledTimes(1);
  });
});
