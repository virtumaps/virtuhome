// The home as one file (.virtuhome): the plan and its floor plan pictures, to keep, to open in another Home
// Assistant or to share (docs/import-format.md describes it). It is a zip whose files are stored as they are, so
// the oldest browsers can open it too:
//   plan.json        { "format": "virtuhome-home", "version": 1, "virtuhome": "0.24.0", "plan": { … } }
//   pictures/<name>  the floor plan pictures, by the names the plan's floors have for them
//
// A file may come from a stranger, so nothing in it is trusted: how much it unpacks to and what it holds are
// limited, only the files named above are looked at, their names never leave this module (Home Assistant names
// what it stores), a picture has to be one, and the plan is checked and built once before anyone is asked about
// it. The integration checks it again when it is saved (schema.py).
import { isZip, unpackEntry, zipEntries, type ZipEntry } from "../import/zip";
import { normalizePlan, type Plan } from "../model/plan";
import { buildFloor } from "../scene/build";
import { furnitureType } from "../scene/furniture-lib";
import { DAY } from "../scene/palette";
import { fixed } from "../live/energy";
import { t } from "../i18n/editor";
import { MAX_IMAGE_BYTES, MAX_SIDE } from "./background";
import { crc32, onlyPicture, type Picture } from "./home-pictures";

const FORMAT = "virtuhome-home";
/** Goes up when older versions of VirtuHome could no longer open the file. */
const VERSION = 1;
/** The largest file, and the most it may unpack to. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Home Assistant closes the connection on a message over 4 MB, and the links' ids still go with the plan. */
const MAX_PLAN_BYTES = 3.5 * 1024 * 1024;
const MAX_ENTRIES = 100;
const MADE_BY = typeof __VERSION__ === "string" ? __VERSION__ : "dev";
/** The names the integration gives its pictures (backgrounds.py). */
const PICTURE_NAME = /^[\w\-.]{1,64}-[0-9a-f]{12}\.(png|jpg)$/;

/** Bytes as people read a file's size, in MB. */
export const megabytes = (n: number): string => fixed(Math.max(0.1, n / 1024 / 1024), 1);

// ------------------------------------------------------------------ writing

/** A zip archive of files stored as they are. */
export function zip(files: [name: string, data: Uint8Array][], when = new Date()): Blob {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const day = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  let at = 0, listed = 0;
  for (const [file, data] of files) {
    const name = new TextEncoder().encode(file);
    // the same fields in the file's own header and in the directory: the version needed (2.0), names in UTF-8,
    // not packed, the time, the checksum and the sizes
    const fields = new DataView(new ArrayBuffer(26));
    [20, 0x0800, 0, time, day].forEach((x, i) => fields.setUint16(i * 2, x, true));
    fields.setUint32(10, crc32(data), true);
    fields.setUint32(14, data.length, true);
    fields.setUint32(18, data.length, true);
    fields.setUint16(22, name.length, true);
    const head = new Uint8Array(30 + name.length);
    head.set([0x50, 0x4b, 3, 4]);
    head.set(new Uint8Array(fields.buffer), 4);
    head.set(name, 30);
    const entry = new Uint8Array(46 + name.length);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(new Uint8Array(fields.buffer), 6);
    new DataView(entry.buffer).setUint32(42, at, true);
    entry.set(name, 46);
    parts.push(head, data as Uint8Array<ArrayBuffer>);
    directory.push(entry);
    at += head.length + data.length;
    listed += entry.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, listed, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...directory, end], { type: "application/octet-stream" });
}

/**
 * The home as a file. `picture` gets a floor plan picture's bytes, or null when Home Assistant no longer has it;
 * one that is gone or can't be read is left out (`left` counts them), its floor without a picture.
 */
