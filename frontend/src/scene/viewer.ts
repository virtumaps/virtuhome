// The 3D view. Draws only when something changed (zero GPU work while idle), merges each floor
// into a couple of meshes, and lights them on the CPU.
import {
  Box3, Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, Raycaster, Scene, ShapeUtils, Vector2, Vector3, WebGLRenderer,
  CircleGeometry, BufferGeometry, BufferAttribute, DoubleSide, LineSegments, LineBasicMaterial, AdditiveBlending, NormalBlending,
  type Material,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { showsValue, spaces, type Device, type Floor, type Furniture, type Opening, type Plan, type Vec2 } from "../model/plan";
import { pointInPolygon } from "../model/geom";
import { levelAt, overlaps } from "../model/levels";
import { addFanBlades, buildCeilings, buildFloor, buildRoofs, clipToRect, groundAt, hasMoving, lin, outdoorAt, pieceBottom, SLAB, splitKey, stairwells, type DeviceTarget, type FanInfo, type FloorBuild, type GlowSlot, type ItemRef, type LampInfo } from "./build";
import { APPLIANCE_TYPES, FAN_TYPES, UNIT_TYPES, WATER_TYPES } from "./devices";
import { FURNITURE } from "./furniture-lib";
import { faceInfos, type RoofFaceInfo } from "./roof-info";
import { fromRoofFrame, planeHeight } from "./roofs";
import { Geo, type V3 } from "./geo";
import { relight, relightRealistic, roomGlow, roomLights, type LampState, type LightingState } from "./lighting";
import { buildOpeningMoving, joineryLook, restOpen, windowFollowsSensor, type OpeningInfo } from "./joinery";
import { headingDir, type CameraRig } from "./cameras";
import type { WallSegment } from "../model/walls";
import { Halos, ICONS, Markers, type HaloSpec, type MarkerSpec } from "./markers";
import { CANDLE, COLOURS, WARM } from "./decor";
import { onKiosk } from "../ui/news";
import { floorUniforms, getCut, glassMaterial, opaqueMaterial, setCut, setTint, WALL_TRIM, type FloorUniforms } from "./materials";
import { DAY, NIGHT, paletteFor, type Palette } from "./palette";
import { afterglow, duskColours } from "./dusk";
import type { RealisticLook } from "./realistic";
import type { Lease } from "./shared-renderer";
import type { RoomCamera } from "./room-camera";
import type { Moving } from "./covers";
import type { HassEntity } from "../live/hass";
import type { Tier, TierSetting } from "./tier";
import { quietSky, type Sky } from "../live/sky";
import { initials, type LockBadge, type NowPlaying, type Person, type Reading, type RoomPart } from "../live/live";

export { detectLowEnd } from "./tier";
export type WallMode = "smart" | "low" | "full";
export type Quality = TierSetting;
/** The realistic look's module, loaded on demand. */
export type RealisticModule = typeof import("./realistic");

export interface MarkerLook {
  icon: number;
  color: number;
  pulse: number;
  /** Shown in the whole-house view too (motion, alerts, open doors, a triggered alarm). */
  attention?: boolean;
  /** Can't wait (a leak, smoke, an alarm going off): shown even over the house shut under its roofs. */
  urgent?: boolean;
}

export interface LiveSource {
  lamp(lamp: LampInfo): LampState | null;
  /** A lamp shade's or screen's own colour while on, else null (drawn unlit-lit as usual). */
  glowColor(g: GlowSlot): V3 | null;
  /** How a device's marker looks now; null hides it (e.g. lights, drawn as lamps instead). */
  marker(d: Device): MarkerLook | null;
  /** Doors and windows: 0 closed .. 1 open, null without a sensor. */
  contact(entity: string | null | undefined): number | null;
  /** An entity's state: blinds, gates and awnings move with it (scene/covers.ts). */
  stateOf?(entity: string): HassEntity | undefined;
  tint(floor: Floor, room: { id: string }): [number, number, number, number] | null;
  /** Short text under the room name, e.g. "20.5° → 21° · 48 %", in pieces (a piece with an entity opens it). */
  roomLine(floor: Floor, room: { id: string }): RoomPart[];
  /** A camera's state: its view turns red while it is live or sees motion, grey while offline. */
  cameraState?(d: Device): "idle" | "active" | "offline";
  /** A robot vacuum or mower lined up with the plan: where it is now, and the way it went this run. */
  robotAt?(d: Device): [number, number] | null;
  robotTrail?(d: Device): readonly [number, number][];
  /** Who is in a room now: their faces go on its label (in the house view, over the room). */
  roomPeople?(floor: Floor, room: { id: string }): Person[];
  /** A device shown by its value: what its label says. */
  reading?(d: Device): Reading | null;
  /** A tag an extension puts over a piece of furniture (lit: in the accent of something to do). */
  itemTag?(item: Furniture): { text: string; lit: boolean } | null;
  /** A piece of furniture with a value over it (a hot water cylinder's temperature): what its label says. */
  pieceReading?(f: Furniture): Reading | null;
  /** A door's smart lock, for its badge on the door. */
  lockBadge?(o: Opening): LockBadge | null;
  /** What a TV or speaker plays now, for its label. */
  nowPlaying?(entity: string | null, tv: boolean): NowPlaying | null;
  /** How fast a ceiling fan's or an outdoor unit's blades turn (turns a second; 0 while it is off). */
  fanTurns?(f: Furniture): number;
  /** A 3D printer's print: how far it is (0..1) and whether it is done; null while it prints nothing. */
  printing?(f: Furniture): { at: number; done: boolean } | null;
}

export interface Hit {
  kind: "marker" | "lamp" | "entity" | "furniture" | "room" | "empty";
  floor: number;
  room: number;
  entity: string | null;
  /** A device with several entities (a switch's gangs): all of them, the first being `entity`. */
  entities?: string[];
  /** Where the finger was, in the view's pixels. */
  at?: [number, number];
  /** A tap asks before switching it (a gate, an awning). */
  ask?: boolean;
  device?: Device;
  /** The plan item under the finger (furniture, or the device behind a marker or lamp). */
  item?: ItemRef;
  /** World height of what was hit (dragging keeps it under the finger). */
  y?: number;
  /** The slope under something on a roof: dragging follows it (else a level plane at y). */
  plane?: { normal: V3; point: V3 };
}

export type DragPhase = "start" | "move" | "end";

/** What a room card's view brings (ui/room-card.ts, loaded with the first one): the renderer it shares and its camera. */
export interface RoomParts {
  lease: typeof import("./shared-renderer").lease;
  RoomCamera: typeof import("./room-camera").RoomCamera;
}

interface FloorView {
  fb: FloorBuild;
  /** What the floor was built from: an unchanged floor is not rebuilt. */
  key: string;
  group: Group;
  opaque: Mesh;
  glass: Mesh;
  /** Moving parts: door leaves, sashes that follow a sensor, blinds; and their glass. */
  dyn: Mesh;
  dynGeo: Geo;
  dynGlass: Mesh;
  dynGlassGeo: Geo;
  u: FloorUniforms;
  offset: number;
  /**
   * Realistic look, shadows only: the storey's ceiling (the sun lights its rooms through their
   * windows, not over cut walls), and the storey as a shell for when it is hidden above the one shown
   * (its shadow still falls on the garden).
   */
  shade: Mesh | null;
  ghost: Mesh | null;
  /** The storey's roofs and their glass (null without roofs), and what they were built from. */
  roof: Mesh | null;
  roofGlass: Mesh | null;
  roofKey: string;
  /** Ceilings over its rooms, while a lens is looked out of, and what they were built from. */
  ceiling: Mesh | null;
  ceilingGeo: Geo | null;
  /** An extension's colours over the roofs (the solar map), or null. */
  paint: Mesh | null;
  /** Target and current cut per wall slot. */
  cutTarget: Float32Array;
  /** How far each door and window is open (0..1) and where it is going. */
  doorPos: Float32Array;
  doorTarget: Float32Array;
  winPos: Float32Array;
  winTarget: Float32Array;
  /** Blinds, gates and awnings, once scene/covers.ts is loaded. */
  moving: Moving | null;
  /** Each ceiling fan's blades: their angle, and where they are in the moving parts' mesh (at rest). */
  fanAngle: Float32Array;
  fanDraw: FanDraw[];
  roomGlow: number[];
  labels: HTMLElement[];
}

/** A fan's blades in the mesh of moving parts: their vertices, and those at rest (positions and normals). */
interface FanDraw {
  range: [number, number];
  pos: Float32Array;
  nrm: Float32Array;
}

/** Writes a fan's blades turned by `angle` about its axis into positions and normals (Rodrigues' rotation). */
function turnFan(pos: Float32Array | number[], nrm: Float32Array | number[] | null, d: FanDraw, fan: FanInfo, angle: number): void {
  const [cx, cy, cz] = fan.at, [kx, ky, kz] = fan.axis;
  const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
  for (let v = 0, o = d.range[0] * 3; v < d.pos.length; v += 3, o += 3) {
    let x = d.pos[v] - cx, y = d.pos[v + 1] - cy, z = d.pos[v + 2] - cz;
    let along = (kx * x + ky * y + kz * z) * k;
    pos[o] = cx + x * c + (ky * z - kz * y) * s + kx * along;
    pos[o + 1] = cy + y * c + (kz * x - kx * z) * s + ky * along;
    pos[o + 2] = cz + z * c + (kx * y - ky * x) * s + kz * along;
    if (!nrm) continue;
    x = d.nrm[v];
    y = d.nrm[v + 1];
    z = d.nrm[v + 2];
    along = (kx * x + ky * y + kz * z) * k;
    nrm[o] = x * c + (ky * z - kz * y) * s + kx * along;
    nrm[o + 1] = y * c + (kz * x - kx * z) * s + ky * along;
    nrm[o + 2] = z * c + (kx * y - ky * x) * s + kz * along;
  }
}

/** A storey without what only its labels and readings show: changing those builds nothing. */
function unlabelled<F extends Pick<Floor, "rooms" | "devices" | "outdoor">>(f: F): F {
  return {
    ...f,
    rooms: f.rooms.map(({ label: _label, ...r }) => r),
    outdoor: f.outdoor?.map(({ label: _label, ...o }) => o),
    devices: f.devices.map(({ show: _show, ...d }) => d),
  };
}

/** Doors start where they rest without a sensor (hinged ones ajar). */
const doorRest = (fb: FloorBuild) => Float32Array.from(fb.doors, (d) => restOpen(d.opening));
const EXPLODE_GAP = 2.2;
/** The view's own angle from top to bottom, degrees (a camera looked through has another). */
const FOV = 38;

export class Viewer {
  renderer: WebGLRenderer;
  /** What shows on the page: the renderer's canvas, or a room card's own. */
  private canvas!: HTMLCanvasElement;
  /** A room card: its share of the renderer, and its camera. */
  private lease: Lease | null = null;
  private room: RoomCamera | null = null;
  private roomParts: RoomParts | null;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 400);
  readonly controls: OrbitControls;
  tier: Tier;
  plan: Plan | null = null;
  pal: Palette;
  mode: "house" | "floor" = "house";
  activeFloor = 0;
  selectedRoom = -1;
  walls: WallMode = "smart";
  explode = true;
  /** Roofs shown over the house (the view's roof button). */
  roofOn = true;
  /** An extension's say over the roofs (the solar map shows them), else null. */
  private roofForced: boolean | null = null;
  /** The editor has a roof or something on one selected: roofs show. */
  private roofEditing = false;
  cutHeight = 1.15;
  /** Called after each drawn frame (overlays follow the camera). */
  onFrame: (() => void) | null = null;
  onHit: ((hit: Hit, gesture: "tap" | "long" | "double") => void) | null = null;
  private _editMode = false;
  /** Edit mode: things can be dragged, and readings show as pins to drag; plan coordinates of the finger while dragging. */
  get editMode(): boolean {
    return this._editMode;
  }
  set editMode(on: boolean) {
    if (this._editMode === on) return;
    this._editMode = on;
    this.refreshMarkers();
    this.refreshLabels();
  }
  onDrag: ((hit: Hit, x: number, z: number, phase: DragPhase) => void) | null = null;
  /** Edit mode: whether pressing on this thing grabs it; otherwise the press turns the view. */
  canDrag: ((hit: Hit) => boolean) | null = null;
  /** Extra markers drawn on top (the editor's selection). */
  overlayMarkers: MarkerSpec[] = [];
  /** Called once when moving the view stays slow (under ~22 frames per second). */
  onSlow: (() => void) | null = null;
  /** Called when the graphics level changes (whoever asked for it). */
  onTier: ((tier: Tier) => void) | null = null;
  /**
   * Called when drawing goes wrong; `fatal` when the house can't be drawn any more (frames failed
   * again and again, or the graphics could not be got back), and the viewer has stopped.
   */
  onError: ((err: unknown, fatal: boolean, where: string) => void) | null = null;

  private floors: FloorView[] = [];
  /** The door or window whose wall stays up (the editor's selection). */
  private raised: { floor: number; opening: string } | null = null;
  private markers: Markers;
  private halos: Halos;
  private ground: Mesh;
  /** What the cameras see: a glow on the floor and a faint beam from the lens, and their outlines. */
  private cones: Mesh;
  private coneLines: LineSegments;
  /** A camera being dragged in the editor: its view follows the model. */
  private liftedCamera: { id: string; dx: number; dz: number } | null = null;
  private live: LiveSource | null = null;
  private raf = 0;
  private dirty = true;
  private visible = true;
  private lastFrame = 0;
  private flight: { from: [Vector3, Vector3]; to: [Vector3, Vector3]; fov: [number, number]; t: number; dur: number } | null = null;
  /** Looking out of a camera's lens (standAt): the view it goes back to. */
  private stood: { mode: "house" | "floor"; room: number; pos: Vector3; target: Vector3; polar: number; indoors: boolean } | null = null;
  /** Something else moved the view away from the lens it stood at. */
  onLeft: (() => void) | null = null;
  private resizeObs: ResizeObserver;
  private interObs: IntersectionObserver;
  /** Takes the renderer's canvas listeners off. */
  private unlisten = () => {};
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  /** A share of the usual resolution to draw at (?bench's pass at half resolution), else 1. */
  private renderScale = 1;
  private disposed = false;
  private stats = { frames: 0, last: 0, fps: 0, ms: 0 };
  /** Frames drawn since the viewer was made, when the first one with a house was, and the last one's work (measuring, ?bench). */
  readonly drawn = { frames: 0, first: 0, ms: 0, calls: 0, triangles: 0 };
  private lastPulseCheck = 0;
  private look: RealisticLook | null = null;
  private realistic: RealisticModule | null;
  private basicGround = new MeshBasicMaterial({ color: 0xffffff });
  /** The storeys hidden above the one shown, as shadow casters (realistic look). */
  private ghosts = new Group();
  /** Something moved in the scene (not just the camera): shadows need redrawing. */
  private sceneChanged = true;
  private sky: Sky | null = null;
  /** The look follows the sky's time of day. */
  private followSun = false;
  /** How much the lamps glow like at night, 0..1 (the realistic look fades it in at dusk). */
  private glowDark = 1;
  private lampsOn = false;
  /** The last picture, fading out over a new look. */
  private fade: HTMLCanvasElement | null = null;
  /** The weather wants frames (rain, snow, wind, lightning): when the next one is due. */
  private fxTimer = 0;
  /** The next frame of pulsing markers: one at a time, however many other frames come between. */
  private pulseTimer = 0;
  private lampHalos: HaloSpec[] = [];
  /** Fairy lights twinkle: a calm 15 frames a second, as markers pulse. */
  private twinkling = false;
  private slowWatch = { frames: 0, time: 0, fired: false };
  /** Frames that failed in a row, and whether drawing stopped for good. */
  private fails = 0;
  private halted = false;
  /** While the graphics context is lost: the timer for a new canvas, if the browser doesn't give it back. */
  private lostTimer = 0;
  private renewals = 0;
  /** Measured once per label element (reading sizes every frame would force layouts). */
  private labelSize = new WeakMap<HTMLElement, number[]>();
  /** Whether each label shows, and since when (ms). */
  private labelShown = new WeakMap<HTMLElement, { on: boolean; at: number }>();

  constructor(private container: HTMLElement, private overlay: HTMLElement, opts: { tier: Tier; realistic?: RealisticModule | null; theme?: "day" | "night"; room?: RoomParts | null }) {
    this.tier = opts.tier;
    this.roomParts = opts.room ?? null;
    this.realistic = opts.realistic ?? null;
    this.pal = paletteFor(opts.theme ?? "night");
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.low ? 1 : 2);
    this.renderer = this.createRenderer();

    // off its target from the start: a camera on it (no home yet, nothing framed) looks straight
    // down, where the controls never settle and ask for a frame every frame
    this.camera.position.set(0, 10, 14);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.2;
    this.controls.rotateSpeed = 1.0;
    this.controls.zoomSpeed = 1.2;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 120;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener("change", () => this.invalidate());
    if (this.roomParts) this.room = new this.roomParts.RoomCamera(this.camera, this.controls);

    this.markers = new Markers(this.pixelRatio);
    this.halos = new Halos();
    this.ground = new Mesh(new CircleGeometry(1, 64), this.basicGround);
    this.ground.rotation.x = -Math.PI / 2;
    this.cones = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }));
    this.cones.renderOrder = 3;
    this.coneLines = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    this.coneLines.renderOrder = 3;
    this.scene.add(this.ground, this.cones, this.coneLines, this.halos.mesh, this.markers.mesh, this.ghosts);
    this.setupLook();
    this.applyPalette();

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.interObs = new IntersectionObserver((entries) => {
      this.visible = entries.some((e) => e.isIntersecting);
      if (this.visible) this.invalidate();
    });
    this.interObs.observe(container);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.bindPointer();
    this.resize();
  }

  /** Fire-class tablets: the cheapest way of drawing everything. */
  get low(): boolean {
    return this.tier === "low";
  }

  get realisticLook(): boolean {
    return this.look !== null;
  }

  private createRenderer(): WebGLRenderer {
    const make = () => new WebGLRenderer({
      // Ultra antialiases in its own multisampled buffer
      antialias: this.tier === "medium" || this.tier === "high",
      powerPreference: this.low ? "low-power" : this.tier === "medium" ? "default" : "high-performance",
      alpha: false,
      stencil: false,
    });
    this.lease = this.roomParts?.lease(this.tier, make, () => this.invalidate()) ?? null;
    const r = this.lease?.renderer ?? make();
    if (!this.lease) r.setPixelRatio(this.pixelRatio);
    const canvas = (this.canvas = this.lease?.canvas ?? r.domElement);
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    const lost = (e: Event) => {
      e.preventDefault();
      if (r !== this.renderer || this.disposed || this.halted) return;
      this.onError?.(new Error("The browser dropped the WebGL context"), false, "graphics");
      // the browser usually gives it back (restored, below); if it doesn't, a new canvas gets a new one
      window.clearTimeout(this.lostTimer);
      this.lostTimer = window.setTimeout(() => this.recover(true), 3000);
    };
    const restored = () => r === this.renderer && this.recover(false);
    r.domElement.addEventListener("webglcontextlost", lost);
    r.domElement.addEventListener("webglcontextrestored", restored);
    this.unlisten = () => {
      r.domElement.removeEventListener("webglcontextlost", lost);
      r.domElement.removeEventListener("webglcontextrestored", restored);
    };
    this.container.appendChild(canvas);
    return r;
  }

  /**
   * A renderer let go, with its WebGL context now rather than when collected: a page may hold only so
   * many. Its listeners go first: one that asks for the context back makes the browser keep it, and
   * through them the whole view.
   */
  private dropRenderer(r: WebGLRenderer): void {
    this.unlisten();
    this.canvas.remove();
    // a room card only gives its share back: the last one lets the renderer go
    if (this.lease) return this.lease.release();
    r.dispose();
    r.forceContextLoss();
  }

  /** Draws the scene as it is now. */
  private draw(): void {
    this.lease?.begin(!this.look);
    if (this.look) this.look.render();
    else this.renderer.render(this.scene, this.camera);
    this.lease?.end();
  }

  private setupLook(): void {
    const wantsLook = (this.tier === "high" || this.tier === "ultra") && this.realistic;
    this.look = wantsLook ? new this.realistic!.RealisticLook(this.renderer, this.scene, this.camera, this.tier === "ultra", !!this.room) : null;
    if (this.look) {
      this.ground.material = this.look.groundMaterial;
      this.look.attachGround(this.ground);
      if (this.sky) this.look.setSky(this.sky, this.plan?.settings.north ?? 0);
    } else {
      this.ground.material = this.basicGround;
      this.ground.receiveShadow = false;
    }
  }

  /** Switches to another tier: a new renderer (antialiasing is fixed per renderer), same view. */
  setTier(tier: Tier, realistic?: RealisticModule | null): void {
    if (realistic) this.realistic = realistic;
    const wantsLook = (tier === "high" || tier === "ultra") && !!this.realistic;
    const sameRenderer = tier === this.tier;
    if (sameRenderer && wantsLook === !!this.look) return;
    this.remake(tier, !sameRenderer);
  }

  /** Everything made again from the plan: the look, the floors, and a new renderer (a new canvas) when asked. */
  private remake(tier: Tier, newRenderer: boolean): void {
    for (const f of this.floors) this.disposeFloor(f);
    this.floors = [];
    this.look?.dispose();
    this.look = null;
    this.tier = tier;
    this.slowWatch = { frames: 0, time: 0, fired: false };
    if (newRenderer) {
      this.controls.disconnect();
      this.dropRenderer(this.renderer);
      this.renderer = this.createRenderer();
      this.controls.connect(this.canvas);
    }
    this.setupLook();
    this.applyPalette();
    this.width = this.height = 0;
    this.resize();
    if (this.plan) this.setPlan(this.plan, true);
    this.onTier?.(tier);
  }

  /** Draws at this share of the usual resolution, stretched to fill the view (measuring what pixels cost); 1 is as usual. */
  setRenderScale(k: number): void {
    this.renderScale = k;
    this.width = this.height = 0;
    this.resize();
    // markers are sized in the canvas's pixels
    this.refreshMarkers();
  }

  /**
   * After the context was lost: the house is made again, on the same canvas when the browser gave the
   * context back, else on a new one (a few times at most).
   */
  private recover(newCanvas: boolean): void {
    window.clearTimeout(this.lostTimer);
    this.lostTimer = 0;
    if (this.disposed || this.halted) return;
    try {
      if (newCanvas && ++this.renewals > 3) throw new Error("The WebGL context was lost again and again");
      this.remake(this.tier, newCanvas);
    } catch (err) {
      this.halt();
      this.onError?.(err, true, "graphics");
    }
  }

  /** Stops drawing for good (the view shows why instead). */
  halt(): void {
    this.halted = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.clearTimeout(this.lostTimer);
  }

  /** Where the sun is (degrees), for the realistic look's daylight and shadows (the sky's weather stays). */
  setSun(azimuth: number | null, elevation: number | null): void {
    this.setSky({ ...(this.sky ?? quietSky()), sun: azimuth === null || elevation === null ? null : { azimuth, elevation } });
  }

  /** The sky over the house: the sun's and the moon's light and the weather (the realistic look); the sky's colour (the model look). */
  setSky(sky: Sky): void {
    this.sky = sky;
    if (this.look) {
      this.look.setSky(sky, this.plan?.settings.north ?? 0);
      this.followGlow();
    } else this.applyPalette();
    this.invalidate();
  }

  get currentSky(): Sky | null {
    return this.sky;
  }

  // ------------------------------------------------------------------ plan and looks

  /**
   * Shows a plan. Floors whose plan did not change are kept as they are, and a changed floor is
   * rebuilt into its old meshes and materials, so editing one piece costs one floor's build and
   * no shader or texture work.
   */
  setPlan(plan: Plan, keepView = false, reuse = true): void {
    this.dropLifted();
    // a plan that keeps the view (a car that drove off) changes in front of the lens
    if (!keepView) this.standBack(false);
    const turned = (this.plan?.settings.north ?? 0) !== plan.settings.north;
    this.plan = plan;
    // turning the plan to north moves the sun, nothing else
    if (turned && this.look && this.sky) this.look.setSky(this.sky, plan.settings.north);
    if (!reuse) {
      for (const f of this.floors) this.disposeFloor(f);
      this.floors = [];
    }
    while (this.floors.length > plan.floors.length) this.disposeFloor(this.floors.pop()!);
    plan.floors.forEach((floor, i) => {
      const f = this.floors[i];
      if (!f) this.floors.push(this.makeFloor(i));
      else if (f.key !== this.floorKey(i)) this.rebuildFloor(f, i);
      else {
        // same content, maybe a new object (undo): later edits and live state read this one
        f.fb.floor = floor;
        if (f.roofKey !== this.roofKey(i)) this.rebuildRoofs(f, i);
      }
    });
    this.activeFloor = Math.min(this.activeFloor, Math.max(0, this.floors.length - 1));
    this.loadCovers(plan);
    this.layoutFloors();
    this.refreshAll();
    if (!keepView || this.room) this.frame(false);
    this.invalidate();
  }

  /**
   * Day or night; with `follow` the look goes with the sky's time of day. The realistic look then
   * lights dusk and dawn on its own and a new palette only relights; the model look bakes its
   * colours into the house, so a new palette rebuilds it. Either way the picture crossfades.
   */
  setTheme(name: "day" | "night", follow = false): void {
    const changed = this.pal.name !== name;
    if (!changed && this.followSun === follow) return;
    if (changed) this.crossfade();
    this.followSun = follow;
    this.pal = paletteFor(name);
    this.applyPalette();
    if (!changed) return;
    if (this.plan && !this.look) this.setPlan(this.plan, true, false);
    else this.refreshAll();
  }

  /** The realistic look's lamp glows fade in with the dark (relit in quarter steps, only while lamps are on). */
  private followGlow(): void {
    const g = this.look ? Math.round(this.look.darkness * 4) / 4 : this.pal.name === "night" ? 1 : 0;
    if (g === this.glowDark) return;
    this.glowDark = g;
    if (this.lampsOn) this.refreshLighting();
  }

  /**
   * Fades from the picture shown now to the next one (a new look), in under a second: one copy of the
   * canvas, then nothing but the browser's own opacity transition.
   */
  private crossfade(): void {
    const src = this.canvas;
    if (!this.plan || !this.visible || document.hidden || this.disposed || !src.width || !src.height || reducedMotion()) return;
    // the canvas can only be copied right after a frame is drawn: draw one now
    this.fitNearPlane();
    this.draw();
    const c = document.createElement("canvas");
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(src, 0, 0);
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity 0.8s ease-in-out";
    this.fade?.remove();
    this.fade = c;
    src.after(c);
    requestAnimationFrame(() => requestAnimationFrame(() => (c.style.opacity = "0")));
    window.setTimeout(() => {
      c.remove();
      if (this.fade === c) this.fade = null;
    }, 1000);
  }

  /** Blinds, gates and awnings are drawn by a module of their own, loaded the first time a plan has any. */
  private covers: typeof import("./covers") | null = null;
  private coversAsked = false;

  private loadCovers(plan: Plan): void {
    if (this.coversAsked || !hasMoving(plan)) return;
    this.coversAsked = true;
    import("./covers").then((m) => {
      this.covers = m;
      for (const f of this.floors) f.moving = new m.Moving(f.fb, null);
      this.refreshOpenings();
    }).catch((err: unknown) => {
      this.coversAsked = false;
      this.onError?.(err, false, "covers");
    });
  }

  setLive(live: LiveSource): void {
    this.live = live;
    this.refreshAll();
  }

  private applyPalette(): void {
    this.basicGround.color.setHex(this.pal.ground);
    if (this.look) {
      this.look.setNight(this.pal.name === "night", this.followSun);
      this.followGlow();
    } else {
      // the model look shows dusk and the weather in its sky only: rose and blue around sunset, greyer
      // under cloud, darker in a storm, white ground under snow
      const sky = this.sky;
      const bg = new Color(this.pal.background);
      const el = sky?.sun?.elevation;
      if (this.followSun && typeof el === "number" && afterglow(el) > 0) bg.lerp(new Color(duskColours(el).sky[1]), 0.5 * afterglow(el));
      this.glowDark = this.pal.name === "night" ? 1 : 0;
      if (sky && sky.source !== "none") {
        const night = this.pal.name === "night";
        bg.lerp(new Color(night ? 0x1a1f29 : 0xd3d8dd), sky.cloud * 0.7);
        bg.lerp(new Color(night ? 0x0b0e14 : 0x9aa1a8), Math.max(sky.rain * 0.45, sky.storm ? 0.5 : 0));
        if (sky.snowCover > 0) this.basicGround.color.lerp(new Color(night ? 0x5f6878 : 0xf3f5f8), sky.snowCover * 0.85);
      }
      this.scene.background = bg;
      this.scene.fog = null;
    }
  }

  /** Everything a floor's build depends on. */
  private floorKey(i: number): string {
    const plan = this.plan!;
    // stairs on the storey below cut the stairwell in this one's floor; north and the weather only move
    // the light, and the floor plan image is only in the 2D editor
    const { north: _north, sky: _sky, ...settings } = plan.settings;
    const { background: _background, roofs: _roofs, ...floor } = plan.floors[i];
    // the realistic look builds in day colours and lights the time of day
    // in a split-level house its outside walls meet the storeys beside it
    return JSON.stringify([settings, unlabelled(floor), stairwells(plan, i), splitKey(plan, i), i === 0, i < plan.floors.length - 1, this.look ? "" : this.pal.name, !!this.look, this.low]);
  }

  /** Everything a storey's roofs depend on: they are rebuilt on their own (dragging a panel along one is cheap). */
  private roofKey(i: number): string {
    const plan = this.plan!;
    const f = plan.floors[i];
    const s = plan.settings;
    return JSON.stringify([f.roofs ?? [], f.elevation, f.height, f.exterior_finish, f.exterior_color, unlabelled(f).rooms,
      s.exterior_finish, s.exterior_color, s.wall_exterior, plan.floors.slice(i + 1).map((x) => unlabelled(x).rooms), this.look ? "" : this.pal.name, !!this.look, this.low]);
  }

  private buildFloor(i: number): FloorBuild {
    // the realistic look lights true colours; the model look bakes the palette's mood into them
    return buildFloor(this.plan!, i, this.look ? DAY : this.pal, { low: this.low });
  }

  private makeFloor(i: number): FloorView {
    const key = this.floorKey(i);
    const fb = this.buildFloor(i);
    const u = floorUniforms();
    u.uCutColor.value.setHex(this.look ? 0x2c2f34 : this.pal.wallCut);
    u.uCutY.value = fb.floor.elevation + this.cutHeight;
    u.uFloorY.value = fb.floor.elevation + fb.lowest;
    u.uIndoor.value = fb.floor.rooms.length;
    const dynGeo = new Geo();
    const dynGlassGeo = new Geo();
    let opaque: Mesh, glass: Mesh, dyn: Mesh, dynGlass: Mesh;
    if (this.look) {
      opaque = new Mesh(this.look.geometry(fb.opaque), this.look.materials(fb.opaque, u));
      glass = new Mesh(this.look.geometry(fb.glass), this.look.glassMaterial(fb.glass, u));
      dyn = new Mesh(new BufferGeometry(), [] as Material[]);
      dynGlass = new Mesh(new BufferGeometry(), [] as Material[]);
      this.look.attach(opaque, u, true);
      this.look.attach(dyn, u, true);
    } else {
      opaque = new Mesh(fb.opaque.toBufferGeometry(), opaqueMaterial(u));
      glass = new Mesh(fb.glass.toBufferGeometry(), glassMaterial(u));
      dyn = new Mesh(new BufferGeometry(), opaqueMaterial(u));
      dynGlass = new Mesh(new BufferGeometry(), glassMaterial(u));
    }
    glass.renderOrder = 2;
    dynGlass.renderOrder = 2;
    const group = new Group();
    group.add(opaque, dyn, glass, dynGlass);
    this.scene.add(group);
    const slots = 128;
    const [shade, ghost] = this.makeShadowShells(fb, group);
    const [roof, roofGlass] = this.makeRoofMeshes(fb, group, u);
    return {
      fb, key, group, opaque, glass, dyn, dynGeo, dynGlass, dynGlassGeo, u, offset: 0, shade, ghost, roof, roofGlass, roofKey: this.roofKey(i), ceiling: null, ceilingGeo: null, paint: null,
      cutTarget: new Float32Array(slots),
      doorPos: doorRest(fb),
      doorTarget: doorRest(fb),
      winPos: new Float32Array(fb.windows.length),
      winTarget: new Float32Array(fb.windows.length),
      moving: this.covers ? new this.covers.Moving(fb, null) : null,
      fanAngle: new Float32Array(fb.fans.length),
      fanDraw: [],
      roomGlow: [],
      labels: [],
    };
  }

  /** Builds floor i again into f's meshes, keeping its materials, uniforms and door positions. */
  private rebuildFloor(f: FloorView, i: number): void {
    const fb = this.buildFloor(i);
    f.u.uCutColor.value.setHex(this.look ? 0x2c2f34 : this.pal.wallCut);
    const swap = (mesh: Mesh, g: BufferGeometry) => {
      mesh.geometry.dispose();
      mesh.geometry = g;
    };
    if (this.look) {
      swap(f.opaque, this.look.geometry(fb.opaque));
      f.opaque.material = this.look.materials(fb.opaque, f.u);
      swap(f.glass, this.look.geometry(fb.glass));
      f.glass.material = this.look.glassMaterial(fb.glass, f.u);
    } else {
      swap(f.opaque, fb.opaque.toBufferGeometry());
      swap(f.glass, fb.glass.toBufferGeometry());
    }
    // doors and blinds keep where they are when the same ones are still there
    const sameDoors = fb.doors.length === f.fb.doors.length;
    const sameWindows = fb.windows.length === f.fb.windows.length;
    f.fb = fb;
    f.key = this.floorKey(i);
    this.disposeRoofMeshes(f);
    [f.roof, f.roofGlass] = this.makeRoofMeshes(fb, f.group, f.u);
    f.roofKey = this.roofKey(i);
    this.paintFloor(f);
    f.u.uCutY.value = fb.floor.elevation + this.cutHeight;
    f.u.uFloorY.value = fb.floor.elevation + fb.lowest;
    f.u.uIndoor.value = fb.floor.rooms.length;
    this.disposeShells(f);
    [f.shade, f.ghost] = this.makeShadowShells(fb, f.group);
    if (!sameDoors) {
      f.doorPos = doorRest(fb);
      f.doorTarget = doorRest(fb);
    }
    if (!sameWindows) {
      f.winPos = new Float32Array(fb.windows.length);
      f.winTarget = new Float32Array(fb.windows.length);
    }
    f.moving = this.covers ? new this.covers.Moving(fb, f.moving) : null;
    if (fb.fans.length !== f.fanAngle.length) f.fanAngle = new Float32Array(fb.fans.length);
    this.rebuildDynamic(f);
  }

  /** A storey's roof meshes: in its group, moving with it; null without roofs. */
  private makeRoofMeshes(fb: FloorBuild, group: Group, u: FloorUniforms): [Mesh | null, Mesh | null] {
    if (!fb.roof.vertexCount && !fb.roofGlass.vertexCount) return [null, null];
    let roof: Mesh, glass: Mesh;
    if (this.look) {
      roof = new Mesh(this.look.geometry(fb.roof), this.look.materials(fb.roof, u));
      glass = new Mesh(this.look.geometry(fb.roofGlass), this.look.glassMaterial(fb.roofGlass, u));
      this.look.attach(roof, u, true);
    } else {
      roof = new Mesh(fb.roof.toBufferGeometry(), opaqueMaterial(u));
      glass = new Mesh(fb.roofGlass.toBufferGeometry(), glassMaterial(u));
    }
    glass.renderOrder = 2;
    group.add(roof, glass);
    return [roof, glass];
  }

  private roofPaint: { fn: (face: RoofFaceInfo, p: V3) => V3 | null; spacing: number } | null = null;

  /**
   * Colours the roofs' faces (an extension's map: how sunny each part is). `fn` gives a point's
   * colour (linear RGB 0..1) or null to leave it bare; null takes the colours off.
   */
  setRoofPaint(fn: ((face: RoofFaceInfo, p: V3) => V3 | null) | null, spacing = 0.35): void {
    this.roofPaint = fn ? { fn, spacing: Math.max(0.15, spacing) } : null;
    for (const f of this.floors) this.paintFloor(f);
    this.updateRoofs();
  }

  private paintFloor(f: FloorView): void {
    if (f.paint) {
      f.paint.removeFromParent();
      f.paint.geometry.dispose();
      (f.paint.material as Material).dispose();
      f.paint = null;
    }
    const paint = this.roofPaint;
    if (!paint || !f.fb.roofs.length || !this.plan) return;
    const pos: number[] = [], col: number[] = [];
    const north = this.plan.settings.north ?? 0;
    for (const m of f.fb.roofs) {
      const infos = faceInfos(m, f.fb.index, north);
      m.faces.forEach((face, k) => {
        const info = infos[k];
        if (!info) return;
        const n = info.normal;
        const at = (u: number, v: number): V3 => {
          const [x, z] = fromRoofFrame(m, u, v);
          const y = m.base + planeHeight(face.plane, u, v);
          return [x + n[0] * 0.03, y + n[1] * 0.03, z + n[2] * 0.03];
        };
        const us = face.poly.map((p) => p[0]), vs = face.poly.map((p) => p[1]);
        const g = paint.spacing;
        for (let gu = Math.floor(Math.min(...us) / g) * g; gu < Math.max(...us); gu += g) {
          for (let gv = Math.floor(Math.min(...vs) / g) * g; gv < Math.max(...vs); gv += g) {
            const cell = clipToRect(face.poly, gu, gv, gu + g, gv + g);
            if (cell.length < 3) continue;
            const pts = cell.map(([u, v]) => at(u, v));
            const cs = pts.map((p) => paint.fn(info, p));
            if (cs.some((c) => !c)) continue;
            for (let i = 1; i + 1 < pts.length; i++) {
              for (const j of [0, i, i + 1]) {
                pos.push(...pts[j]);
                col.push(...cs[j]!);
              }
            }
          }
        }
      });
    }
    if (!pos.length) return;
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
    geo.computeBoundingSphere();
    const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    f.paint = new Mesh(geo, mat);
    f.paint.renderOrder = 1;
    f.group.add(f.paint);
  }

  private disposeRoofMeshes(f: FloorView): void {
    for (const m of [f.roof, f.roofGlass, f.ceiling]) if (m) this.disposePart(m);
    f.roof = f.roofGlass = f.ceiling = null;
  }

  private disposePart(m: Mesh): void {
    m.removeFromParent();
    m.geometry.dispose();
    if (this.look) this.look.detach(m);
    else (m.material as Material).dispose();
  }

  /** A lens looks into rooms that are open to the sky (from above they are seen into): they get ceilings. */
  private updateCeilings(): void {
    this.floors.forEach((f, fi) => {
      if (this.stood && !f.ceiling) {
        const geo = (f.ceilingGeo = buildCeilings(this.plan!, fi, lin((this.look ? DAY : this.pal).wallInner)));
        f.ceiling = this.look ? new Mesh(this.look.geometry(geo), this.look.materials(geo, f.u)) : new Mesh(geo.toBufferGeometry(), opaqueMaterial(f.u));
        this.look?.attach(f.ceiling, f.u, false);
        f.group.add(f.ceiling);
      }
      if (!this.stood && f.ceiling) {
        this.disposePart(f.ceiling);
        f.ceiling = f.ceilingGeo = null;
      }
    });
  }

  /** Builds a storey's roofs again, leaving the rest of it as it is. */
  private rebuildRoofs(f: FloorView, i: number): void {
    buildRoofs(this.plan!, f.fb, this.look ? DAY : this.pal, { low: this.low });
    // roof window blinds follow their windows
    if (this.covers) f.moving = new this.covers.Moving(f.fb, f.moving);
    this.disposeRoofMeshes(f);
    [f.roof, f.roofGlass] = this.makeRoofMeshes(f.fb, f.group, f.u);
    f.roofKey = this.roofKey(i);
    this.paintFloor(f);
    this.disposeShells(f);
    [f.shade, f.ghost] = this.makeShadowShells(f.fb, f.group);
    this.updateRoofs();
    this.sceneChanged = true;
    this.refreshLighting();
    if (f.moving?.roofs) this.refreshOpenings();
  }

  /**
   * Roofs show over the house when the roof button is on: over every storey in the whole-house view
   * (not with low walls), and over the storeys below the one shown, never over the one looked into.
   */
  private roofShown(fi: number): boolean {
    // from inside a room there are ceilings (updateCeilings); a roof's hidden ends would poke in below them
    if (this.stood?.indoors) return false;
    if (!this.roofWanted) return false;
    return this.mode === "house" ? this.walls !== "low" || !!this.stood : fi < this.activeFloor;
  }

  private get roofWanted(): boolean {
    return this.roofEditing || !!this.stood || (this.roofForced ?? this.roofOn);
  }

  /**
   * The whole house with its storeys pulled apart (to see into them), unless roofs are on: then the
   * storeys sit together as the house does outside.
   */
  private get apart(): boolean {
    return this.mode === "house" && this.explode && !this.closed && !this.stood;
  }

  /** The whole house shut under its roofs, its walls up: from outside, as it stands. */
  private get closed(): boolean {
    return this.mode === "house" && this.roofWanted && this.walls !== "low" && this.hasRoofs;
  }

  /**
   * Whether a point (world) of a storey is inside the shut house: in one of its rooms with a storey
   * or a roof over it. What is in there can't be seen, so it takes no taps; doors and windows do.
   */
  private shutIn(fi: number, p: V3): boolean {
    if (!this.closed) return false;
    const xz: Vec2 = [p[0], p[2]];
    const inRoom = (k: number) => this.floors[k].fb.floor.rooms.some((r) => pointInPolygon(xz, r.points));
    if (!this.floors[fi] || !inRoom(fi)) return false;
    for (let k = fi + 1; k < this.floors.length; k++) if (inRoom(k)) return true;
    // looking down onto it (a roof's faces face out): anything of a roof above it
    const roofs = this.floors.flatMap((f) => (f.roof?.visible ? [f.roof] : []));
    return new Raycaster(new Vector3(p[0], p[1] + 1000, p[2]), new Vector3(0, -1, 0), 0, 1000).intersectObjects(roofs, false).length > 0;
  }

  private updateRoofs(): void {
    this.updateCeilings();
    this.floors.forEach((f, fi) => {
      const shown = this.roofShown(fi);
      if (f.roof) f.roof.visible = shown;
      if (f.roofGlass) f.roofGlass.visible = shown;
      if (f.paint) f.paint.visible = shown;
      if (f.moving?.roofs && f.moving.roofsShown !== shown) this.rebuildDynamic(f);
    });
    if (this.floors.some((f) => f.fb.eaveLights.length)) this.setHalos();
    this.sceneChanged = true;
    this.invalidate();
  }

  /** The roof button. */
  setRoof(on: boolean): void {
    this.roofOn = on;
    this.layoutFloors();
    this.refreshMarkers();
  }

  /** An extension shows the roofs whatever the button says, or hides them (null hands them back). */
  forceRoof(on: boolean | null): void {
    if (this.roofForced === on) return;
    this.roofForced = on;
    this.layoutFloors();
    this.refreshMarkers();
  }

  /** The editor shows the roofs while one of them, or something on one, is selected. */
  editRoof(on: boolean): void {
    if (this.roofEditing === on) return;
    this.roofEditing = on;
    this.layoutFloors();
    this.refreshMarkers();
  }

  /** Whether any storey has a roof. */
  get hasRoofs(): boolean {
    return this.floors.some((f) => f.fb.roofs.length > 0);
  }

  /**
   * The realistic look's shadow-only shells of a storey: its ceiling, in its group (light gets into
   * its rooms through the windows), and the whole storey (outside walls and roof) for when it is
   * hidden above the one shown.
   */
  private makeShadowShells(fb: FloorBuild, group: Group): [Mesh | null, Mesh | null] {
    if (!this.look) return [null, null];
    const top = fb.floor.elevation + fb.floor.height - 0.02;
    const pos: number[] = [];
    for (const r of fb.floor.rooms) {
      if (r.points.length < 3) continue;
      const tris = ShapeUtils.triangulateShape(r.points.map(([x, z]) => new Vector2(x, z)), []);
      for (const t of tris) for (const k of t) pos.push(r.points[k][0], top, r.points[k][1]);
    }
    if (!pos.length) return [null, null];
    const mesh = (p: number[]) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
      g.computeVertexNormals();
      const m = new Mesh(g, this.look!.castOnly);
      m.castShadow = true;
      return m;
    };
    const shade = mesh(pos);
    group.add(shade);
    const shell = pos.slice();
    const y0 = fb.floor.elevation;
    for (const w of fb.layout.walls) {
      if (!w.exterior) continue;
      const [a, b] = [w.a, w.b];
      shell.push(a[0], y0, a[1], b[0], y0, b[1], b[0], top, b[1], a[0], y0, a[1], b[0], top, b[1], a[0], top, a[1]);
    }
    // and its roofs, whose shadow falls on the garden too
    const rp = fb.roof.pos;
    for (const k of fb.roof.idx) shell.push(rp[k * 3], rp[k * 3 + 1], rp[k * 3 + 2]);
    const ghost = mesh(shell);
    ghost.visible = false;
    this.ghosts.add(ghost);
    return [shade, ghost];
  }

  private disposeShells(f: FloorView): void {
    if (f.shade) {
      f.shade.removeFromParent();
      f.shade.geometry.dispose();
    }
    if (f.ghost) {
      f.ghost.removeFromParent();
      f.ghost.geometry.dispose();
    }
    f.shade = f.ghost = null;
  }

  // ------------------------------------------------------------------ dragging a piece

  /** A piece lifted out of its floor's meshes (the opaque one and the glass) while it is dragged. */
  private lifted: { f: FloorView; parts: LiftedPart[] } | null = null;

  /**
   * Lifts a piece (furniture, or a light's lamp) out of its floor's merged meshes into meshes of its
   * own, so dragging it moves those instead of rebuilding the floor. Its glass comes along too (a
   * greenhouse, a glass table). False when it has no geometry (a plain device).
   */
  liftItem(fi: number, ref: ItemRef): boolean {
    this.dropLifted();
    const f = this.floors[fi];
    const k = f ? f.fb.items.findIndex((it) => it.kind === ref.kind && it.id === ref.id) : -1;
    if (!f || k < 0) return false;
    const parts = [liftPart(f.opaque, f.fb.opaque.item, k), liftPart(f.glass, f.fb.glass.item, k)].filter((p): p is LiftedPart => !!p);
    if (!parts.length) return false;
    for (const p of parts) f.group.add(p.mesh);
    if (parts[0].from === f.opaque) this.look?.attach(parts[0].mesh, f.u, true);
    this.lifted = { f, parts };
    if (ref.kind === "device" && f.fb.cameras.some((c) => c.id === ref.id)) this.liftedCamera = { id: ref.id, dx: 0, dz: 0 };
    this.sceneChanged = true;
    this.invalidate();
    return true;
  }

  /** Moves the lifted piece by (dx, dz) from where it was built. */
  moveLifted(dx: number, dz: number): void {
    if (!this.lifted) return;
    for (const p of this.lifted.parts) p.mesh.position.set(dx, 0, dz);
    if (this.liftedCamera) {
      this.liftedCamera.dx = dx;
      this.liftedCamera.dz = dz;
      this.refreshCones();
    }
    this.sceneChanged = true;
    this.invalidate();
  }

  /** Puts the lifted piece back where it was (the drag changed nothing). */
  dropLifted(): void {
    const l = this.lifted;
    if (!l) return;
    this.lifted = null;
    if (this.liftedCamera) {
      this.liftedCamera = null;
      this.refreshCones();
    }
    for (const p of l.parts) {
      if (p.from.geometry === p.geometry) {
        (p.index.array as Uint16Array | Uint32Array).set(p.saved);
        p.index.needsUpdate = true;
      }
      l.f.group.remove(p.mesh);
      this.look?.detach(p.mesh);
      p.mesh.geometry.dispose();
    }
    this.sceneChanged = true;
    this.invalidate();
  }

  private disposeFloor(f: FloorView): void {
    this.scene.remove(f.group);
    this.disposeShells(f);
    this.disposeRoofMeshes(f);
    if (f.paint) {
      f.paint.geometry.dispose();
      (f.paint.material as Material).dispose();
      f.paint = null;
    }
    for (const m of [f.opaque, f.glass, f.dyn, f.dynGlass]) {
      m.geometry.dispose();
      if (this.look) this.look.detach(m);
      else (m.material as Material).dispose();
    }
    this.look?.releaseFloor(f.u);
    for (const l of f.labels) l.remove();
  }

  // ------------------------------------------------------------------ views

  /** Shows the whole house, or one floor with the floors above it hidden. */
  setMode(mode: "house" | "floor", floor = this.activeFloor, fly = true): void {
    this.leaveLens();
    this.mode = mode;
    this.activeFloor = Math.max(0, Math.min(floor, this.floors.length - 1));
    if (mode === "house") this.selectedRoom = -1;
    this.showMode();
    this.frame(fly);
  }

  /** Lays the storeys out and redraws what depends on what is shown. */
  private showMode(): void {
    this.layoutFloors();
    this.refreshLighting();
    this.refreshLabels();
    this.refreshMarkers();
    this.refreshTints();
  }

  /**
   * Looks out of a camera's lens: from `eye` to `target` (world), `fov` degrees from top to bottom.
   * The house stands whole around it, its walls up and its roofs on, without pins and view cones, and
   * the finger turns nothing. standBack() returns to the view it left; anything else that moves the
   * view (a floor, a room, a new plan) ends it too, and onLeft hears of it.
   */
  standAt(eye: V3, target: V3, fov: number, fly = true): void {
    const indoors = this.floors.some(({ fb: { floor: f } }) => eye[1] > f.elevation && eye[1] < f.elevation + f.height && f.rooms.some((r) => pointInPolygon([eye[0], eye[2]], r.points)));
    if (this.stood && this.stood.indoors !== indoors) {
      this.stood.indoors = indoors;
      this.updateRoofs();
    }
    if (!this.stood) {
      this.stood = {
        mode: this.mode, room: this.selectedRoom, pos: this.camera.position.clone(), target: this.controls.target.clone(), polar: this.controls.maxPolarAngle, indoors,
      };
      this.mode = "house";
      this.selectedRoom = -1;
      this.controls.enabled = false;
      // a lens may look up
      this.controls.maxPolarAngle = Math.PI;
      this.showMode();
    }
    this.flyTo(new Vector3(...eye), new Vector3(...target), fly, fov);
  }

  /** Back from a lens to the view it was looked through from. */
  standBack(fly = true): void {
    const s = this.stood;
    if (!s) return;
    const fov = this.camera.fov;
    this.leaveLens();
    this.mode = s.mode;
    this.selectedRoom = s.room;
    this.showMode();
    this.setFov(fov);
    this.flyTo(s.pos, s.target, fly);
  }

  /** The view is about to show something else than what a lens sees. */
  private leaveLens(): void {
    const s = this.stood;
    if (!s) return;
    this.stood = null;
    this.flight = null;
    this.controls.enabled = true;
    this.controls.maxPolarAngle = s.polar;
    this.setFov(FOV);
    this.onLeft?.();
  }

  private setFov(fov: number): void {
    if (this.camera.fov === fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  setWalls(mode: WallMode): void {
    this.walls = mode;
    // low walls take the roofs off, and the storeys apart
    this.layoutFloors();
    this.refreshMarkers();
    if (this.room) this.frame(false);
    this.invalidate();
  }

  /** Keeps the wall holding this door or window at full height, whatever the cutaway does (null: none). */
  raiseOpening(floor: number, opening: string | null): void {
    const was = this.raised;
    if (opening === null ? was === null : was?.floor === floor && was.opening === opening) return;
    this.raised = opening === null ? null : { floor, opening };
    this.updateCutTargets();
    this.invalidate();
  }

  setExplode(on: boolean): void {
    this.explode = on;
    this.layoutFloors();
    this.refreshMarkers();
    this.frame(true);
  }

  selectRoom(floor: number, room: number, fly = true): void {
    this.leaveLens();
    if (this.mode !== "floor" || this.activeFloor !== floor) {
      this.mode = "floor";
      this.activeFloor = floor;
      this.layoutFloors();
      this.refreshLighting();
      this.refreshLabels();
      this.refreshMarkers();
    }
    this.selectedRoom = room;
    this.refreshTints();
    if (fly) {
      if (room >= 0) this.frameRoom(floor, room);
      else this.frame(true);
    }
    this.invalidate();
  }

  private layoutFloors(): void {
    // pulled apart, a storey rises over each one under it; the storeys of a split-level house that
    // stand side by side rise together
    const lifts: number[] = [];
    this.floors.forEach((f, i) => {
      const above = this.mode === "floor" && i > this.activeFloor;
      f.group.visible = !above;
      let lift = 0;
      for (let j = 0; j < i; j++) {
        const g = this.floors[j].fb.floor, h = f.fb.floor;
        const over = !g.rooms.length || !h.rooms.length || overlaps(g, h);
        lift = Math.max(lift, lifts[j] + (over ? EXPLODE_GAP : 0));
      }
      lifts.push(lift);
      f.offset = this.apart ? lift : 0;
      f.group.position.y = f.offset;
      f.u.uDim.value = this.mode === "floor" && i < this.activeFloor ? 0.45 : 1;
    });
    const groundY = (this.floors[0]?.fb.floor.elevation ?? 0) - SLAB - 0.01;
    this.ground.position.y = groundY;
    const b = this.planBounds();
    // the realistic look fades the ground into the fog far away; the model look keeps a disc
    const r = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 6) * (this.look ? 9 : 2.4);
    this.ground.scale.set(r, r, 1);
    this.ground.position.x = (b.minX + b.maxX) / 2;
    this.ground.position.z = (b.minZ + b.maxZ) / 2;
    this.sinkGround(r);
    if (this.look) {
      // the shadow covers what casts it: the house as stacked now (storeys hidden above the one shown
      // still stand there for the sun), its garden, fences and garden furniture
      let top = groundY + 3;
      const box = new Box3();
      for (const f of this.floors) {
        const shown = f.group.visible;
        if (f.ghost) f.ghost.visible = !shown;
        top = Math.max(top, f.fb.floor.elevation + (shown ? f.offset : 0) + f.fb.floor.height);
        const pts = [...f.fb.floor.rooms.flatMap((r) => r.points), ...(f.fb.floor.outdoor ?? []).flatMap((o) => o.points), ...(f.fb.floor.fences ?? []).flatMap((x) => x.points)];
        for (const p of pts) box.expandByPoint(new Vector3(p[0], groundY, p[1]));
      }
      if (box.isEmpty()) box.set(new Vector3(b.minX, groundY, b.minZ), new Vector3(b.maxX, groundY, b.maxZ));
      box.expandByScalar(1);
      box.min.y = groundY;
      box.max.y = top + 0.5;
      this.look.fit(box, groundY);
      // where rain may fall: around the house, never in a room of any storey
      this.look.setWeatherArea({
        rooms: this.floors.flatMap((f) => f.fb.floor.rooms.map((r) => r.points)),
        minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, ground: groundY, top: top + 5,
      });
    }
    this.sceneChanged = true;
    this.updateCutTargets(true);
    this.updateRoofs();
  }

  /** What the ground was last cut for (rooms stepped down below it), "" when it is a whole disc. */
  private groundCut = "";

  /** The ground opens where a room of the lowest storey is stepped down below it. */
  private sinkGround(r: number): void {
    const rooms = this.floors[0]?.fb.floor.rooms.filter((x) => (x.level ?? 0) < 0.02 - SLAB) ?? [];
    const cx = this.ground.position.x, cz = this.ground.position.z;
    const key = rooms.length ? JSON.stringify([rooms.map((x) => x.points), r, cx, cz]) : "";
    if (key === this.groundCut) return;
    this.groundCut = key;
    this.ground.geometry.dispose();
    if (!rooms.length) {
      this.ground.geometry = new CircleGeometry(1, 64);
      return;
    }
    // the disc lies on its side: plan x is its x, plan z its -y
    const ring = Array.from({ length: 64 }, (_, k) => new Vector2(Math.cos((k / 64) * Math.PI * 2), Math.sin((k / 64) * Math.PI * 2)));
    const holes = rooms.map((x) => x.points.map(([px, pz]) => new Vector2((px - cx) / r, (cz - pz) / r)));
    const all = [...ring, ...holes.flat()];
    const tris = ShapeUtils.triangulateShape(ring, holes);
    const index: number[] = [];
    for (const [a, b, c] of tris) {
      const turn = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
      if (turn >= 0) index.push(a, b, c);
      else index.push(a, c, b);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(all.flatMap((v) => [v.x, v.y, 0])), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(all.flatMap(() => [0, 0, 1])), 3));
    g.setIndex(index);
    this.ground.geometry = g;
  }

  private planBounds(floors = this.floors) {
    const b = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
    for (const f of floors) {
      b.minX = Math.min(b.minX, f.fb.bounds.minX);
      b.minZ = Math.min(b.minZ, f.fb.bounds.minZ);
      b.maxX = Math.max(b.maxX, f.fb.bounds.maxX);
      b.maxZ = Math.max(b.maxZ, f.fb.bounds.maxZ);
    }
    if (!isFinite(b.minX)) return { minX: -3, minZ: -3, maxX: 3, maxZ: 3 };
    return b;
  }

  /** Frames the visible floors from the front, above. */
  frame(fly: boolean): void {
    this.standBack(false);
    if (this.room) {
      const f = this.floors[this.activeFloor];
      if (f) this.room.show(f.fb.floor, this.walls, this.cutHeight);
      this.updateCutTargets(true);
      return this.invalidate();
    }
    const floors = this.mode === "house" ? this.floors : this.floors.filter((_, i) => i === this.activeFloor);
    const b = this.planBounds(floors);
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const top = this.mode === "house" && this.floors.length
      ? this.floors[this.floors.length - 1].fb.floor.elevation + this.floors[this.floors.length - 1].offset
      : this.floors[this.activeFloor]?.fb.floor.elevation ?? 0;
    const bottom = this.floors[this.mode === "house" ? 0 : this.activeFloor]?.fb.floor.elevation ?? 0;
    const ty = (top + bottom) / 2 + (this.mode === "house" ? 1.2 : 0.4);
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 4);
    const fov = (this.camera.fov * Math.PI) / 180;
    const aspect = Math.max(0.5, this.width / Math.max(1, this.height));
    let dist = (size * 0.62) / Math.tan(fov / 2) / Math.min(1, aspect);
    if (this.mode === "house") dist *= 1.1 + 0.08 * this.floors.length;
    const polar = this.mode === "house" ? 0.95 : 0.78;
    const az = 0.32;
    const target = new Vector3(cx, ty, cz);
    const dir = new Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az));
    // what is shown, from the lowest floor to the top of the highest
    let top3 = this.mode === "house" && this.floors.length
      ? this.floors[this.floors.length - 1].fb.floor.elevation + this.floors[this.floors.length - 1].offset + this.floors[this.floors.length - 1].fb.floor.height
      : (this.floors[this.activeFloor]?.fb.floor.elevation ?? 0) + 1.2;
    // roofs (and chimneys) shown above the walls
    this.floors.forEach((f, fi) => {
      if (!f.roof?.visible) return;
      const box = f.roof.geometry.boundingBox ?? (f.roof.geometry.computeBoundingBox(), f.roof.geometry.boundingBox);
      if (box && (this.mode === "house" || fi <= this.activeFloor)) top3 = Math.max(top3, box.max.y + f.offset);
    });
    const pts: Vector3[] = [];
    for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) for (const y of [bottom, top3]) pts.push(new Vector3(x, y, z));
    // gardens, driveways and their fences too, near the ground, but only so far: a long garden
    // mustn't shrink the house to a speck
    const reach = Math.max(3, (this.mode === "house" ? 0.6 : 0.35) * size);
    for (const f of floors) {
      const fl = f.fb.floor;
      const y = fl.elevation + f.offset;
      for (const p of [...(fl.outdoor ?? []).flatMap((o) => o.points), ...(fl.fences ?? []).flatMap((x) => x.points)]) {
        const x = Math.min(b.maxX + reach, Math.max(b.minX - reach, p[0]));
        const z = Math.min(b.maxZ + reach, Math.max(b.minZ - reach, p[1]));
        pts.push(new Vector3(x, y, z), new Vector3(x, y + 1.2, z));
      }
    }
    dist = this.fitView(target, dir, pts, dist);
    this.flyTo(target.clone().addScaledVector(dir, dist), target, fly);
  }

  /**
   * Moves `target` (in place) across the view until `pts` sit in its middle, and returns how far
   * back the camera goes for them to fill most of it (leaving room for the controls).
   */
  private fitView(target: Vector3, dir: Vector3, pts: Vector3[], dist: number): number {
    const cam = this.camera.clone();
    const v = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const half = Math.tan((cam.fov * Math.PI) / 360);
    for (let k = 0; k < 6; k++) {
      cam.position.copy(target).addScaledVector(dir, dist);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        v.copy(p).project(cam);
        x0 = Math.min(x0, v.x);
        x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
      // the chips take the top, the tools the right: aim for ~80 % of the view
      const f = Math.max((x1 - x0) / 2 / 0.8, (y1 - y0) / 2 / 0.78);
      if (!isFinite(f) || f <= 0) break;
      // the middle of what is shown to the middle of the view (a little low, under the chips)
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      up.setFromMatrixColumn(cam.matrixWorld, 1);
      const h = dist * half;
      target.addScaledVector(right, ((x0 + x1) / 2) * h * cam.aspect).addScaledVector(up, ((y0 + y1) / 2 + 0.04) * h);
      dist = Math.min(300, Math.max(3, dist * f));
    }
    return dist;
  }

  frameRoom(floor: number, room: number): void {
    const f = this.floors[floor];
    // rooms count as everywhere else: the floor's rooms, then its garden areas
    const r = f ? spaces(f.fb.floor)[room] : undefined;
    if (!r) return;
    const xs = r.points.map((p) => p[0]);
    const zs = r.points.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 2.5);
    const y = f.fb.floor.elevation + f.offset + (f.fb.rooms[room]?.level ?? 0) + 0.3;
    const target = new Vector3(cx, y, cz);
    // keep the current direction, come closer
    const dir = new Vector3().subVectors(this.camera.position, this.controls.target).normalize();
    const fov = (this.camera.fov * Math.PI) / 180;
    // a portrait screen is narrower than it is tall: back off until the room fits across it too
    const aspect = Math.max(0.5, this.width / Math.max(1, this.height));
    const dist = Math.max(4, (size * 0.75) / Math.tan(fov / 2) / Math.min(1, aspect));
    if (dir.y < 0.55) dir.y = 0.55;
    dir.normalize();
    this.flyTo(target.clone().addScaledVector(dir, dist), target, true);
  }

  private flyTo(pos: Vector3, target: Vector3, animate: boolean, fov = FOV): void {
    // with reduced motion the view jumps there
    if (!animate || reducedMotion()) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.setFov(fov);
      this.controls.update();
      this.flight = null;
      this.updateCutTargets(true);
      this.invalidate();
      return;
    }
    this.flight = { from: [this.camera.position.clone(), this.controls.target.clone()], to: [pos, target], fov: [this.camera.fov, fov], t: 0, dur: 0.75 };
    this.invalidate();
  }

  // ------------------------------------------------------------------ live state

  /** Everything that depends on states: lighting, doors, blinds, markers, tints, labels. */
  refreshAll(): void {
    this.refreshLighting();
    this.refreshOpenings();
    this.refreshMarkers();
    this.refreshTints();
    this.refreshLabels();
  }

  /** The inputs of the lighting pass for one floor. */
  private lightingFor(f: FloorView): LightingState {
    const live = this.live!;
    const dark = this.glowDark;
    return {
      ambient: this.pal.ambient,
      lamp: (l) => live.lamp(l),
      portal: (p) => (p.entity ? live.contact(p.entity) : null),
      glow: (slot) => {
        const g = f.fb.glows[slot];
        if (!g) return null;
        if (g.kind !== "window") return live.glowColor(g);
        const open = live.contact(g.entity);
        if (open !== null && open > 0.5) return lin(0xffb347);
        const lit = g.room >= 0 ? f.roomGlow[g.room] ?? 0 : 0;
        if (dark > 0 && lit > 0.05) {
          const c = lin(this.pal.glassLit);
          const k = Math.min(1, 0.35 + lit * 0.5) * dark;
          return [c[0] * k, c[1] * k, c[2] * k];
        }
        return null;
      },
    };
  }

  refreshLighting(): void {
    if (!this.live) return;
    const halos: HaloSpec[] = [];
    let on = 0;
    for (const [fi, f] of this.floors.entries()) {
      const st = this.lightingFor(f);
      const lights = roomLights(f.fb, this.lampPalette, st);
      on += lights.reduce((n, r) => n + r.length, 0);
      f.roomGlow = roomGlow(lights);
      const fill = (mesh: Mesh, geo: Geo) => this.fillLight(f, mesh, geo, lights, st);
      fill(f.opaque, f.fb.opaque);
      fill(f.glass, f.fb.glass);
      fill(f.dyn, f.dynGeo);
      fill(f.dynGlass, f.dynGlassGeo);
      if (f.ceiling) fill(f.ceiling, f.ceilingGeo!);
      if (f.roof) fill(f.roof, f.fb.roof);
      if (f.roofGlass) fill(f.roofGlass, f.fb.roofGlass);
      if (this.mode === "floor" && fi > this.activeFloor) continue;
      for (const lamp of f.fb.lamps) {
        const s = st.lamp(lamp);
        if (!s?.on || s.level <= 0) continue;
        if (this.glowDark <= 0) continue; // by day a halo reads as haze, not light
        // Ultra's bloom already makes lit shades glow
        const k = 0.55 * (0.4 + 0.6 * s.level) * (this.tier === "ultra" ? 0.45 : 1) * this.glowDark;
        halos.push({
          pos: [lamp.pos[0], lamp.pos[1] + f.offset - 0.05, lamp.pos[2]],
          rgb: [s.rgb[0] * k, s.rgb[1] * k, s.rgb[2] * k],
          size: lamp.type === "lamp_downlight" ? 0.35 : lamp.type === "led_strip" ? 0.5 : 0.7,
        });
      }
    }
    this.lampsOn = on > 0;
    this.lampHalos = this.low ? halos.slice(0, 24) : halos;
    this.setHalos();
  }

  /**
   * The lamps' halos and the decorations' fairy lights (in the night look, while the light they
   * follow is on): those under the eaves go with the roof. They twinkle unless that would draw every
   * frame where it costs most: the Tablet level, a wall tablet, reduced motion.
   */
  private setHalos(): void {
    const out = [...this.lampHalos];
    const d = this.plan?.settings.decorations;
    const dark = this.glowDark;
    const st = d?.entity ? this.live?.stateOf?.(d.entity)?.state : "on";
    const twinkle = d?.twinkle !== false && !this.low && !onKiosk() && !reducedMotion();
    if (d && dark > 0 && st === "on") {
      this.floors.forEach((f, fi) => {
        if (!f.group.visible) return;
        for (const list of [f.fb.lights, this.roofShown(fi) ? f.fb.eaveLights : []]) {
          for (let i = 0; i < list.length; i += 4) {
            const c = list[i + 3] < 0 ? CANDLE : d.colours ? COLOURS[list[i + 3]] : WARM;
            const size = c === CANDLE ? 0.45 : 0.15, k = 1.4 * dark;
            out.push({ pos: [list[i], list[i + 1] + f.offset, list[i + 2]], rgb: [c[0] * k, c[1] * k, c[2] * k], size: twinkle ? -size : size });
          }
        }
      });
    }
    this.twinkling = twinkle && out.length > this.lampHalos.length;
    this.halos.set(out);
    this.invalidate();
  }

  /** The lamps' strength: the realistic look takes them at full and scales them with the dark in its shader. */
  private get lampPalette(): Palette {
    return this.look ? NIGHT : this.pal;
  }

  /** Writes a mesh's lighting: lit colours (model look) or lamp light and glow (realistic). */
  private fillLight(f: FloorView, mesh: Mesh, geo: Geo, lights: ReturnType<typeof roomLights>, st: LightingState): void {
    if (this.look) {
      const lamp = mesh.geometry.getAttribute("aLamp") as BufferAttribute | undefined;
      const emis = mesh.geometry.getAttribute("aEmis") as BufferAttribute | undefined;
      if (!lamp || !emis || lamp.count !== geo.vertexCount) return;
      const dark = this.glowDark;
      relightRealistic(geo, lamp.array as Float32Array, emis.array as Float32Array, lights, st, (slot) => {
        const kind = f.fb.glows[slot]?.kind;
        if (kind === "lamp") return 1 + 0.8 * dark;
        if (kind === "window") return 0.9;
        return 0.8;
      });
      lamp.needsUpdate = true;
      emis.needsUpdate = true;
      return;
    }
    const attr = mesh.geometry.getAttribute("color") as BufferAttribute | undefined;
    if (!attr || attr.count !== geo.vertexCount) return;
    relight(geo, attr.array as Float32Array, lights, st, this.pal);
    attr.needsUpdate = true;
  }

  /** Doors and windows open to their contact's state, blinds move to their cover's position. */
  refreshOpenings(): void {
    if (!this.live) return;
    let moving = false;
    for (const f of this.floors) {
      f.fb.doors.forEach((d, i) => {
        const c = this.live!.contact(d.opening.entity);
        f.doorTarget[i] = c === null ? restOpen(d.opening) : c;
        if (Math.abs(f.doorTarget[i] - f.doorPos[i]) > 0.001) moving = true;
      });
      f.fb.windows.forEach((w, i) => {
        f.winTarget[i] = windowFollowsSensor(w.opening) ? this.live!.contact(w.opening.entity) ?? 0 : 0;
        if (Math.abs(f.winTarget[i] - f.winPos[i]) > 0.001) moving = true;
      });
      if (f.moving?.retarget((id) => this.live!.stateOf?.(id), reducedMotion(), (x) => this.live!.printing?.(x) ?? null)) moving = true;
      this.rebuildDynamic(f);
    }
    if (moving) this.invalidate();
  }

  private rebuildDynamic(f: FloorView): void {
    const g = new Geo();
    const gl = new Geo();
    g.uvY0 = gl.uvY0 = f.fb.floor.elevation;
    gl.useSurface("glass");
    const pal = this.look ? DAY : this.pal;
    const draw = (info: OpeningInfo, open: number, glow: number) => {
      g.currentItem = gl.currentItem = info.item;
      // cut, door leaves and sashes settle just under the wall's cut top
      const ws = info.ws >= 0 ? info.ws + WALL_TRIM : -1;
      buildOpeningMoving({ g, glass: gl, pal, look: joineryLook(info.opening, pal), room: info.room, ws, glow, low: this.low }, info, open);
    };
    f.fb.doors.forEach((d, i) => draw(d, f.doorPos[i], -1));
    f.fb.windows.forEach((w, i) => {
      if (windowFollowsSensor(w.opening)) draw(w, f.winPos[i], w.glow);
    });
    // blinds, gates and awnings, where they are
    f.moving?.draw(g, gl, pal, this.low, this.roofShown(this.floors.indexOf(f)));
    // ceiling fans' blades, at rest and then turned to where they are
    f.fanDraw = f.fb.fans.map((fan, i) => {
      const range = addFanBlades(g, fan, pal, this.low);
      const d: FanDraw = { range, pos: new Float32Array(g.pos.slice(range[0] * 3, range[1] * 3)), nrm: new Float32Array(g.nrm.slice(range[0] * 3, range[1] * 3)) };
      turnFan(g.pos, g.nrm, d, fan, f.fanAngle[i]);
      return d;
    });
    g.currentItem = -1;
    f.dynGeo = g;
    f.dynGlassGeo = gl;
    const old = [f.dyn.geometry, f.dynGlass.geometry];
    if (this.look) {
      f.dyn.geometry = g.vertexCount ? this.look.geometry(g) : new BufferGeometry();
      f.dyn.material = this.look.materials(g, f.u);
      f.dynGlass.geometry = gl.vertexCount ? this.look.geometry(gl) : new BufferGeometry();
      f.dynGlass.material = gl.vertexCount ? this.look.glassMaterial(gl, f.u) : [];
    } else {
      f.dyn.geometry = g.vertexCount ? g.toBufferGeometry() : new BufferGeometry();
      f.dynGlass.geometry = gl.vertexCount ? gl.toBufferGeometry() : new BufferGeometry();
    }
    for (const o of old) o.dispose();
    if (this.live && (g.vertexCount || gl.vertexCount)) {
      const st = this.lightingFor(f);
      const lights = roomLights(f.fb, this.lampPalette, st);
      this.fillLight(f, f.dyn, g, lights, st);
      this.fillLight(f, f.dynGlass, gl, lights, st);
    }
    this.sceneChanged = true;
  }

  refreshMarkers(): void {
    if (!this.live || !this.plan) return;
    const specs: MarkerSpec[] = [];
    // with reduced motion nothing pulses (the colour still says what wants attention)
    const calm = reducedMotion();
    this.floors.forEach((f, fi) => {
      if (this.stood || (this.mode === "floor" && fi !== this.activeFloor)) return;
      for (const d of f.fb.floor.devices) {
        // a reading is its label, except in the editor (where its pin is what is dragged)
        if (!this.editMode && showsValue(d)) continue;
        const look = this.live!.marker(d);
        if (!look) continue;
        // the whole house shows only what wants attention: through the floors above, the rest is noise
        if (this.mode === "house" && !look.attention) continue;
        const pos = this.devicePosition(fi, d);
        // the house shut under its roofs: what goes on inside can't be seen, and its pin would sit on the
        // roof. Only what can't wait still shows there
        if (!look.urgent && this.shutIn(fi, pos)) continue;
        // a camera's pin (live, motion, offline) floats over its model
        if (d.entity.startsWith("camera.")) pos[1] += 0.3;
        specs.push({ key: d.id, pos, icon: look.icon, color: look.color, size: this.mode === "house" ? 22 : 30, pulse: calm ? 0 : look.pulse, alpha: 1 });
      }
    });
    this.markers.set(specs.concat(this.overlayMarkers));
    this.refreshCones();
    this.invalidate();
  }

  /**
   * What each camera sees, in every view and in the editor (where it shows the aim): a glow on the
   * floor (or the ground outside) fading out to its reach, a faint beam from the lens down to it and
   * an outline. Each ray stops at the first wall it meets; doorways let it through. Blue while idle,
   * red while the camera is live or sees motion, grey while it is offline.
   */
  private refreshCones(): void {
    const tri: number[] = [], triCol: number[] = [];
    const line: number[] = [], lineCol: number[] = [];
    const night = this.pal.name === "night";
    for (const [fi, f] of this.floors.entries()) {
      if (this.stood || !f.group.visible || (this.mode === "floor" && fi !== this.activeFloor)) continue;
      for (const rig of f.fb.cameras) {
        const d = f.fb.floor.devices.find((x) => x.id === rig.id);
        const state = (d && !this.editMode && this.live?.cameraState?.(d)) || "idle";
        const c = lin(state === "active" ? 0xff4b45 : state === "offline" ? 0x9aa0a8 : 0x3d8bfd);
        // how strong the glow is at the camera's foot, the beam at the lens and the outline
        const k = state === "active" ? 1.35 : state === "offline" ? 0.45 : 1;
        const lift = this.liftedCamera?.id === rig.id ? this.liftedCamera : null;
        const lx = rig.lens[0] + (lift?.dx ?? 0), lz = rig.lens[1] + (lift?.dz ?? 0);
        const base = f.fb.floor.elevation + f.offset;
        const gy = base + (rig.outside ? -SLAB : levelAt(f.fb.floor, rig.lens)) + 0.03;
        const ly = base + rig.y;
        const full = rig.fov >= 359;
        const fov = (rig.fov * Math.PI) / 180;
        const h = (rig.heading * Math.PI) / 180;
        const n = Math.max(8, Math.min(90, Math.round(rig.fov / 4)));
        const reach = rig.reach;
        // the rays: direction and where each stops
        const rays: [number, number, number][] = [];
        for (let i = 0; i <= n; i++) {
          const a = full ? (Math.PI * 2 * i) / n : h - fov / 2 + (fov * i) / n;
          const [rx, rz] = headingDir((a * 180) / Math.PI);
          rays.push([rx, rz, this.castRay(f.fb.layout.walls, lx, lz, rx, rz, reach)]);
        }
        // even over what it covers, softer toward its reach
        const glow = (r: number) => (night ? 0.3 : 0.42) * k * (1 - (night ? 0.65 : 0.55) * Math.min(1, r / reach));
        const at = (i: number, r: number): number[] => [lx + rays[i][0] * r, gy, lz + rays[i][1] * r];
        const push = (out: number[], col: number[], p: number[], a: number) => {
          out.push(p[0], p[1], p[2]);
          col.push(c[0], c[1], c[2], a);
        };
        // the glow on the floor, in rings so it fades with distance, not with each ray's length
        const rings = 10;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < rings; j++) {
            const r0 = (reach * j) / rings, r1 = (reach * (j + 1)) / rings;
            const a0 = Math.min(r0, rays[i][2]), a1 = Math.min(r1, rays[i][2]);
            const b0 = Math.min(r0, rays[i + 1][2]), b1 = Math.min(r1, rays[i + 1][2]);
            if (a0 === a1 && b0 === b1) continue;
            const q = [at(i, a0), at(i, a1), at(i + 1, b1), at(i + 1, b0)];
            const qa = [glow(a0), glow(a1), glow(b1), glow(b0)];
            for (const v of [0, 1, 2, 0, 2, 3]) push(tri, triCol, q[v], qa[v]);
          }
        }
        // the beam: from the lens out to where the view ends, fading as it goes
        const beam = (full ? 0.05 : 0.1) * k;
        for (let i = 0; i < n; i++) {
          push(tri, triCol, [lx, ly, lz], beam);
          push(tri, triCol, at(i, rays[i][2]), 0);
          push(tri, triCol, at(i + 1, rays[i + 1][2]), 0);
        }
        // the outline: the edge of the view on the floor, and the beam's sides
        const edge = (r: number) => (night ? 0.22 + 0.5 * Math.max(0, 1 - r / reach) : 0.6) * k;
        for (let i = 0; i < n; i++) {
          push(line, lineCol, at(i, rays[i][2]), edge(rays[i][2]));
          push(line, lineCol, at(i + 1, rays[i + 1][2]), edge(rays[i + 1][2]));
        }
        if (!full) {
          for (const i of [0, n]) {
            push(line, lineCol, [lx, gy, lz], 0.7 * k);
            push(line, lineCol, at(i, rays[i][2]), edge(rays[i][2]));
            push(line, lineCol, [lx, ly, lz], 0.55 * k);
            push(line, lineCol, at(i, rays[i][2]), 0.05 * k);
          }
        }
      }
    }
    // where a robot went this run: a soft band the width of the robot on its floor (in the cones' mesh,
    // so no draw of its own)
    if (!this.editMode) {
      for (const [fi, f] of this.floors.entries()) {
        if (!f.group.visible || (this.mode === "floor" && fi !== this.activeFloor)) continue;
        const y = f.fb.floor.elevation + f.offset + 0.025;
        for (const d of f.fb.floor.devices) {
          const trail = this.live?.robotTrail?.(d);
          if (!trail || trail.length < 2) continue;
          const c = lin(0x3d8bfd);
          const a = night ? 0.1 : 0.16;
          const half = d.entity.startsWith("lawn_mower.") ? 0.25 : 0.16;
          for (let i = 1; i < trail.length; i++) {
            const [x0, z0] = trail[i - 1], [x1, z1] = trail[i];
            const len = Math.hypot(x1 - x0, z1 - z0);
            if (len < 1e-3) continue;
            const nx = (-(z1 - z0) / len) * half, nz = ((x1 - x0) / len) * half;
            // on the floor of the room it went through (a few steps up or down)
            const ly = y + levelAt(f.fb.floor, [(x0 + x1) / 2, (z0 + z1) / 2]);
            const q = [[x0 + nx, ly, z0 + nz], [x1 + nx, ly, z1 + nz], [x1 - nx, ly, z1 - nz], [x0 - nx, ly, z0 - nz]];
            for (const v of [0, 1, 2, 0, 2, 3]) {
              tri.push(q[v][0], q[v][1], q[v][2]);
              triCol.push(c[0], c[1], c[2], a);
            }
          }
        }
      }
    }
    // a glow adds light at night; by day it tints the floor
    const blending = night ? AdditiveBlending : NormalBlending;
    for (const m of [this.cones.material as MeshBasicMaterial, this.coneLines.material as LineBasicMaterial]) {
      if (m.blending !== blending) {
        m.blending = blending;
        m.needsUpdate = true;
      }
    }
    const fill = (obj: Mesh | LineSegments, pos: number[], col: number[]) => {
      const old = obj.geometry;
      const g = new BufferGeometry();
      if (pos.length) {
        g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute("color", new BufferAttribute(new Float32Array(col), 4));
      }
      obj.geometry = g;
      old.dispose();
    };
    fill(this.cones, tri, triCol);
    fill(this.coneLines, line, lineCol);
  }

  /** How far a ray along the floor gets before it meets a wall's face (doorways let it through). */
  private castRay(walls: WallSegment[], ox: number, oz: number, rx: number, rz: number, reach: number): number {
    let t = reach;
    for (const w of walls) {
      const ex = w.b[0] - w.a[0], ez = w.b[1] - w.a[1];
      const den = rx * ez - rz * ex;
      if (Math.abs(den) < 1e-6) continue;
      const qx = w.a[0] - ox, qz = w.a[1] - oz;
      const tt = (qx * ez - qz * ex) / den;
      const along = ((qx * rz - qz * rx) / den) * w.length;
      // walls reach past their ends to close corners
      if (tt <= 0.02 || along < -w.extendStart - 0.01 || along > w.length + w.extendEnd + 0.01) continue;
      const face = tt - ((w.thickness / 2) * w.length) / Math.abs(den);
      if (face >= t) continue;
      // on a room card nothing is there to see past the room's doors
      if (!this.room && w.openings.some((o) => o.opening.kind !== "window" && along > o.t0 && along < o.t1)) continue;
      t = Math.max(0, face);
    }
    return t;
  }

  /** World position of a device's marker (a camera's: its lens). */
  devicePosition(fi: number, d: Device): [number, number, number] {
    const f = this.floors[fi];
    const rig = f.fb.cameras.find((c) => c.id === d.id);
    if (rig) return [rig.lens[0], f.fb.floor.elevation + f.offset + rig.y, rig.lens[1]];
    const domain = d.entity.split(".")[0];
    const usual = d.mount === "ceiling" ? f.fb.floor.height - 0.15 : d.mount === "floor" ? 0.3 : domain === "binary_sensor" ? 2.0 : 1.2;
    // over its room's floor, stepped up or down; on the ceiling, which stays put
    const level = d.mount === "ceiling" && (d.y === undefined || d.y === null) ? 0 : levelAt(f.fb.floor, [d.x, d.z]);
    const y = f.fb.floor.elevation + f.offset + level + (d.y ?? usual);
    // a robot lined up with the plan is where it is now (in the editor, where its pin was put)
    const live = this.editMode ? null : this.live?.robotAt?.(d);
    return live ? [live[0], y, live[1]] : [d.x, y, d.z];
  }

  refreshTints(): void {
    for (const [fi, f] of this.floors.entries()) {
      f.u.uTint.value.fill(0);
      spaces(f.fb.floor).forEach((room, ri) => {
        const t = this.live?.tint(f.fb.floor, room) ?? [0, 0, 0, 0];
        let [r, g, b, a] = t;
        if (fi === this.activeFloor && ri === this.selectedRoom) {
          const acc = lin(this.pal.accent);
          const k = 0.16;
          r = r * a + acc[0] * k;
          g = g * a + acc[1] * k;
          b = b * a + acc[2] * k;
          a = Math.min(0.6, a + k);
        }
        setTint(f.u, ri, r, g, b, a);
      });
    }
    this.invalidate();
  }

  // ------------------------------------------------------------------ labels

  refreshLabels(): void {
    const held = !!this.room && this.overlay.contains((this.overlay.getRootNode() as ShadowRoot).activeElement);
    for (const f of this.floors) {
      for (const l of f.labels) l.remove();
      f.labels = [];
    }
    if (!this.plan) return;
    this.floors.forEach((f, fi) => {
      if (this.mode === "floor" && fi !== this.activeFloor) return;
      if (this.mode === "house") {
        const el = document.createElement("div");
        el.className = "vh-label vh-floor-label";
        el.setAttribute("role", "button");
        el.textContent = f.fb.floor.name;
        el.dataset.floor = String(fi);
        this.overlay.appendChild(el);
        f.labels.push(el);
        // the house view has no room labels: who is where shows over their rooms
        f.fb.rooms.forEach((r, ri) => {
          const people = this.live?.roomPeople?.(f.fb.floor, { id: r.id }) ?? [];
          if (!people.length) return;
          const who = document.createElement("div");
          who.className = "vh-label vh-faces";
          who.append(faces(people));
          who.dataset.floor = String(fi);
          who.dataset.room = String(ri);
          this.overlay.appendChild(who);
          f.labels.push(who);
        });
        this.addTags(f, fi);
        return;
      }
      f.fb.rooms.forEach((r, ri) => {
        const el = document.createElement("div");
        el.className = "vh-label";
        // a screen reader's finger on it hears the room and its line, and can open it (the List is the keyboard's way)
        el.setAttribute("role", "button");
        // a room card has no List: its label is the keyboard's way in
        if (this.room) el.tabIndex = 0;
        const parts = this.live?.roomLine(f.fb.floor, { id: r.id }) ?? [];
        el.innerHTML = `<b></b>${parts.length ? "<span></span>" : ""}`;
        (el.firstChild as HTMLElement).textContent = r.name;
        const people = this.live?.roomPeople?.(f.fb.floor, { id: r.id }) ?? [];
        if (people.length) {
          el.prepend(faces(people));
          el.dataset.who = "";
        }
        parts.forEach((p, i) => {
          const line = el.lastChild as HTMLElement;
          if (i) line.append(" · ");
          if (!p.entity) return line.append(p.text);
          const s = document.createElement("span");
          s.className = p.heating ? "vh-heat on" : p.warn ? "vh-heat warn" : "vh-heat";
          s.dataset.entity = p.entity;
          s.textContent = p.text;
          line.append(s);
        });
        el.dataset.floor = String(fi);
        el.dataset.room = String(ri);
        this.overlay.appendChild(el);
        f.labels.push(el);
      });
      if (this.editMode) return;
      for (const d of f.fb.floor.devices) {
        if (!showsValue(d)) continue;
        const el = document.createElement("div");
        el.className = "vh-label vh-reading";
        el.dataset.floor = String(fi);
        el.dataset.reading = d.id;
        el.dataset.entity = d.entity;
        this.drawReading(el, d);
        this.overlay.appendChild(el);
        f.labels.push(el);
      }
      const small = (cls: string, entity: string, key: string, id: string) => {
        const el = document.createElement("div");
        el.className = `vh-label ${cls}`;
        el.dataset.floor = String(fi);
        el.dataset[key] = id;
        el.dataset.entity = entity;
        this.overlay.appendChild(el);
        f.labels.push(el);
        return el;
      };
      // hot water: its temperature over it; a washing machine: what it does, while it does something;
      // an outdoor unit: its flow temperature and power, when its device has sensors for them
      for (const x of f.fb.floor.furniture) {
        if (x.entity && (WATER_TYPES.has(x.type) || APPLIANCE_TYPES.has(x.type) || UNIT_TYPES.has(x.type))) this.drawPiece(small("vh-reading", x.entity, "piece", x.id), x);
      }
      // smart locks on their doors' handle side, and what TVs and speakers play over them
      for (const d of f.fb.doors) if (d.opening.lock) this.drawLock(small("vh-lock", d.opening.lock, "lock", d.opening.id), d.opening);
      for (const sc of f.fb.screens) {
        if (sc.entity?.startsWith("media_player.")) this.drawMedia(small("vh-reading vh-media", sc.entity, "media", sc.furniture.id), sc.entity, sc.furniture.type);
      }
      for (const d of f.fb.floor.devices) {
        if (d.entity.startsWith("media_player.") && !showsValue(d)) this.drawMedia(small("vh-reading vh-media", d.entity, "media", `d:${d.id}`), d.entity, null);
      }
      this.addTags(f, fi);
    });
    // the focus stays on a room card's label though it was drawn again
    if (held) this.overlay.querySelector<HTMLElement>("[tabindex]")?.focus({ preventScroll: true });
    this.positionLabels();
  }

  /** Extensions' tags over furniture (a bin due out tonight), with the floor's other labels. */
  private addTags(f: FloorView, fi: number): void {
    if (this.editMode || !this.live?.itemTag) return;
    for (const item of f.fb.floor.furniture) {
      const tag = this.live.itemTag(item);
      if (!tag) continue;
      const el = document.createElement("div");
      el.className = tag.lit ? "vh-label vh-tag lit" : "vh-label vh-tag";
      el.dataset.floor = String(fi);
      el.dataset.item = item.id;
      el.textContent = tag.text;
      this.overlay.appendChild(el);
      f.labels.push(el);
    }
  }

  /** Where a tag goes: just over the piece. */
  private tagPosition(fi: number, item: Furniture): V3 {
    const f = this.floors[fi];
    const floor = f.fb.floor;
    const p: Vec2 = [item.x, item.z];
    return [item.x, floor.elevation + f.offset + Math.max(0, groundAt(floor, p)) + levelAt(floor, p) + (item.y ?? 0) + item.h + 0.5, item.z];
  }

  /** Fills a reading's label: its icon and its value. Returns whether its text changed. */
  private drawReading(el: HTMLElement, d: Device): boolean {
    return this.drawLabel(el, this.live?.reading?.(d) ?? null);
  }

  /** A lock's badge: its icon in its state's colour, its state in words for screen readers. */
  private drawLock(el: HTMLElement, o: Opening): boolean {
    const b = this.live?.lockBadge?.(o) ?? null;
    const kind = b?.kind ?? "unavailable";
    if (el.dataset.kind === kind) return false;
    el.dataset.kind = kind;
    const icon = kind === "unlocked" || kind === "open" ? "lock-open" : kind === "jammed" || kind === "problem" ? "alert" : "lock";
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${(ICONS.find(([n]) => n === icon) ?? ICONS[0])[1]}"/></svg>`;
    el.title = b?.text ?? "";
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", b?.text ?? "");
    return true;
  }

  /** What a TV (its artwork, or an icon) or a speaker plays, hidden while it plays nothing. */
  private drawMedia(el: HTMLElement, entity: string, type: string | null): boolean {
    const tv = type !== null && FURNITURE[type]?.family === "tv";
    const np = this.live?.nowPlaying?.(entity, tv) ?? null;
    const key = np ? `${np.text}|${np.picture ?? ""}` : "";
    if (el.dataset.text === key && el.dataset.text !== undefined) return false;
    el.dataset.text = key;
    el.hidden = !np;
    if (!np) return true;
    const path = (ICONS.find(([n]) => n === (tv ? "tv" : "speaker")) ?? ICONS[0])[1];
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span></span>`;
    if (np.picture) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = np.picture;
      // the artwork stands for the icon once it has loaded
      img.onload = () => el.firstElementChild?.remove();
      img.onerror = () => img.remove();
      el.prepend(img);
    }
    (el.lastChild as HTMLElement).textContent = np.text;
    return true;
  }

  /** A piece's label: hot water always shows, an appliance or outdoor unit only while it has something to say. */
  private drawPiece(el: HTMLElement, x: Furniture): boolean {
    const r = this.live?.pieceReading?.(x) ?? null;
    const hide = !r && !WATER_TYPES.has(x.type);
    const changed = this.drawLabel(el, r) || el.hidden !== hide;
    el.hidden = hide;
    return changed;
  }

  /** Fills a small label with an icon and a value. Returns whether it changed. */
  private drawLabel(el: HTMLElement, r: Reading | null): boolean {
    const text = r?.text ?? "–";
    const icon = r?.icon ?? "gauge";
    if (el.dataset.text === text && el.dataset.icon === icon) return false;
    el.dataset.text = text;
    el.dataset.icon = icon;
    const path = (ICONS.find(([n]) => n === icon) ?? ICONS[0])[1];
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span></span>`;
    (el.lastChild as HTMLElement).textContent = text;
    return true;
  }

  /** Readings' values changed: their labels say so, without redrawing the rest. */
  refreshReadings(): void {
    let changed = false;
    for (const f of this.floors) {
      for (const el of f.labels) {
        const piece = el.dataset.piece === undefined ? null : f.fb.floor.furniture.find((x) => x.id === el.dataset.piece);
        const door = el.dataset.lock === undefined ? null : f.fb.floor.openings.find((o) => o.id === el.dataset.lock);
        const media = el.dataset.media;
        let redrawn: boolean | null = null;
        if (piece) redrawn = this.drawPiece(el, piece);
        else if (door) redrawn = this.drawLock(el, door);
        else if (media !== undefined) redrawn = this.drawMedia(el, el.dataset.entity ?? "", media.startsWith("d:") ? null : f.fb.floor.furniture.find((x) => x.id === media)?.type ?? null);
        if (redrawn !== null) {
          if (!redrawn) continue;
          this.labelSize.delete(el);
          changed = true;
          continue;
        }
        if (el.dataset.reading === undefined) continue;
        const d = f.fb.floor.devices.find((x) => x.id === el.dataset.reading);
        if (!d || !this.drawReading(el, d)) continue;
        this.labelSize.delete(el);
        changed = true;
      }
    }
    if (changed) this.positionLabels();
    // an outdoor unit's fan starts with its power, which only its label watches
    const turns = this.live?.fanTurns;
    const fans = this.mode === "floor" ? this.floors[this.activeFloor]?.fb.fans : undefined;
    if (turns && !this.pulseTimer && fans?.some((fan) => UNIT_TYPES.has(fan.furniture.type) && turns.call(this.live, fan.furniture) > 0)) this.invalidate();
  }

  /**
   * Puts the labels over their rooms. Where labels would overlap, the bigger room keeps its label
   * (the selected room always does); zooming in brings the others back.
   */
  /** Where labels don't go (the view's chips): [left, top, right, bottom] in the view's pixels. */
  keepOut: number[][] = [];

  private positionLabels(): void {
    const v = new Vector3();
    const items: { el: HTMLElement; pin: boolean; x: number; y: number; hidden: boolean; prio: number }[] = [];
    for (const [fi, f] of this.floors.entries()) {
      f.labels.forEach((el) => {
        let prio = 1e9;
        const i = el.dataset.room === undefined ? -1 : Number(el.dataset.room);
        const reading = el.dataset.reading === undefined ? null : f.fb.floor.devices.find((d) => d.id === el.dataset.reading);
        if (el.hidden) return;
        const tagged = el.dataset.item === undefined ? null : f.fb.floor.furniture.find((x) => x.id === el.dataset.item);
        const piece = el.dataset.piece === undefined ? null : f.fb.floor.furniture.find((x) => x.id === el.dataset.piece);
        const door = el.dataset.lock === undefined ? null : f.fb.doors.find((d) => d.opening.id === el.dataset.lock);
        const media = el.dataset.media;
        if (tagged) {
          // over the rooms' labels, even the selected room's: it is there because something needs doing
          v.set(...this.tagPosition(fi, tagged));
          prio = 2e6;
        } else if (door) {
          // on the handle side, at the handle's height (the middle of double doors)
          const o = door.opening;
          const k = o.style === "french" ? 0 : ((o.hinge ?? "left") === "left" ? 1 : -1) * Math.max(0, door.width / 2 - 0.12);
          v.set(door.base[0] + door.along[0] * k, door.base[1] + f.offset + 1.05, door.base[2] + door.along[1] * k);
          prio = 6e4;
        } else if (media !== undefined) {
          // over a TV's screen, or just above a speaker
          const sc = media.startsWith("d:") ? null : f.fb.screens.find((x) => x.furniture.id === media);
          const dev = media.startsWith("d:") ? f.fb.floor.devices.find((d) => d.id === media.slice(2)) : null;
          if (sc) v.set(sc.at[0], sc.at[1] + f.offset + (FURNITURE[sc.furniture.type]?.family === "tv" ? 0 : 0.15), sc.at[2]);
          else if (dev) {
            v.set(...this.devicePosition(fi, dev));
            v.y += 0.35;
          } else return;
          prio = 5e4;
        } else if (piece) {
          // just over the piece
          v.set(piece.x, f.fb.floor.elevation + f.offset + pieceBottom(f.fb.floor, piece) + piece.h + 0.15, piece.z);
          prio = 5e4;
        } else if (reading) {
          // over the room labels around it, but under the selected room's and those with someone in
          v.set(...this.devicePosition(fi, reading));
          prio = 5e4;
        } else if (i < 0) {
          const b = f.fb.bounds;
          v.set(b.maxX + 0.4, f.fb.floor.elevation + f.offset + 0.2, (b.minZ + b.maxZ) / 2);
        } else {
          const r = f.fb.rooms[i];
          v.set(r.label[0], f.fb.floor.elevation + f.offset + r.level + 0.05, r.label[1]);
          // a room with someone in it keeps its label; in the house view people always show
          prio = this.mode === "house" ? 1e10 : (fi === this.activeFloor && i === this.selectedRoom ? 1e6 : 0) + (el.dataset.who !== undefined ? 1e5 : 0) + (r.area || 1);
        }
        v.project(this.camera);
        // a room card's name stands in its corner, clear of the room
        const pin = !!this.room && i === 0;
        if (pin) {
          v.set(0, 0, 0);
          prio = 1e10;
        }
        const hidden = v.z > 1 || (this.mode === "floor" && fi !== this.activeFloor);
        items.push({ el, pin, x: Math.round(((v.x + 1) / 2) * this.width), y: Math.round(((1 - v.y) / 2) * this.height), hidden, prio });
      });
    }
    items.sort((a, b) => b.prio - a.prio);
    const placed: number[][] = this.keepOut.slice();
    const now = performance.now();
    for (const it of items) {
      let hide = it.hidden;
      const was = this.labelShown.get(it.el);
      if (!hide) {
        let size = this.labelSize.get(it.el);
        if (!size) {
          size = [it.el.offsetWidth, it.el.offsetHeight];
          if (size[0]) this.labelSize.set(it.el, size);
        }
        // a label whose point is in view stays whole, slid in from the edge; one whose point isn't goes
        const inView = it.x >= 0 && it.x <= this.width && it.y >= 0 && it.y <= this.height;
        if (inView) {
          it.x = Math.round(Math.min(this.width - size[0] / 2 - 4, Math.max(size[0] / 2 + 4, it.x)));
          it.y = Math.round(Math.min(this.height - size[1] / 2 - 4, Math.max(size[1] / 2 + 4, it.y)));
        }
        if (it.pin) [it.x, it.y] = [Math.round(size[0] / 2) + 8, Math.round(size[1] / 2) + 8];
        const r = [it.x - size[0] / 2 - 3, it.y - size[1] / 2 - 2, it.x + size[0] / 2 + 3, it.y + size[1] / 2 + 2];
        // as the camera moves, a label showing may be overlapped a little before it goes, and one gone needs
        // clear room before it comes back: labels don't blink on and off at the edge of touching
        const m = was?.on ? -Math.min(8, size[0] / 6, size[1] / 4) : 6;
        const test = [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
        let overlaps = it.prio < 1e10 && placed.some((p) => test[0] < p[2] && test[2] > p[0] && test[1] < p[3] && test[3] > p[1]);
        // and having just come or gone, it stays a moment
        if (inView && was && was.on === overlaps && now - was.at < 400) overlaps = !was.on;
        if (!inView || overlaps) hide = true;
        else placed.push(r);
      }
      if (!was || was.on === hide) this.labelShown.set(it.el, { on: !hide, at: now });
      const key = hide ? "h" : `${it.x},${it.y}`;
      if (it.el.dataset.at === key) continue;
      it.el.dataset.at = key;
      if (!hide) it.el.style.transform = `translate3d(${it.x}px, ${it.y}px, 0) translate(-50%, -50%)`;
      // fading, not blinking (a label that had never shown just appears)
      it.el.classList.toggle("vh-gone", hide);
      if (!was) it.el.style.visibility = hide ? "hidden" : "visible";
      else it.el.style.visibility = "";
    }
  }

  // ------------------------------------------------------------------ cutaway

  /** Which walls stand between the camera and the rooms: those slide down to the cut height. */
  private updateCutTargets(snap = false): void {
    const cam = this.camera.position;
    const tgt = this.controls.target;
    const vx = tgt.x - cam.x;
    const vz = tgt.z - cam.z;
    const vl = Math.hypot(vx, vz) || 1;
    const tx = -vx / vl;
    const tz = -vz / vl;
    const steep = (cam.y - tgt.y) / (cam.distanceTo(tgt) || 1);
    const shown = this.floors[this.activeFloor]?.fb.floor;
    this.floors.forEach((f, fi) => {
      const active = this.mode === "floor" ? fi === this.activeFloor : fi === this.floors.length - 1 && this.walls !== "full";
      // a split-level storey shown: the one it starts part way up would stand over its floor
      const over = this.mode === "floor" && fi < this.activeFloor && !!shown && f.fb.floor.elevation + f.fb.floor.height > shown.elevation + 0.3;
      f.fb.layout.walls.forEach((w, i) => {
        if (i >= 128) return;
        let target = 0;
        if (this.stood) target = 0;
        else if (over || (this.walls === "low" && (this.mode === "floor" ? fi === this.activeFloor : true))) target = 1;
        else if (this.walls === "smart" && active && this.mode === "floor" && steep < 0.97) {
          const cur = getCut(f.u, i);
          if (w.exterior) {
            const outward = w.roomA < 0 ? w.normal : [-w.normal[0], -w.normal[1]];
            const d = outward[0] * tx + outward[1] * tz;
            target = d > (cur > 0.5 ? 0.05 : 0.25) ? 1 : 0;
          } else {
            const d = Math.abs(w.normal[0] * tx + w.normal[1] * tz);
            target = d > (cur > 0.5 ? 0.45 : 0.62) ? 1 : 0;
          }
        }
        const up = this.raised;
        if (up && up.floor === fi && w.openings.some((po) => po.opening.id === up.opening)) target = 0;
        f.cutTarget[i] = target;
        if (snap) setCut(f.u, i, target);
      });
      f.u.uCutY.value = f.fb.floor.elevation + this.cutHeight;
    });
  }

  /**
   * Turns the blades of the running ceiling fans and outdoor units on the floor shown, in the moving
   * parts' mesh as it is (nothing is rebuilt); true while any turns. They hold still with reduced
   * motion, and in the whole-house view.
   */
  private spinFans(dt: number): boolean {
    const turns = this.live?.fanTurns;
    if (!turns || this.mode !== "floor" || reducedMotion()) return false;
    const f = this.floors[this.activeFloor];
    if (!f?.fanDraw.length || !f.group.visible) return false;
    const pos = f.dyn.geometry.getAttribute("position") as BufferAttribute | undefined;
    if (!pos) return false;
    const nrm = f.dyn.geometry.getAttribute("normal") as BufferAttribute | undefined;
    let moved = false;
    f.fb.fans.forEach((fan, i) => {
      const t = turns.call(this.live, fan.furniture);
      if (t <= 0 || !f.fanDraw[i]) return;
      f.fanAngle[i] = (f.fanAngle[i] + t * Math.PI * 2 * dt) % (Math.PI * 2);
      turnFan(pos.array as Float32Array, nrm ? (nrm.array as Float32Array) : null, f.fanDraw[i], fan, f.fanAngle[i]);
      moved = true;
    });
    if (moved) {
      pos.needsUpdate = true;
      if (nrm) nrm.needsUpdate = true;
    }
    return moved;
  }

  /** Gates, awnings and blinds whose entity says only that they are opening or closing: on at their pace. */
  private travelCovers(dt: number): boolean {
    let moved = false;
    for (const f of this.floors) {
      if (!f.moving?.step(dt, false, true)) continue;
      this.rebuildDynamic(f);
      moved = true;
    }
    return moved;
  }

  /** Moves cut amounts, doors and blinds towards their targets; true while anything moves. */
  private animate(dt: number): boolean {
    let moving = false;
    const step = Math.min(1, dt * 4.5);
    const calm = reducedMotion();
    for (const f of this.floors) {
      for (let i = 0; i < f.fb.layout.walls.length && i < 128; i++) {
        const cur = getCut(f.u, i);
        const t = f.cutTarget[i];
        if (Math.abs(t - cur) > 0.002) {
          setCut(f.u, i, cur + (t - cur) * Math.min(1, dt * 7));
          moving = true;
        } else if (cur !== t) setCut(f.u, i, t);
      }
      let dynChanged = false;
      for (const [pos, target] of [[f.doorPos, f.doorTarget], [f.winPos, f.winTarget]]) {
        for (let i = 0; i < pos.length; i++) {
          const d = target[i] - pos[i];
          if (Math.abs(d) > 0.002) {
            pos[i] += d * step;
            dynChanged = true;
          } else if (d !== 0) {
            pos[i] = target[i];
            dynChanged = true;
          }
        }
      }
      if (f.moving?.step(dt, calm, false)) dynChanged = true;
      if (dynChanged) {
        this.rebuildDynamic(f);
        moving = true;
      }
    }
    return moving;
  }

  // ------------------------------------------------------------------ rendering

  invalidate(): void {
    this.dirty = true;
    if (!this.raf && !this.disposed && !this.halted) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.raf = 0;
    // nothing to draw on while the context is lost
    if (this.disposed || this.halted || this.lostTimer) return;
    try {
      this.step(now);
      this.fails = 0;
    } catch (err) {
      this.frameFailed(err);
    }
  };

  /** A frame threw: tried again shortly, and after a few failures in a row the view is told it can't draw. */
  private frameFailed(err: unknown): void {
    this.dirty = true;
    if (++this.fails >= 3) {
      this.halt();
      this.onError?.(err, true, "render");
      return;
    }
    this.onError?.(err, false, "render");
    window.setTimeout(() => this.invalidate(), 250);
  }

  private step(now: number): void {
    const dt = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0.016;
    this.lastFrame = now;
    let again = false;

    if (this.flight) {
      const fl = this.flight;
      fl.t = Math.min(1, fl.t + dt / fl.dur);
      const e = fl.t < 0.5 ? 4 * fl.t ** 3 : 1 - (-2 * fl.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(fl.from[0], fl.to[0], e);
      this.controls.target.lerpVectors(fl.from[1], fl.to[1], e);
      this.setFov(fl.fov[0] + (fl.fov[1] - fl.fov[0]) * e);
      if (fl.t >= 1) this.flight = null;
      again = true;
    }
    // damping keeps the camera gliding after a swipe; update() says whether it still moves
    const moved = this.controls.update(dt);
    if (moved) this.room?.follow();
    if (moved || this.flight) this.updateCutTargets();
    if (this.animate(dt)) {
      again = true;
      this.sceneChanged = true;
    }
    if (moved) again = true;
    const pulsing = this.markers.pulsing || this.twinkling;
    if (this.markers.pulsing) this.markers.setTime(now / 1000);
    if (this.twinkling) this.halos.setTime(now / 1000);
    const shown = this.visible && !document.hidden;
    // fans turning, and gates and awnings travelling at their own pace, are drawn fewer times a second
    const fans = shown && this.spinFans(dt);
    const spinning = (shown && this.travelCovers(dt)) || fans;

    if ((this.dirty || again || pulsing || spinning) && shown) {
      const t0 = performance.now();
      this.fitNearPlane();
      if (this.look) {
        if (this.sceneChanged) this.look.markShadows();
      }
      this.draw();
      this.sceneChanged = false;
      this.renewals = 0;
      this.positionLabels();
      if (this.onFrame) {
        // an extension's: one that throws is dropped, the house keeps drawing
        try {
          this.onFrame();
        } catch (err) {
          this.onFrame = null;
          this.onError?.(err, false, "extension");
        }
      }
      this.dirty = false;
      const s = this.stats;
      s.frames++;
      s.ms = performance.now() - t0;
      const d = this.drawn;
      d.frames++;
      d.ms = s.ms;
      d.calls = this.renderer.info.render.calls;
      d.triangles = this.renderer.info.render.triangles;
      if (!d.first && this.floors.length) d.first = performance.now();
      if (now - s.last > 1000) {
        s.fps = (s.frames * 1000) / (now - s.last);
        s.frames = 0;
        s.last = now;
      }
    }
    this.watchSpeed(again, dt);
    // the weather asks for its own frames, at most about 30 a second, and none while unseen
    const fx = this.look && this.visible && !document.hidden ? this.look.animate(now) : 0;
    if (fx && !again && !this.fxTimer) {
      this.fxTimer = window.setTimeout(() => {
        this.fxTimer = 0;
        this.invalidate();
      }, fx);
    }
    // one pending frame at most: OrbitControls' change event may already have asked for it
    if (again) {
      if (!this.raf) this.raf = requestAnimationFrame(this.tick);
    } else if (pulsing || spinning) {
      // only markers pulse or fans turn: a calm 15 frames a second is plenty (fans about 30, 12 on a tablet)
      if (!this.pulseTimer) {
        this.pulseTimer = window.setTimeout(() => {
          this.pulseTimer = 0;
          this.invalidate();
        }, spinning ? (this.low ? 83 : 25) : this.low ? 90 : 50);
      }
      if (this.markers.pulsing && now - this.lastPulseCheck > 5000) {
        this.lastPulseCheck = now;
        this.refreshMarkers(); // a pulse ends a minute after its change
      }
    } else {
      this.lastFrame = 0;
    }
  }

  get fps(): number {
    return this.stats.fps;
  }

  /** The camera is flying somewhere (a room, the whole house). */
  get flying(): boolean {
    return !!this.flight;
  }

  /** Where a room's label point is on the page (client coordinates), or null when it's behind the camera. */
  roomOnScreen(fi: number, ri: number): [number, number] | null {
    const f = this.floors[fi];
    const r = f?.fb.rooms[ri];
    if (!r) return null;
    const v = new Vector3(r.label[0], f.fb.floor.elevation + f.offset + r.level + 0.05, r.label[1]).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) return null;
    const rect = this.canvas.getBoundingClientRect();
    return [rect.left + ((v.x + 1) / 2) * rect.width, rect.top + ((1 - v.y) / 2) * rect.height];
  }

  /** Rooms on a floor (for measuring taps). */
  roomCount(fi: number): number {
    return this.floors[fi]?.fb.rooms.length ?? 0;
  }

  /** Tells onSlow once when two seconds of continuous movement averaged under ~22 frames per second. */
  /**
   * The near plane follows the camera's distance: depth precision depends on it, and with a fixed
   * 10 cm one, surfaces a few millimetres apart (a rug, a door's threshold) flicker from afar.
   */
  private fitNearPlane(): void {
    const near = Math.min(1, Math.max(0.1, this.camera.position.distanceTo(this.controls.target) * 0.03));
    if (Math.abs(near - this.camera.near) < 0.005) return;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
  }

  private watchSpeed(moving: boolean, dt: number): void {
    const w = this.slowWatch;
    if (w.fired || !this.onSlow) return;
    if (!moving || !this.visible || document.hidden) {
      w.frames = 0;
      w.time = 0;
      return;
    }
    w.frames++;
    w.time += dt;
    if (w.time > 2 && w.frames > 10) {
      if (w.time / w.frames > 0.045) {
        w.fired = true;
        this.onSlow();
      }
      w.frames = 0;
      w.time = 0;
    }
  }

  private resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    // a large Retina window needs no 4+ million pixels for the model look: about 2.5 million is plenty
    const want = Math.min(window.devicePixelRatio || 1, this.low ? 1 : 2);
    const budget = this.tier === "ultra" ? 3_500_000 : this.tier === "high" ? 3_000_000 : 2_500_000;
    const cap = Math.sqrt(budget / (w * h));
    const ratio = Math.max(1, Math.min(want, cap)) * this.renderScale;
    if (Math.abs(ratio - this.pixelRatio) > 0.01) {
      this.pixelRatio = ratio;
      if (!this.lease) this.renderer.setPixelRatio(ratio);
    }
    if (this.lease) this.lease.resize(w, h, ratio);
    else this.renderer.setSize(w, h, true);
    this.look?.setSize(w, h, this.pixelRatio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.room?.resized();
    this.markers.setViewport(w, h, this.pixelRatio);
    this.invalidate();
  }

  private onVisibility = () => {
    if (!document.hidden) this.invalidate();
  };

  // ------------------------------------------------------------------ picking

  private bindPointer(): void {
    // on the container: the canvas is replaced when the tier changes
    const el = this.container;
    let down: { x: number; y: number; t: number; id: number } | null = null;
    let longTimer = 0;
    let longFired = false;
    let lastTap = 0;
    let moved = false;
    let drag: { hit: Hit; plane: Plane; moved: boolean } | null = null;
    const planePoint = (cx: number, cy: number, plane: Plane): Vector3 | null => {
      const rect = el.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(((cx - rect.left) / this.width) * 2 - 1, -((cy - rect.top) / this.height) * 2 + 1), this.camera);
      return ray.ray.intersectPlane(plane, new Vector3());
    };
    el.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary) {
        down = null;
        window.clearTimeout(longTimer);
        if (drag) {
          this.onDrag?.(drag.hit, 0, 0, "end");
          drag = null;
          this.controls.enabled = true;
        }
        return;
      }
      if (this.editMode && this.onDrag) {
        const hit = this.pick(e.clientX, e.clientY);
        if (hit.item && (hit.kind === "marker" || hit.kind === "lamp" || hit.kind === "furniture") && (this.canDrag?.(hit) ?? true)) {
          const plane = hit.plane
            ? new Plane().setFromNormalAndCoplanarPoint(new Vector3(...hit.plane.normal), new Vector3(...hit.plane.point))
            : new Plane(new Vector3(0, 1, 0), -(hit.y ?? 0));
          drag = { hit, plane, moved: false };
          this.controls.enabled = false;
          el.setPointerCapture(e.pointerId);
          this.onDrag(hit, 0, 0, "start");
        }
      }
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
      moved = false;
      longFired = false;
      window.clearTimeout(longTimer);
      longTimer = window.setTimeout(() => {
        if (!down || moved) return;
        longFired = true;
        const hit = this.pick(down.x, down.y);
        if (hit.kind !== "empty") this.onHit?.(hit, "long");
      }, 520);
    });
    el.addEventListener("pointermove", (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) {
        moved = true;
        window.clearTimeout(longTimer);
      }
      if (drag && moved) {
        const p = planePoint(e.clientX, e.clientY, drag.plane);
        if (p) {
          drag.moved = true;
          this.onDrag?.(drag.hit, p.x, p.z, "move");
        }
      }
    });
    const end = (e: PointerEvent) => {
      window.clearTimeout(longTimer);
      if (drag) {
        const d = drag;
        drag = null;
        this.controls.enabled = true;
        this.onDrag?.(d.hit, 0, 0, "end");
        if (d.moved) {
          down = null;
          return;
        }
      }
      if (!down || down.id !== e.pointerId) return;
      const d = down;
      down = null;
      if (moved || longFired || performance.now() - d.t > 600) return;
      const hit = this.pick(e.clientX, e.clientY);
      const now = performance.now();
      const double = now - lastTap < 320;
      lastTap = double ? 0 : now;
      this.onHit?.(hit, double ? "double" : "tap");
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", () => {
      down = null;
      window.clearTimeout(longTimer);
    });
  }

  /** What is under a point of the screen (client coordinates). */
  pick(clientX: number, clientY: number): Hit {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const v = new Vector3();
    // markers first: the nearest within its radius on screen
    let best: { d: number; key: string } | null = null;
    // editor handles (blue dots) win over everything drawn under or in front of them: the nearest one
    let handle: { d: number; m: MarkerSpec } | null = null;
    // the editor leaves alone what the shut house hides (its pins still show what wants attention)
    const pinShut = (key: string) => {
      if (!this.editMode || !this.closed) return false;
      for (const [fi, f] of this.floors.entries()) {
        const dev = f.fb.floor.devices.find((dd) => dd.id === key);
        if (dev) return this.shutIn(fi, this.devicePosition(fi, dev));
      }
      return false;
    };
    for (const m of this.markers.list) {
      v.set(m.pos[0], m.pos[1], m.pos[2]).project(this.camera);
      if (v.z > 1) continue;
      const sx = ((v.x + 1) / 2) * this.width;
      const sy = ((1 - v.y) / 2) * this.height;
      const d = Math.hypot(sx - x, sy - y);
      if (d < m.size * 0.75 && (!best || d < best.d) && !pinShut(m.key)) best = { d, key: m.key };
      if (m.item && d < Math.max(m.size * 0.9, 16) && (!handle || d < handle.d)) handle = { d, m };
    }
    if (handle) return { kind: "marker", floor: this.activeFloor, room: -1, entity: null, item: handle.m.item, y: handle.m.pos[1], plane: handle.m.plane };
    if (best) {
      for (const [fi, f] of this.floors.entries()) {
        const dev = f.fb.floor.devices.find((dd) => dd.id === best!.key);
        if (dev) {
          const pos = this.devicePosition(fi, dev);
          return { kind: "marker", floor: fi, room: this.roomAt(fi, [dev.x, dev.z]), entity: dev.entity, device: dev, item: { kind: "device", id: dev.id }, y: pos[1] };
        }
      }
    }
    // lamps: generous targets, they are small on screen
    let lampBest: { d: number; fi: number; entity: string | null; room: number; item?: ItemRef; y: number } | null = null;
    for (const [fi, f] of this.floors.entries()) {
      if (!f.group.visible || (this.mode === "floor" && fi !== this.activeFloor)) continue;
      for (const lamp of f.fb.lamps) {
        // a fan's light is in the fan's own menu (outside the editor)
        if ((!lamp.entity || FAN_TYPES.has(lamp.type)) && !this.editMode) continue;
        v.set(lamp.pos[0], lamp.pos[1] + f.offset, lamp.pos[2]).project(this.camera);
        const sx = ((v.x + 1) / 2) * this.width;
        const sy = ((1 - v.y) / 2) * this.height;
        const d = Math.hypot(sx - x, sy - y);
        if (d < 26 && (!lampBest || d < lampBest.d) && !this.shutIn(fi, [lamp.pos[0], lamp.pos[1] + f.offset, lamp.pos[2]])) {
          const item = lamp.id.startsWith("dev_") ? { kind: "device" as const, id: lamp.id.slice(4) } : { kind: "furniture" as const, id: lamp.id };
          lampBest = { d, fi, entity: lamp.entity, room: lamp.room, item, y: lamp.pos[1] + f.offset };
        }
      }
    }
    // cameras: their lens, as generous a target as a lamp
    let camBest: { d: number; fi: number; rig: CameraRig; y: number } | null = null;
    for (const [fi, f] of this.floors.entries()) {
      if (!f.group.visible || (this.mode === "floor" && fi !== this.activeFloor)) continue;
      for (const rig of f.fb.cameras) {
        const wy = f.fb.floor.elevation + f.offset + rig.y;
        v.set(rig.lens[0], wy, rig.lens[1]).project(this.camera);
        if (v.z > 1) continue;
        const d = Math.hypot(((v.x + 1) / 2) * this.width - x, ((1 - v.y) / 2) * this.height - y);
        if (d < 26 && (!camBest || d < camBest.d) && !this.shutIn(fi, [rig.lens[0], wy, rig.lens[1]])) camBest = { d, fi, rig, y: wy };
      }
    }
    // switches, sockets and access points: as generous targets as lamps (outside the editor, which drags them by their parts)
    let devBest: { d: number; fi: number; t: DeviceTarget; y: number } | null = null;
    for (const [fi, f] of this.floors.entries()) {
      if (this.editMode || !f.group.visible || (this.mode === "floor" && fi !== this.activeFloor)) continue;
      for (const t of f.fb.targets) {
        const wy = t.pos[1] + f.offset;
        v.set(t.pos[0], wy, t.pos[2]).project(this.camera);
        if (v.z > 1) continue;
        const d = Math.hypot(((v.x + 1) / 2) * this.width - x, ((1 - v.y) / 2) * this.height - y);
        if (d < 26 && (!devBest || d < devBest.d) && !this.shutIn(fi, [t.pos[0], wy, t.pos[2]])) devBest = { d, fi, t, y: wy };
      }
    }
    if (devBest && (!lampBest || devBest.d < lampBest.d) && (!camBest || devBest.d < camBest.d)) {
      const { fi, t } = devBest;
      return { kind: "entity", floor: fi, room: t.room, entity: t.entities[0], entities: t.entities, at: [x, y], item: this.floors[fi].fb.items[t.item], y: devBest.y, ask: t.ask };
    }
    if (camBest && (!lampBest || camBest.d < lampBest.d)) {
      const { fi, rig } = camBest;
      const device = this.floors[fi].fb.floor.devices.find((dd) => dd.id === rig.id);
      return { kind: "marker", floor: fi, room: this.roomAt(fi, rig.lens), entity: rig.entity, device, item: { kind: "device", id: rig.id }, y: camBest.y };
    }
    if (lampBest) return { kind: "lamp", floor: lampBest.fi, room: lampBest.room, entity: lampBest.entity, item: lampBest.item, y: lampBest.y };
    // then the meshes: a screen with an entity, else the room the floor belongs to
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1), this.camera);
    const parts = new Map<object, { fi: number; geo: Geo; onRoof: boolean }>();
    this.floors.forEach((f, fi) => {
      if (!f.group.visible || (this.mode !== "house" && fi !== this.activeFloor)) return;
      parts.set(f.opaque, { fi, geo: f.fb.opaque, onRoof: false });
      parts.set(f.dyn, { fi, geo: f.dynGeo, onRoof: false });
      if (f.roof?.visible) parts.set(f.roof, { fi, geo: f.fb.roof, onRoof: true });
      // the shut house's glass too: a tap on a pane is on its window, not on the room behind
      if (!this.closed) return;
      parts.set(f.glass, { fi, geo: f.fb.glass, onRoof: false });
      parts.set(f.dynGlass, { fi, geo: f.dynGlassGeo, onRoof: false });
      if (f.roofGlass?.visible) parts.set(f.roofGlass, { fi, geo: f.fb.roofGlass, onRoof: true });
    });
    const hits = ray.intersectObjects([...parts.keys()] as Mesh[], false);
    for (const h of hits) {
      const { fi, geo, onRoof } = parts.get(h.object)!;
      const f = this.floors[fi];
      const vi = h.face?.a ?? -1;
      if (vi < 0) continue;
      const itemIdx = geo.item[vi];
      const item = itemIdx >= 0 ? f.fb.items[itemIdx] : undefined;
      const slot = geo.glow[vi];
      if (!onRoof && item?.kind !== "opening" && this.shutIn(fi, [h.point.x, h.point.y, h.point.z])) {
        // seen inside the shut house (through an open door): only its room, never what is in it
        const room = this.roomAt(fi, [h.point.x, h.point.z]);
        return { kind: room >= 0 ? "room" : "empty", floor: fi, room, entity: null };
      }
      const target = itemIdx >= 0 && !this.editMode ? f.fb.targets.find((t) => t.item === itemIdx) : undefined;
      if (target) return { kind: "entity", floor: fi, room: target.room, entity: target.entities[0], entities: target.entities, at: [x, y], item, ask: target.ask };
      if (slot >= 0 && !this.editMode) {
        const g = f.fb.glows[slot];
        if (g?.entity) return { kind: "entity", floor: fi, room: g.room, entity: g.entity, item };
      }
      if (this.closed && item?.kind === "opening" && !this.editMode) {
        // the shut house's door or window without a sensor: the room behind it (as a tap through the glass gave)
        const o = [...f.fb.windows, ...f.fb.doors].find((w) => w.item === itemIdx);
        if (o && o.room >= 0) return { kind: "room", floor: fi, room: o.room, entity: null };
      }
      if (item && this.editMode && onRoof) {
        // something on a roof slides along the slope under it; a roof itself moves level
        const n = h.face?.normal;
        const plane = item.kind === "roofitem" && n && n.y > 0.2 ? { normal: [n.x, n.y, n.z] as V3, point: [h.point.x, h.point.y, h.point.z] as V3 } : undefined;
        return { kind: "furniture", floor: fi, room: -1, entity: null, item, y: h.point.y, plane };
      }
      if (onRoof && !this.editMode) {
        // a tap on the roof is a tap on the house (solar panels open their sensor)
        return { kind: "empty", floor: fi, room: -1, entity: null, item };
      }
      if (item && this.editMode) {
        // dragged over the floor it stands on (a room's, stepped up or down)
        const y = f.fb.floor.elevation + f.offset + levelAt(f.fb.floor, [h.point.x, h.point.z]);
        return { kind: "furniture", floor: fi, room: this.roomAt(fi, [h.point.x, h.point.z]), entity: null, item, y };
      }
      const room = this.roomAt(fi, [h.point.x, h.point.z]);
      // the piece tapped comes along (an extension's mark on it may answer the tap)
      return { kind: room >= 0 ? "room" : "empty", floor: fi, room, entity: null, item: item?.kind === "furniture" ? item : undefined };
    }
    return { kind: "empty", floor: this.activeFloor, room: -1, entity: null };
  }

  /** Room (or garden area, numbered after the rooms; the one on top where they overlap) under a plan point, or -1. */
  roomAt(fi: number, p: Vec2): number {
    const f = this.floors[fi]?.fb.floor;
    if (!f) return -1;
    const ri = f.rooms.findIndex((r) => pointInPolygon(p, r.points));
    if (ri >= 0) return ri;
    const k = outdoorAt(f, p);
    return k >= 0 ? f.rooms.length + k : -1;
  }

  floorBuild(i: number): FloorBuild | undefined {
    return this.floors[i]?.fb;
  }

  get floorCount(): number {
    return this.floors.length;
  }

  /** Counts for a floor's label in the house view. */
  floorSummary(i: number): { lightsOn: number; rooms: number } {
    const f = this.floors[i];
    if (!f || !this.live) return { lightsOn: 0, rooms: 0 };
    const on = new Set<string>();
    for (const l of f.fb.lamps) if (l.entity && this.live.lamp(l)?.on) on.add(l.entity);
    return { lightsOn: on.size, rooms: f.fb.rooms.length };
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.fxTimer);
    window.clearTimeout(this.pulseTimer);
    window.clearTimeout(this.lostTimer);
    this.fade?.remove();
    this.resizeObs.disconnect();
    this.interObs.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    for (const f of this.floors) this.disposeFloor(f);
    this.look?.dispose();
    this.markers.dispose();
    this.halos.dispose();
    // these went with the context until room cards shared one that stays
    for (const m of [this.ground, this.cones, this.coneLines]) {
      m.geometry.dispose();
      (m.material as Material).dispose();
    }
    this.basicGround.dispose();
    this.controls.dispose();
    // the demo home opens and closes a view of its own
    this.dropRenderer(this.renderer);
  }
}

