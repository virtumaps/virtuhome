// Download the home and Open a home file, on the Home tab. Fetched when one of them is used.
import type { Hass } from "../live/hass";
import { entityRegistry, followRenames, missingLinks, recordLinks } from "../model/links";
import type { Plan } from "../model/plan";
import { isNewHome } from "../ui/setup";
import { t } from "../i18n/editor";
import { discardImages, imageUrl, prepareImage, uploadImage } from "./background";
import { makeHomeFile, megabytes, readHomeFile, type HomeFile } from "./home-file";

/** What they need of the editor. */
export interface HomeHost {
  readonly hass: Hass;
  /** The plan being edited. */
  readonly plan: Plan;
  /** It has changes that aren't saved. */
  readonly unsaved: boolean;
  /** A home is saved, which the next save keeps as a restore point. */
  readonly keeps: boolean;
  /** The online demo: the home opens in the editor only. */
  readonly demo: boolean;
  /** A line at the foot of the drawer; without a text, what stands there otherwise. */
  say(text?: string): void;
  ask(text: string, action: string): Promise<boolean>;
  /** How far it is (0 to 1), over the whole view so that nothing else is changed; null: done. */
  busy(done: number | null): void;
  /** It was cancelled, or the editor closed. */
  readonly stopped: boolean;
  /** Draws a plan without putting it on the plan (throws when it can't be drawn). */
  draw(plan: Plan): void;
  /** Saves a plan, over what someone else saved meanwhile with `over`; the one before becomes a restore point. */
  save(plan: Plan, over: boolean): Promise<void>;
  /** The plan being edited is this one now, saved already but in the demo; `lines` say what came in. */
  take(plan: Plan, lines: string[]): void;
}

const messageOf = (err: unknown): string => String((err as { message?: string } | null)?.message ?? err);
/** The integration refuses a plan made from an older one than it has. */
export const isConflict = (err: unknown): boolean => (err as { code?: unknown } | null)?.code === "conflict" || /changed meanwhile|conflict/i.test(messageOf(err));

/** "2 floors, 11 rooms and 1 floor plan picture". */
function contents(plan: Plan, pictures: number): string {
  const floors = t("editor.import.floors", { n: plan.floors.length });
  const rooms = t("editor.import.rooms", { n: plan.floors.reduce((n, f) => n + f.rooms.length, 0) });
  return [floors, rooms, ...(pictures ? [t("editor.homeFile.pictures", { n: pictures })] : [])].join(", ");
}

// ------------------------------------------------------------------ download

