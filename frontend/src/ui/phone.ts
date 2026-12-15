// The phone view: a bar along the bottom within reach of a thumb (Now, Rooms, Search, More), what is
// going on in the home, a check before going out, and the links that open VirtuHome where something
// is (?room=, ?show=, ?device=). Fetched the first time a phone shows the view, or a link asks. Like
// the List, it imports little: the view hands it what it needs, so the code the view loads up front
// isn't split into more pieces to share with it.
import { mdiAlert, mdiDoorOpen, mdiDotsHorizontal, mdiFloorPlan, mdiHomeOutline, mdiLightbulbOutline, mdiMagnify, mdiPlay, mdiWashingMachine } from "@mdi/js";
import type { Hass, HassEntity } from "../live/hass";
import type { HassLive } from "../live/live";
import type { ApplianceNow } from "../live/appliances";
import type { ArmMode } from "../live/alarm";
import type { Plan, Space } from "../model/plan";
import { t } from "../i18n";

// Icons only the phone uses, here rather than from @mdi/js: esbuild puts every icon it takes from
// @mdi/js in one chunk loaded up front, and these are needed only once the phone layout loads.
const mdiAccountOutline = "M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,6A2,2 0 0,0 10,8A2,2 0 0,0 12,10A2,2 0 0,0 14,8A2,2 0 0,0 12,6M12,13C14.67,13 20,14.33 20,17V20H4V17C4,14.33 9.33,13 12,13M12,14.9C9.03,14.9 5.9,16.36 5.9,17V18.1H18.1V17C18.1,16.36 14.97,14.9 12,14.9Z";
const mdiClockOutline = "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z";
const mdiDoorClosed = "M16,11H18V13H16V11M12,3H19C20.11,3 21,3.89 21,5V19H22V21H2V19H10V5C10,3.89 10.89,3 12,3M12,5V19H19V5H12Z";
const mdiLayersOutline = "M12,18.54L19.37,12.8L21,14.07L12,21.07L3,14.07L4.62,12.81L12,18.54M12,16L3,9L12,2L21,9L12,16M12,4.53L6.26,9L12,13.47L17.74,9L12,4.53Z";
const mdiTreeOutline = "M10.5,3C8,3 6,5 6,7.5C6,8.11 6.13,8.71 6.37,9.27C5.5,10.12 5,11.28 5,12.5C5,15 7,17 9.5,17C10,17 10.5,16.89 11,16.72V21H13V15.77C13.5,15.91 14,16 14.5,16A5.5,5.5 0 0,0 20,10.5A5.5,5.5 0 0,0 14.5,5C14.41,5 14.33,5 14.24,5C13.41,3.76 12,3 10.5,3M10.5,5C11.82,5 12.91,6.03 13,7.35C13.46,7.12 14,7 14.5,7A3.5,3.5 0 0,1 18,10.5A3.5,3.5 0 0,1 14.5,14C13.54,14 12.63,13.61 11.96,12.91C11.76,14.12 10.72,15 9.5,15A2.5,2.5 0 0,1 7,12.5C7,11.12 7.8,10.54 9,9.79C8.2,8.76 8,8.16 8,7.5A2.5,2.5 0 0,1 10.5,5Z";
const mdiExitRun = "M13.34,8.17C12.41,8.17 11.65,7.4 11.65,6.47A1.69,1.69 0 0,1 13.34,4.78C14.28,4.78 15.04,5.54 15.04,6.47C15.04,7.4 14.28,8.17 13.34,8.17M10.3,19.93L4.37,18.75L4.71,17.05L8.86,17.9L10.21,11.04L8.69,11.64V14.5H7V10.54L11.4,8.67L12.07,8.59C12.67,8.59 13.17,8.93 13.5,9.44L14.36,10.79C15.04,12 16.39,12.82 18,12.82V14.5C16.14,14.5 14.44,13.67 13.34,12.4L12.84,14.94L14.61,16.63V23H12.92V17.9L11.14,16.21L10.3,19.93M21,23H19V3H6V16.11L4,15.69V1H21V23M6,23H4V19.78L6,20.2V23Z";
const mdiLockOpenVariantOutline = "M10 13C11.1 13 12 13.89 12 15C12 16.11 11.11 17 10 17S8 16.11 8 15 8.9 13 10 13M18 1C15.24 1 13 3.24 13 6V8H4C2.9 8 2 8.9 2 10V20C2 21.1 2.9 22 4 22H16C17.1 22 18 21.1 18 20V10C18 8.9 17.1 8 16 8H15V6C15 4.34 16.34 3 18 3S21 4.34 21 6V8H23V6C23 3.24 20.76 1 18 1M16 10V20H4V10H16Z";
const mdiShieldHomeOutline = "M21,11C21,16.55 17.16,21.74 12,23C6.84,21.74 3,16.55 3,11V5L12,1L21,5V11M12,21C15.75,20 19,15.54 19,11.22V6.3L12,3.18L5,6.3V11.22C5,15.54 8.25,20 12,21M11,14H13V17H16V12H18L12,7L6,12H8V17H11V14";