/** People's faces in a row: their picture, else their initials. Names go in as text, never markup. */
function faces(people: Person[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "vh-who";
  for (const p of people) {
    const face = document.createElement("i");
    face.className = "vh-face";
    face.dataset.entity = p.id;
    face.title = p.name;
    if (p.picture) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = p.picture;
      face.append(img);
    } else face.textContent = initials(p.name);
    row.append(face);
  }
  return row;
}

/** A piece's share of one of its floor's meshes, drawn by a mesh of its own while it is dragged. */
interface LiftedPart {
  /** The floor's mesh it came out of, its geometry then, and that geometry's index as it was. */
  from: Mesh;
  geometry: BufferGeometry;
  index: BufferAttribute;
  saved: Uint16Array | Uint32Array;
  mesh: Mesh;
}

/**
 * Copies item k's triangles out of a floor's mesh (owner: the item of each vertex) into a mesh of
 * their own, and collapses them in the floor's index. Null when the item has none there.
 */
function liftPart(from: Mesh, owner: number[], k: number): LiftedPart | null {
  const src = from.geometry;
  const index = src.getIndex();
  if (!index) return null;
  const idx = index.array as Uint16Array | Uint32Array;
  const saved = idx.slice();
  const remap = new Int32Array(owner.length).fill(-1);
  const verts: number[] = [];
  const tris: number[] = [];
  const groups: { start: number; count: number; materialIndex: number }[] = [];
  const ranges = src.groups.length ? src.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
  for (const r of ranges) {
    const start = tris.length;
    for (let i = r.start; i < r.start + r.count; i += 3) {
      if (owner[idx[i]] !== k) continue;
      for (let c = 0; c < 3; c++) {
        const v = idx[i + c];
        if (remap[v] < 0) {
          remap[v] = verts.length;
          verts.push(v);
        }
        tris.push(remap[v]);
      }
      // collapsed in the floor's mesh: nothing left to draw there
      idx[i + 1] = idx[i + 2] = idx[i];
    }
    if (tris.length > start) groups.push({ start, count: tris.length - start, materialIndex: r.materialIndex ?? 0 });
  }
  if (!tris.length) return null;
  index.needsUpdate = true;
  const g = new BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as BufferAttribute;
    const n = a.itemSize;
    const arr = new Float32Array(verts.length * n);
    verts.forEach((v, r) => {
      for (let c = 0; c < n; c++) arr[r * n + c] = a.array[v * n + c];
    });
    g.setAttribute(name, new BufferAttribute(arr, n));
  }
  g.setIndex(tris);
  if (src.groups.length) for (const gr of groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.computeBoundingSphere();
  const mesh = new Mesh(g, from.material);
  mesh.renderOrder = from.renderOrder;
  return { from, geometry: src, index, saved, mesh };
}

/** prefers-reduced-motion: a new look shows at once, the camera jumps, nothing pulses or turns. */
function reducedMotion(): boolean {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
