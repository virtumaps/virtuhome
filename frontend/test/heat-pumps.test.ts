import { describe, expect, it } from "vitest";
import { autoPlace } from "../src/auto/placement";
import { HassLive, unitSensors } from "../src/live/live";
import type { Hass, HassEntity } from "../src/live/hass";
import { pointInPolygon } from "../src/model/geom";
import { normalizePlan, type Furniture } from "../src/model/plan";
import { buildFloor } from "../src/scene/build";
import { unitState, watts } from "../src/scene/devices";
import { FURNITURE } from "../src/scene/furniture-lib";
import { DAY } from "../src/scene/palette";

const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const at = "2026-12-20T08:00:00Z";
const state = (entity_id: string, s: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id, state: s, attributes, last_changed: at, last_updated: at });
const piece = (type: string, extra: Partial<Furniture> = {}): Furniture => {
  const [w, d, h] = FURNITURE[type].size;
  return { id: type, type, x: 4, z: -0.6, rotation: 180, w, d, h, ...extra };
};

/** A hall and a living room side by side, the garden behind them (z < 0). */
const plan = (furniture: Furniture[] = []) => normalizePlan({
  version: 1,
  settings: {},
  floors: [{
    id: "g", name: "Ground", elevation: 0, height: 2.6,
    rooms: [
      { id: "hall", name: "Hallway", area_id: "hallway", points: rect(0, 0, 2, 4) },
      { id: "living", name: "Living Room", area_id: "living_room", points: rect(2, 0, 6, 4) },
    ],
    openings: [{ id: "o1", room_id: "living", edge: 3, offset: 2, width: 0.8, height: 2, sill: 0, kind: "door", hinge: "left", swing: "in" }],
    furniture, devices: [], walls: [],
  }],
});

/** A heat pump's device: its heating, its hot water, and the sensors it reports. */
const pump = (action: string, power = "1.32", defrost = "off"): Hass => ({
  states: Object.fromEntries([
    state("climate.heat_pump", "heat", { hvac_modes: ["off", "heat", "auto"], hvac_action: action, friendly_name: "Heat pump Heating" }),
    state("water_heater.heat_pump_dhw", "heat_pump", { operation_list: ["eco", "heat_pump", "performance"], friendly_name: "Heat pump Hot water" }),
    state("sensor.heat_pump_flow_temperature", "45.2", { device_class: "temperature", unit_of_measurement: "°C" }),
    state("sensor.heat_pump_return_temperature", "40.1", { device_class: "temperature", unit_of_measurement: "°C" }),
    state("sensor.heat_pump_outdoor_temperature", "6.5", { device_class: "temperature", unit_of_measurement: "°C" }),
    state("sensor.heat_pump_heat_output", "4.9", { device_class: "power", unit_of_measurement: "kW" }),
    state("sensor.heat_pump_power_consumption", power, { device_class: "power", unit_of_measurement: "kW" }),
    state("sensor.heat_pump_compressor_frequency", "48", { unit_of_measurement: "Hz" }),
    state("binary_sensor.heat_pump_defrost", defrost, {}),
  ].map((s) => [s.entity_id, s])),
  entities: Object.fromEntries([
    "climate.heat_pump", "water_heater.heat_pump_dhw", "sensor.heat_pump_flow_temperature", "sensor.heat_pump_return_temperature",
    "sensor.heat_pump_outdoor_temperature", "sensor.heat_pump_heat_output", "sensor.heat_pump_power_consumption",
    "sensor.heat_pump_compressor_frequency", "binary_sensor.heat_pump_defrost",
  ].map((id) => [id, { entity_id: id, device_id: "hp", area_id: "living_room" }])),
  devices: { hp: { id: "hp", name: "Heat pump", model: "Monobloc 7 kW" } },
  areas: { living_room: { area_id: "living_room", name: "Living Room" }, hallway: { area_id: "hallway", name: "Hallway" } },
}) as unknown as Hass;

