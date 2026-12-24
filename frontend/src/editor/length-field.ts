// The box every length in the editor is typed in. It shows the length in the home's units and takes
// any of them ("11' 4\"", "3.45 m", "136 in"); the arrow keys step it as a number box's do. The stored
// metres only change when something was typed or stepped: a box opened and left, or one that shows
// its length rounded, never writes back what it shows.
import { parseLength, type Lengths, type MetricUnit } from "./units";
import { t } from "../i18n/editor";

/** No length on a plan is longer (the integration refuses it too). */
const MAX = 200;

export interface LengthOptions {
  /** The length in metres; null or undefined when it isn't set. */
  value: number | null | undefined;
  /**
   * The new length (null: the box was emptied, only with `optional`). Gives false when it can't be
   * that, or the length it became instead when the box isn't drawn again after it.
   */
  set(m: number | null): unknown;
  /** Says that what was typed isn't a length. */
  say(text: string): void;
  /** How far an arrow key steps it in metric (m); in imperial by half inches or inches. */
  step: number;
  /** The unit in metric (its label names it); metres unless given. */
  unit?: MetricUnit;
  /** Always this many decimals in metric. */
  digits?: number;
  /** Where the arrow keys stop; below 0 when it can be negative. */
  min?: number;
  max?: number;
  /** It can be empty, for the usual length: a word for that, or the length itself (m). */
  optional?: boolean;
  usual?: string | number;
  title?: string;
  /** Its name for screen readers, when no label stands before it. */
  name?: string;
}

/** A length as it is read out: `11' 4½"` as "11 feet 4.5 inches". */
export function spoken(m: number): string {
  const halves = Math.round(Math.abs(m) / 0.0127), feet = Math.floor(halves / 24), inches = (halves % 24) / 2;
  const parts = [...(feet ? [t("editor.units.feet", { n: feet })] : []), ...(inches || !feet ? [t("editor.units.inches", { n: inches })] : [])];
  return `${m < 0 && halves ? "-" : ""}${parts.join(" ")}`;
}

export function lengthField(L: Lengths, o: LengthOptions): HTMLInputElement {
  const input = document.createElement("input");
  const imperial = L.units === "imperial";
  const { min = 0, max = MAX } = o;
  let value = o.value ?? null;
  let shown = "";
  const show = () => {
    input.value = shown = value === null ? "" : L.box(value, o.unit, o.digits);
    if (value === null) return;
    input.setAttribute("aria-valuenow", String(value));
    input.setAttribute("aria-valuetext", imperial ? spoken(value) : shown);
  };
  const set = (m: number | null) => {
    const was = value;
    // shown first: the drawer drawn again takes this box out, and leaving it must not count as a change
    value = m;
    show();
    const kept = o.set(m);
    if (kept === false || typeof kept === "number") {
      value = kept === false ? was : kept;
      show();
    }
    return kept !== false;
  };
  input.className = `ed-in num${imperial ? " ft" : ""}`;
  input.type = "text";
  // digits are enough for metres (but for a minus sign, which that keyboard lacks on an iPhone); feet and inches need ' and "
  if (!imperial && min >= 0) input.inputMode = "decimal";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("autocorrect", "off");
  // a number box to screen readers too: a length the arrow keys change
  input.setAttribute("role", "spinbutton");
  if (o.usual !== undefined) input.placeholder = typeof o.usual === "number" ? L.box(o.usual, o.unit) : o.usual;
  if (o.title) input.title = o.title;
  if (o.name) input.setAttribute("aria-label", o.name);
  show();

  input.addEventListener("input", () => input.removeAttribute("aria-invalid"));
  input.addEventListener("change", () => {
    const text = input.value.trim();
    if (text === shown) return show();
    const m = text ? parseLength(text, L.unit(o.unit)) : null;
    const fits = text ? m !== null && Math.abs(m) <= MAX && (m >= 0 || min < 0) : o.optional;
    if (fits && set(m)) return;
    show();
    // emptied: the old length is simply back
    if (!text) return;
    input.setAttribute("aria-invalid", "true");
    o.say(t("editor.units.notALength", { text, examples: L.examples }));
  });
  input.addEventListener("keydown", (e) => {
    const dir = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    // from what is typed so far, else from the length, else from the usual one
    const text = input.value.trim();
    const typed = text === shown ? null : parseLength(text, L.unit(o.unit));
    const from = typed ?? value ?? (typeof o.usual === "number" ? o.usual : 0);
    const next = Math.max(min, Math.min(max, L.stepped(from, o.step, dir)));
    if (next !== value) set(next);
  });
  return input;
}
