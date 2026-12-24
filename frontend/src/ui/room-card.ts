// A room card's own part of the view: the options it leaves out, its styles, the room cut out of the
// plan, the camera that keeps to it and the renderer room cards share. Fetched with the first room
// card, so a dashboard with only the whole house doesn't load it.
import { roomPlan } from "../scene/room-plan";
import { RoomCamera } from "../scene/room-camera";
import { lease } from "../scene/shared-renderer";
import type { Sky } from "../live/sky";
import type { ViewConfig } from "./view";

export { lease, RoomCamera, roomPlan };

/** How high a room is on a card that doesn't say (px). */
export const ROOM_HEIGHT = 240;

/**
 * The card's options as its view gets them: what is about the whole house (floors, roofs, the alarm,
 * energy, the phone layout, the plan's values in the top bar) isn't there. Values picked for this
 * card stay.
 */
export function roomConfig<C extends ViewConfig>(config: C): C {
  return { ...config, chips: config.chips ?? [], floor_chips: false, alarm: "none", energy: false, roof: false, phone: false };
}

/**
 * The sky over a room: its light stays, but nothing falls or blows, which would keep every card
 * drawing all day.
 */
export const stillSky = (sky: Sky): Sky => ({ ...sky, rain: 0, snow: 0, storm: false, wind: Math.min(sky.wind, 2) });

/** The page scrolls past a room card (a pinch, or the wheel with Ctrl, zooms it), and Enter opens the room from its label. */
export function listen(canvas: HTMLElement, overlay: HTMLElement): void {
  canvas.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) e.stopPropagation();
  }, { capture: true, passive: true });
  overlay.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const label = (e.target as HTMLElement).closest<HTMLElement>(".vh-label[tabindex]");
    if (!label) return;
    e.preventDefault();
    label.click();
  });
}

// The view is a grid: the room in its first row, which takes what is left where the card is given a
// height, and the sheet in its second. All else lies over the room, as it does over the house.
export const ROOM_CSS = /* css */ `
.vh-root.vh-one { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(100px, 1fr) minmax(0, auto); }
.vh-one::before { content: ""; grid-area: 1 / 1 / 2 / 2; height: var(--vh-one-height, ${ROOM_HEIGHT}px); }
.vh-one > * { grid-area: 1 / 1 / 2 / 2; }
.vh-one .vh-canvas canvas { touch-action: pan-y !important; }
.vh-one > .vh-tools, .vh-one > .vh-status, .vh-one > .vh-menu, .vh-one > .vh-legend { display: none; }
.vh-one > .vh-bar { left: auto; right: 10px; justify-content: flex-end; max-width: 60%; }
.vh-one > .vh-alert { top: auto !important; bottom: 8px; padding: 6px 12px; font-size: 13px; max-width: calc(100% - 16px); }
.vh-one > .vh-pop { max-height: calc(100% - 16px); box-sizing: border-box; overflow: auto; }
.vh-one > .vh-toast { bottom: 8px; max-width: calc(100% - 16px); box-sizing: border-box; }
.vh-one > .vh-empty { padding: 14px; }
.vh-one > .vh-empty h2 { font-size: 16px; margin-bottom: 4px; }
.vh-one > .vh-empty p { font-size: 13px; margin: 0; }
.vh-one > .vh-sheet { left: 6px; right: 6px; bottom: 6px; max-height: calc(100% - 12px); box-sizing: border-box; border-radius: 14px; }
.vh-one .vh-tiles { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
.vh-one.sheeted > .vh-sheet {
  grid-area: 2 / 1 / 3 / 2; position: relative; left: auto; right: auto; bottom: auto; max-height: none; transform: none; visibility: visible;
  border-radius: 0; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; padding: 10px;
  --vh-text: var(--primary-text-color, #1d232b); --vh-dim: var(--secondary-text-color, #46505d); --vh-chip: rgba(127,127,127,0.16);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}
.vh-one.sheeted > .vh-sheet h3, .vh-one.sheeted > .vh-sheet:not(.unlinked) > .sub, .vh-one.sheeted > .vh-sheet > :empty,
.vh-one.sheeted > .vh-sheet.bare:not(.unlinked) { display: none; }
.vh-one.sheeted > .vh-sheet > :last-child { margin-bottom: 0; }
.vh-one .vh-row .state { white-space: nowrap; }
.vh-one.vh-new > .vh-sheet { display: none; }
`;
