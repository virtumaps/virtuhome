import { describe, expect, it } from "vitest";
import { counter } from "../dev/guide-site.mjs";
import { bundle, demoPage, liveCode } from "../dev/site.mjs";

describe("the online demo site", () => {
  it("has nothing in it that reaches a Home Assistant", async () => {
    const { files, preload, problems } = await bundle();
    expect(problems).toEqual([]);
    expect(files.map((f) => f.name)).toContain("demo.js");
    // the editor and the realistic look are fetched later
    expect(preload.length).toBeLessThan(files.length - 1);
  }, 60_000);

  it("would catch the harness's live mode", async () => {
    const { problems } = await bundle("dev/main.ts");
    expect(problems.some((p) => p.includes("home-assistant-js-websocket"))).toBe(true);
    expect(problems.some((p) => p.includes("dev/main.ts"))).toBe(true);
    expect(problems.some((p) => p.includes("local.env"))).toBe(true);
  }, 60_000);

  it("names each problem", () => {
    expect(liveCode([{ name: "a.js", text: 'const u = "HA_TOKEN"' }], [])).toEqual(['a.js contains "HA_TOKEN"']);
    expect(liveCode([{ name: "a.js", text: "fine" }], ["src/ui/view.ts", "dev/demo.ts"])).toEqual([]);
  });

  it("says it is a demo and loads nothing from elsewhere", () => {
    const page = demoPage(["chunk-A.js"]);
    expect(page).toContain("This is a demo.");
    expect(page).toContain("https://github.com/virtumaps/virtuhome#install");
    expect(page).toContain('<link rel="modulepreload" href="chunk-A.js" />');
    expect(page).toContain('src="demo.js"');
    // no counter unless the published site is given one: every script and stylesheet is the site's own
    expect(page).not.toMatch(/<(script|link)[^>]+(src|href)="(https?:)?\/\//);
  });

  it("counts visits only when it is given a token, and loads nothing else from elsewhere", () => {
    expect(counter()).toBe("");
    expect(counter("")).toBe("");
    const token = "0123456789abcdef0123456789abcdef";
    const page = demoPage([], counter(token));
    const from = [...page.matchAll(/<(?:script|link)[^>]+(?:src|href)="((?:https?:)?\/\/[^"]+)"/g)].map((m) => m[1]);
    expect(from).toEqual(["https://static.cloudflareinsights.com/beacon.min.js"]);
    expect(JSON.parse(/data-cf-beacon='([^']+)'/.exec(page)![1])).toEqual({ token, spa: false });
    expect(() => counter("\"><script>")).toThrow();
  });
});