/** The view's own helpers, handed over (see the top of this file). */
export interface PhoneHelpers {
  spaces(floor: Plan["floors"][number]): Space[];
  slug(text: string): string;
  mediaText(s: HassEntity | undefined, tv: boolean): string | null;
  needsCode(s: HassEntity | undefined): boolean;
  armModes(s: HassEntity | undefined): ArmMode[];
  wantsCode(s: HassEntity | undefined, arming: boolean): boolean;
  numericCode(s: HassEntity | undefined): boolean;
  applianceText(a: ApplianceNow | null): string | null;
  /** Furniture types that are appliances (washing machines, dryers, dishwashers, printers). */
  appliances: Set<string>;
}

let fn: PhoneHelpers;
/** Hands the phone layout the view's helpers (before anything else here is used). */
export function useHelpers(helpers: PhoneHelpers): void {
  fn = helpers;
}

const domainOf = (id: string): string => id.slice(0, id.indexOf("."));

export type PhoneSheet = "now" | "leaving" | "rooms" | "more";

/** Where something is: a room (-1: only its floor is known), or nowhere in the plan (null). */
export type Where = { floor: number; room: number } | null;

/** What a line of Leaving? can put right, asked first. */
export interface Fix {
  /** The button's word, and the question it asks. */
  label: string;
  ask: string;
  domain: string;
  service: string;
  entities: string[];
  /** A code to give: "number" brings up the number pad. */
  code?: "number" | "text";
}

/** A line of Now or Leaving?: what it is, where, and what a tap opens. */
export interface Line {
  key: string;
  icon: string;
  text: string;
  /** On the right: its state, or the room it is in. */
  state: string;
  at: Where;
  /** Opened when it isn't in a room of the plan. */
  entity: string | null;
  /** Needs a look: counted on the Now button. */
  warn?: boolean;
  fix?: Fix;
  /** Opens the alarm's sheet. */
  alarm?: boolean;
}

/** What the home is doing, as the view knows it. */
export interface HomeNow {
  hass: Hass;
  plan: Plan;
  /** Leaks, smoke, a triggered alarm, rain on open windows, a power cut. */
  alerts: { id: string; text: string }[];
  /** The plan's lights that are on. */
  lights: string[];
  people: { id: string; name: string; home: boolean; where: string; room: string | null }[];
  /** Everything the plan follows: its doors and windows, locks, TVs and speakers. */
  watched: string[];
  /** The alarm panels shown. */
  alarms: string[];
  /** An alarm panel's state in words. */
  alarmWord(panel: string): string;
  /** What a washing machine, dryer, dishwasher or 3D printer of the plan does (by the piece's id). */
  appliance(item: string): ApplianceNow | null;
  place(entity: string): Where;
  name(entity: string): string;
}

const OPENING_CLASSES = new Set(["door", "window", "garage_door", "opening"]);
const OPENING_COVERS = new Set(["garage", "gate", "door", "window"]);
const MEDIA_ON = new Set(["playing", "buffering", "on"]);
/** Home Assistant's media player features: pause, and turn off. */
const PAUSE = 1;
const TURN_OFF = 256;

const cls = (s: HassEntity | undefined) => String(s?.attributes.device_class ?? "");

/** The doors, windows, garage doors and gates the plan follows that are open now. */
export function openNow(n: Pick<HomeNow, "hass" | "watched">): string[] {
  return n.watched.filter((id) => {
    const s = n.hass.states[id];
    const dom = domainOf(id);
    if (dom === "binary_sensor") return s?.state === "on" && OPENING_CLASSES.has(cls(s));
    return dom === "cover" && OPENING_COVERS.has(cls(s)) && (s?.state === "open" || s?.state === "opening");
  });
}

