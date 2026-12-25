import { describe, expect, it } from "vitest";
import { fillHeight, inPanelView } from "../src/ui/card";

/** A node of a page: its tag, and its parent or (for a shadow root) its host. */
const node = (localName: string | null, parentNode: unknown = null, host: unknown = undefined) => ({ localName, parentNode, host }) as unknown as Node;

describe("the card in a panel view", () => {
  it("finds the panel view from inside its shadow root", () => {
    // as Home Assistant has it: virtuhome-card > hui-card > (shadow root) > hui-panel-view
    const view = node("hui-panel-view", node("hui-view"));
    const card = node("virtuhome-card", node("hui-card", node(null, null, view)));
    expect(inPanelView(card)).toBe(true);
  });

  it("is not in one in a masonry or sections view", () => {
    const view = node("hui-masonry-view", node("hui-view"));
    const card = node("virtuhome-card", node("hui-card", node(null, null, view)));
    expect(inPanelView(card)).toBe(false);
    expect(inPanelView(node("virtuhome-card"))).toBe(false);
  });
});

describe("a card that fills the screen", () => {
  /** The height in px, as the browser works it out, on a screen 800 px high with these variables set. */
  const height = (panel: boolean, vars: Record<string, number> = {}): number => {
    let css = fillHeight(panel).replace(/env\([\w-]+, 0px\)/g, "0px");
    for (;;) {
      const next = css.replace(/var\((--[\w-]+), ([^()]+)\)/g, (_, name: string, other: string) => (name in vars ? `${vars[name]}px` : other));
      if (next === css) break;
      css = next;
    }
    css = css.replace(/^calc/, "").replace(/min\(([-\d.]+)px, ([-\d.]+)px\)/g, (_, a: string, b: string) => `${Math.min(+a, +b)}`).replace("100vh", "800").replace(/px/g, "");
    expect(css).toMatch(/^[\d\s().-]+$/);
    return css.replace(/[()]/g, "").split(" - ").map(Number).reduce((a, b) => a - b);
  };

  it("leaves room for Home Assistant's header", () => {
    expect(height(true)).toBe(800 - 56 - 16);
    expect(height(false, { "--header-height": 48, "--safe-area-inset-bottom": 20 })).toBe(800 - 48 - 20 - 16);
  });

  it("takes the header's place when kiosk-mode hides it", () => {
    const kiosk = { "--header-height": 56, "--kiosk-header-height": 0 };
    expect(height(true, kiosk)).toBe(800);
    expect(height(false, kiosk)).toBe(800 - 16);
    expect(height(true, { ...kiosk, "--safe-area-inset-top": 24 })).toBe(800 - 24);
  });
});