/** A stored picture's bytes; null when Home Assistant doesn't have it. */
async function storedPicture(hass: Hass, file: string): Promise<Uint8Array | null> {
  const res = await fetch(await imageUrl(hass, file));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(t("editor.picture.thePictureCantBe"));
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Hands a file to the browser as Home Assistant's own pages do (its energy data, say): a link to a blob, which
 * the Companion apps save too. The Android app reads the blob after the click, so it stays for a while.
 */
function handOver(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.target = "_blank";
  a.style.display = "none";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

export async function downloadHome(host: HomeHost, give = handOver): Promise<void> {
  host.say(t("editor.homeFile.making"));
  try {
    const { blob, left } = await makeHomeFile(host.plan, (file) => storedPicture(host.hass, file));
    const day = new Date();
    const date = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    give(blob, `home-${date}.virtuhome`);
    host.say([t("editor.homeFile.made", { size: megabytes(blob.size) }), left ? t("editor.homeFile.picturesGone", { n: left }) : ""].filter(Boolean).join(" "));
  } catch (err) {
    host.say(t("editor.homeFile.notMade", { msg: messageOf(err) }));
  }
}

// ------------------------------------------------------------------ open

const STOPPED = new Error("stopped");

/**
 * Opens a home file in place of the plan: read and checked first, then asked about, then its pictures are
 * stored and the plan saved in one go. Until that save, nothing but uploads has changed, and those are taken
 * back when anything goes wrong.
 */
export async function openHome(file: Blob, host: HomeHost): Promise<void> {
  const { hass } = host;
  let home: HomeFile;
  let left = 0;
  host.say(t("editor.homeFile.reading"));
  try {
    home = await readHomeFile(file);
    // the same look at each picture as when one is chosen: the browser has to be able to open it
    for (const p of home.pictures.values()) await prepareImage(new Blob([p.data as Uint8Array<ArrayBuffer>], { type: p.type }));
    // a plan file without its pictures: those this Home Assistant still has stay under their floors
    for (const name of home.missing) {
      if (await storedPicture(hass, name).catch(() => null)) continue;
      left++;
      for (const f of home.plan.floors) if (f.background?.file === name) f.background = null;
    }
  } catch (err) {
    return host.say(t("editor.homeFile.notOpened", { msg: messageOf(err) }));
  }
  const registry = await entityRegistry(hass);
  if (registry) followRenames(home.plan, hass, registry);
  const what = contents(home.plan, home.pictures.size);
  const { keeps } = host;
  host.say();
  const question = t(
    keeps ? (host.unsaved ? "editor.homeFile.openUnsaved" : "editor.homeFile.openOver") :
    isNewHome(host.plan) ? "editor.homeFile.open" : "editor.homeFile.openUndo", { what });
  if (!(await host.ask(question, t("editor.homeFile.yes")))) return;

  for (let over = false; ; over = true) {
    try {
      host.busy(0);
      // drawn once before anything is stored: a plan the view can't show would leave every screen without the house
      host.draw(home.plan);
      const plan = await store(home, host, over, registry);
      host.busy(null);
      const gone = missingLinks(plan, hass).length;
      return host.take(plan, [
        t("editor.homeFile.opened", { what }),
        ...(keeps ? [t("editor.homeFile.before")] : []),
        ...(gone ? [t("editor.homeFile.relink", { n: gone })] : []),
        ...(left ? [t("editor.homeFile.picturesGone", { n: left })] : []),
      ]);
    } catch (err) {
      host.busy(null);
      host.draw(host.plan);
      if (err === STOPPED) return host.say(t("editor.homeFile.stopped"));
      if (over || !isConflict(err)) return host.say(t("editor.homeFile.notOpened", { msg: messageOf(err) }));
      if (!(await host.ask(t("editor.homeFile.meanwhile"), t("editor.homeFile.yes")))) return;
    }
  }
}

/** Stores the pictures and saves the plan with the names they got; takes the pictures back when it can't. */
async function store(home: HomeFile, host: HomeHost, over: boolean, registry: Awaited<ReturnType<typeof entityRegistry>>): Promise<Plan> {
  const { hass } = host;
  const plan = structuredClone(home.plan);
  const names = new Map<string, string>();
  const total = [...home.pictures.values()].reduce((n, p) => n + p.data.length, 0);
  let sent = 0;
  const go = (done: number) => {
    if (host.stopped) throw STOPPED;
    host.busy(total ? done / total : 1);
  };
  try {
    for (const f of plan.floors) {
      const pic = f.background && home.pictures.get(f.background.file);
      if (!f.background || !pic) continue;
      // one picture can lie under several floors
      let name = names.get(f.background.file);
      if (!name) {
        go(sent);
        name = await uploadImage(hass, f.id, new Blob([pic.data as Uint8Array<ArrayBuffer>], { type: pic.type }), (done) => go(sent + done * pic.data.length));
        names.set(f.background.file, name);
        sent += pic.data.length;
      }
      f.background.file = name;
    }
    go(total);
    if (!host.demo) {
      recordLinks(plan, hass, registry);
      await host.save(plan, over);
    }
    return plan;
  } catch (err) {
    if (names.size) await discardImages(hass, [...names.values()]);
    throw err;
  }
}
