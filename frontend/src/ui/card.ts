// The dashboard card: the live view at a fixed height (or filling a panel view).
import type { Hass } from "../live/hass";
import { failedView } from "./errors";
import { ViewHost } from "./host";
import { VhView, type ViewConfig } from "./view";
import type * as RoomCard from "./room-card";

export interface CardConfig extends ViewConfig {
  /** Height in pixels; ignored when the card sits in a panel view or fill is true. */
  height?: number;
  fill?: boolean;
}

/**
 * Whether the card sits in a panel view. Home Assistant puts the card inside the view's shadow
 * root, which closest() doesn't look out of, so this climbs out of each shadow root on the way.
 */
export function inPanelView(node: Node | null): boolean {
  for (let n = node; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
    if ((n as Element).localName === "hui-panel-view") return true;
  }
  return false;
}

/**
 * A card that fills the page: the screen less Home Assistant's header and what covers a phone's
 * edges (status bar, home bar), which the view's padding keeps clear of. The kiosk-mode plugin hides
 * the header and says so in a variable of its own, leaving Home Assistant's as it was: the card then
 * takes the header's place too, in a panel view down to the last pixel.
 */
export const fillHeight = (panel: boolean): string =>
  "calc(100vh - var(--kiosk-header-height, var(--header-height, 56px)) - var(--safe-area-inset-top, env(safe-area-inset-top, 0px))" +
  ` - var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) - ${panel ? "min(16px, var(--kiosk-header-height, 16px))" : "16px"})`;

export class CardImpl extends ViewHost {
  private frame: HTMLElement;
  private root: ShadowRoot;
  /** A room card's part (ui/room-card.ts), fetched with the first one; `partFailed`: why it couldn't be. */
  private part: typeof RoomCard | null = null;
  private partAsked = false;
  private partFailed: unknown = null;

  constructor(host: HTMLElement, private config: CardConfig) {
    super(host);
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>
      :host { display: block; }
      ha-card, .frame { overflow: hidden; height: 100%; }
      .frame { position: relative; border-radius: var(--ha-card-border-radius, 12px); }
    </style>`;
    this.frame = document.createElement("div");
    this.frame.className = "frame";
    shadow.appendChild(this.frame);
    this.applySize();
    this.root = this.frame.attachShadow({ mode: "open" });
    this.build();
  }

  protected get inner(): ShadowRoot {
    return this.root;
  }

  /** A room card waits for its part, then builds as the house does. */
  protected build(): void {
    if (!this.config.room || this.part || this.partFailed) return super.build();
    if (this.partAsked) return;
    this.partAsked = true;
    import("./room-card").then((m) => (this.part = m), (err: unknown) => (this.partFailed = err ?? new Error("room card"))).then(() => {
      if (this.host.isConnected) this.connect();
    });
  }

  protected make(inner: ShadowRoot): VhView {
    if (!this.config.room) return new VhView(inner, this.config);
    if (!this.part) throw this.partFailed;
    return new VhView(inner, this.part.roomConfig(this.config), undefined, this.part);
  }

  protected failure(inner: ShadowRoot, err: unknown): { hass: Hass | null } {
    return failedView(inner, err, "card", this.config.quality);
  }

  private applyHeight(): void {
    const panel = inPanelView(this.host);
    this.frame.style.height = panel || this.config.fill ? fillHeight(panel) : `${this.config.height ?? 440}px`;
  }

  /** A room card is as high as its room (its sheet comes under it), or as the place it is given. */
  private applySize(): void {
    this.applyHeight();
    const room = !!this.config.room && !this.config.fill && !inPanelView(this.host);
    this.host.style.height = room ? "100%" : "";
    if (room) this.frame.style.height = "100%";
    this.frame.style.setProperty("--vh-one-height", this.config.height ? `${this.config.height}px` : null);
  }

  setConfig(config: CardConfig): void {
    const was = this.config;
    this.config = config;
    this.applySize();
    // another room, or the house instead of one, is another view
    if (was.room || config.room) {
      if (was.room !== config.room || was.room_sheet !== config.room_sheet || was.floor !== config.floor) {
        this.letGo();
        if (this.host.isConnected) this.connect();
        return;
      }
      if (this.part) config = this.part.roomConfig(config);
    }
    this.view?.setConfig(config);
  }

  connect(): void {
    // put back on a page, maybe in another view
    this.applySize();
    super.connect();
  }
}