export async function makeHomeFile(plan: Plan, picture: (file: string) => Promise<Uint8Array | null>): Promise<{ blob: Blob; left: number }> {
  const copy = structuredClone(plan);
  const pictures = new Map<string, Uint8Array | null>();
  for (const f of copy.floors) {
    const name = f.background?.file;
    if (!name) continue;
    if (!pictures.has(name)) {
      const bytes = PICTURE_NAME.test(name) ? await picture(name) : null;
      pictures.set(name, (bytes && onlyPicture(bytes)?.data) ?? null);
    }
    if (!pictures.get(name)) f.background = null;
  }
  const files: [string, Uint8Array][] = [["plan.json", new TextEncoder().encode(JSON.stringify({ format: FORMAT, version: VERSION, virtuhome: MADE_BY, plan: copy }))]];
  for (const [name, data] of pictures) if (data) files.push([`pictures/${name}`, data]);
  const blob = zip(files);
  if (blob.size > MAX_FILE_BYTES) throw new Error(t("editor.homeFile.tooLargeToMake", { size: megabytes(blob.size) }));
  return { blob, left: [...pictures.values()].filter((x) => !x).length };
}

// ------------------------------------------------------------------ reading

export interface HomeFile {
  plan: Plan;
  /** The pictures that came along, by the names the plan has for them. */
  pictures: Map<string, Picture>;
  /** Pictures the plan names that the file can't bring: the plan files from before home files had none. */
  missing: string[];
}

/** A home file read and checked. Throws an error whose message says what is wrong with it. */
export async function readHomeFile(file: Blob): Promise<HomeFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error(t("editor.homeFile.tooLarge", { size: megabytes(file.size) }));
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isZip(bytes)) return readPlanFile(bytes);
  let entries: ZipEntry[];
  try {
    entries = zipEntries(bytes);
  } catch {
    throw damaged();
  }
  if (entries.length > MAX_ENTRIES || new Set(entries.map((e) => e.name)).size !== entries.length) throw damaged();
  // what may still be unpacked, whatever sizes the file claims
  let room = MAX_FILE_BYTES;
  const take = async (name: string, max: number): Promise<Uint8Array> => {
    const e = entries.find((x) => x.name === name);
    if (!e) throw damaged();
    const data = await unpackEntry(bytes, e, Math.min(max, room)).catch((err: Error) => {
      // a file packed again by another program, in a browser too old to unpack it
      throw err.message === t("editor.import.thisBrowserCantUnpack") ? err : damaged();
    });
    if (!data) throw new Error(t("editor.homeFile.unpacksTooLarge"));
    if (data.length !== e.size || crc32(data) !== e.crc) throw damaged();
    room -= data.length;
    return data;
  };
  if (!entries.some((e) => e.name === "plan.json")) throw notOne();
  const head = parse(await take("plan.json", 2 * MAX_PLAN_BYTES));
  if (!isObject(head)) throw damaged();
  if (head.format !== FORMAT) throw notOne();
  if (!(Number.isInteger(head.version) && (head.version as number) > 0)) throw damaged();
  if ((head.version as number) > VERSION) throw newer(head.virtuhome);
  const plan = checkedPlan(head.plan, head.virtuhome);
  const pictures = new Map<string, Picture>();
  for (const name of pictureNames(plan)) {
    const pic = onlyPicture(await take(`pictures/${name}`, MAX_IMAGE_BYTES));
    // its size is known before anything draws it: a small file can hold a picture of gigabytes
    if (!pic || Math.max(pic.width, pic.height) > MAX_SIDE) throw new Error(t("editor.homeFile.badPicture"));
    pictures.set(name, pic);
  }
  return { plan, pictures, missing: [] };
}

/** A plan file from before home files: the plan alone, as JSON. */
function readPlanFile(bytes: Uint8Array): HomeFile {
  const data = bytes.length <= 2 * MAX_PLAN_BYTES ? parse(bytes) : null;
  if (!isObject(data) || typeof data.version !== "number" || !Array.isArray(data.floors)) throw notOne();
  const plan = checkedPlan(data, null);
  return { plan, pictures: new Map(), missing: pictureNames(plan) };
}

const pictureNames = (plan: Plan): string[] => [...new Set(plan.floors.flatMap((f) => (f.background ? [f.background.file] : [])))];

const notOne = () => new Error(t("editor.homeFile.notOne"));
const damaged = () => new Error(t("editor.homeFile.damaged"));
const newer = (made: unknown) => new Error(t("editor.homeFile.newer", { version: typeof made === "string" && /^[\w.+-]{1,20}$/.test(made) ? made : "?" }));

