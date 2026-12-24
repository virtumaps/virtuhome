export const EDITOR_CSS = /* css */ `
.ed {
  position: absolute; top: 0; right: 0; bottom: 0; width: min(380px, 100%); z-index: 5; display: flex; flex-direction: column;
  background: var(--vh-glass); color: var(--vh-text); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-shadow: -6px 0 24px rgba(0,0,0,0.25); font-size: 13px;
}
.ed-head { display: flex; align-items: center; gap: 6px; padding: 10px 10px 6px 14px; }
.ed-head b { font-size: 15px; margin-right: auto; }
.ed-modes { display: flex; gap: 2px; margin: 0 10px 8px; padding: 3px; border-radius: 12px; background: var(--vh-chip); }
.ed-mode { flex: 1; border: 0; border-radius: 9px; padding: 6px; background: none; color: var(--vh-dim); font: inherit; font-weight: 600; cursor: pointer; }
.ed-mode.on { background: var(--vh-glass); color: var(--vh-text); box-shadow: 0 1px 4px rgba(0,0,0,0.15); }
.vh-root.plan2d .vh-tools, .vh-root.plan2d .vh-bar, .vh-root.plan2d .vh-overlay, .vh-root.plan2d .vh-menu { display: none; }
.ed-tabs { display: flex; gap: 4px; padding: 0 10px 8px; border-bottom: 1px solid var(--vh-line); }
.ed-tab { flex: 1; border: 0; border-radius: 10px; padding: 7px 4px; background: transparent; color: var(--vh-dim); font: inherit; cursor: pointer; }
.ed-tab.on { background: var(--vh-chip-on); color: var(--vh-text); font-weight: 600; }
.ed-body { flex: 1; overflow: auto; padding: 4px 14px 14px; overscroll-behavior: contain; }
.ed-body h4 { margin: 14px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vh-dim); }
.ed-foot { padding: 8px 14px; border-top: 1px solid var(--vh-line); color: var(--vh-dim); min-height: 18px; }
.ed-hint { color: var(--vh-dim); margin: 2px 0 8px; line-height: 1.4; }
.ed-row { display: flex; gap: 6px; align-items: center; margin: 5px 0; flex-wrap: wrap; }
.ed-row label { color: var(--vh-dim); min-width: 52px; }
.ed-check { display: flex; gap: 6px; align-items: center; margin: 4px 0 6px; cursor: pointer; }
.ed-card { background: var(--vh-chip); border-radius: 12px; padding: 8px 10px; margin: 6px 0; }
.ed-card.on { box-shadow: inset 0 0 0 1.5px var(--vh-accent); }
.ed-item { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px; background: var(--vh-chip); margin: 4px 0; cursor: pointer; }
.ed-item span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ed-item small { color: var(--vh-dim); }
.ed-in {
  flex: 1; min-width: 0; font: inherit; color: var(--vh-text); background: var(--vh-chip); border: 1px solid var(--vh-line);
  border-radius: 8px; padding: 6px 8px;
}
.ed-in.num { flex: 0 0 64px; }
.ed-in.num.ft { flex-basis: 80px; }
.ed-in option { color: #111; }
.ed-grow { flex: 1; display: flex; min-width: 0; }
.ed-btn {
  border: 0; border-radius: 10px; padding: 8px 12px; font: inherit; cursor: pointer; background: var(--vh-accent); color: var(--vh-on-accent); font-weight: 600;
}
a.ed-btn { display: inline-block; text-decoration: none; }
.ed-btn.ghost { background: var(--vh-chip); color: var(--vh-text); font-weight: 500; }
.ed-btn.danger { background: #c9302c; color: #fff; }
.ed-btn.small { padding: 5px 9px; font-size: 12px; }
.ed-ib { width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; background: var(--vh-chip); color: var(--vh-text); cursor: pointer; padding: 0; }
.ed-ib.small { width: 28px; height: 28px; }
.ed-ib svg, .ed-save svg { width: 18px; height: 18px; fill: currentColor; }
.ed-save { display: inline-flex; gap: 6px; align-items: center; border: 0; border-radius: 17px; padding: 7px 12px; background: var(--vh-accent); color: var(--vh-on-accent); font: inherit; font-weight: 600; cursor: pointer; }
.ed-save:disabled { background: rgba(127,127,127,0.32); color: rgba(255,255,255,0.7); cursor: default; }
.ed-hb {
  display: inline-flex; align-items: center; gap: 4px; border: 0; border-radius: 17px; padding: 6px 10px 6px 8px;
  background: var(--vh-chip); color: var(--vh-text); font: inherit; font-size: 12px; cursor: pointer;
}
.ed-hb svg { width: 17px; height: 17px; fill: currentColor; }
.ed-hb:disabled { opacity: 0.38; cursor: default; }
.ed-ib.on { color: var(--vh-accent); box-shadow: inset 0 0 0 1.5px var(--vh-accent); }
.ed-sub { margin: 10px 0 4px; font-size: 12px; color: var(--vh-dim); }
.ed-col { flex: 1; display: flex; flex-direction: column; gap: 4px; align-items: flex-start; min-width: 0; }
.ed-compass { width: 84px; height: 84px; flex: none; touch-action: none; cursor: grab; }
.ed-compass svg { width: 100%; height: 100%; display: block; }
.ed-compass circle { fill: var(--vh-chip); stroke: var(--vh-line); stroke-width: 1.5; }
.ed-compass line { stroke: var(--vh-dim); stroke-width: 1.2; }
.ed-compass text { fill: var(--vh-text); font: 600 11px system-ui, sans-serif; text-anchor: middle; }
.ed-compass text.n { fill: #e5484d; font-size: 13px; }
.ed-compass .up { fill: var(--vh-accent); }
.ed-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 4px 0; }
.ed-chips.scroll { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.ed-chip {
  display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 14px; padding: 5px 10px; white-space: nowrap;
  background: var(--vh-chip); color: var(--vh-text); font: inherit; font-size: 12px; cursor: pointer;
}
.ed-chip i { width: 12px; height: 12px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.2); }
.ed-chip.on { background: var(--vh-chip-on); box-shadow: inset 0 0 0 1.5px var(--vh-accent); font-weight: 600; }
/* finishes as tiles: what each looks like, its name under it */
.ed-chips.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)); gap: 6px; }
.ed-chips.tiles .ed-chip { flex-direction: column; gap: 5px; padding: 5px 4px 6px; border-radius: 12px; white-space: normal; text-align: center; font-size: 11px; line-height: 1.2; }
.ed-chips.tiles .ed-chip i { width: 100%; height: auto; aspect-ratio: 1; border-radius: 8px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.15); }
.ed-chips.tiles .ed-chip.on i { box-shadow: 0 0 0 2px var(--vh-accent); }
.ed-swatches { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
.ed-sw {
  width: 26px; height: 26px; border-radius: 50%; border: 0; padding: 0; cursor: pointer; position: relative;
  background: var(--c, #fff); box-shadow: inset 0 0 0 1px rgba(0,0,0,0.18);
}
.ed-sw.on { box-shadow: 0 0 0 2px var(--vh-glass), 0 0 0 4px var(--vh-accent); }
.ed-sw.none { background: linear-gradient(135deg, transparent 45%, #d9534f 45%, #d9534f 55%, transparent 55%), var(--vh-chip); }
.ed-sw.custom { background: var(--c, conic-gradient(red, yellow, lime, cyan, blue, magenta, red)); overflow: hidden; }
.ed-sw.custom input { opacity: 0; width: 100%; height: 100%; cursor: pointer; }
.ed-search { display: flex; align-items: center; gap: 6px; margin: 4px 0 6px; }
.ed-search span svg { width: 18px; height: 18px; fill: var(--vh-dim); display: block; }
.ed-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; margin-top: 6px; max-height: 280px; overflow: auto; }
.ed-pick {
  display: grid; grid-template-columns: 18px 1fr; grid-template-rows: auto auto; column-gap: 6px; text-align: left; border: 0;
  border-radius: 10px; padding: 6px 8px; background: var(--vh-chip); color: var(--vh-text); font: inherit; cursor: pointer;
}
.ed-pick span { grid-row: span 2; align-self: center; }
.ed-pick span svg { width: 16px; height: 16px; fill: var(--vh-accent); display: block; }
.ed-pick b { font-size: 12px; font-weight: 600; }
.ed-pick small { font-size: 11px; color: var(--vh-dim); }
.ed-pick:hover { box-shadow: inset 0 0 0 1.5px var(--vh-accent); }
.ed-report { margin: 4px 0 10px; padding: 10px 12px; border-radius: 12px; background: var(--vh-chip); color: var(--vh-text); line-height: 1.45; }
.ed-report:empty { display: none; }
/* the Home tab's parts fold under their headings */
.ed-sec { border-top: 1px solid var(--vh-line); }
.ed-body .ed-sec > h4 { margin: 0; }
.ed-sec-h {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 2px; border: 0; background: none; cursor: pointer;
  font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; text-align: left;
}
.ed-sec-h:hover, .ed-sec.open > h4 .ed-sec-h { color: var(--vh-text); }
.ed-sec-h:focus-visible { outline: 2px solid var(--vh-accent); outline-offset: -2px; border-radius: 8px; }
.ed-sec-i svg { display: block; width: 18px; height: 18px; fill: currentColor; transition: transform 0.15s; }
.ed-sec.open .ed-sec-i svg { transform: rotate(180deg); }
.ed-sec-b { padding-bottom: 12px; }
.ed-sec-b > h4:first-child, .ed-sec-b > :first-child > h4:first-child { margin-top: 2px; }
.ed-result span svg { width: 18px; height: 18px; display: block; fill: var(--vh-dim); }
.ed-result.ok span svg { fill: #2bb673; }
.ed-result.problem span svg { fill: #e5484d; }
.ed-result.problem { box-shadow: inset 0 0 0 1.5px rgba(229,72,77,0.5); }
.ed-result .ed-card { background: var(--vh-glass); }
.ed-result.ok { padding: 5px 10px; }
.ed-result.ok small { color: var(--vh-dim); flex-basis: 100%; padding-left: 24px; }
.ed-id { display: block; color: var(--vh-dim); font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }
.ed-setup { margin: 2px 0 4px; }
.ed-step { display: flex; gap: 8px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid var(--vh-chip); }
.ed-step:last-child { border-bottom: 0; }
.ed-step > div { flex: 1; min-width: 0; }
.ed-step b { font-weight: 600; }
.ed-step.done b { color: var(--vh-dim); font-weight: 500; }
.ed-step .ed-hint { margin: 2px 0 4px; }
.ed-step .ed-row { margin: 2px 0; }
.ed-tick { flex: none; width: 22px; height: 22px; padding: 0; display: grid; place-items: center; fill: var(--vh-dim); }
.ed-tick svg { width: 20px; height: 20px; }
.ed-tick.on { fill: var(--vh-accent); }
button.ed-tick { border: 0; background: none; cursor: pointer; border-radius: 50%; }
.ed-flash { animation: ed-flash 1.6s ease-out 1; border-radius: 10px; }
@keyframes ed-flash { 0%, 40% { box-shadow: 0 0 0 2px var(--vh-accent); } 100% { box-shadow: 0 0 0 2px transparent; } }
@media (prefers-reduced-motion: reduce) { .ed-flash { animation: none; box-shadow: 0 0 0 2px var(--vh-accent); } }
.ed-houses { margin: 6px 0; padding: 0 10px 10px; border-radius: 14px; background: var(--vh-chip); }
.ed-houses-head { display: flex; align-items: center; justify-content: space-between; }
.ed-houses-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.ed-house {
  display: flex; flex-direction: column; gap: 2px; text-align: left; border: 0; border-radius: 10px; padding: 6px 8px 8px;
  background: var(--vh-glass); color: var(--vh-text); font: inherit; cursor: pointer;
}
.ed-house span svg { width: 100%; height: 54px; display: block; margin-bottom: 4px; }
.ed-house span.flip svg { transform: scaleX(-1); }
.ed-house polygon { fill: var(--vh-chip-on); stroke: var(--vh-dim); stroke-width: 0.12; stroke-linejoin: round; }
.ed-house b { font-size: 12px; font-weight: 600; }
.ed-house small { font-size: 11px; color: var(--vh-dim); line-height: 1.3; }
.ed-house:hover, .ed-house.on { box-shadow: inset 0 0 0 1.5px var(--vh-accent); }
.ed-houses-num { display: inline-flex; align-items: center; gap: 6px; margin-right: 8px; }
.ed-list { margin-top: 4px; }
.ed-confirm {
  position: absolute; left: 12px; right: 12px; bottom: 54px; padding: 12px 14px; border-radius: 14px; z-index: 6;
  box-shadow: 0 6px 24px rgba(0,0,0,0.35);
}
.ed-confirm p { margin: 0 0 8px; }
/* the glass four times over: nothing under a question or the wait shows through its words */
.ed-confirm, .ed-busy > div { --g: linear-gradient(var(--vh-glass), var(--vh-glass)); background: var(--g), var(--g), var(--g), var(--vh-glass); }
.ed-busy { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(8, 12, 20, 0.45); }
.ed-busy > div { padding: 16px 20px; border-radius: 16px; text-align: center; color: var(--vh-text); box-shadow: 0 6px 24px rgba(0,0,0,0.35); font: 14px/1.4 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
.ed-busy p { margin: 0 0 10px; }
@media (max-width: 600px) {
  .ed { top: auto; height: 62%; width: 100%; border-radius: 18px 18px 0 0; }
}
`;
