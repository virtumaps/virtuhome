// Start from a house type: the picker in the editor's Home tab. The house types load on demand (their
// own chunk); each shows a little plan of its storeys, and is fitted to the home's size before use.
import { mdiClose } from "@mdi/js";
import { bounds } from "../model/geom";
import type { Plan } from "../model/plan";
import { t } from "../i18n/editor";
import type { Starter } from "../starters/houses";
import { lengthField } from "./length-field";
import type { Lengths } from "./units";

type Houses = typeof import("../starters/houses");
let houses: Promise<Houses> | null = null;
const load = (): Promise<Houses> => (houses ??= import("../starters/houses"));

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...children: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const c of children) if (c !== null) e.append(c);
  return e;
}

/** The storeys side by side, their rooms outlined (built-in plans only: no Home Assistant names here). */
function thumbnail(plan: Plan): string {
  const floors = plan.floors.filter((f) => f.rooms.length);
  const b = bounds(floors.flatMap((f) => f.rooms.flatMap((r) => r.points)));
  const w = b.maxX - b.minX, d = b.maxZ - b.minZ, gap = 1.2, pad = 0.4;
  const rooms = floors.map((f, i) => f.rooms.map((r) =>
    `<polygon points="${r.points.map(([x, z]) => `${(x - b.minX + i * (w + gap)).toFixed(2)},${(z - b.minZ).toFixed(2)}`).join(" ")}"/>`).join("")).join("");
  const vw = floors.length * w + (floors.length - 1) * gap;
  return `<svg viewBox="${-pad} ${-pad} ${(vw + 2 * pad).toFixed(2)} ${(d + 2 * pad).toFixed(2)}" aria-hidden="true">${rooms}</svg>`;
}

export class HouseTypes {
  readonly el = el("div", "ed-houses");
  private size = { width: 0, depth: 0, mirror: false, furnished: true };

  /**
   * `preview` shows a plan in the 3D view while it is being chosen, without putting it on the plan (null:
   * nothing is being chosen any more).
   */
  constructor(private host: { use(plan: Plan, name: string): void; close(): void; reveal(el: HTMLElement): void; preview(plan: Plan | null): void; lengths(): Lengths; status(text: string): void }) {
    const close = el("button", "ed-ib small");
    close.title = t("editor.close");
    close.innerHTML = `<svg viewBox="0 0 24 24"><path d="${mdiClose}"/></svg>`;
    close.onclick = () => host.close();
    this.el.append(el("div", "ed-houses-head", el("h4", "", t("editor.houses.title")), close), el("p", "ed-hint", t("editor.loading")));
    load().then((m) => this.list(m), () => this.el.lastElementChild!.replaceWith(el("p", "ed-hint", t("editor.houses.failed"))));
  }

  private list(m: Houses): void {
    const grid = el("div", "ed-houses-grid");
    const fit = el("div", "ed-houses-fit");
    for (const s of m.STARTERS) {
      const card = el("button", "ed-house", el("span", ""), el("b", "", t(s.name)), el("small", "", t(s.text)));
      card.querySelector("span")!.innerHTML = thumbnail(s.plan());
      card.onclick = () => {
        grid.querySelectorAll(".ed-house").forEach((c) => c.classList.toggle("on", c === card));
        this.pick(m, s, fit);
        this.host.reveal(fit);
      };
      grid.append(card);
    }
    this.el.lastElementChild!.replaceWith(el("p", "ed-hint", t("editor.houses.pick")), grid, fit);
  }

  private pick(m: Houses, s: Starter, box: HTMLElement): void {
    const own = m.fitRange(s.plan())!;
    const up = (v: number) => Math.ceil(v * 10) / 10;
    const range = {
      minWidth: up(Math.max(own.minWidth, own.width * 0.7)), maxWidth: up(own.width * 1.6),
      minDepth: up(Math.max(own.minDepth, own.depth * 0.7)), maxDepth: up(own.depth * 1.6),
    };
    this.size = { width: own.width, depth: own.depth, mirror: false, furnished: this.size.furnished };
    // the house as it would go in, in 3D, at every change of its size, side or furniture
    const made = () => m.starterPlan(s.id, { width: this.size.width, depth: this.size.depth, mirror: this.size.mirror }, this.size.furnished);
    const show = () => this.host.preview(made());
    const num = (key: "width" | "depth", label: string) => {
      const L = this.host.lengths();
      const [lo, hi] = key === "width" ? [range.minWidth, range.maxWidth] : [range.minDepth, range.maxDepth];
      const input = lengthField(L, {
        value: own[key], step: 0.1, min: lo, max: hi, title: L.units === "metric" ? `${L.box(lo)}–${L.box(hi)} m` : `${L.text(lo)} – ${L.text(hi)}`,
        set: (v) => {
          if (!v) return false;
          this.size[key] = Math.min(hi, Math.max(lo, v));
          show();
          return this.size[key];
        },
        say: (text) => this.host.status(text),
      });
      // feet and inches carry their own marks
      return el("label", "ed-houses-num", label, input, L.units === "metric" ? "m" : null);
    };
    const thumb = () => this.el.querySelector<HTMLElement>(".ed-house.on span");
    let side: HTMLElement;
    if (s.joins === "side") {
      // a semi: which side it joins next door on is the mirror choice (drawn joined on the right)
      const chip = (label: string, mirror: boolean) => {
        const c = el("button", `ed-chip${mirror === this.size.mirror ? " on" : ""}`, label);
        c.onclick = () => {
          this.size.mirror = mirror;
          side.querySelectorAll(".ed-chip").forEach((x) => x.classList.toggle("on", x === c));
          thumb()?.classList.toggle("flip", mirror);
          show();
        };
        return c;
      };
      side = el("div", "ed-row", el("span", "ed-hint", t("editor.houses.joins")), chip(t("editor.houses.left"), true), chip(t("editor.houses.right"), false));
    } else {
      const box2 = el("input", "");
      box2.type = "checkbox";
      box2.onchange = () => {
        this.size.mirror = box2.checked;
        thumb()?.classList.toggle("flip", box2.checked);
        show();
      };
      side = el("label", "ed-check", box2, t("editor.houses.mirror"));
    }
    thumb()?.classList.remove("flip");
    const furnished = el("input", "");
    furnished.type = "checkbox";
    furnished.checked = this.size.furnished;
    furnished.onchange = () => {
      this.size.furnished = furnished.checked;
      show();
    };
    const use = el("button", "ed-btn", t("editor.houses.use"));
    use.onclick = () => this.host.use(made(), t(s.name));
    box.replaceChildren(
      el("h4", "", t("editor.houses.fit")),
      el("p", "ed-hint", t("editor.houses.fitHint")),
      el("div", "ed-row", num("width", t("editor.houses.width")), num("depth", t("editor.houses.depth"))),
      side,
      el("label", "ed-check", furnished, t("editor.houses.furnished")),
      el("div", "ed-row", use),
    );
    show();
  }
}
