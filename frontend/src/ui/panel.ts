// The sidebar panel: the live view filling the page, with Home Assistant's menu button on phones.
import { mdiMenu } from "@mdi/js";
import type { Hass } from "../live/hass";
import { failedView } from "./errors";
import { t } from "../i18n";
import { ViewHost } from "./host";
import { VhView } from "./view";

export class PanelImpl extends ViewHost {
  private menu: HTMLButtonElement;
  private page: HTMLDivElement;
  private root: ShadowRoot;
  private narrow = false;

  constructor(host: HTMLElement) {
    super(host);
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    // The page fills the screen and the view keeps clear of what covers its edges: a phone's status
    // bar, home bar or notch. Home Assistant would pad the panel itself, but the page is as high as
    // the screen, so it ran below it; the panel asks Home Assistant not to (handle_safe_area) and
    // does it here, the same on every version. Home Assistant's measures, else the browser's; on the
    // left, none where the sidebar takes it. Where Home Assistant pads it all the same (until it
    // restarts after an update), the page reaches back over that padding.
    shadow.innerHTML = `<style>
      :host { display: block; height: 100%;
        --safe-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px));
        --safe-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
        --safe-left: var(--safe-area-content-inset-left, var(--safe-area-inset-left, env(safe-area-inset-left, 0px)));
        --safe-right: var(--safe-area-content-inset-right, var(--safe-area-inset-right, env(safe-area-inset-right, 0px))); }
      .page { position: relative; height: 100vh; height: 100dvh; background: var(--primary-background-color, #0c1220); }
      .host { position: absolute; top: var(--safe-top); bottom: var(--safe-bottom); left: var(--safe-left); right: var(--safe-right); background: #0c1220; }
      .menu { position: absolute; z-index: 2; top: calc(var(--safe-top) + 10px); left: calc(var(--safe-left) + 10px); width: 40px; height: 40px; border-radius: 50%;
        border: 0; display: none; place-items: center; background: rgba(14,20,32,.62); color: #eef3fb; cursor: pointer; }
      .menu svg { width: 22px; height: 22px; fill: currentColor; }
      .page.narrow .menu { display: grid; }
      .page.narrow .host { --bar-left: 58px; }
      .page.padded { margin: calc(0px - var(--safe-top)) calc(0px - var(--safe-right)) calc(0px - var(--safe-bottom)) calc(0px - var(--safe-left)); }
    </style>`;
    const page = (this.page = document.createElement("div"));
    page.className = "page";
    this.menu = document.createElement("button");
    this.menu.className = "menu";
    this.menu.innerHTML = `<svg viewBox="0 0 24 24"><path d="${mdiMenu}"/></svg>`;
    this.menu.title = t("view.menu");
    this.menu.onclick = () => host.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    const viewHost = document.createElement("div");
    viewHost.className = "host";
    page.append(viewHost, this.menu);
    shadow.appendChild(page);
    this.root = viewHost.attachShadow({ mode: "open" });
    this.fit();
    this.build();
  }

  connect(): void {
    this.fit();
    super.connect();
  }

  /** Whether Home Assistant padded the panel for the screen's edges all the same: the page reaches over it. */
  private fit(): void {
    const parent = this.host.parentElement;
    const pad = parent && getComputedStyle(parent);
    this.page.classList.toggle("padded", !!pad && (parseFloat(pad.paddingTop) > 0 || parseFloat(pad.paddingBottom) > 0));
  }

  protected get inner(): ShadowRoot {
    return this.root;
  }

  protected make(inner: ShadowRoot): VhView {
    const query = new URLSearchParams(location.search);
    const view = new VhView(inner, { editable: true, stats: query.has("stats"), bench: query.has("bench") });
    this.showNarrow(view);
    return view;
  }

  protected failure(inner: ShadowRoot, err: unknown): { hass: Hass | null } {
    return failedView(inner, err, "panel");
  }

  setNarrow(narrow: boolean): void {
    this.narrow = narrow;
    this.host.shadowRoot?.querySelector(".page")?.classList.toggle("narrow", narrow);
    if (this.view) this.showNarrow(this.view);
  }

  private showNarrow(view: VhView): void {
    view.root.style.setProperty("--vh-bar-left", this.narrow ? "56px" : "0px");
    view.root.classList.toggle("narrow", this.narrow);
  }
}
