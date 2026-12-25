// Looking through a camera: the view flies to its lens and looks the way it looks, and its live
// picture lies over the house, as wide on the screen as what the camera sees is there. The picture
// is Home Assistant's own camera card (or its plain camera stream where the card's code isn't
// loaded), so nothing is worked out per frame here. Loaded the first time a camera is tapped.
import { mdiArrowLeft, mdiImageOffOutline, mdiImageOutline, mdiInformationOutline } from "@mdi/js";
import type { Hass } from "../live/hass";
import { headingDir, type CameraRig } from "../scene/cameras";
import type { Viewer } from "../scene/viewer";
import { t, th } from "../i18n";
import { focused, focusOn } from "./a11y";

type V3 = [number, number, number];

/** What a camera sees is taken to be no wider than this: beyond it (a fisheye, a dome) flat pictures and the 3D view part ways. */
const WIDEST = 100;
/** The 3D view's own angle from top to bottom stays within these, so what is round the picture isn't stretched. */
const VIEW_FOV: [number, number] = [25, 132];
/** What is kept clear above and below the picture for the buttons (px). */
const BAR = 58;

/** Where a lens looks from and at (world), given the height of its storey's floor. */
export function aimOf(rig: CameraRig, base: number): { eye: V3; target: V3 } {
  const [dx, dz] = headingDir(rig.heading);
  const y = base + rig.y;
  // plans don't say how far a camera is tilted: a wall camera is aimed at the middle of what it covers,
  // a dome down into the room, a doorbell and a camera on a shelf nearly level
  const down = rig.kind === "bullet" ? Math.atan2(rig.y, rig.reach * 0.75) : rig.kind === "dome" ? 0.6 : rig.kind === "doorbell" ? 0.06 : 0.12;
  const tilt = Math.min(0.75, Math.max(0.03, down));
  const k = Math.cos(tilt) * 3;
  // just in front of the glass, clear of the camera's own model
  const eye: V3 = [rig.lens[0] + dx * 0.06, y, rig.lens[1] + dz * 0.06];
  return { eye, target: [eye[0] + dx * k, y - Math.sin(tilt) * 3, eye[2] + dz * k] };
}

/** The picture's size (px) in a view of w × h, and the 3D view's angle that puts the house right behind it. */
export function fitPicture(w: number, h: number, ratio: number, fov: number): { width: number; height: number; fov: number } {
  const width = Math.max(120, Math.min(w * (w < h ? 0.94 : 0.74), (h - BAR * 2) * ratio));
  const across = (Math.min(WIDEST, fov) * Math.PI) / 180;
  // the distance to the screen, in pixels, from which the picture spans what the camera sees
  const eye = width / 2 / Math.tan(across / 2);
  const up = (2 * Math.atan(h / 2 / eye) * 180) / Math.PI;
  return { width: Math.round(width), height: Math.round(width / ratio), fov: Math.min(VIEW_FOV[1], Math.max(VIEW_FOV[0], up)) };
}

/** Home Assistant's address for a camera's stream of plain pictures, from the one for a still. */
export const streamPath = (still: string): string => still.replace("/api/camera_proxy/", "/api/camera_proxy_stream/");

export interface LookHost {
  root: HTMLElement;
  viewer: Viewer;
  entity: string;
  rig: CameraRig;
  /** Height of its storey's floor (world). */
  base: number;
  hass(): Hass | null;
  name: string;
  /** Home Assistant's card for a config, or null where its code isn't loaded. */
  createCard(config: Record<string, unknown>): Promise<(HTMLElement & { hass?: unknown }) | null>;
  /** The camera's dialog. */
  details(): void;
  /** A pretend home: its cameras have no picture. */
  demo: boolean;
}