describe("outdoor units", () => {
  it("run while their climate heats or cools, or their power is up, and say when they defrost", () => {
    const climate = (action?: string, s = "heat") => state("climate.heat_pump", s, action ? { hvac_action: action } : {});
    const kw = (v: string, unit = "kW") => state("sensor.heat_pump_power", v, { device_class: "power", unit_of_measurement: unit });
    expect([climate("heating"), climate("cooling"), climate("idle"), climate("off", "off")].map((s) => unitState(s, undefined, undefined))).toEqual(["run", "run", null, null]);
    expect(unitState(climate("defrosting"), undefined, undefined)).toBe("defrost");
    expect(unitState(climate("heating"), undefined, state("binary_sensor.heat_pump_defrost", "on"))).toBe("defrost");
    // heating the hot water while the heating's thermostat is idle: its power says it runs
    expect(unitState(climate("idle"), kw("1.4"), undefined)).toBe("run");
    expect(unitState(climate("idle"), kw("30", "W"), undefined)).toBeNull();
    expect(unitState(kw("850", "W"), kw("850", "W"), undefined)).toBe("run");
    // a water heater that says nothing of what it does, and an air conditioner without hvac_action
    expect(unitState(state("water_heater.dhw", "heat_pump"), undefined, undefined)).toBeNull();
    expect(unitState(state("climate.bedroom_ac", "cool"), undefined, undefined)).toBe("run");
    expect(unitState(state("climate.heat_pump", "unavailable"), undefined, undefined)).toBeNull();
    expect([watts(kw("1.4")), watts(kw("850", "W")), watts(kw("unknown"))]).toEqual([1400, 850, null]);
  });

  it("find their power, flow temperature and defrost on their device, not the heat they give", () => {
    expect(unitSensors(pump("heating"), "climate.heat_pump")).toEqual({
      power: "sensor.heat_pump_power_consumption", flow: "sensor.heat_pump_flow_temperature", defrost: "binary_sensor.heat_pump_defrost",
    });
    // linked to a power sensor, that is its power
    expect(unitSensors(pump("heating"), "sensor.heat_pump_power_consumption").power).toBe("sensor.heat_pump_power_consumption");
    // no device: nothing more to read
    const lone = { states: { "climate.ac": state("climate.ac", "cool") }, entities: {} } as unknown as Hass;
    expect(unitSensors(lone, "climate.ac")).toEqual({ power: null, flow: null, defrost: null });
  });

  it("turn their fan and show their flow temperature and power", () => {
    const hp = piece("heat_pump", { entity: "climate.heat_pump" });
    const ac = piece("ac_outdoor", { x: 2.6, entity: "climate.bedroom_ac" });
    const fan = piece("fan_ceiling", { x: 4, z: 2, rotation: 0, entity: "fan.lounge" });
    const l = new HassLive(plan([hp, ac, fan]));
    const update = (h: Hass, ac = "cool") => {
      h.states["climate.bedroom_ac"] = state("climate.bedroom_ac", ac, { hvac_action: ac === "off" ? "off" : "cooling" });
      h.states["fan.lounge"] = state("fan.lounge", "on", { percentage: 100 });
      l.update(h);
    };
    update(pump("heating"));
    expect(l.fanTurns(hp)).toBeGreaterThan(0);
    expect(l.pieceReading(hp)).toEqual({ text: "Flow 45° · 1.3 kW", icon: "heat-pump" });
    // an air conditioner's unit turns while it cools; with no sensors on its device it has no label
    expect(l.fanTurns(ac)).toBeGreaterThan(0);
    expect(l.pieceReading(ac)).toBeNull();
    expect(l.fanTurns(fan)).toBe(1);
    update(pump("defrosting"), "off");
    expect(l.fanTurns(hp)).toBe(0);
    expect(l.pieceReading(hp)?.text).toBe("Defrosting · Flow 45° · 1.3 kW");
    expect(l.fanTurns(ac)).toBe(0);
    update(pump("idle", "0.02"));
    expect(l.fanTurns(hp)).toBe(0);
    expect(l.pieceReading(hp)?.text).toBe("Flow 45° · 20 W");
  });

  it("linked to a power sensor, redraw only their label as it changes, never the house's light", () => {
    const hp = piece("heat_pump", { entity: "sensor.heat_pump_power_consumption" });
    const l = new HassLive(plan([hp]));
    const h = pump("idle", "0.02");
    l.update(h);
    expect(l.fanTurns(hp)).toBe(0);
    const s = h.states["sensor.heat_pump_power_consumption"];
    const changes = l.update({ ...h, states: { ...h.states, [s.entity_id]: { ...s, state: "1.32", last_updated: "2026-12-20T08:01:00Z" } } } as Hass);
    expect([...changes]).toEqual(["readings"]);
    expect(l.fanTurns(hp)).toBeGreaterThan(0);
  });

  it("put their blades into the moving parts, turning about the front's normal", () => {
    const fb = buildFloor(plan([piece("heat_pump"), piece("fan_ceiling", { x: 4, z: 2, rotation: 0 })]), 0, DAY, { low: true });
    const [unit, fan] = fb.fans;
    expect(unit.furniture.type).toBe("heat_pump");
    // turned to face the garden (-z): the axis points out of its front, in front of the piece's middle
    expect(unit.axis.map((v) => Math.round(v * 1000) / 1000 + 0)).toEqual([0, 0, -1]);
    expect(unit.at[2]).toBeLessThan(-0.6);
    expect(unit.at[1]).toBeCloseTo(0.08 + (0.85 - 0.08) / 2);
    expect(fan.axis).toEqual([0, -1, 0]);
    // linked, it can be tapped for its climate's dialog
    const linked = buildFloor(plan([piece("heat_pump", { entity: "climate.heat_pump" })]), 0, DAY, { low: true });
    expect(linked.targets.map((x) => x.entities)).toEqual([["climate.heat_pump"]]);
  });
});