/** A room's (or floor's) name. */
export function placeName(plan: Plan, at: Where): string {
  const floor = at ? plan.floors[at.floor] : undefined;
  if (!floor || !at) return "";
  return at.room >= 0 ? fn.spaces(floor)[at.room]?.name ?? floor.name : floor.name;
}

/** A device's name (a washer's, not its "Operation state"), else the entity's. */
function deviceName(n: HomeNow, id: string): string {
  const dev = n.hass.devices?.[n.hass.entities?.[id]?.device_id ?? ""];
  return dev?.name_by_user || dev?.name || n.name(id);
}

/** Washing machines, dryers, dishwashers and printers of the plan doing something. */
function appliances(n: HomeNow): Line[] {
  const out: Line[] = [];
  for (const f of n.plan.floors) {
    for (const x of f.furniture) {
      const a = fn.appliances.has(x.type) && x.entity ? n.appliance(x.id) : null;
      const text = a && a.state !== "idle" ? fn.applianceText(a) : null;
      if (!a || !text) continue;
      out.push({ key: `appliance:${x.id}`, icon: mdiWashingMachine, text: deviceName(n, x.entity!), state: text, at: n.place(x.entity!), entity: a.entity, warn: a.state === "error" });
    }
  }
  return out;
}

/** The lights that are on, by room (those in no room last). */
function lightsByRoom(n: HomeNow): { at: Where; ids: string[] }[] {
  const rooms = new Map<string, { at: Where; ids: string[] }>();
  for (const id of n.lights) {
    const at = n.place(id);
    const key = at ? `${at.floor}/${at.room}` : "";
    const r = rooms.get(key) ?? { at, ids: [] };
    r.ids.push(id);
    rooms.set(key, r);
  }
  return [...rooms.values()].sort((a, b) => (a.at ? 0 : 1) - (b.at ? 0 : 1));
}

/** The line for some lights on in a room; with `fix`, the button that turns them off. */
function lightsLine(n: HomeNow, r: { at: Where; ids: string[] }, fix: boolean): Line {
  const room = r.at ? placeName(n.plan, r.at) : t("phone.elsewhere");
  const ask = r.at ? t("phone.ask.lights", { n: r.ids.length, room }) : t("phone.ask.someLights", { n: r.ids.length });
  return {
    key: `lights:${r.at ? `${r.at.floor}/${r.at.room}` : ""}`, icon: mdiLightbulbOutline, text: room,
    state: t("phone.lightsOn", { n: r.ids.length }), at: r.at, entity: r.ids[0],
    fix: fix ? { label: t("phone.fix.off"), ask, domain: "light", service: "turn_off", entities: r.ids } : undefined,
  };
}

/** Each alert, then each door or window open: the lines that need a look. */
function lookLines(n: HomeNow, fix: boolean): Line[] {
  const out: Line[] = n.alerts.map((a) => ({ key: `alert:${a.id}:${a.text}`, icon: mdiAlert, text: a.text, state: "", at: n.place(a.id), entity: a.id || null, warn: true }));
  for (const id of openNow(n)) {
    const at = n.place(id);
    const cover = domainOf(id) === "cover";
    const name = n.name(id);
    out.push({
      key: `open:${id}`, icon: mdiDoorOpen, text: t("alarm.open", { name }), state: placeName(n.plan, at), at, entity: id, warn: true,
      fix: fix && cover ? { label: t("phone.fix.close"), ask: t("phone.ask.close", { name }), domain: "cover", service: "close_cover", entities: [id] } : undefined,
    });
  }
  return out;
}

/**
 * What is going on, the most important first: alerts, doors and windows open, lights on (by room),
 * who is home, what is playing, appliances at work, and the alarm.
 */
export function nowLines(n: HomeNow): Line[] {
  const out = lookLines(n, false);
  for (const r of lightsByRoom(n)) out.push(lightsLine(n, r, false));
  for (const p of n.people) {
    const room = p.room ? findRoom(n.plan, n.hass, p.room) : null;
    out.push({ key: `person:${p.id}`, icon: mdiAccountOutline, text: p.name, state: p.room ?? p.where, at: room, entity: p.id });
  }
  for (const id of n.watched) {
    const s = n.hass.states[id];
    if (domainOf(id) !== "media_player" || !(s?.state === "playing" || s?.state === "buffering")) continue;
    const at = n.place(id);
    out.push({ key: `media:${id}`, icon: mdiPlay, text: n.name(id), state: fn.mediaText(s, true) ?? placeName(n.plan, at), at, entity: id });
  }
  out.push(...appliances(n));
  for (const id of n.alarms) out.push({ key: `alarm:${id}`, icon: mdiShieldHomeOutline, text: n.name(id), state: n.alarmWord(id), at: null, entity: id, alarm: true });
  return out;
}

