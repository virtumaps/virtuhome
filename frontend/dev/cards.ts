// The dev harness as a dashboard (?cards=house,kitchen,hallway…): real cards, each in its own column
// as Home Assistant lays them out, showing the plan's rooms (or the whole house) with the same
// pretend states. window.cards takes them off the page and puts them back, as changing page does.
//   &cols=3  &sheet (their sheets always under them)  &height=180  &given=300 (the height a sections
//   view gives them)  &quality=low (or one each: low,high)  &theme=  &ha=dark
import { CardImpl, type CardConfig } from "../src/ui/card";
import type { Hass } from "../src/live/hass";
import type { Plan } from "../src/model/plan";
import { sharing } from "../src/scene/shared-renderer";

export function showCards(q: URLSearchParams, plan: Plan): (h: Hass) => void {
  const dark = q.get("ha") === "dark";
  document.body.style.cssText = `margin:0;padding:8px;height:auto;overflow:auto;background:${dark ? "#111418" : "#f2f4f7"}`;
  if (dark) for (const [k, v] of [["--card-background-color", "#1c2025"], ["--primary-text-color", "#e6e9ee"], ["--secondary-text-color", "#9aa3af"]]) document.body.style.setProperty(k, v);
  const grid = document.getElementById("view")!;
  const cols = Number(q.get("cols") ?? 3);
  grid.style.cssText = `position:static;display:grid;gap:8px;align-items:start;grid-template-columns:repeat(${cols},minmax(0,1fr))`;
  const hosts: HTMLElement[] = [];
  const impls: CardImpl[] = [];
  let last: Hass | null = null;
  const levels = (q.get("quality") ?? "auto").split(",");
  const slots: HTMLElement[] = [];
  for (const [i, name] of q.get("cards")!.split(",").entries()) {
    const house = name === "house";
    const host = document.createElement("div");
    const slot = document.createElement("div");
    if (house) slot.style.gridColumn = `span ${Math.min(2, cols)}`;
    if (q.has("given")) slot.style.height = `${q.get("given")}px`;
    else slot.style.height = "100%";
    const config: CardConfig = {
      theme: (q.get("theme") as never) ?? undefined,
      quality: levels[i % levels.length] as never,
      walls: (q.get("walls") as never) ?? undefined,
      ...(q.has("height") ? { height: Number(q.get("height")) } : {}),
      ...(house ? { demo: true } : { room: name, room_sheet: q.has("sheet") }),
    };
    grid.append(slot);
    slot.append(host);
    slots.push(slot);
    hosts.push(host);
    impls.push(new CardImpl(host, config));
  }
  const set = (h: Hass) => {
    // the harness stands in for the integration: each card subscribes to the plan, as in Home Assistant
    last = {
      ...h,
      connection: {
        subscribeMessage: async (cb: (msg: never) => void, msg: Record<string, unknown>) => {
          if (msg.type === "virtuhome/plan/subscribe") cb({ plan: structuredClone(plan), revision: 1 } as never);
          return async () => undefined;
        },
      },
    } as Hass;
    for (const [i, impl] of impls.entries()) if (hosts[i].isConnected) impl.hass = last;
  };
  (window as unknown as { cards: unknown }).cards = {
    impls,
    hosts,
    sharing,
    remove: () => hosts.forEach((h, i) => {
      h.remove();
      impls[i].disconnect();
    }),
    add: () => hosts.forEach((h, i) => {
      slots[i].append(h);
      impls[i].connect();
      if (last) impls[i].hass = last;
    }),
  };
  return set;
}
