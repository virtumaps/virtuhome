import { beforeAll, describe, expect, it } from "vitest";
import { normalizePlan, spaces } from "../src/model/plan";
import type { Hass, HassEntity } from "../src/live/hass";
import { slug } from "../src/live/presence";
import { mediaText } from "../src/live/media";
import { needsCode } from "../src/live/locks";
import { armModes, numericCode, wantsCode } from "../src/live/alarm";
import { applianceText, APPLIANCE_TYPES } from "../src/live/appliances";
import { findRoom, leavingLines, nowLines, openNow, useHelpers, type HomeNow } from "../src/ui/phone";

const square = (x: number): [number, number][] => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]];
const plan = normalizePlan({
  version: 1,
  floors: [
    { id: "ground", name: "Ground Floor", elevation: 0, height: 2.6, openings: [], furniture: [], devices: [], rooms: [
      { id: "kitchen", name: "Kitchen", area_id: "kitchen", points: square(0) },
      { id: "r2", name: "Living Room", area_id: "lounge", points: square(4) },
    ] },
    { id: "first", name: "First Floor", elevation: 2.8, height: 2.5, openings: [], furniture: [], devices: [], rooms: [
      { id: "bed1", name: "Bedroom 1", area_id: "bedroom", points: square(0) },
    ] },
  ],
});

const state = (entity_id: string, s: string, attributes: Record<string, unknown> = {}): HassEntity =>
  ({ entity_id, state: s, attributes: { friendly_name: entity_id.split(".")[1].replace(/_/g, " "), ...attributes }, last_changed: "", last_updated: "" });

/** Where each entity is, as the view would say. */
const WHERE: Record<string, { floor: number; room: number }> = {
  "binary_sensor.back_door": { floor: 0, room: 0 },
  "light.kitchen": { floor: 0, room: 0 },
  "light.worktop": { floor: 0, room: 0 },
  "light.lamp": { floor: 0, room: 1 },
  "media_player.tv": { floor: 0, room: 1 },
  "lock.front": { floor: 0, room: 1 },
};

function home(states: HassEntity[], more: Partial<HomeNow> = {}): HomeNow {
  const hass = { states: Object.fromEntries(states.map((s) => [s.entity_id, s])), areas: { lounge: { area_id: "lounge", name: "Lounge" } } } as unknown as Hass;
  return {
    hass,
    plan,
    alerts: [],
    lights: states.filter((s) => s.entity_id.startsWith("light.") && s.state === "on").map((s) => s.entity_id),
    people: [],
    watched: states.map((s) => s.entity_id),
    alarms: states.filter((s) => s.entity_id.startsWith("alarm_control_panel.")).map((s) => s.entity_id),
    alarmWord: (id) => hass.states[id]?.state ?? "",
    appliance: () => null,
    place: (id) => WHERE[id] ?? null,
    name: (id) => String(hass.states[id]?.attributes.friendly_name ?? id),
    ...more,
  };
}

beforeAll(() => useHelpers({ spaces, slug, mediaText, needsCode, armModes, wantsCode, numericCode, applianceText: (a) => applianceText(a), appliances: APPLIANCE_TYPES }));

describe("the phone layout's Now", () => {
  it("counts doors, windows, garage doors and gates that are open, and nothing else", () => {
    const n = home([
      state("binary_sensor.back_door", "on", { device_class: "door" }),
      state("binary_sensor.landing_window", "off", { device_class: "window" }),
      state("binary_sensor.hall_motion", "on", { device_class: "motion" }),
      state("cover.garage", "open", { device_class: "garage" }),
      state("cover.gate", "opening", { device_class: "gate" }),
      state("cover.lounge_blind", "open", { device_class: "blind" }),
    ]);
    expect(openNow(n)).toEqual(["binary_sensor.back_door", "cover.garage", "cover.gate"]);
    // only what the plan follows
    expect(openNow({ ...n, watched: ["cover.gate"] })).toEqual(["cover.gate"]);
  });

  it("puts alerts and open doors first, then lights by room, people, what plays and the alarm", () => {
    const n = home([
      state("binary_sensor.back_door", "on", { device_class: "door" }),
      state("light.kitchen", "on"),
      state("light.worktop", "on"),
      state("light.lamp", "on"),
      state("light.porch", "on"),
      state("media_player.tv", "playing", { media_title: "News" }),
      state("media_player.radio", "idle", { media_title: "Old song" }),
      state("alarm_control_panel.home", "disarmed"),
    ], {
      alerts: [{ id: "binary_sensor.leak", text: "Leak in the Kitchen" }],
      people: [{ id: "person.sam", name: "Sam", home: true, where: "Home", room: "Living Room" }, { id: "person.alex", name: "Alex", home: false, where: "Away", room: null }],
    });
    const lines = nowLines(n);
    expect(lines.map((l) => [l.text, l.state])).toEqual([
      ["Leak in the Kitchen", ""],
      ["back door is open", "Kitchen"],
      ["Kitchen", "2 lights on"],
      ["Living Room", "1 light on"],
      ["Other lights", "1 light on"],
      ["Sam", "Living Room"],
      ["Alex", "Away"],
      ["tv", "News"],
      ["home", "disarmed"],
    ]);
    expect(lines.filter((l) => l.warn)).toHaveLength(2);
    // each goes to its room: Sam to the Living Room, the lights in no room open their first one
    expect(lines.find((l) => l.text === "Sam")!.at).toEqual({ floor: 0, room: 1 });
    expect(lines.find((l) => l.text === "Other lights")).toMatchObject({ at: null, entity: "light.porch" });
    // Now only shows: nothing there puts anything right
    expect(lines.some((l) => l.fix)).toBe(false);
  });

  it("says all is quiet with nothing going on", () => {
    expect(nowLines(home([state("light.kitchen", "off")]))).toEqual([]);
  });
});