function parse(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** Whether a version ("0.24.0") is after this one. */
function after(made: unknown): boolean {
  const [a, b] = [String(made), MADE_BY].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** The plan in a file, checked and built once: what can't be drawn here never reaches the view or Home Assistant. */
function checkedPlan(raw: unknown, made: unknown): Plan {
  if (isObject(raw) && typeof raw.version === "number" && raw.version > 1) throw newer(made);
  let where = isObject(raw) ? faultIn(raw) : "plan";
  if (!where) {
    try {
      const plan = normalizePlan(raw);
      let parts = 0, corners = 0;
      for (const x of plan.floors.flatMap((f) => f.furniture)) if (parts <= MAX_PARTS) parts += furnitureType(x.type).build(x.w, x.d, x.h, x).length ** 2;
      for (let i = 0; i < plan.floors.length && parts <= MAX_PARTS && corners <= MAX_CORNERS; i++) {
        const { opaque, glass, roof, roofGlass } = buildFloor(plan, i, DAY, { low: true });
        for (const g of [opaque, glass, roof, roofGlass]) corners += g.pos.length / 3;
      }
      if (parts <= MAX_PARTS && corners <= MAX_CORNERS && new TextEncoder().encode(JSON.stringify(plan)).length <= MAX_PLAN_BYTES) return plan;
      where = "";
    } catch (err) {
      console.warn("VirtuHome: the plan in the file can't be built", err);
      where = "plan";
    }
  }
  if (!where) throw new Error(t("editor.homeFile.unpacksTooLarge"));
  // what is new to this version may be right in the one that made it
  throw after(made) ? newer(made) : new Error(t("editor.homeFile.badPlan", { where }));
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const words = (s: string) => new Set(s.split(" "));
const NUMBERS = words("x z y w d h rotation height elevation width offset sill edge scale opacity fov reach pots cols rows watts tilt windows pitch eaves overhang thickness spacing at angle board_width level north wall_exterior wall_interior solar_peak leaves");
/** How large those may be: a piece of furniture is as long as a street at most, a string has so many panels. The rest: MAX_NUMBER. */
const MOST: Record<string, number> = { w: 200, d: 200, h: 200, height: 200, width: 200, thickness: 200, elevation: 500, cols: 50, rows: 20 };
const MAX_NUMBER = 100_000;
const TEXTS = words("name type kind style shape theme file");
const COLOUR = /(^|_)color$|^(trim|joint)$/;
/** The lists of a floor, with the most each may hold (schema.py's limits, and the same for what it doesn't check). */
const LISTS: [string, number][] = [["rooms", 200], ["outdoor", 200], ["openings", 2000], ["furniture", 2000], ["devices", 2000], ["walls", 2000], ["fences", 200], ["roofs", 50]];
/** The lists inside those. */
const INNER = ["items", "gates", "steps"];
/**
 * What all floors may have together, far over any home: past it a tablet would never finish drawing. Garden
 * and roofs in m², rooms in m² times their corners, fences in m, solar panels and things by number.
 */
const MOST_ALL = { rooms: 400_000, outdoor: 200_000, roofs: 20_000, fences: 5_000, panels: 5_000, things: 5_000 };
/** The furniture's parts, squared for each piece, as every part is held against the others (the demo house has some 5,000). */
const MAX_PARTS = 5_000_000;
/** The corners once built (the demo house has some 30,000). */
const MAX_CORNERS = 1_500_000;

/**
 * Where a plan from a file isn't what the rest of the code takes for granted ("floors[0].fences[1].points"), or
 * null. The integration checks rooms, doors, furniture, devices and roofs again; the garden, fences and settings
 * only here. A colour that isn't one is dropped: colours go into styles.
 */
export function faultIn(plan: Json): string | null {
  let fault: string | null = null;
  const bad = (at: string) => {
    fault ??= at;
  };
  const deep = (v: unknown, at: string, depth: number): void => {
    if (depth > 30 || (typeof v === "number" && !isFinite(v))) return bad(at);
    if (Array.isArray(v)) v.forEach((x) => deep(x, at, depth + 1));
    else if (isObject(v)) for (const k in v) deep(v[k], depth < 3 ? `${at}.${k}` : at, depth + 1);
  };
  deep(plan, "plan", 0);
  if (fault) return fault;
  const fields = (o: unknown, at: string, picture = false): o is Json => {
    if (!isObject(o)) {
      bad(at);
      return false;
    }
    for (const [k, v] of Object.entries(o)) {
      if (v === null || v === undefined) continue;
      if (NUMBERS.has(k) && !(typeof v === "number" && Math.abs(v) <= ((!picture && MOST[k]) || MAX_NUMBER))) bad(`${at}.${k}`);
      if (TEXTS.has(k) && typeof v !== "string") bad(`${at}.${k}`);
      if (COLOUR.test(k) && !/^#[0-9a-f]{6}$/i.test(String(v))) delete o[k];
    }
    return true;
  };
  const total = { rooms: 0, outdoor: 0, roofs: 0, fences: 0, panels: 0, things: 0 };
  const add = (what: keyof typeof total, n: number, at: string) => {
    if ((total[what] += n) > MOST_ALL[what]) bad(at);
  };
  const size = (x: Json, key: string) => (typeof x[key] === "number" ? Math.abs(x[key]) : 0);
  const point = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Math.abs(n) <= 2000);
  const list = (o: Json, key: string, max: number, at: string, each: (x: Json, at: string) => void) => {
    const l = o[key] ?? [];
    if (!Array.isArray(l) || l.length > max) return bad(`${at}.${key}`);
    add("things", l.length, `${at}.${key}`);
    l.forEach((x, i) => fields(x, `${at}.${key}[${i}]`) && each(x, `${at}.${key}[${i}]`));
  };
  fields(plan, "plan");
  if (!Array.isArray(plan.floors)) return "floors";
  list(plan, "floors", 20, "plan", (f, at) => {
    if (typeof f.id !== "string" || !/^[\w\-.]{1,64}$/.test(f.id)) bad(`${at}.id`);
    if (typeof f.name !== "string") bad(`${at}.name`);
    const b = f.background;
    // a name of ours, and nothing that could be a path or an address
    if (b !== undefined && b !== null && fields(b, `${at}.background`, true) && !PICTURE_NAME.test(String(b.file))) bad(`${at}.background.file`);
    for (const [key, max] of LISTS) list(f, key, max, at, (x, on) => {
      if (typeof x.id !== "string") bad(`${on}.id`);
      const space = key === "rooms" || key === "outdoor";
      if (space && typeof x.name !== "string") bad(`${on}.name`);
      if (space || key === "fences") {
        const pts = x.points;
        if (!Array.isArray(pts) || pts.length < (space ? 3 : 2) || pts.length > 200 || !pts.every(point)) return bad(`${on}.points`);
        const [xs, zs] = [0, 1].map((i) => pts.map((p) => p[i] as number));
        if (space) add(key, (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) * (key === "rooms" ? pts.length : 1), `${on}.points`);
        else for (let i = 1; i < pts.length; i++) add("fences", Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]), `${on}.points`);
      }
      if (key === "walls" && !(point(x.a) && point(x.b))) bad(on);
      if (key === "furniture" && ["w", "d", "h"].some((k) => size(x, k) > 50)) bad(on);
      if (key === "roofs") add(key, size(x, "w") * size(x, "d"), on);
      for (const inner of INNER) list(x, inner, 200, on, (it, i) => add("panels", size(it, "cols") * size(it, "rows"), i));
    });
  });
  const settings = plan.settings ?? {};
  if (!fields(settings, "settings")) return fault;
  for (const key of ["energy", "sky", "presence", "decorations", "setup"]) {
    const part = settings[key];
    if (part === undefined || part === null || !fields(part, `settings.${key}`)) continue;
    // sensors by name; people have a list of their own
    for (const [k, v] of Object.entries(part)) if (isObject(v) && !(key === "presence" && k === "people")) bad(`settings.${key}.${k}`);
  }
  if (!Array.isArray(settings.chips ?? [])) bad("settings.chips");
  return fault;
}