/**
 * Before going out: what needs a look (alerts, doors and windows open), lights, TVs and speakers on,
 * locks unlocked and an alarm that isn't set, each with what puts it right. Empty: all set.
 */
export function leavingLines(n: HomeNow): Line[] {
  const out = lookLines(n, true);
  for (const r of lightsByRoom(n)) out.push(lightsLine(n, r, true));
  for (const id of n.watched) {
    const s = n.hass.states[id];
    const dom = domainOf(id);
    const name = n.name(id);
    const at = n.place(id);
    if (dom === "media_player" && MEDIA_ON.has(s?.state ?? "")) {
      const f = Number(s?.attributes.supported_features) || 0;
      const service = f & TURN_OFF ? "turn_off" : f & PAUSE ? "media_pause" : null;
      out.push({
        key: `media:${id}`, icon: mdiPlay, text: name, state: placeName(n.plan, at), at, entity: id,
        fix: service ? { label: t(service === "turn_off" ? "phone.fix.off" : "phone.fix.pause"), ask: t(service === "turn_off" ? "phone.ask.off" : "phone.ask.pause", { name }), domain: "media_player", service, entities: [id] } : undefined,
      });
    } else if (dom === "lock" && (s?.state === "unlocked" || s?.state === "open" || s?.state === "jammed")) {
      out.push({
        key: `lock:${id}`, icon: mdiLockOpenVariantOutline, text: name, state: t(s.state === "jammed" ? "lock.jammed" : "lock.unlocked"), at, entity: id, warn: s.state === "jammed",
        fix: { label: t("phone.fix.lock"), ask: t("phone.ask.lock", { name }), domain: "lock", service: "lock", entities: [id], code: fn.needsCode(s) ? "text" : undefined },
      });
    }
  }
  for (const id of n.alarms) {
    const s = n.hass.states[id];
    if (s?.state !== "disarmed") continue;
    const modes = fn.armModes(s);
    const m = modes.find((x) => x.state === "armed_away") ?? modes[0];
    out.push({
      key: `alarm:${id}`, icon: mdiShieldHomeOutline, text: n.name(id), state: n.alarmWord(id), at: null, entity: id,
      fix: m && { label: t(`alarm.arm.${m.state}`), ask: t(`alarm.ask.${m.service}`), domain: "alarm_control_panel", service: m.service, entities: [id], code: fn.wantsCode(s, true) ? (fn.numericCode(s) ? "number" : "text") : undefined },
    });
  }
  return out;
}

/**
 * The room (or floor) a link names: a room's id, its area's id or name, or the room's or floor's
 * name, in any case and with spaces or underscores. Null: none of them.
 */
export function findRoom(plan: Plan, hass: Hass | null, value: string): Where {
  const want = fn.slug(value);
  if (!want) return null;
  const areaName = (id: string | null) => (id ? hass?.areas?.[id]?.name ?? "" : "");
  const tests: ((s: Space) => boolean)[] = [
    (s) => s.id === value || s.area_id === value,
    (s) => fn.slug(s.name) === want || fn.slug(areaName(s.area_id)) === want || fn.slug(s.area_id ?? "") === want,
  ];
  for (const test of tests) {
    for (let fi = 0; fi < plan.floors.length; fi++) {
      const ri = fn.spaces(plan.floors[fi]).findIndex(test);
      if (ri >= 0) return { floor: fi, room: ri };
    }
  }
  const fi = plan.floors.findIndex((f) => f.id === value || fn.slug(f.name) === want);
  return fi >= 0 ? { floor: fi, room: -1 } : null;
}

/** Alarm states with their name in the table (others show as Home Assistant gives them). */
const ALARM_STATES = ["disarmed", "armed_home", "armed_away", "armed_night", "armed_vacation", "armed_custom_bypass", "arming", "pending", "triggered"] as const;

