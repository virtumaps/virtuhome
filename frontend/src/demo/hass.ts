// A pretend Home Assistant for the dev harness and the online demo: states for every entity the
// plan uses, areas taken from the plan's rooms, and services that flip states like the real thing.
// It never reaches a real Home Assistant.
import { PICTURES } from "./people";
import type { Plan } from "../model/plan";
import type { Hass, HassEntity, HassEntityReg } from "../live/hass";
import { sunPosition } from "../live/sun";
import { demoHistory, storyState } from "./history";
import { linkedEntities } from "../scene/devices";
import { t } from "../i18n";

/**
 * Changes to the pretend registry, to try relinking (window.demo in the harness):
 * demo.rename("light.stairs", "light.stair_lights"), demo.remove(id), demo.add(id, { name, area, device }).
 */
export const demoEdits = {
  rename(_from: string, _to: string): void {},
  remove(_id: string): void {},
  add(_id: string, _reg: { name?: string; area?: string; device?: string } = {}): void {},
};

/** How the pretend house starts (the harness takes these from its address). */
export interface DemoOptions {
  /** Night: more lights on, the sun down. Left out: as the sun is at `place` now. */
  night?: boolean;
  /** Where the house is (London if left out): the sun in the sky is where it is there now. */
  place?: { latitude: number; longitude: number; time_zone?: string };
  /** The weather's state (rainy, snowy, pouring, fog, lightning-rainy...; "none" leaves it out). */
  weather?: string;
  /** The area Alex is in. */
  where?: string;
  /** The kitchen's leak sensor is on, to show the alert banner. */
  leak?: boolean;
  /** Things happen by themselves every few seconds: people walk about, lights and blinds are switched. */
  lively?: boolean;
}

/** The pretend Home Assistant; stop() ends what happens by itself, set() changes a state (the online demo's tour sets the sky and the weather). */
export type DemoHass = Hass & { stop(): void; set(id: string, state: string, attributes?: HassEntity["attributes"], changed?: string): void };

/** The demo's covers that aren't plain blinds: the driveway gate (no position), the awning, a venetian blind. */
const COVERS: Record<string, [string, HassEntity["attributes"]]> = {
  "cover.driveway_gate": ["closed", { device_class: "gate", supported_features: 11 }],
  "cover.patio_awning": ["open", { device_class: "awning", supported_features: 15, current_position: 80 }],
  "cover.living_room_blind": ["open", { device_class: "blind", supported_features: 255, current_position: 30, current_tilt_position: 50 }],
};

/** When the main bedroom's wardrobe stands open, in seconds into every ten minutes: someone getting dressed now and then. */
const WARDROBE: [number, number][] = [[40, 52], [205, 214], [430, 446]];
const temp = { device_class: "temperature", unit_of_measurement: "°C" };

/**
 * What goes by the clock, not by chance (so pictures of the demo stay the same): the wardrobe, and the
 * 3D printer (named as the Bambu Lab integration names it), which prints for five hours every six,
 * warming its bed first, and is done for the last hour.
 */
export function onTheClock(t: number): [string, string, HassEntity["attributes"]][] {
  const s = Math.floor(t / 1000) % 600, m = Math.floor(t / 60_000) % 360;
  const [status, progress, left, bed, target] = m < 5 ? ["prepare", 0, 300, 24 + m * 7, 60] : m < 305 ? ["running", Math.floor((m - 5) / 3), 305 - m, 60, 60] : ["finish", 100, 0, Math.max(24, 60 - (m - 305)), 0];
  return [
    ["binary_sensor.bedroom_wardrobe", WARDROBE.some(([a, b]) => s >= a && s < b) ? "on" : "off", { device_class: "door" }],
    ["sensor.printer_print_status", String(status), { device_class: "enum" }],
    ["sensor.printer_print_progress", String(progress), { unit_of_measurement: "%" }],
    ["sensor.printer_remaining_time", String(left), { device_class: "duration", unit_of_measurement: "min" }],
    ["sensor.printer_bed_temperature", String(bed), temp],
    ["sensor.printer_bed_target_temperature", String(target), temp],
    ["sensor.printer_nozzle_temperature", status === "running" ? "220" : "28", temp],
  ];
}