const svg = (path: string) => `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;

export class CameraLook {
  private el = document.createElement("div");
  private style = document.createElement("style");
  private frame: HTMLElement;
  private still: HTMLImageElement;
  private note: HTMLElement;
  private card: (HTMLElement & { hass?: unknown }) | null = null;
  private ratio = 16 / 9;
  private placed = "";
  private sizes: ResizeObserver;
  private closed = false;
  private from = focused();

  constructor(private host: LookHost) {
    this.style.textContent = LOOK_CSS;
    this.el.className = "vh-look";
    this.el.setAttribute("role", "dialog");
    this.el.setAttribute("aria-label", host.name);
    this.el.innerHTML = `
      <div class="vh-look-frame"><div class="vh-look-side"><div class="vh-look-pic"><img alt="" hidden></div></div><p class="vh-look-note" hidden></p></div>
      <div class="vh-look-bar">
        <button class="vh-chip" data-look="back">${svg(mdiArrowLeft)}${th("look.back")}</button>
        <span class="vh-chip vh-look-name"></span>
        <i></i>
        <button class="vh-icon" data-look="picture" aria-pressed="true" title="${th("look.picture")}">${svg(mdiImageOutline)}</button>
        <button class="vh-icon" data-look="details" title="${th("lock.details")}">${svg(mdiInformationOutline)}</button>
      </div>`;
    this.frame = this.el.querySelector(".vh-look-frame")!;
    this.still = this.el.querySelector("img")!;
    this.note = this.el.querySelector(".vh-look-note")!;
    this.el.querySelector(".vh-look-name")!.textContent = host.name;
    this.el.addEventListener("click", (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-look]")?.dataset.look;
      if (act === "back") this.back();
      else if (act === "picture") this.togglePicture();
      else if (act === "details" || (e.target as HTMLElement).closest(".vh-look-pic")) host.details();
    });
    this.el.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      this.back();
    });
    // the size and shape of a camera's picture are known once one is there
    this.still.onload = () => {
      this.still.hidden = false;
      const { naturalWidth: w, naturalHeight: h } = this.still;
      if (!w || !h || Math.abs(w / h - this.ratio) < 0.01) return;
      this.ratio = Math.min(3, Math.max(0.5, w / h));
      this.place(false);
    };
    this.still.onerror = () => (this.still.hidden = true);
    host.root.append(this.style, this.el);
    host.root.classList.add("vh-looking");
    this.place(true);
    this.sizes = new ResizeObserver(() => this.place(false));
    this.sizes.observe(host.root);
    this.update();
    void this.play();
    focusOn(this.el.querySelector("button"));
  }

  /** The picture's place, and the 3D view behind it to match. */
  private place(fly: boolean): void {
    const { root, rig, viewer, base } = this.host;
    const key = `${root.clientWidth} ${root.clientHeight} ${this.ratio}`;
    if (key === this.placed) return;
    this.placed = key;
    const fit = fitPicture(root.clientWidth, root.clientHeight, this.ratio, rig.fov);
    this.frame.style.width = `${fit.width}px`;
    this.frame.style.height = `${fit.height}px`;
    const { eye, target } = aimOf(rig, base);
    // the first sizes come while the view is still on its way there
    if (!fly && viewer.flying) fly = true;
    viewer.standAt(eye, target, fit.fov, fly);
  }

  /** The last still picture at once, and the live one over it as soon as it plays. */
  private async play(): Promise<void> {
    const hass = this.host.hass();
    const picture = hass?.states[this.host.entity]?.attributes.entity_picture;
    const url = (path: string) => (hass?.hassUrl ? hass.hassUrl(path) : path);
    if (this.host.demo || typeof picture !== "string") return;
    this.still.src = url(picture);
    const card = await this.host.createCard({
      type: "picture-entity", entity: this.host.entity, camera_view: "live", show_name: false, show_state: false,
      tap_action: { action: "none" }, hold_action: { action: "none" }, double_tap_action: { action: "none" },
    }).catch(() => null);
    if (this.closed) return;
    if (!card) {
      this.still.src = url(streamPath(picture));
      return;
    }
    this.card = card;
    this.still.after(card);
  }

  /** New states: the card's, and whether the camera is there at all. */
  update(): void {
    const hass = this.host.hass();
    if (this.card) this.card.hass = hass;
    const s = hass?.states[this.host.entity];
    const text = this.host.demo ? t("look.demo") : !s || s.state === "unavailable" || s.state === "unknown" ? t("look.offline") : "";
    this.note.hidden = !text;
    this.frame.classList.toggle("empty", !!text);
    if (this.note.textContent !== text) this.note.textContent = text;
  }

  /** The picture away, to see the house as the camera sees it, and back. */
  private togglePicture(): void {
    const off = this.el.classList.toggle("bare");
    const b = this.el.querySelector<HTMLElement>("[data-look=picture]")!;
    b.setAttribute("aria-pressed", String(!off));
    b.innerHTML = svg(off ? mdiImageOffOutline : mdiImageOutline);
  }

  /** Back to the view the camera was tapped in. */
  back(fly = true): void {
    // the viewer tells the view, which closes this
    this.host.viewer.standBack(fly);
  }

  /** Takes the picture away: with its card out of the page, Home Assistant ends the stream. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.sizes.disconnect();
    // an image still loading its stream would go on out of the page
    this.still.onload = this.still.onerror = null;
    this.still.src = "data:,";
    this.card?.remove();
    this.card = null;
    this.el.remove();
    this.style.remove();
    this.host.root.classList.remove("vh-looking");
    focusOn(this.from);
  }
}

// the picture fades out at its edges into the house behind it: one mask across and one down (two
// masks on one element need newer browsers). Tablet graphics keep a plain edge: a mask over a
// playing video is worked out again for every picture of it.
const LOOK_CSS = /* css */ `
.vh-look { position: absolute; inset: 0; z-index: 5; }
.vh-root.vh-looking > :not(.vh-canvas):not(.vh-look):not(.vh-toast):not(.vh-say):not(.vh-updated):not(style) { display: none !important; }
.vh-look-frame { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); }
.vh-look-side, .vh-look-pic { width: 100%; height: 100%; }
.vh-look-side { -webkit-mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent); mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent); }
.vh-look-pic {
  position: relative; overflow: hidden; cursor: pointer; animation: vh-look-in .5s .45s both;
  -webkit-mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent); mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent);
  --ha-card-background: transparent; --ha-card-border-width: 0; --ha-card-border-radius: 0; --ha-card-box-shadow: none;
}
.vh-root.solid .vh-look-side, .vh-root.solid .vh-look-pic { -webkit-mask-image: none; mask-image: none; }
.vh-root.solid .vh-look-pic { border-radius: 10px; }
.vh-look-pic > * { position: absolute; left: 0; top: 0; width: 100%; }
.vh-look-pic > img { height: 100%; object-fit: cover; }
.vh-look.bare .vh-look-pic { visibility: hidden; }
.vh-look-note {
  position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); margin: 0; padding: 7px 13px; border-radius: 14px; width: max-content;
  max-width: calc(100% - 28px); box-sizing: border-box; font-size: 13px; text-align: center; background: var(--vh-glass); color: var(--vh-text);
}
.vh-look-frame::after { content: ""; position: absolute; inset: 0; border-radius: 10px; box-shadow: 0 0 0 1.5px rgba(255,255,255,.35); pointer-events: none; }
.vh-look:not(.bare) .vh-look-frame:not(.empty)::after { opacity: 0; }
.vh-look-bar { position: absolute; top: 10px; left: max(10px, var(--vh-bar-left, 0px)); right: 10px; display: flex; gap: 6px; align-items: center; }
.vh-look-bar i { flex: 1; }
.vh-look-bar .vh-chip svg { width: 18px; height: 18px; fill: currentColor; }
.vh-look-name { cursor: default; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@keyframes vh-look-in { from { opacity: 0; } }
`;