/** What the phone view needs of its view. */
export interface PhoneHost {
  root: HTMLElement;
  sheet: HTMLElement;
  /** The view's buttons on the right, which More lists. */
  tools: HTMLElement;
  live: Pick<HassLive, "alerts" | "lightsOn" | "people" | "watched" | "applianceOf" | "place">;
  /** The live states (null while the view shows the past), and the plan. */
  hass(): Hass | null;
  plan(): Plan | null;
  /** Whether who is home is shown (the card's `people`). */
  people(): boolean;
  /** The alarm panels the view shows. */
  alarms(hass: Hass): string[];
  name(entity: string): string;
  /** The sheet's heading (its title, help and Close), as HTML; the title is filled in as text. */
  head(anchor: string): string;
  keep(box: HTMLElement, redraw: () => void): void;
  /** The view closes what it shows (its sheet, the sun and weather panel), for the phone view's sheet. */
  takeSheet(): void;
  showSheet(): void;
  closeSheet(): void;
  openRoom(floor: number, room: number): void;
  showFloor(floor: number): void;
  showHouse(): void;
  dialog(entity: string): void;
  openAlarm(): void;
  openEnergy(): void;
  search(): void;
  /** What a room's label says now. */
  roomLine(floor: number, room: number): string;
  toast(text: string): void;
}

/** What the home is doing now, as the view knows it; null before the house shows, or while it shows the past. */
export function homeNow(host: PhoneHost): HomeNow | null {
  const hass = host.hass();
  const plan = host.plan();
  if (!hass || !plan) return null;
  const live = host.live;
  // each part is read when asked: the badge reads only two
  return {
    hass,
    plan,
    get alerts() {
      return live.alerts();
    },
    get lights() {
      return live.lightsOn(null);
    },
    get people() {
      return host.people() ? live.people() : [];
    },
    get watched() {
      return live.watched();
    },
    get alarms() {
      return host.alarms(hass);
    },
    alarmWord: (id) => {
      const state = ALARM_STATES.find((x) => x === hass.states[id]?.state);
      return state ? t(`alarm.${state}`) : hass.states[id]?.state ?? "";
    },
    appliance: (item) => live.applianceOf(item),
    place: (id) => live.place(id),
    name: (id) => host.name(id),
  };
}

const svg = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

/** Tools that change how the house looks: More stays open on them, to tap again. */
const STAY = new Set(["walls", "roof", "theme", "heat"]);

const DOCK: [PhoneSheet | "search", string, "phone.now" | "phone.rooms" | "view.tool.search" | "phone.more"][] = [
  ["now", mdiClockOutline, "phone.now"],
  ["rooms", mdiFloorPlan, "phone.rooms"],
  ["search", mdiMagnify, "view.tool.search"],
  ["more", mdiDotsHorizontal, "phone.more"],
];

export const PHONE_CSS = /* css */ `
.vh-dock { position: absolute; z-index: 5; left: 8px; right: 8px; bottom: 8px; display: none;
  grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; border-radius: 24px; background: var(--vh-glass);
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: 0 4px 20px rgba(0,0,0,0.25); }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-dock { display: grid; }
.vh-dock button { position: relative; min-height: 52px; border: 0; border-radius: 20px; background: none; color: var(--vh-text);
  font: inherit; font-size: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 0; }
.vh-dock svg { width: 24px; height: 24px; fill: currentColor; }
.vh-dock [aria-expanded="true"] { background: var(--vh-chip-on); color: var(--vh-accent); }
.vh-dock i { position: absolute; top: 4px; left: calc(50% + 6px); min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box;
  border-radius: 9px; background: #d13438; color: #fff; font: 600 11px/18px system-ui, sans-serif; font-style: normal; }
/* while the bar shows (not in the editor or a replay), what sat on the right is in More, and what sat at
   the bottom sits above the bar. Extensions' panels at the bottom use the two variables (see ext/api.ts).
   The bar keeps to the view: the panel, a card and the demo keep the view clear of a phone's home bar. */
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) { --vh-clear-bottom: 76px; --vh-clear-right: 10px; }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-tools { display: none; }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-sheet { right: 10px; bottom: var(--vh-clear-bottom); max-height: calc(100% - var(--vh-clear-bottom) - 70px); }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-toast, .vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-updated { bottom: calc(var(--vh-clear-bottom) + 8px); }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-legend, .vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-sky { bottom: var(--vh-clear-bottom); right: 10px; }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-menu { right: 10px; bottom: var(--vh-clear-bottom); }
/* what the bar opens goes over extensions' panels (z-index 5), which can't be closed from their buttons now */
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-sheet, .vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-menu, .vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-sky { z-index: 6; }
.vh-root.phone:not(.editing):not(.replaying):not(.vh-new):not(.vh-failed) .vh-hint.bottom { bottom: calc(var(--vh-clear-bottom) + 6px); }
.vh-sheet .vh-chip svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
.vh-root.phone .vh-sheet .vh-row, .vh-root.phone .vh-sheet .vh-chip { min-height: 44px; }
.vh-root.phone .vh-sheet .vh-close { width: 44px !important; height: 44px !important; }
.vh-lines { display: flex; flex-direction: column; gap: 6px; }
.vh-lines .vh-row.in { margin-left: 16px; width: calc(100% - 16px); }
.vh-line { display: flex; gap: 6px; align-items: center; }
.vh-line > .vh-row { flex: 1; min-width: 0; }
.vh-row svg { width: 20px; height: 20px; fill: currentColor; flex: none; }
.vh-row .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vh-row .state { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vh-row.warn svg { fill: #f07a3a; }
.vh-row.on svg { fill: var(--vh-accent); }
.vh-root.day .vh-row.warn svg { fill: #b04a12; }
.vh-ask { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 4px 4px 8px; }
.vh-ask .sub { flex-basis: 100%; margin: 0; }
`;