export function demoHass(plan: Plan, onChange: (h: Hass) => void, opts: DemoOptions = {}): DemoHass {
  const place = opts.place ?? { latitude: 51.5072, longitude: -0.1276, time_zone: "Europe/London" };
  const sun = sunPosition(Date.now(), place.latitude, place.longitude);
  const night = opts.night ?? sun.elevation < -0.833;
  const states: Record<string, HassEntity> = {};
  const entities: Record<string, HassEntityReg> = {};
  const areas: NonNullable<Hass["areas"]> = {};
  const now = new Date().toISOString();
  const put = (entity_id: string, state: string, attributes: HassEntity["attributes"] = {}) => {
    states[entity_id] = { entity_id, state, attributes: { friendly_name: pretty(entity_id), ...attributes }, last_changed: now, last_updated: now };
  };

  // the wardrobe and the 3D printer, before the rest (whose states are made up by chance)
  const devices: NonNullable<Hass["devices"]> = {
    doorbell: { id: "doorbell", name: "Doorbell" },
    kitchen_camera: { id: "kitchen_camera", name: "Kitchen camera" },
    printer: { id: "printer", name: "3D printer", area_id: "utility" },
  };
  for (const [id, state, attributes] of onTheClock(Date.now())) {
    put(id, state, attributes);
    entities[id] = id.startsWith("sensor.printer") ? { entity_id: id, device_id: "printer", platform: "bambu_lab" } : { entity_id: id, area_id: "bedroom" };
  }
  for (const floor of plan.floors) {
    for (const o of floor.outdoor ?? []) if (o.area_id) areas[o.area_id] = { area_id: o.area_id, name: o.name, floor_id: floor.ha_floor ?? null };
    for (const room of floor.rooms) {
      if (!room.area_id) continue;
      areas[room.area_id] = { area_id: room.area_id, name: room.name, floor_id: floor.ha_floor ?? null, aliases: AREA_ALIASES[room.area_id] ?? [] };
      // a climate sensor per area so the labels show something
      const t = `sensor.${room.area_id}_temperature`;
      put(t, (19 + Math.random() * 3).toFixed(1), { device_class: "temperature", unit_of_measurement: "°C" });
      entities[t] = { entity_id: t, area_id: room.area_id };
      const h = `sensor.${room.area_id}_humidity`;
      put(h, String(Math.round(42 + Math.random() * 15)), { device_class: "humidity", unit_of_measurement: "%" });
      entities[h] = { entity_id: h, area_id: room.area_id };
      // CO₂ in every room, the main bedroom stuffy after the night; fine particles where the cooking is
      const co2 = `sensor.${room.area_id}_co2`;
      put(co2, String(room.area_id === "bedroom" ? 1640 : Math.round(480 + Math.random() * 420)), { device_class: "carbon_dioxide", unit_of_measurement: "ppm" });
      entities[co2] = { entity_id: co2, area_id: room.area_id };
      if (room.area_id === "kitchen") {
        const pm = "sensor.kitchen_pm2_5";
        put(pm, String(Math.round(18 + Math.random() * 12)), { device_class: "pm25", unit_of_measurement: "µg/m³" });
        entities[pm] = { entity_id: pm, area_id: room.area_id };
      }
    }
    const roomArea = (x: number, z: number) => {
      for (const r of floor.rooms) {
        let inside = false;
        const p = r.points;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
          if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
        }
        if (inside) return r.area_id;
      }
      return null;
    };
    const ids: [string, string | null][] = [
      ...floor.devices.map((d) => [d.entity, roomArea(d.x, d.z)] as [string, string | null]),
      ...floor.furniture.flatMap((f) => linkedEntities(f).map((e) => [e, roomArea(f.x, f.z)] as [string, string | null])),
      ...floor.openings.flatMap((o) => [o.entity, o.cover, o.lock].filter(Boolean).map((e) => [e!, floor.rooms.find((r) => r.id === o.room_id)?.area_id ?? null] as [string, string | null])),
      ...(floor.fences ?? []).flatMap((x) => (x.gates ?? []).flatMap((g) => (g.entity ? [[g.entity, null] as [string, string | null]] : []))),
    ];
    for (const [id, area] of ids) {
      if (states[id]) continue;
      entities[id] = { entity_id: id, area_id: area };
      const dom = id.split(".")[0];
      if (dom === "light") {
        const on = night ? Math.random() > 0.35 : Math.random() > 0.8;
        const warm = Math.random() > 0.3;
        put(id, on ? "on" : "off", on ? (warm ? { brightness: 150 + Math.round(Math.random() * 100), color_temp_kelvin: 2700 } : { brightness: 200, rgb_color: [90, 140, 255] }) : {});
      } else if (dom === "binary_sensor") {
        const dc = /window/.test(id) ? "window" : /door/.test(id) ? "door" : "motion";
        put(id, Math.random() > (dc === "motion" ? 0.6 : 0.75) ? "on" : "off", { device_class: dc });
      } else if (dom === "media_player" && /tv|webos/.test(id)) {
        put(id, "playing", { device_class: "tv", media_title: "Planet Earth III", media_series_title: "Ocean", app_name: "BBC iPlayer", source: "BBC iPlayer", media_content_type: "tvshow" });
      } else if (dom === "media_player") {
        put(id, /kitchen/.test(id) ? "playing" : "idle", { device_class: "speaker", media_title: "Morning Show", media_artist: "Fresh Radio", media_content_type: "music" });
      } else if (dom === "lock") put(id, /front/.test(id) ? "locked" : "unlocked", { supported_features: /front/.test(id) ? 1 : 0 });
      else if (dom === "camera") put(id, "idle");
      else if (dom === "climate" && /air_conditioner/.test(id)) put(id, "cool", { hvac_action: "cooling", hvac_modes: ["off", "cool", "heat", "fan_only", "dry"], current_temperature: 23.5, temperature: 21 });
      else if (dom === "climate") put(id, "heat", { hvac_action: "heating", current_temperature: 20.5, temperature: 21 });
      else if (dom === "fan") put(id, "on", { percentage: 66, percentage_step: 33.33 });
      else if (dom === "valve") put(id, "open", { current_position: 100 });
      else if (dom === "water_heater") put(id, "eco", { current_temperature: 52, temperature: 55, min_temp: 40, max_temp: 65, operation_mode: "eco" });
      else if (dom === "cover") put(id, ...(COVERS[id] ?? ["open", { current_position: 60 }]));
      else if (dom === "device_tracker") put(id, "home", { source_type: "router" })
      else if (dom === "switch") put(id, /coffee/.test(id) ? "off" : "on")
      else if (dom === "sensor" && /temperature/.test(id)) put(id, (9 + Math.random() * 5).toFixed(1), { device_class: "temperature", unit_of_measurement: "°C" });
      else put(id, "on");
    }
    // the roofs' solar strings (dark in the demo) and roof windows
    for (const it of (floor.roofs ?? []).flatMap((r) => r.items ?? [])) {
      if (it.entity && !states[it.entity]) {
        if (it.kind === "solar") put(it.entity, "0", { device_class: "power", unit_of_measurement: "kW" });
        else put(it.entity, "off", { device_class: "window" });
        entities[it.entity] = { entity_id: it.entity, area_id: null };
      }
      if (it.cover && !states[it.cover]) {
        put(it.cover, "open", { device_class: "blind", supported_features: 15, current_position: 40 });
        entities[it.cover] = { entity_id: it.cover, area_id: null };
      }
    }
  }
  put("sun.sun", night ? "below_horizon" : "above_horizon", opts.night === undefined ? { ...sun } : { azimuth: night ? 320 : 200, elevation: night ? -20 : 38 });
  // the weather
  const weather = opts.weather ?? "partlycloudy";
  if (weather !== "none") {
    const cloud: Record<string, number> = { sunny: 5, "clear-night": 5, partlycloudy: 45, cloudy: 95, fog: 100, rainy: 100, pouring: 100, snowy: 100, "lightning-rainy": 100 };
    put("weather.forecast_home", weather, {
      friendly_name: "Forecast Home", temperature: /snow/.test(weather) ? -1 : 12, temperature_unit: "°C", humidity: 78,
      cloud_coverage: cloud[weather] ?? 50, wind_bearing: 240, wind_speed: weather === "lightning-rainy" ? 38 : 14, wind_speed_unit: "km/h",
    });
  }
  // two people and the alarm, where the pretend day (history.ts) has them now
  const story = (id: string, fallback: string) => storyState(id, Date.now())?.s ?? fallback;
  put("person.alex", story("person.alex", "home"), { friendly_name: "Alex", entity_picture: PICTURES["person.alex"] });
  put("person.sam", story("person.sam", "not_home"), { friendly_name: "Sam", entity_picture: PICTURES["person.sam"] });
  put("alarm_control_panel.home", story("alarm_control_panel.home", "disarmed"), { friendly_name: "Alarm", code_arm_required: false });
  // the cameras' own sensors, on their devices (a doorbell's ding is an occupancy sensor, as ring-mqtt has it)
  for (const [id, device, dc] of [
    ["binary_sensor.doorbell_motion", "doorbell", "motion"],
    ["binary_sensor.doorbell_ding", "doorbell", "occupancy"],
    ["binary_sensor.kitchen_camera_motion", "kitchen_camera", "motion"],
  ] as const) {
    put(id, "off", { device_class: dc });
    entities[id] = { entity_id: id, device_id: device };
  }
  for (const [id, device] of [["camera.doorbell", "doorbell"], ["camera.kitchen", "kitchen_camera"]]) {
    if (entities[id]) entities[id].device_id = device;
  }
  // the heat pump outside, whose device has the heating's thermostat, its power and its flow temperature
  devices.heat_pump = { id: "heat_pump", name: "Heat pump", model: "Monobloc 7 kW" };
  const heats = states["climate.thermostat"]?.attributes.hvac_action === "heating";
  put("sensor.heat_pump_power", heats ? "1.32" : "0.02", { device_class: "power", unit_of_measurement: "kW", friendly_name: "Heat pump Power" });
  put("sensor.heat_pump_flow_temperature", heats ? "45.0" : "27.5", { device_class: "temperature", unit_of_measurement: "°C", friendly_name: "Heat pump Flow temperature" });
  for (const id of ["sensor.heat_pump_power", "sensor.heat_pump_flow_temperature"]) entities[id] = { entity_id: id, device_id: "heat_pump" };
  if (entities["climate.thermostat"]) entities["climate.thermostat"].device_id = "heat_pump";
  // who is in which room: Alex's phone through Bermuda, on the same device
  // as the tracker in Alex's person; Sam's watch through ESPresense's mqtt_room, found by its name
  devices.alex_phone = { id: "alex_phone", name: "Alex's phone" };
  const alexArea = opts.where ?? "living_room";
  states["person.alex"].attributes.device_trackers = ["device_tracker.alexs_phone_bermuda_tracker"];
  put("device_tracker.alexs_phone_bermuda_tracker", "home", { friendly_name: "Alex's phone Bermuda Tracker" });
  entities["device_tracker.alexs_phone_bermuda_tracker"] = { entity_id: "device_tracker.alexs_phone_bermuda_tracker", device_id: "alex_phone", platform: "bermuda" };
  put("sensor.alexs_phone_area", areas[alexArea]?.name ?? "unknown", { friendly_name: "Alex's phone Area", area_id: alexArea, area_name: areas[alexArea]?.name });
  entities["sensor.alexs_phone_area"] = { entity_id: "sensor.alexs_phone_area", device_id: "alex_phone", platform: "bermuda" };
  put("sensor.sams_watch", "kitchen", { friendly_name: "Sam's watch", distance: 1.4 });
  entities["sensor.sams_watch"] = { entity_id: "sensor.sams_watch", platform: "mqtt_room" };
  // an mmWave presence sensor in the main bedroom
  put("binary_sensor.bedroom_presence", "on", { device_class: "occupancy", friendly_name: "Bedroom presence" });
  entities["binary_sensor.bedroom_presence"] = { entity_id: "binary_sensor.bedroom_presence", area_id: "bedroom" };
  // a leak sensor
  const kitchenArea = plan.floors[0]?.rooms.find((r) => /kitchen/i.test(r.name))?.area_id ?? null;
  put("binary_sensor.kitchen_leak", opts.leak ? "on" : "off", { device_class: "moisture", friendly_name: "Kitchen leak" });
  entities["binary_sensor.kitchen_leak"] = { entity_id: "binary_sensor.kitchen_leak", area_id: kitchenArea };

  // scenes and scripts on the rooms' sheets: Leaving locks the front door, so it asks first
  for (const [id, area, name] of DEMO_SCENES) {
    const scene = id.startsWith("scene.");
    put(id, scene ? now : "off", { friendly_name: name, ...(scene ? { entity_id: Object.keys(SCENE_STATES[id] ?? {}) } : {}) });
    entities[id] = { entity_id: id, area_id: area, platform: scene ? "homeassistant" : "script" };
  }

  /** When the user last switched an entity: what happens by itself leaves it alone for a minute. */
  const touched = new Map<string, number>();
  const hass: Hass = {
    states,
    entities,
    devices,
    areas,
    floors: {},
    user: { id: "demo", name: "Demo", is_admin: true },
    // the sky over the house is as it is at its place now
    config: { latitude: place.latitude, longitude: place.longitude, time_zone: place.time_zone },
    async callService(domain, service, _data, target) {
      const ids = ([] as string[]).concat((target?.entity_id as string | string[]) ?? []);
      // a scene sets its states (Goodnight turns every light off); then each is switched as by hand
      if (domain === "scene" || domain === "script") {
        for (const id of ids) {
          const set = id === "script.goodnight" ? Object.fromEntries(Object.keys(states).filter((x) => x.startsWith("light.")).map((x) => [x, "off"])) : SCENE_STATES[id] ?? {};
          if (domain === "scene" && states[id]) states[id] = { ...states[id], state: new Date().toISOString() };
          for (const [x, to] of Object.entries(set)) {
            const dom = x.split(".")[0];
            if (states[x] && states[x].state !== to) await hass.callService(dom, dom === "cover" ? "toggle" : dom === "lock" ? "lock" : to === "on" ? "turn_on" : "turn_off", {}, { entity_id: x });
          }
        }
        Object.assign(hass, { states: { ...states } });
        onChange({ ...hass, states: { ...states } });
        return;
      }
      for (const id of ids) {
        touched.set(id, Date.now());
        const s = states[id];
        if (!s) continue;
        // covers take their time: opening, then open
        if (domain === "cover") {
          const pos = s.attributes.current_position;
          if (service === "stop_cover") stopCover(id);
          else if (service === "set_cover_tilt_position") states[id] = { ...s, attributes: { ...s.attributes, current_tilt_position: Number(_data?.tilt_position ?? 50) } };
          else moveCover(id, service === "set_cover_position" ? Number(_data?.position ?? 0) : service === "open_cover" ? 100 : service === "close_cover" ? 0 : (typeof pos === "number" ? pos > 0 : s.state === "open") ? 0 : 100);
          continue;
        }
        let next = s.state;
        if (service === "toggle") next = s.state === "on" || s.state === "open" ? (domain === "cover" ? "closed" : "off") : domain === "cover" ? "open" : "on";
        if (service === "turn_on") next = "on";
        if (service === "turn_off") next = "off";
        if (domain === "lock") next = service === "lock" ? "locked" : service === "open" ? "open" : "unlocked";
        if (service === "media_play_pause") next = s.state === "playing" ? "paused" : "playing";
        const attrs = { ...s.attributes };
        if (domain === "light" && next === "on") {
          if (attrs.brightness === undefined) Object.assign(attrs, { brightness: 220, color_temp_kelvin: 2900 });
          // a colour or a white, and a brightness, as the call asks (the online demo's tour sets them)
          const d = _data ?? {};
          if (Array.isArray(d.rgb_color)) {
            attrs.rgb_color = d.rgb_color as [number, number, number];
            delete attrs.color_temp_kelvin;
          } else if (typeof d.color_temp_kelvin === "number") {
            attrs.color_temp_kelvin = d.color_temp_kelvin;
            delete attrs.rgb_color;
          }
          if (typeof d.brightness === "number") attrs.brightness = d.brightness;
          else if (typeof d.brightness_pct === "number") attrs.brightness = Math.round(d.brightness_pct * 2.55);
        }
        // as in Home Assistant, a new colour or brightness alone isn't a change of state
        const at = new Date().toISOString();
        states[id] = { ...s, state: next, attributes: attrs, last_changed: next === s.state ? s.last_changed : at, last_updated: at };
      }
      Object.assign(hass, { states: { ...states } });
      onChange({ ...hass, states: { ...states } });
    },
    async callWS<T>(msg: Record<string, unknown>) {
      // replays read the recorder's history; the demo has a pretend day for them
      if (msg.type === "history/history_during_period") return demoHistory(msg as Parameters<typeof demoHistory>[0], states) as T;
      if (msg.type === "virtuhome/background/upload") return demoUpload(msg) as T;
      // nothing was stored: the pictures go with the page
      if (msg.type === "virtuhome/background/discard") return { removed: [] } as T;
      // Check my setup: all well with the card, and no licence
      if (msg.type === "virtuhome/checks" || msg.type === "virtuhome/checks/fix_card") {
        return { version: __VERSION__, dashboard: { mode: "storage", urls: [`/virtuhome_static/virtuhome-loader.js?v=${__VERSION__}`], current: true } } as T;
      }
      // the search's aliases
      if (msg.type === "config/entity_registry/get_entries") {
        return Object.fromEntries((msg.entity_ids as string[]).map((id) => [id, entities[id] ? { entity_id: id, aliases: ALIASES[id] ?? [] } : null])) as T;
      }
      if (msg.type === "config/entity_registry/list") {
        return Object.values(entities).map((e) => ({ id: regId(e.entity_id), entity_id: e.entity_id, device_id: e.device_id ?? null, area_id: e.area_id ?? null, platform: e.platform ?? "demo" })) as T;
      }
      if (msg.type === "auth/sign_path") {
        const file = decodeURIComponent(String(msg.path).split("/").pop() ?? "");
        if (!demoImages.has(file)) throw new Error("not found");
        return { path: demoImages.get(file) } as T;
      }
      // the rest (saving, restore points, licences) needs the integration
      throw new Error(t("demo.notInDemo"));
    },
    connection: {
      async subscribeMessage() {
        throw new Error("demo");
      },
    },
  };
  // registry ids stay with an entity when it is renamed
  const regIds = new Map<string, string>();
  const regId = (id: string) => {
    if (!regIds.has(id)) regIds.set(id, Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join(""));
    return regIds.get(id)!;
  };
  const publish = () => {
    Object.assign(hass, { states: { ...states }, entities: { ...entities } });
    onChange({ ...hass });
  };
  demoEdits.rename = (from, to) => {
    if (!states[from]) return;
    regId(from);
    states[to] = { ...states[from], entity_id: to };
    if (entities[from]) entities[to] = { ...entities[from], entity_id: to };
    regIds.set(to, regIds.get(from)!);
    demoEdits.remove(from);
  };
  demoEdits.remove = (id) => {
    delete states[id];
    delete entities[id];
    regIds.delete(id);
    publish();
  };
  demoEdits.add = (id, reg = {}) => {
    put(id, id.startsWith("light.") ? "on" : "off", reg.name ? { friendly_name: reg.name } : {});
    entities[id] = { entity_id: id, area_id: reg.area ?? null, device_id: reg.device ?? null };
    publish();
  };
  /**
   * A cover moving to `to` (0..100): opening or closing, its position in steps of 5 every half second
   * when it has one, else open or closed after 12 s. The latest move or stop wins.
   */
  const moves = new Map<string, number>();
  const show = () => {
    Object.assign(hass, { states: { ...states } });
    onChange({ ...hass, states: { ...states } });
  };
  const setCover = (id: string, state: string, attrs: HassEntity["attributes"] = {}) => {
    const s = states[id];
    const at = new Date().toISOString();
    states[id] = { ...s, state, attributes: { ...s.attributes, ...attrs }, last_changed: s.state === state ? s.last_changed : at, last_updated: at };
  };
  function moveCover(id: string, to: number): void {
    const s = states[id];
    const known = typeof s.attributes.current_position === "number";
    let pos = known ? Number(s.attributes.current_position) : s.state === "open" ? 100 : 0;
    if (pos === to) return;
    const token = (moves.get(id) ?? 0) + 1;
    moves.set(id, token);
    const dir = to > pos ? 1 : -1;
    setCover(id, dir > 0 ? "opening" : "closing");
    const tick = () => {
      if (moves.get(id) !== token) return;
      pos = known ? pos + dir * Math.min(5, Math.abs(to - pos)) : to;
      if (pos === to) setCover(id, to > 0 ? "open" : "closed", known ? { current_position: to } : {});
      else setCover(id, dir > 0 ? "opening" : "closing", { current_position: pos });
      show();
      if (pos !== to) later(500, tick);
    };
    later(known ? 500 : 12_000, tick);
  }
  function stopCover(id: string): void {
    moves.set(id, (moves.get(id) ?? 0) + 1);
    const s = states[id];
    if (s.state === "opening" || s.state === "closing") setCover(id, typeof s.attributes.current_position === "number" && s.attributes.current_position === 0 ? "closed" : "open");
  }
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, fn: () => void) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  if (opts.lively) later(2500, () => liven(states, areas, touched, later, show, moveCover));
  /** Every second while lively: what goes by the clock. */
  const clock = (close = false) => {
    let changed = false;
    for (const [id, state] of onTheClock(Date.now())) {
      const to = close && id === "binary_sensor.bedroom_wardrobe" ? "off" : state;
      if (states[id] && states[id].state !== to) {
        setCover(id, to);
        changed = true;
      }
    }
    if (changed) show();
    if (!close) later(1000 - (Date.now() % 1000), () => clock());
  };
  if (opts.lively) clock();
  return Object.assign(hass, {
    stop() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      // nothing is left standing open once it stops (the tour stops it)
      if (opts.lively) clock(true);
    },
    /** `changed`: when it changed (a time in the past changes it without the pulse a new change gets). */
    set(id: string, state: string, attributes: HassEntity["attributes"] = {}, changed?: string) {
      const was = states[id];
      const at = new Date().toISOString();
      const since = changed ?? (was?.state === state ? was.last_changed : at);
      states[id] = { entity_id: id, state, attributes: { ...(was?.attributes ?? {}), ...attributes }, last_changed: since, last_updated: changed ?? at };
      publish();
    },
  });
}

