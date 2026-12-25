// A room card's camera: always as close as the room fits the card, whichever way it is turned. Where
// it stands is worked out afresh for each direction rather than flown to, so the card opens on the
// room, and the room stays whole and in the middle while it turns and when the card changes size.
import { Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { levelOf } from "../model/levels";
import { spaces, type Floor, type Vec2 } from "../model/plan";
import type { WallMode } from "./viewer";

/** What the camera keeps in view: an outline, its floor's height, and how high its walls stand at the back and in front. */
interface RoomShape {
  points: Vec2[];
  floor: number;
  back: number;
  front: number;
}
/** How far a wall's outer corner is from the room's (m). */
const WALL = 0.32;
/** Things in a garden reach about this high (m). */
const GARDEN = 0.9;

/** How far a room card can be zoomed: closer, and back out. */
const CLOSEST = 0.3;
const FARTHEST = 1.35;
/** How high the camera stands (from straight above, radians) and which way it looks: as a floor opens. */
const POLAR = 0.8;
const AZIMUTH = 0.32;
/** The share of the card's half width the room takes, and of its half height above and below its middle (its label is above). */
const WIDE = 0.94;
const UP = 0.86;
const DOWN = 0.94;

export class RoomCamera {
  private shape: RoomShape | null = null;
  /** The outline's middle, and its furthest corner from it. */
  private centre = new Vector3();
  private reach = 1;
  private zoom = 1;
  /** Someone has turned it: a new size keeps which way it looks. */
  private turned = false;
  /** How far the camera was last put, to tell a pinch from it. */
  private last = 0;
  private dir = new Vector3();
  private right = new Vector3();
  private up = new Vector3();

  constructor(private camera: PerspectiveCamera, private controls: OrbitControls) {
    // turned and pinched, never dragged off the room
    controls.enablePan = false;
    controls.minDistance = 0.5;
    controls.addEventListener("start", () => (this.turned = true));
  }

  /** Shows the storey's one room (or garden area), its walls standing as `walls` says (cut ones `cut` high). */
  show(floor: Floor, walls: WallMode, cut: number): void {
    const points = spaces(floor)[0]?.points;
    if (!points) return;
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    const room = floor.rooms[0];
    const y = floor.elevation + levelOf(room);
    const high = floor.height - levelOf(room);
    this.shape = {
      points, floor: y,
      back: !room ? GARDEN : walls === "low" ? cut : high,
      front: !room ? GARDEN : walls === "full" ? high : cut,
    };
    this.centre.set((Math.min(...xs) + Math.max(...xs)) / 2, y, (Math.min(...zs) + Math.max(...zs)) / 2);
    // its walls stand around the outline: their outer corners are in view too
    const around = room ? WALL : 0;
    this.shape.points = points.map(([x, z]) => {
      const dx = x - this.centre.x, dz = z - this.centre.z, k = 1 + around / (Math.hypot(dx, dz) || 1);
      return [this.centre.x + dx * k, this.centre.z + dz * k];
    });
    this.reach = Math.max(0.5, ...points.map((p) => Math.hypot(p[0] - this.centre.x, p[1] - this.centre.z)));
    this.open();
  }

  /** From the front, or from the side when the room fits the card much better that way (a long narrow one). */
  private open(): void {
    this.zoom = 1;
    this.turned = false;
    this.look(AZIMUTH);
    const front = this.last;
    this.look(AZIMUTH - Math.PI / 2);
    if (this.last > front * 0.82) this.look(AZIMUTH);
  }

  private look(azimuth: number): void {
    this.dir.set(Math.sin(POLAR) * Math.sin(azimuth), Math.cos(POLAR), Math.sin(POLAR) * Math.cos(azimuth));
    this.place();
  }

  /** The card changed size: opened afresh, unless someone has turned it. */
  resized(): void {
    if (this.shape && !this.turned) this.open();
    else this.follow();
  }

  /** After the controls moved the camera: the room fitted again from where it now looks. */
  follow(): void {
    if (!this.shape) return;
    this.dir.subVectors(this.camera.position, this.controls.target);
    const now = this.dir.length();
    if (now < 1e-6) return;
    this.dir.divideScalar(now);
    // a pinch changed how far it is
    if (this.last && Math.abs(now / this.last - 1) > 1e-4) this.zoom = Math.min(FARTHEST, Math.max(CLOSEST, (this.zoom * now) / this.last));
    this.place();
  }

  /** Puts the camera along `dir`, as near as the room fits: exact for the card's shape, with nothing to try out. */
  private place(): void {
    const s = this.shape!;
    const { camera, dir, right, up } = this;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const kx = half * camera.aspect * WIDE, ku = half * UP, kd = half * DOWN;
    const flat = Math.hypot(dir.x, dir.z) || 1e-6;
    right.set(dir.z / flat, 0, -dir.x / flat);
    up.crossVectors(dir, right);
    // each side of the view sets how far back its outermost point needs the camera
    let r = -Infinity, l = -Infinity, u = -Infinity, d = -Infinity;
    for (const p of s.points) {
      const x = p[0] - this.centre.x, z = p[1] - this.centre.z;
      // its walls stand whole at the back and are cut in front: halfway round, in between
      const back = Math.min(1, Math.max(0, 0.5 - (x * dir.x + z * dir.z) / flat / this.reach));
      for (let k = 0; k < 2; k++) {
        const y = k ? s.front + (s.back - s.front) * back : 0;
        const deep = x * dir.x + y * dir.y + z * dir.z;
        const across = x * right.x + z * right.z;
        const high = x * up.x + y * up.y + z * up.z;
        r = Math.max(r, across / kx + deep);
        l = Math.max(l, -across / kx + deep);
        u = Math.max(u, high / ku + deep);
        d = Math.max(d, -high / kd + deep);
      }
    }
    // the middle moves so that both sides (and top and bottom) need the same
    const dx = (r + l) / 2, dy = (u * ku + d * kd) / (ku + kd);
    const sx = ((r - l) * kx) / 2, sy = ((u - d) * ku * kd) / (ku + kd);
    const dist = Math.max(1, dx, dy) * this.zoom;
    const t = this.controls.target;
    t.copy(this.centre).addScaledVector(right, sx).addScaledVector(up, sy);
    camera.position.copy(t).addScaledVector(dir, dist);
    camera.lookAt(t);
    this.last = dist;
  }
}