/** The bar along the bottom and the sheets it opens. */
export class PhoneView {
  readonly dock: HTMLDivElement;
  shown: PhoneSheet | null = null;
  /** The line of Leaving? asking before it puts something right. */
  private asking: string | null = null;
  private badge = -1;

  constructor(private host: PhoneHost) {
    const style = document.createElement("style");
    style.textContent = PHONE_CSS;
    this.dock = document.createElement("div");
    this.dock.className = "vh-dock";
    this.dock.setAttribute("role", "toolbar");
    for (const [act, icon, label] of DOCK) {
      const b = document.createElement("button");
      b.dataset.act = act;
      b.innerHTML = `${svg(icon)}<span></span>`;
      b.querySelector("span")!.textContent = t(label);
      if (act !== "search") b.setAttribute("aria-expanded", "false");
      b.onclick = () => (act === "search" ? host.search() : this.shown === act ? host.closeSheet() : this.open(act));
      this.dock.append(b);
    }
    host.root.append(style, this.dock);
  }

  /** Opens one of its sheets over the house. */
  open(what: PhoneSheet): void {
    this.host.takeSheet();
    this.shown = what;
    this.asking = null;
    this.host.sheet.dataset.key = "";
    this.render();
    this.host.showSheet();
    this.updateDock();
  }

  /** The sheet went to something else, or closed. */
  lost(): void {
    if (!this.shown) return;
    this.shown = null;
    this.asking = null;
    this.updateDock();
  }

  private updateDock(): void {
    this.dock.querySelectorAll<HTMLElement>("[aria-expanded]").forEach((b) => b.setAttribute("aria-expanded", String(b.dataset.act === (this.shown === "leaving" ? "now" : this.shown))));
  }

  /** The number on Now: the things that need a look (alerts, doors and windows open). */
  updateBadge(): void {
    const n = homeNow(this.host);
    const count = n ? n.alerts.length + openNow(n).length : 0;
    if (count === this.badge) return;
    this.badge = count;
    const b = this.dock.querySelector<HTMLElement>('[data-act="now"]')!;
    b.querySelector("i")?.remove();
    // the number shows; a screen reader hears it in words, after the button's name
    if (count) {
      const i = document.createElement("i");
      i.textContent = String(count);
      i.setAttribute("aria-hidden", "true");
      b.append(i);
    }
    b.title = count ? t("phone.look", { n: count }) : "";
  }