describe("Smart Setup with a heat pump", () => {
  it("puts it on the ground outside its room, linked to its heating, by the device's shape", () => {
    const { plan: p, report } = autoPlace(plan(), pump("heating"));
    const f = p.floors[0];
    const hp = f.furniture.find((x) => x.type === "heat_pump")!;
    expect(hp.entity).toBe("climate.heat_pump");
    expect(f.rooms.some((r) => pointInPolygon([hp.x, hp.z], r.points))).toBe(false);
    // its back 30 cm off the living room's outside wall at z = 0 (0.28 m thick), facing out
    expect(hp.z + hp.d / 2).toBeCloseTo(-0.14 - 0.3);
    expect(hp.x).toBe(4);
    expect(Math.abs(hp.rotation)).toBe(180);
    // not also a thermostat pin, nor a room's temperature
    expect(f.devices).toEqual([]);
    expect(f.rooms.find((r) => r.id === "living")!.temperature).toBeFalsy();
    expect(report.placed).toEqual(["Heat pump → Living Room"]);
  });

  it("leaves an American \"heat pump\" that cools to be an air conditioner, and a boiler's thermostat a pin", () => {
    const h = {
      states: {
        "climate.bedroom_heat_pump": state("climate.bedroom_heat_pump", "cool", { hvac_modes: ["off", "cool", "heat"], hvac_action: "cooling" }),
        "climate.thermostat": state("climate.thermostat", "heat", { hvac_modes: ["off", "heat"], hvac_action: "idle" }),
      },
      entities: {
        "climate.bedroom_heat_pump": { entity_id: "climate.bedroom_heat_pump", device_id: "split", area_id: "living_room" },
        "climate.thermostat": { entity_id: "climate.thermostat", device_id: "boiler", area_id: "hallway" },
      },
      devices: { split: { id: "split", name: "Living Room Heat Pump" }, boiler: { id: "boiler", name: "Thermostat" } },
      areas: { living_room: { area_id: "living_room", name: "Living Room" }, hallway: { area_id: "hallway", name: "Hallway" } },
    } as unknown as Hass;
    const f = autoPlace(plan(), h).plan.floors[0];
    expect(f.furniture.map((x) => x.type).sort()).toEqual(["ac_outdoor", "ac_wall"]);
    expect(f.devices.map((d) => d.entity)).toEqual(["climate.thermostat"]);
  });
});
