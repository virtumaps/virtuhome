// The card's visual editor in the dashboard UI, built on Home Assistant's own ha-form.
import type { Hass } from "../live/hass";
import { cardSchemas, loadExtensions } from "../ext/api";
import { t, useLanguage } from "../i18n";
import { normalizePlan, type Plan } from "../model/plan";
import { tierName } from "../scene/tier";
import { chosenRoom, roomChoices, type Choice } from "./room-choices";

/** Options about the whole house, which a card with one room has no use for. */
const HOUSE_ONLY = new Set(["floor", "phone", "floor_chips", "energy", "roof", "alarm"]);

interface Field {
  name: string;
  type?: string;
  schema?: Field[];
  [more: string]: unknown;
}

const withoutHouse = (fields: Field[]): Field[] =>
  fields.filter((f) => !HOUSE_ONLY.has(f.name)).map((f) => (f.schema ? { ...f, schema: withoutHouse(f.schema) } : f));

/** The form, in the user's language; `rooms`: the plan's, once it is known. */
const schema = (rooms: Choice[], one: boolean): Field[] => {
  const house = houseSchema(one ? 120 : 200);
  return [
    {
      type: "expandable", name: "", title: t("card.oneRoom"), flatten: true, expanded: one, schema: [
        { name: "room", selector: { select: { mode: "dropdown", custom_value: true, options: rooms } } },
        { name: "room_sheet", selector: { boolean: {} } },
      ],
    },
    ...(one ? withoutHouse(house) : house),
  ];
};

const houseSchema = (lowest: number): Field[] => [
  { name: "floor", selector: { text: {} } },
  {
    type: "grid", name: "", schema: [
      { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t("card.theme.auto") }, { value: "day", label: t("card.theme.day") }, { value: "night", label: t("card.theme.night") }] } } },
      { name: "walls", selector: { select: { mode: "dropdown", options: [{ value: "smart", label: t("card.walls.smart") }, { value: "low", label: t("card.walls.low") }, { value: "full", label: t("card.walls.full") }] } } },
      { name: "quality", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t("view.graphics.auto") }, { value: "low", label: t("card.quality.low") }, { value: "medium", label: tierName("medium") }, { value: "high", label: tierName("high") }, { value: "ultra", label: tierName("ultra") }] } } },
      { name: "height", selector: { number: { min: lowest, max: 1600, step: 10, unit_of_measurement: "px", mode: "box" } } },
      { name: "phone", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: t("card.phone.auto") }, { value: "on", label: t("card.phone.on") }, { value: "off", label: t("card.phone.off") }] } } },
    ],
  },
  { type: "grid", name: "", schema: [
    { name: "room_panel", selector: { boolean: {} } },
    { name: "floor_chips", selector: { boolean: {} } },
    { name: "fill", selector: { boolean: {} } },
    { name: "people", selector: { boolean: {} } },
    { name: "energy", selector: { boolean: {} } },
    { name: "roof", selector: { boolean: {} } },
  ] },
  { name: "alarm", selector: { entity: { domain: "alarm_control_panel" } } },
  { name: "chips", selector: { entity: { multiple: true } } },
];

/** The options the form labels itself. */
const OPTIONS = ["floor", "theme", "walls", "quality", "people", "height", "room_panel", "floor_chips", "fill", "alarm", "energy", "roof", "chips", "phone", "room", "room_sheet"] as const;

type Config = Record<string, unknown>;

export class VirtuHomeCardEditor extends HTMLElement {
  private _hass: Hass | null = null;
  private config: Config = {};
  private plan: Plan | null = null;
  private form: (HTMLElement & { hass?: unknown; data?: unknown; schema?: unknown; computeLabel?: unknown }) | null = null;

  setConfig(config: Config): void {
    this.config = { ...config };
    this.render();
  }

  set hass(h: Hass) {
    this._hass = h;
    if (this.form) this.form.hass = h;
    else {
      this.render();
      // in the user's language, and with the extensions' own options, once they are loaded
      useLanguage(h).then(() => this.render());
      loadExtensions(h).then(() => this.render());
      // the rooms to pick from; without them a room can still be typed
      h.callWS<{ plan: Plan }>({ type: "virtuhome/plan/get" }).then((r) => {
        this.plan = normalizePlan(r.plan);
        this.render();
      }).catch(() => undefined);
    }
  }

  private render(): void {
    if (!this._hass) return;
    if (!this.form) {
      const form = document.createElement("ha-form") as HTMLElement & { hass?: unknown; data?: unknown; schema?: unknown; computeLabel?: unknown };
      form.addEventListener("value-changed", (e: Event) => this.changed((e as CustomEvent).detail.value));
      this.appendChild(form);
      this.form = form;
    }
    const labels = Object.assign(Object.fromEntries(OPTIONS.map((o) => [o, t(`card.${o}`)])), ...cardSchemas.map((s) => s.labels));
    this.form!.hass = this._hass;
    this.form!.schema = [...schema(this.plan ? roomChoices(this.plan) : [], !!this.config.room), ...cardSchemas.map((s) => s.section)];
    this.form!.computeLabel = (s: { name: string; title?: string }) => labels[s.name] ?? s.title ?? s.name;
    // `phone` is true or false in the card's YAML, and a choice in the form
    const phone = this.config.phone;
    const room = chosenRoom(this.plan, this._hass, this.config.room, this.config.floor);
    this.form!.data = { ...this.config, ...(room ? { room } : {}), phone: phone === true ? "on" : phone === false ? "off" : "auto" };
  }

  private changed(value: Record<string, unknown>): void {
    const next: Config = { type: "custom:virtuhome-card", ...value };
    next.phone = value.phone === "on" ? true : value.phone === "off" ? false : undefined;
    // the sheet goes with the room
    if (!next.room) delete next.room_sheet;
    // another room picked: the floor that told the last one from its namesake isn't its
    else if (this.config.room && next.room !== chosenRoom(this.plan, this._hass, this.config.room, this.config.floor)) delete next.floor;
    // no values picked is the plan's own (an empty `chips: []` in YAML shows none)
    for (const k of Object.keys(next)) if (next[k] === "" || next[k] === undefined || (k === "chips" && Array.isArray(next[k]) && !(next[k] as unknown[]).length)) delete next[k];
    this.config = next;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  }
}

export function createCardEditor(): HTMLElement {
  if (!customElements.get("virtuhome-card-editor")) customElements.define("virtuhome-card-editor", VirtuHomeCardEditor);
  return document.createElement("virtuhome-card-editor");
}