  /** Draws the sheet shown again, only when what it says changed. */
  render(): void {
    const n = homeNow(this.host);
    if (!this.shown || !n) return;
    if (this.shown === "more") return this.renderMore();
    if (this.shown === "rooms") return this.renderRooms(n);
    const leaving = this.shown === "leaving";
    const lines = leaving ? leavingLines(n) : nowLines(n);
    const key = `${this.shown}|${this.asking}|${lines.map((l) => `${l.key}:${l.text}:${l.state}`).join("|")}`;
    if (this.host.sheet.dataset.key === key) return;
    this.host.keep(this.host.sheet, () => {
      this.host.sheet.dataset.key = key;
      const looks = lines.filter((l) => l.warn).length;
      const sub = leaving ? (lines.length ? t("phone.leavingSub") : t("phone.allSet")) : looks ? t("phone.look", { n: looks }) : t("phone.quiet");
      const head = this.heading(leaving ? "phone.leaving" : "phone.now", sub);
      if (!leaving) {
        const go = document.createElement("div");
        go.className = "actions";
        const b = document.createElement("button");
        b.className = "vh-chip";
        b.innerHTML = `${svg(mdiExitRun)}<span></span>`;
        b.querySelector("span")!.textContent = t("phone.leaving");
        b.onclick = () => this.open("leaving");
        go.append(b);
        head.push(go);
      }
      const list = document.createElement("div");
      list.className = "vh-lines";
      for (const l of lines) list.append(this.line(l));
      this.host.sheet.replaceChildren(...head, list);
    });
  }

  /** The sheet's heading and the line under it. */
  private heading(title: "phone.now" | "phone.leaving" | "phone.rooms" | "phone.more", sub: string): HTMLElement[] {
    const h = document.createElement("h3");
    h.innerHTML = this.host.head("on-a-phone");
    h.querySelector(".t")!.textContent = t(title);
    h.querySelector<HTMLButtonElement>(".vh-close")!.onclick = () => this.host.closeSheet();
    if (!sub) return [h];
    const s = document.createElement("div");
    s.className = "sub";
    s.textContent = sub;
    return [h, s];
  }

  /** A line's button: its icon (markup), its words and its state. */
  private row(icon: string, text: string, state: string, onclick: () => void, warn = false): HTMLButtonElement {
    const b = document.createElement("button");
    b.className = `vh-row${warn ? " warn" : ""}`;
    b.innerHTML = `${icon}<span class="n"></span> <span class="state"></span>`;
    b.querySelector(".n")!.textContent = text;
    b.querySelector(".state")!.textContent = state;
    b.onclick = onclick;
    return b;
  }

  private chip(text: string, onclick: () => void, main = false): HTMLButtonElement {
    const b = document.createElement("button");
    b.className = `vh-chip${main ? " on" : ""}`;
    b.textContent = text;
    b.onclick = onclick;
    return b;
  }

  /** Opens a room over this sheet (its own sheet, if the card shows one). */
  private openRoom(floor: number, room: number): void {
    this.host.closeSheet();
    this.host.openRoom(floor, room);
  }

  /** Goes to where a line is: its room, its floor, the alarm's sheet, or its dialog. */
  private go(l: Line): void {
    if (l.alarm) return this.host.openAlarm();
    if (l.at && l.at.room >= 0) return this.openRoom(l.at.floor, l.at.room);
    if (l.at) {
      this.host.showFloor(l.at.floor);
      if (l.entity) this.host.dialog(l.entity);
      return;
    }
    if (l.entity) this.host.dialog(l.entity);
  }

