import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PLAN } from "../src/demo/plan";
import { downloadHome, openHome, type HomeHost } from "../src/editor/home-flow";
import { faultIn, makeHomeFile, MAX_FILE_BYTES, readHomeFile, zip } from "../src/editor/home-file";
import { crc32, onlyPicture } from "../src/editor/home-pictures";
import type { Hass } from "../src/live/hass";
import { normalizePlan, type Plan } from "../src/model/plan";
import { STARTERS, starterPlan } from "../src/starters/houses";

const saved = import.meta.glob<Plan>("./fixtures/plans/*.json", { eager: true, import: "default" });

const bytes = (...parts: (number[] | string | Uint8Array)[]) => {
  const all = parts.map((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p));
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (name: string, body: number[] | Uint8Array) => {
  const inner = bytes(name, body);
  return bytes(be32(body.length), inner, be32(crc32(inner)));
};
const png = (width = 40, height = 30, ...extra: Uint8Array[]) =>
  bytes([0x89], "PNG\r\n", [0x1a, 0x0a], chunk("IHDR", [...be32(width), ...be32(height), 8, 6, 0, 0, 0]), ...extra, chunk("IDAT", [1, 2, 3, width & 255]), chunk("IEND", []));
const part = (mark: number, body: Uint8Array) => bytes([0xff, mark, (body.length + 2) >> 8, (body.length + 2) & 255], body);
/** Exif with a photo's turn (6: on its side) and the place it was taken. */
const EXIF = bytes("Exif\0\0", "MM", [0, 42, 0, 0, 0, 8, 0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0x26, 0, 0, 0, 0], "GPS 51.5007 N");
const jpeg = (...extra: Uint8Array[]) =>
  bytes([0xff, 0xd8], part(0xe0, bytes("JFIF\0", [1, 1, 0, 0, 1, 0, 1, 0, 0])), ...extra, part(0xdb, bytes([0, 1, 2])),
    part(0xc0, bytes([8, 0, 30, 0, 40, 1, 1, 0x11, 0])), part(0xda, bytes([1, 1, 0, 0, 63, 0])), [1, 0xff, 0, 2, 0xff, 0xd0, 3], [0xff, 0xd9]);

const PNG_NAME = "ground-0123456789ab.png", JPG_NAME = "first-ba9876543210.jpg";
const background = (file: string) => ({ file, x: 1, z: 2, width: 40, height: 30, scale: 0.02, rotation: 0, opacity: 0.6 });
/** Two floors with rooms, each on its own picture. */
const home = (): Plan => {
  const plan = starterPlan(STARTERS[0].id);
  plan.floors[0].background = background(PNG_NAME) as never;
  plan.floors[1].background = background(JPG_NAME) as never;
  return normalizePlan(plan);
};
const PICTURES: Record<string, Uint8Array> = { [PNG_NAME]: png(), [JPG_NAME]: jpeg() };
const stored = async (file: string) => PICTURES[file] ?? null;
const fileOf = async (plan = home()) => (await makeHomeFile(plan, stored)).blob;
const json = (x: unknown) => new TextEncoder().encode(JSON.stringify(x));
const head = (plan: unknown, more = {}) => json({ format: "virtuhome-home", version: 1, virtuhome: "0.20.0", plan, ...more });
const raw = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

describe("a home file", () => {
  it.each([...Object.entries(saved), ["the demo home", DEMO_PLAN] as const, ...STARTERS.map((s) => [s.id, starterPlan(s.id)] as const)])("brings back all of %s", async (_name, source) => {
    const plan = normalizePlan(structuredClone(source));
    const back = await readHomeFile((await makeHomeFile(plan, async () => png())).blob);
    expect(back.plan).toEqual(plan);
    expect([...back.pictures.keys()]).toEqual(plan.floors.flatMap((f) => (f.background ? [f.background.file] : [])));
  });

  it("brings back the pictures to the byte, one under two floors once", async () => {
    const plan = home();
    plan.floors.push({ ...structuredClone(plan.floors[1]), id: "loft", name: "Loft" });
    const back = await readHomeFile(await fileOf(plan));
    expect(back.plan).toEqual(plan);
    expect([...back.pictures.keys()]).toEqual([PNG_NAME, JPG_NAME]);
    for (const [name, p] of back.pictures) expect([...p.data]).toEqual([...PICTURES[name]]);
  });

  it("keeps what this version doesn't know, wherever it stands", async () => {
    const plan = home() as Plan & Record<string, any>;
    plan.measures = { units: "imperial" };
    plan.settings = { ...plan.settings, units: "imperial", later: { deep: [1, { a: null }] } } as never;
    Object.assign(plan.floors[0], { ceiling: "beams" });
    Object.assign(plan.floors[0].rooms[0], { mood: ["calm"] });
    Object.assign(plan.floors[0].furniture[0], { legs: 4 });
    const back = await readHomeFile(await fileOf(plan));
    expect(back.plan).toEqual(plan);
    expect((back.plan as unknown as Record<string, unknown>).measures).toEqual({ units: "imperial" });
  });

  it("says its format and version, and has only the plan and its pictures", async () => {
    const all = await raw(await fileOf());
    const text = new TextDecoder("latin1").decode(all);
    expect(text).toContain('{"format":"virtuhome-home","version":1,"virtuhome":');
    expect([...text.matchAll(/PK\x01\x02/g)]).toHaveLength(3);
    expect(text).toContain(`pictures/${PNG_NAME}`);
  });

  it("leaves out a picture that is gone, and says so", async () => {
    const { blob, left } = await makeHomeFile(home(), async (f) => (f === PNG_NAME ? png() : null));
    expect(left).toBe(1);
    const back = await readHomeFile(blob);
    expect(back.plan.floors.map((f) => f.background?.file ?? null)).toEqual([PNG_NAME, null]);
  });

  it("isn't made when a picture can't be fetched or it would be over 50 MB", async () => {
    await expect(makeHomeFile(home(), async () => { throw new Error("no connection"); })).rejects.toThrow("no connection");
    const plan = home();
    const floor = plan.floors[1];
    plan.floors = Array.from({ length: 7 }, (_, i) => ({ ...structuredClone(floor), id: `f${i}`, background: background(`f${i}-0123456789ab.png`) as never }));
    const big = png(40, 30, chunk("pHYs", new Uint8Array(7.9 * 1024 * 1024)));
    await expect(makeHomeFile(plan, async () => big)).rejects.toThrow(/would be 55\.\d MB.*50 MB at most/);
  });
});

describe("a picture in a home file", () => {
  it("loses where and when it was taken, but not which way up it is", () => {
    const out = onlyPicture(jpeg(part(0xe1, EXIF), part(0xfe, bytes("a comment")), part(0xed, bytes("Photoshop"))))!;
    const text = String.fromCharCode(...out.data);
    expect(text).not.toMatch(/GPS|comment|Photoshop/);
    expect(out).toMatchObject({ type: "image/jpeg", width: 40, height: 30 });
    expect(onlyPicture(out.data)!.data).toEqual(out.data);
    // a tag 0x0112 of 6, in the short Exif it has now
    expect(text).toContain("Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0");
    const p = onlyPicture(png(40, 30, chunk("tEXt", bytes("Author\0Someone")), chunk("eXIf", EXIF.subarray(6)), chunk("pHYs", new Uint8Array(9))))!;
    expect(String.fromCharCode(...p.data)).not.toMatch(/Someone|GPS/);
    expect(String.fromCharCode(...p.data)).toMatch(/pHYs[^]*eXIfII[^]*IDAT/);
    expect(onlyPicture(p.data)!.data).toEqual(p.data);
  });

  it("ends where the image ends", () => {
    expect(onlyPicture(bytes(jpeg(), "<script>"))!.data).toEqual(jpeg());
    expect(onlyPicture(bytes(png(), "<script>"))!.data).toEqual(png());
  });

  it("is a JPEG or PNG, whole", () => {
    for (const b of [bytes("<svg xmlns='http://www.w3.org/2000/svg'/>"), bytes("<!doctype html>"), bytes("GIF89a"), new Uint8Array(0), png().subarray(0, 50), jpeg().subarray(0, 20), bytes([0xff, 0xd8, 0xff]), bytes([0x89], "PNG\r\n", [0x1a, 0x0a])]) expect(onlyPicture(b)).toBeNull();
  });
});

describe("a file that isn't right", () => {
  const refuses = async (file: Blob | Uint8Array, message: RegExp) =>
    expect(readHomeFile(file instanceof Blob ? file : new Blob([file as Uint8Array<ArrayBuffer>]))).rejects.toThrow(message);

  it("is refused over 50 MB, before it is read", async () => {
    const file = { size: MAX_FILE_BYTES + 1024 * 1024, arrayBuffer: vi.fn() };
    await refuses(Object.setPrototypeOf(file, Blob.prototype) as Blob, /51\.0 MB.*50 MB at most/);
    expect(file.arrayBuffer).not.toHaveBeenCalled();
  });

  it("is told from other files", async () => {
    for (const b of ["", "hello", "[]", "null", "{}", '{"version":1}', "<html></html>"]) await refuses(new Blob([b]), /isn't a VirtuHome home file/);
    await refuses(png(), /isn't a VirtuHome home file/);
    await refuses(zip([["Home.xml", bytes("<home/>")]]), /isn't a VirtuHome home file/);
    await refuses(zip([["plan.json", json({ version: 1, floors: [] })]]), /isn't a VirtuHome home file/);
  });

  it("is refused wherever it is cut off", async () => {
    const all = await raw(await fileOf());
    for (const n of [5, 100, all.length >> 1, all.length - 200, all.length - 23, all.length - 1]) await refuses(all.slice(0, n), /damaged or not complete/);
  });

  it("is refused when a byte of the plan or a picture changed", async () => {
    const all = await raw(await fileOf());
    const text = new TextDecoder("latin1").decode(all);
    for (const at of [text.indexOf('"rooms"') + 3, text.indexOf("IDAT") + 5]) {
      const b = all.slice();
      b[at] ^= 1;
      await refuses(b, /damaged or not complete/);
    }
  });

  it("is refused when it comes from a newer VirtuHome, whose name for itself is only shown when it is one", async () => {
    await refuses(zip([["plan.json", head(home(), { version: 2, virtuhome: "9.1.0" })]]), /newer VirtuHome \(9\.1\.0\)/);
    await refuses(zip([["plan.json", head({ ...home(), version: 2 }, { virtuhome: "<b>x</b>" })]]), /newer VirtuHome \(\?\)/);
    // a mistake in a newer version's plan may be none there
    vi.stubGlobal("__VERSION__", "0.23.0");
    vi.resetModules();
    const { readHomeFile: read } = await import("../src/editor/home-file");
    const spoilt = (virtuhome: string) => zip([["plan.json", head({ version: 1, floors: [{ id: "a", name: "A", rooms: {} }] }, { virtuhome })]]);
    await expect(read(spoilt("0.24.0"))).rejects.toThrow(/newer VirtuHome \(0\.24\.0\)/);
    await expect(read(spoilt("0.23.0"))).rejects.toThrow(/has a mistake \(plan\.floors\[0\]\.rooms\)/);
    vi.unstubAllGlobals();
    for (const version of [0, "1", null, 1.5]) await refuses(zip([["plan.json", head(home(), { version })]]), /damaged/);
  });

  it("can't unpack to more than a home can be", async () => {
    // 20 MB of zeros pack to some 20 KB
    const zeros = new Uint8Array(20 * 1024 * 1024);
    const packed = new Uint8Array(await new Response(new Blob([zeros]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    expect(packed.length).toBeLessThan(50_000);
    const all = await raw(zip([["plan.json", packed]]));
    // the directory says it is packed (8), and small
    const dir = new TextDecoder("latin1").decode(all).lastIndexOf("PK\x01\x02");
    all[dir + 10] = 8;
    await refuses(all, /larger than a home can be/);
    const plan = home();
    await refuses(zip([["plan.json", head(plan)], [`pictures/${PNG_NAME}`, png(40, 30, chunk("pHYs", new Uint8Array(9 * 1024 * 1024)))], [`pictures/${JPG_NAME}`, jpeg()]]), /larger than a home can be/);
  });

  it("can't have crowds of files, or one twice", async () => {
    const extra = (n: number): [string, Uint8Array][] => Array.from({ length: n }, (_, i) => [`x${i}`, bytes("x")]);
    await refuses(zip([["plan.json", head(home())], ...extra(200)]), /damaged/);
    await refuses(zip([["plan.json", head(starterPlan(STARTERS[0].id))], ["plan.json", head(starterPlan(STARTERS[0].id))]]), /damaged/);
    // a few files it doesn't know are left alone
    const back = await readHomeFile(zip([["plan.json", head(starterPlan(STARTERS[0].id))], ["../../configuration.yaml", bytes("x")], ["pictures/other.svg", bytes("<svg/>")]]));
    expect(back.pictures.size).toBe(0);
  });

  it("has every picture its plan names, each a picture under a name of ours", async () => {
    const plan = home();
    await refuses(zip([["plan.json", head(plan)], [`pictures/${PNG_NAME}`, png()]]), /damaged/);
    const all = (first: Uint8Array): [string, Uint8Array][] => [["plan.json", head(plan)], [`pictures/${PNG_NAME}`, first], [`pictures/${JPG_NAME}`, jpeg()]];
    for (const b of [bytes("<svg onload='alert(1)'/>"), bytes("<!doctype html><script>"), png(6001, 10), png(60000, 60000)]) await refuses(zip(all(b)), /isn't a JPEG or PNG, or is too large/);
    // what it is counts, not what it is called
    expect((await readHomeFile(zip(all(jpeg())))).pictures.get(PNG_NAME)!.type).toBe("image/jpeg");
    for (const name of ["../../secrets.yaml", "a/ground-0123456789ab.png", "ground.svg", "https://example.com/x.png"]) {
      plan.floors[0].background!.file = name;
      await refuses(zip([["plan.json", head(plan)], [`pictures/${name}`, png()], [`pictures/${JPG_NAME}`, jpeg()]]), /has a mistake \(plan\.floors\[0\]\.background\.file\)/);
      await refuses(new Blob([JSON.stringify(plan)]), /has a mistake/);
    }
  });

  it("has a plan that can be drawn", async () => {
    const wrong: [string, (p: any) => void][] = [
      ["floors", (p) => (p.floors = {})],
      ["floors", (p) => (p.floors = Array.from({ length: 21 }, (_, i) => ({ ...p.floors[0], id: `f${i}` })))],
      ["id", (p) => (p.floors[0].id = "../x")],
      ["name", (p) => (p.floors[0].name = { toString: "x" })],
      ["rooms", (p) => (p.floors[0].rooms = "rooms")],
      ["points", (p) => (p.floors[0].rooms[0].points = [[0, 0], [1, 1]])],
      ["points", (p) => (p.floors[0].rooms[0].points[0] = [0, "1"])],
      ["points", (p) => (p.floors[0].rooms[0].points[0] = [1e9, 0])],
      ["points", (p) => (p.floors[0].rooms[0].points = [[0, 0], [400, 0], [400, 400], [0, 400]])],
      ["points", (p) => (p.floors[0].outdoor = [{ id: "g", name: "Garden", points: [[0, 0], [900, 0], [900, 900]] }])],
      ["points", (p) => (p.floors[0].fences = [{ id: "f", points: Array.from({ length: 200 }, (_, i) => [i % 2 ? 1500 : 0, i]) }])],
      ["w", (p) => (p.floors[0].furniture[0].w = "wide")],
      ["d", (p) => (p.floors[0].furniture[0].d = 1e12)],
      ["cols", (p) => (p.floors[0].roofs = [{ id: "r", w: 5, d: 5, x: 0, z: 0, shape: "gable", items: [{ id: "s", kind: "solar", x: 0, z: 0, w: 1, d: 1, cols: 1e4 }] }])],
      ["walls", (p) => (p.floors[0].walls = [{ id: "w", a: [0, 0], b: null }])],
      ["devices", (p) => p.floors.forEach((f: any) => (f.devices = Array.from({ length: 1900 }, (_, i) => ({ id: `d${i}`, entity: "light.x", x: 0, z: 0 })))) || p.floors.push({ ...p.floors[1], id: "x" })],
      ["furniture", (p) => (p.floors[0].furniture[0].w = 60)],
      ["furniture", (p) => (p.floors[0].furniture = Array.from({ length: 2001 }, () => p.floors[0].furniture[0]))],
      ["north", (p) => (p.settings.north = "<img src=x onerror=alert(1)>")],
      ["energy", (p) => (p.settings.energy = { solar: { a: 1 } })],
      ["chips", (p) => (p.settings.chips = "x")],
      ["settings", (p) => (p.settings = [])],
      ["plan", (p) => { let x: any = (p.more = {}); for (let i = 0; i < 60; i++) x = x.x = {}; }],
    ];
    for (const [where, spoil] of wrong) {
      const plan = home();
      spoil(plan);
      await refuses(zip([["plan.json", head(plan)], [`pictures/${PNG_NAME}`, png()], [`pictures/${JPG_NAME}`, jpeg()]]), new RegExp(`has a mistake \\(.*${where}`));
    }
  });

  it("has a plan a tablet can draw", async () => {
    // a shelf of books as long and high as a block of flats has a million of them
    const plan = home() as any;
    plan.floors[0].furniture.push({ id: "b", type: "bookcase", x: 0, z: 0, rotation: 0, w: 45, d: 1, h: 45 });
    await refuses(zip([["plan.json", head(plan)], [`pictures/${PNG_NAME}`, png()], [`pictures/${JPG_NAME}`, jpeg()]]), /larger than a home can be/);
  });

  it("keeps names as they are and drops colours that aren't", () => {
    const plan = home() as any;
    plan.floors[0].name = "<img src=x onerror=alert(1)>";
    plan.floors[0].furniture[0].color = "red;background:url(https://example.com)";
    plan.floors[0].rooms[0].color = "#AABBCC";
    expect(faultIn(plan)).toBeNull();
    expect(plan.floors[0].name).toBe("<img src=x onerror=alert(1)>");
    expect(plan.floors[0].furniture[0].color).toBeUndefined();
    expect(plan.floors[0].rooms[0].color).toBe("#AABBCC");
  });
});

describe("a plan file from before home files", () => {
  it("opens, and says which pictures it can't bring", async () => {
    const plan = home();
    const back = await readHomeFile(new Blob([JSON.stringify(plan, null, 2)]));
    expect(back.plan).toEqual(plan);
    expect(back.missing).toEqual([PNG_NAME, JPG_NAME]);
  });
});

/** Home Assistant and the editor, as far as opening a file needs them. */
class Fake implements HomeHost {
  sent: Record<string, any>[] = [];
  plan: Plan = starterPlan(STARTERS[1].id);
  unsaved = false;
  keeps = true;
  demo = false;
  stopped = false;
  said: (string | undefined)[] = [];
  asked: string[] = [];
  answers: boolean[] = [];
  drawn: Plan[] = [];
  saves: { plan: Plan; over: boolean }[] = [];
  taken: { plan: Plan; lines: string[] } | null = null;
  steps: (number | null)[] = [];
  /** What an upload or a save answers instead, by turn. */
  uploadFails: (Error | null)[] = [];
  saveFails: (unknown)[] = [];
  hass = {
    states: {} as Record<string, unknown>,
    callWS: async (msg: Record<string, any>) => {
      this.sent.push(msg);
      if (msg.type === "virtuhome/background/upload") {
        const err = this.uploadFails.shift();
        if (err) throw err;
        return { file: `${msg.floor_id}-${String(this.sent.length).padStart(12, "0")}.png`, bytes: 1 };
      }
      if (msg.type === "virtuhome/background/discard") return { removed: msg.files };
      if (msg.type === "auth/sign_path") return { path: msg.path };
      return [];
    },
  } as unknown as Hass;
  say = (text?: string) => void this.said.push(text);
  ask = async (text: string) => (this.asked.push(text), this.answers.shift() ?? true);
  busy = (done: number | null) => void this.steps.push(done);
  draw = (plan: Plan) => void this.drawn.push(plan);
  save = async (plan: Plan, over: boolean) => {
    const err = this.saveFails.shift();
    if (err) throw err;
    this.saves.push({ plan, over });
  };
  take = (plan: Plan, lines: string[]) => void (this.taken = { plan, lines });
  of = (type: string) => this.sent.filter((m) => m.type === `virtuhome/background/${type}`);
  get last() { return this.said[this.said.length - 1]; }
}

describe("opening a home file", () => {
  beforeEach(() => {
    vi.stubGlobal("createImageBitmap", async () => ({ width: 40, height: 30, close: () => undefined }));
    vi.stubGlobal("fetch", async () => ({ ok: false, status: 404 }));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Nothing of the home changed: not saved, not taken over, and drawn as it was. */
  const unchanged = (h: Fake) => {
    expect(h.saves).toEqual([]);
    expect(h.taken).toBeNull();
    if (h.drawn.length) expect(h.drawn[h.drawn.length - 1]).toBe(h.plan);
    expect(h.steps[h.steps.length - 1] ?? null).toBeNull();
  };

  it("stores the pictures and saves the plan with the names they got", async () => {
    const h = new Fake();
    const plan = home();
    await openHome(await fileOf(plan), h);
    expect(h.asked).toEqual([expect.stringMatching(/in place of yours\? It has 2 floors, \d+ rooms, 2 floor plan pictures\. Yours stays in Restore points\.$/)]);
    expect(h.of("upload").map((m) => m.floor_id)).toEqual(plan.floors.map((f) => f.id));
    expect(h.saves).toHaveLength(1);
    expect(h.saves[0].over).toBe(false);
    const files = h.saves[0].plan.floors.map((f) => f.background!.file);
    expect(files.every((f) => /-0+\d+\.png$/.test(f))).toBe(true);
    expect(h.taken!.plan).toBe(h.saves[0].plan);
    expect(h.taken!.lines.join(" ")).toContain("Restore points");
    expect(h.of("discard")).toEqual([]);
    expect(h.steps).toContain(1);
    expect(h.steps[h.steps.length - 1]).toBeNull();
  });

  it("sends a picture under two floors once", async () => {
    const h = new Fake();
    const plan = home();
    plan.floors[1].background!.file = PNG_NAME;
    await openHome(await fileOf(plan), h);
    expect(h.of("upload")).toHaveLength(1);
    expect(new Set(h.saves[0].plan.floors.map((f) => f.background!.file)).size).toBe(1);
  });

  it("says how many linked entities aren't here", async () => {
    const h = new Fake();
    const plan = home();
    plan.floors[0].devices = [
      { id: "d1", entity: "light.not_here", x: 1, y: 1, z: 1 }, { id: "d2", entity: "light.here", x: 1, y: 1, z: 2 },
    ] as never;
    (h.hass.states as Record<string, unknown>)["light.here"] = { entity_id: "light.here", state: "on", attributes: {} };
    await openHome(await fileOf(plan), h);
    expect(h.taken!.lines.join(" ")).toMatch(/1 linked entity isn't in this Home Assistant/);
    // it stays linked, for relinking
    expect(h.taken!.plan.floors[0].devices[0].entity).toBe("light.not_here");
  });

  it("asks in the right words", async () => {
    const ask = async (set: Partial<Fake>) => {
      const h = Object.assign(new Fake(), { answers: [false] }, set);
      await openHome(await fileOf(), h);
      unchanged(h);
      expect(h.sent.filter((m) => /background/.test(m.type))).toEqual([]);
      return h.asked[0];
    };
    expect(await ask({ unsaved: true })).toMatch(/unsaved changes aren't in it/);
    expect(await ask({ keeps: false })).toMatch(/Undo brings yours back/);
    expect(await ask({ keeps: false, plan: normalizePlan({ version: 1, floors: [] }) })).toMatch(/^Open this home\? It has/);
  });

  it("changes nothing with a file that isn't right", async () => {
    for (const file of [new Blob(["x"]), (await fileOf()).slice(0, 3000), zip([["plan.json", head(home())]])]) {
      const h = new Fake();
      await openHome(file, h);
      unchanged(h);
      expect(h.asked).toEqual([]);
      expect(h.sent).toEqual([]);
      expect(h.last).toMatch(/^Not opened, and your home hasn't changed\. The file|^Not opened, and your home hasn't changed\. This/);
    }
  });

  it("changes nothing with a picture the browser can't open", async () => {
    vi.stubGlobal("createImageBitmap", async () => { throw new Error("no"); });
    const h = new Fake();
    await openHome(await fileOf(), h);
    unchanged(h);
    expect(h.sent).toEqual([]);
    expect(h.last).toMatch(/isn't a picture this browser can open/);
  });

  it("takes the first picture back when the second one fails", async () => {
    const h = new Fake();
    h.uploadFails = [null, new Error("Connection lost")];
    await openHome(await fileOf(), h);
    unchanged(h);
    expect(h.of("upload")).toHaveLength(2);
    expect(h.of("discard").map((m) => m.files)).toEqual([[expect.stringMatching(/^\S+-\d{12}\.png$/)]]);
    expect(h.last).toMatch(/hasn't changed\. Connection lost/);
  });

  it("takes them back when the plan isn't saved, or it is cancelled", async () => {
    const h = new Fake();
    h.saveFails = [{ code: "invalid_plan", message: "expected float" }];
    await openHome(await fileOf(), h);
    unchanged(h);
    expect(h.of("discard").map((m) => m.files.length)).toEqual([2]);
    expect(h.last).toMatch(/hasn't changed\. expected float/);

    const s = new Fake();
    s.busy = (done) => {
      s.steps.push(done);
      if (done) s.stopped = true;
    };
    await openHome(await fileOf(), s);
    unchanged(s);
    expect(s.of("upload")).toHaveLength(1);
    expect(s.of("discard").map((m) => m.files.length)).toEqual([1]);
    expect(s.last).toMatch(/^Stopped/);
  });

  it("stores nothing when the view can't draw the home", async () => {
    const h = new Fake();
    h.draw = (plan) => {
      h.drawn.push(plan);
      if (plan !== h.plan) throw new Error("can't");
    };
    await openHome(await fileOf(), h);
    unchanged(h);
    expect(h.sent.filter((m) => /background/.test(m.type))).toEqual([]);
  });

  it("asks again when someone else saved meanwhile", async () => {
    const conflict = { code: "conflict", message: "The plan changed meanwhile" };
    const yes = new Fake();
    yes.saveFails = [conflict];
    await openHome(await fileOf(), yes);
    expect(yes.asked[1]).toMatch(/Someone else saved the home/);
    expect(yes.saves.map((s) => s.over)).toEqual([true]);
    // the first two went back; the plan has the names of the second round
    const gone = yes.of("discard").flatMap((m) => m.files);
    expect(gone).toHaveLength(2);
    expect(yes.taken!.plan.floors.some((f) => gone.includes(f.background!.file))).toBe(false);

    const no = new Fake();
    no.saveFails = [conflict];
    no.answers = [true, false];
    await openHome(await fileOf(), no);
    unchanged(no);
    expect(no.of("discard")).toHaveLength(1);
  });

  it("saves nothing in the demo", async () => {
    const h = Object.assign(new Fake(), { demo: true, keeps: false });
    await openHome(await fileOf(), h);
    expect(h.saves).toEqual([]);
    expect(h.taken!.plan.floors).toHaveLength(2);
    expect(h.taken!.lines.join(" ")).not.toContain("Restore points");
  });

  it("opens an old plan file without the pictures that aren't here", async () => {
    const h = new Fake();
    await openHome(new Blob([JSON.stringify(home())]), h);
    expect(h.taken!.plan.floors.map((f) => f.background ?? null)).toEqual([null, null]);
    expect(h.taken!.lines.join(" ")).toMatch(/2 floor plan pictures weren't found/);
    vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, arrayBuffer: async () => png().buffer }));
    const here = new Fake();
    await openHome(new Blob([JSON.stringify(home())]), here);
    expect(here.taken!.plan.floors.map((f) => f.background!.file)).toEqual([PNG_NAME, JPG_NAME]);
  });

  it("is what Download the home gives", async () => {
    vi.stubGlobal("fetch", async (url: string) => ({ ok: true, status: 200, arrayBuffer: async () => PICTURES[url.split("/").pop()!].slice().buffer }));
    const from = new Fake();
    from.plan = home();
    const got: [Blob, string][] = [];
    await downloadHome(from, (blob, name) => got.push([blob, name]));
    expect(got[0][1]).toMatch(/^home-\d{4}-\d\d-\d\d\.virtuhome$/);
    expect(from.last).toMatch(/^Home file ready \(0\.1 MB\)/);
    const to = new Fake();
    await openHome(got[0][0], to);
    const names = (p: Plan) => ({ ...p, links: undefined, floors: p.floors.map((f) => ({ ...f, background: { ...f.background, file: "" } })) });
    expect(names(to.saves[0].plan)).toEqual(names(from.plan));

    vi.stubGlobal("fetch", async () => ({ ok: false, status: 500 }));
    await downloadHome(from, () => got.push([new Blob(), ""]));
    expect(got).toHaveLength(1);
    expect(from.last).toMatch(/^Not downloaded: /);
  });
});