/**
 * The house going about its day, one thing every few seconds: someone walks through a room, a light,
 * blind or the heating is switched, a door opens for a bit, the rooms warm and cool, Alex moves room.
 */
function liven(
  states: Record<string, HassEntity>, areas: NonNullable<Hass["areas"]>, touched: Map<string, number>,
  later: (ms: number, fn: () => void) => void, show: () => void, moveCover: (id: string, to: number) => void,
): void {
  const recent = (id: string) => Date.now() - (touched.get(id) ?? 0) < 60_000;
  const free = (re: RegExp) => Object.keys(states).filter((id) => re.test(id) && !recent(id));
  const pick = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
  const set = (id: string, state: string, attrs: HassEntity["attributes"] = {}) => {
    const s = states[id];
    const t = new Date().toISOString();
    states[id] = { ...s, state, attributes: { ...s.attributes, ...attrs }, last_changed: s.state === state ? s.last_changed : t, last_updated: t };
  };
  /** On for a while, then off again (unless the user switched it meanwhile). */
  const pulse = (id: string | undefined, ms: number, on = "on", off = "off") => {
    if (!id) return;
    set(id, on);
    later(ms, () => {
      if (states[id]?.state !== on || recent(id)) return;
      set(id, off);
      show();
    });
  };
  const happenings = [
    () => pulse(pick(free(/^binary_sensor\..*(motion|presence)/)), 15_000 + Math.random() * 25_000),
    () => pulse(pick(free(/^binary_sensor\.(?!doorbell).*(door|window)/)), 6_000 + Math.random() * 14_000),
    () => {
      // lights go on and off, about half of them on at most
      const lights = free(/^light\./);
      const on = lights.filter((id) => states[id].state === "on");
      const id = on.length > lights.length / 2 || Math.random() < 0.4 ? pick(on) : pick(lights.filter((x) => !on.includes(x)));
      if (id) set(id, states[id].state === "on" ? "off" : "on", { brightness: 200, color_temp_kelvin: 2800 });
    },
    () => {
      // a blind, the awning or the gate moves; a venetian blind may only turn its slats
      const id = pick(free(/^cover\./));
      if (!id || /ing$/.test(states[id].state)) return;
      if (typeof states[id].attributes.current_tilt_position === "number" && Math.random() < 0.5) set(id, states[id].state, { current_tilt_position: pick([0, 50, 100])! });
      else moveCover(id, states[id].state === "closed" ? 100 : 0);
    },
    () => {
      for (const id of free(/^sensor\.(?!printer_).*_temperature$/)) {
        set(id, Math.min(23.5, Math.max(17.5, Number(states[id].state) + (Math.random() - 0.5) * 0.8)).toFixed(1));
      }
      const id = pick(free(/^climate\./));
      if (id) set(id, "heat", { hvac_action: states[id].attributes.hvac_action === "heating" ? "idle" : "heating" });
    },
    () => {
      const id = "sensor.alexs_phone_area";
      const area = pick(Object.values(areas));
      if (states[id] && area && !recent(id)) set(id, area.name, { area_id: area.area_id, area_name: area.name });
    },
  ];
  const tick = () => {
    pick(happenings)!();
    show();
    later(4000 + Math.random() * 5000, tick);
  };
  tick();
}

