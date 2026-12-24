// One WebGL renderer for all the room cards on a page. A browser allows only a few WebGL contexts at
// once and drops the oldest when a page asks for more, so six room cards with one each would blank
// the house beside them. Room cards draw one at a time on a renderer they share, each into its corner
// of one drawing buffer, and copy the picture into a plain canvas of their own straight away: what a
// card shows stays there, and nothing is drawn or copied until that card changes. Shaders are compiled
// once for all of them. Cards at another graphics level share another renderer (antialiasing is fixed
// when one is made). A card showing the whole house keeps its own, as it always had.
import type { WebGLRenderer } from "three";
import type { Tier } from "./tier";

/** A card's share of a renderer. */
export interface Lease {
  renderer: WebGLRenderer;
  /** The card's own canvas, which its picture is copied to. */
  canvas: HTMLCanvasElement;
  /** The card's size and how many pixels it draws for each of the page's. */
  resize(width: number, height: number, ratio: number): void;
  /** Before drawing a frame: the card's part of the buffer (`plain`: without the realistic look's tone and shadows). */
  begin(plain: boolean): void;
  /** After it, in the same task: its picture to its canvas. */
  end(): void;
  release(): void;
}

interface Holder {
  width: number;
  height: number;
}

interface Shared {
  renderer: WebGLRenderer;
  holders: Set<Holder>;
  /** The size of its drawing buffer. */
  width: number;
  height: number;
  /** The browser took its context (it may give it back). */
  lost: boolean;
  unlisten(): void;
}

const shared = new Map<Tier, Shared>();

/** Renderers shared now, and the cards on them (for tests and measuring). */
export const sharing = (): { renderers: number; cards: number } => {
  let cards = 0;
  for (const s of shared.values()) cards += s.holders.size;
  return { renderers: shared.size, cards };
};

function open(tier: Tier, make: () => WebGLRenderer): Shared {
  const renderer = make();
  renderer.setPixelRatio(1);
  const el = renderer.domElement;
  const s: Shared = { renderer, holders: new Set(), width: 0, height: 0, lost: false, unlisten: () => undefined };
  const lost = () => {
    s.lost = true;
  };
  const back = () => {
    s.lost = false;
  };
  el.addEventListener("webglcontextlost", lost);
  el.addEventListener("webglcontextrestored", back);
  s.unlisten = () => {
    el.removeEventListener("webglcontextlost", lost);
    el.removeEventListener("webglcontextrestored", back);
  };
  shared.set(tier, s);
  return s;
}

/** The buffer holds the largest card: it grows when one needs it, and shrinks when the largest has gone. */
function fit(s: Shared): void {
  let width = 1, height = 1;
  for (const h of s.holders) {
    width = Math.max(width, h.width);
    height = Math.max(height, h.height);
  }
  if (width === s.width && height === s.height) return;
  s.width = width;
  s.height = height;
  s.renderer.setSize(width, height, false);
}

/**
 * A share of the renderer for this graphics level, made with `make` when no card has it yet or its
 * context is gone. `redraw` is called when the card's own canvas lost its picture.
 */
export function lease(tier: Tier, make: () => WebGLRenderer, redraw: () => void): Lease {
  const have = shared.get(tier);
  // cards still on a renderer whose context is gone let go of it by themselves, each in its time
  const s = have && !have.lost ? have : open(tier, make);
  const me: Holder = { width: 1, height: 1 };
  s.holders.add(me);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("No 2D canvas for a room card");
  canvas.addEventListener("contextrestored", redraw);
  const { renderer } = s;
  return {
    renderer,
    canvas,
    resize(width, height, ratio) {
      me.width = Math.max(1, Math.round(width * ratio));
      me.height = Math.max(1, Math.round(height * ratio));
      // on the page it fills the card at once; its pixels change with the next picture
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      fit(s);
    },
    begin(plain) {
      renderer.setViewport(0, 0, me.width, me.height);
      renderer.setScissor(0, 0, me.width, me.height);
      renderer.setScissorTest(true);
      if (!plain) return;
      renderer.toneMapping = 0;
      renderer.shadowMap.enabled = false;
    },
    end() {
      if (s.lost) return;
      // a new size clears a canvas, so only right before it is drawn again
      if (canvas.width !== me.width || canvas.height !== me.height) {
        canvas.width = me.width;
        canvas.height = me.height;
      }
      ctx.drawImage(renderer.domElement, 0, s.height - me.height, me.width, me.height, 0, 0, me.width, me.height);
    },
    release() {
      if (!s.holders.delete(me)) return;
      canvas.removeEventListener("contextrestored", redraw);
      // its pixels now, not when it is collected
      canvas.width = canvas.height = 0;
      if (s.holders.size) return fit(s);
      if (shared.get(tier) === s) shared.delete(tier);
      s.unlisten();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