  /** A line: a tap goes to it; in Leaving?, its button puts it right, asked first. */
  private line(l: Line): HTMLElement {
    const box = document.createElement("div");
    const row = document.createElement("div");
    row.className = "vh-line";
    row.append(this.row(svg(l.icon), l.text, l.state, () => this.go(l), l.warn));
    const fix = l.fix;
    if (fix && this.asking !== l.key) row.append(this.chip(fix.label, () => {
      this.asking = l.key;
      this.render();
    }));
    box.append(row);
    if (fix && this.asking === l.key) {
      const ask = document.createElement("div");
      ask.className = "vh-ask";
      const q = document.createElement("div");
      q.className = "sub";
      q.textContent = fix.ask;
      ask.append(q);
      let code: HTMLInputElement | null = null;
      if (fix.code) {
        code = document.createElement("input");
        code.type = "password";
        code.className = "vh-code";
        code.autocomplete = "off";
        if (fix.code === "number") code.inputMode = "numeric";
        code.placeholder = t("alarm.code");
        code.setAttribute("aria-label", t("alarm.code"));
        ask.append(code);
      }
      ask.append(
        this.chip(t("alarm.yes"), () => {
          const given = code?.value.trim() ?? "";
          this.asking = null;
          this.render();
          this.host.toast(l.text);
          Promise.resolve(this.host.hass()?.callService(fix.domain, fix.service, given ? { code: given } : {}, { entity_id: fix.entities }))
            .catch((err: unknown) => this.host.toast(t("alarm.failed", { error: err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err) })));
        }, true),
        this.chip(t("alarm.no"), () => {
          this.asking = null;
          this.render();
        }),
      );
      box.append(ask);
      queueMicrotask(() => (code ?? ask.querySelector<HTMLElement>(".vh-chip"))?.focus());
    }
    return box;
  }

  /** The house, its floors and their rooms, each with what its label says. */
  private renderRooms(n: HomeNow): void {
    const floors = n.plan.floors.map((f, fi) => ({ name: f.name, rooms: fn.spaces(f).map((s, ri) => [s.name, this.host.roomLine(fi, ri), ri >= f.rooms.length]) }));
    const key = `rooms|${JSON.stringify(floors)}`;
    if (this.host.sheet.dataset.key === key) return;
    this.host.keep(this.host.sheet, () => {
      this.host.sheet.dataset.key = key;
      const list = document.createElement("div");
      list.className = "vh-lines";
      list.append(this.row(svg(mdiHomeOutline), t("view.house"), "", () => this.host.showHouse()));
      floors.forEach((f, fi) => {
        list.append(this.row(svg(mdiLayersOutline), f.name, "", () => this.host.showFloor(fi)));
        f.rooms.forEach(([name, line, garden], ri) => {
          const r = this.row(svg(garden ? mdiTreeOutline : mdiDoorClosed), name as string, line as string, () => this.openRoom(fi, ri));
          r.classList.add("in");
          list.append(r);
        });
      });
      this.host.sheet.replaceChildren(...this.heading("phone.rooms", ""), list);
    });
  }

  /** The view's other buttons (extensions' too), each as a line with its name. */
  private renderMore(): void {
    const tools = [...this.host.tools.querySelectorAll<HTMLButtonElement>(":scope > button:not(.vh-more):not(.vh-find-btn)")].filter((b) => !b.hidden);
    const key = `more|${tools.map((b) => `${b.title}:${b.className}`).join("|")}`;
    if (this.host.sheet.dataset.key === key) return;
    this.host.keep(this.host.sheet, () => {
      this.host.sheet.dataset.key = key;
      const list = document.createElement("div");
      list.className = "vh-lines";
      for (const b of tools) {
        const pressed = b.getAttribute("aria-pressed");
        const r = this.row(b.innerHTML, b.title, "", () => {
          if (STAY.has(b.dataset.act ?? "")) {
            b.click();
            this.render();
          } else {
            this.host.closeSheet();
            b.click();
          }
        });
        if (pressed) r.setAttribute("aria-pressed", pressed);
        if (b.classList.contains("on")) r.classList.add("on");
        list.append(r);
      }
      this.host.sheet.replaceChildren(...this.heading("phone.more", ""), list);
    });
  }

  /**
   * Follows a link: ?device= goes to its room and opens it, ?room= opens a room (or a floor), and
   * ?show= opens Now, Leaving?, Rooms, the alarm or energy. They only show; nothing is switched. A
   * link to something that isn't there shows the whole house.
   */
  follow(q: URLSearchParams): void {
    const n = homeNow(this.host);
    if (!n) return;
    // taken out of the address, so the same link followed again (another notification) is a change again
    try {
      const u = new URL(location.href);
      for (const k of ["room", "show", "device"]) u.searchParams.delete(k);
      history.replaceState(history.state, "", u.href);
    } catch {
      // an address that can't be changed: the link stays in it
    }
    let done = false;
    const device = q.get("device")?.trim();
    if (device && n.hass.states[device]) {
      const at = n.place(device);
      if (at) {
        if (at.room >= 0) this.openRoom(at.floor, at.room);
        else this.host.showFloor(at.floor);
      }
      this.host.dialog(device);
      done = true;
    }
    const room = q.get("room");
    const at = !done && room ? findRoom(n.plan, n.hass, room) : null;
    if (at) {
      if (at.room >= 0) this.openRoom(at.floor, at.room);
      else this.host.showFloor(at.floor);
      done = true;
    }
    const show = q.get("show");
    if (show === "now" || show === "leaving" || show === "rooms") this.open(show);
    else if (show === "alarm" && n.alarms.length) this.host.openAlarm();
    else if (show === "energy") this.host.openEnergy();
    else if (!done) this.host.showHouse();
  }

  remove(): void {
    this.dock.previousElementSibling?.remove();
    this.dock.remove();
  }
}