/** Floor plan pictures "stored" by the demo: file name -> a blob: URL of this page. */
const demoImages = new Map<string, string>();
const demoUploads = new Map<string, string[]>();

function demoUpload(msg: Record<string, unknown>): { upload_id?: string; file?: string; bytes: number } {
  const id = (msg.upload_id as string | undefined) ?? Math.random().toString(16).slice(2, 18).padEnd(16, "0");
  const parts = demoUploads.get(id) ?? [];
  parts.push(String(msg.data));
  demoUploads.set(id, parts);
  const bytes = parts.map((b) => atob(b)).join("");
  if (!msg.done) return { upload_id: id, bytes: bytes.length };
  demoUploads.delete(id);
  const raw = Uint8Array.from(bytes, (c) => c.charCodeAt(0));
  const png = raw[0] === 0x89;
  let hash = 0;
  for (const b of raw) hash = (hash * 31 + b) >>> 0;
  const file = `${msg.floor_id}-${hash.toString(16).padStart(12, "0").slice(-12)}.${png ? "png" : "jpg"}`;
  demoImages.set(file, URL.createObjectURL(new Blob([raw], { type: png ? "image/png" : "image/jpeg" })));
  return { file, bytes: raw.length };
}

/** The demo's scenes and scripts, with their area and name. */
const DEMO_SCENES: [string, string | null, string][] = [
  ["scene.movie_night", "living_room", "Movie night"],
  ["scene.living_room_bright", "living_room", "Bright"],
  ["scene.leaving", "hallway", "Leaving"],
  ["scene.bedtime", "bedroom", "Bedtime"],
  ["script.goodnight", null, "Goodnight"],
];

/** Aliases of a few entities and an area, as Home Assistant's voice settings give them, for the search. */
const ALIASES: Record<string, string[]> = { "light.living_room_floor_lamp": ["Reading lamp"], "media_player.living_room_tv": ["Telly"], "scene.movie_night": ["Film night"] };
const AREA_ALIASES: Record<string, string[]> = { hallway: ["Entrance"] };

/** What each scene sets. */
const SCENE_STATES: Record<string, Record<string, string>> = {
  "scene.movie_night": { "light.living_room_ceiling": "off", "light.living_room_downlights": "off", "light.living_room_floor_lamp": "on", "light.fireplace_strip": "on" },
  "scene.living_room_bright": { "light.living_room_ceiling": "on", "light.living_room_downlights": "on", "light.living_room_floor_lamp": "on" },
  "scene.leaving": { "lock.front_door": "locked", "light.stairs": "off" },
  "scene.bedtime": { "light.bedside_left": "on", "light.bedside_right": "on", "light.bedroom_ceiling": "off", "cover.bedroom_curtains": "closed" },
};

function pretty(id: string): string {
  const name = id.split(".")[1].replace(/_/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