describe("the phone layout's Leaving?", () => {
  it("offers to put right what is on, unlocked or not set, each asked first", () => {
    const n = home([
      state("light.kitchen", "on"),
      state("light.worktop", "on"),
      state("media_player.tv", "on", { supported_features: 256 | 1 }),
      state("media_player.speaker", "playing", { supported_features: 1 }),
      state("lock.front", "unlocked", { code_format: "^\\d{4}$" }),
      state("cover.garage", "open", { device_class: "garage" }),
      state("binary_sensor.back_door", "on", { device_class: "door" }),
      state("alarm_control_panel.home", "disarmed", { supported_features: 1 | 2, code_format: "number" }),
    ]);
    const fixes = Object.fromEntries(leavingLines(n).map((l) => [l.key, l.fix && { ...l.fix, label: undefined }]));
    expect(fixes["open:binary_sensor.back_door"]).toBeUndefined();
    expect(fixes["open:cover.garage"]).toMatchObject({ domain: "cover", service: "close_cover", entities: ["cover.garage"], ask: "Close garage?" });
    expect(fixes["lights:0/0"]).toMatchObject({ domain: "light", service: "turn_off", entities: ["light.kitchen", "light.worktop"], ask: "Turn off 2 lights in Kitchen?" });
    expect(fixes["media:media_player.tv"]).toMatchObject({ service: "turn_off", ask: "Turn off tv?" });
    expect(fixes["media:media_player.speaker"]).toMatchObject({ service: "media_pause" });
    expect(fixes["lock:lock.front"]).toMatchObject({ domain: "lock", service: "lock", code: "text" });
    expect(fixes["alarm:alarm_control_panel.home"]).toMatchObject({ service: "alarm_arm_away", code: "number", ask: "Arm away?" });
  });

  it("is empty when all is set: lights off, locked, the alarm on", () => {
    const n = home([
      state("light.kitchen", "off"),
      state("media_player.tv", "off"),
      state("media_player.speaker", "paused"),
      state("lock.front", "locked"),
      state("alarm_control_panel.home", "armed_away"),
    ]);
    expect(leavingLines(n)).toEqual([]);
  });
});

describe("links to VirtuHome", () => {
  it("find a room by its id, its area or its name, in any case and spacing", () => {
    expect(findRoom(plan, null, "kitchen")).toEqual({ floor: 0, room: 0 });
    expect(findRoom(plan, null, "r2")).toEqual({ floor: 0, room: 1 });
    expect(findRoom(plan, null, "lounge")).toEqual({ floor: 0, room: 1 });
    expect(findRoom(plan, null, "living room")).toEqual({ floor: 0, room: 1 });
    expect(findRoom(plan, null, "Living_Room")).toEqual({ floor: 0, room: 1 });
    expect(findRoom(plan, null, "BEDROOM 1")).toEqual({ floor: 1, room: 0 });
  });

  it("find a room by its area's name, and a floor by its name", () => {
    const hass = { states: {}, areas: { lounge: { area_id: "lounge", name: "Front room" } } } as unknown as Hass;
    expect(findRoom(plan, hass, "front room")).toEqual({ floor: 0, room: 1 });
    expect(findRoom(plan, hass, "first floor")).toEqual({ floor: 1, room: -1 });
  });

  it("find nothing for a name that isn't there", () => {
    expect(findRoom(plan, null, "attic")).toBeNull();
    expect(findRoom(plan, null, "")).toBeNull();
  });
});
