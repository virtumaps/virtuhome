import { describe, expect, it } from "vitest";
import type { CameraRig } from "../src/scene/cameras";
import { aimOf, fitPicture, streamPath } from "../src/ui/look";

const rig = (r: Partial<CameraRig>): CameraRig => ({
  id: "c", entity: "camera.c", kind: "bullet", lens: [2, 3], y: 2.2, heading: 0, fov: 90, reach: 7, wall: null, outside: false, ...r,
});
const tiltOf = (r: Partial<CameraRig>): number => {
  const { eye, target } = aimOf(rig(r), 0);
  return (Math.atan2(eye[1] - target[1], Math.hypot(target[0] - eye[0], target[2] - eye[2])) * 180) / Math.PI;
};

describe("looking through a camera", () => {
  it("stands just in front of the lens, on its storey, looking the way the camera looks", () => {
    const { eye, target } = aimOf(rig({ heading: 90 }), 2.7);
    expect(eye[1]).toBeCloseTo(4.9);
    expect(Math.hypot(eye[0] - 2, eye[2] - 3)).toBeCloseTo(0.06);
    // heading 90 is -x on the plan
    expect(target[0]).toBeLessThan(eye[0] - 2);
    expect(target[2]).toBeCloseTo(eye[2]);
  });

  it("looks down from a wall or a ceiling, and nearly level from a door or a shelf", () => {
    expect(tiltOf({})).toBeGreaterThan(15);
    expect(tiltOf({})).toBeLessThan(35);
    expect(tiltOf({ kind: "dome", y: 2.4, reach: 4 })).toBeGreaterThan(25);
    expect(tiltOf({ kind: "doorbell", y: 1.4 })).toBeLessThan(6);
    // never up, and never straight down, however high it hangs
    expect(tiltOf({ y: 12, reach: 1 })).toBeLessThan(46);
    expect(tiltOf({ y: 0.05 })).toBeGreaterThan(0);
  });

  it("sizes the picture so that the house behind it is as wide as what the camera sees", () => {
    for (const [w, h] of [[1280, 800], [906, 601], [390, 800], [800, 360]]) {
      const fit = fitPicture(w, h, 16 / 9, 90);
      expect(fit.width).toBeLessThanOrEqual(w);
      expect(fit.height).toBeLessThanOrEqual(h - 100);
      expect(fit.width / fit.height).toBeCloseTo(16 / 9, 1);
      // across the picture's width the 3D view shows 90 degrees too
      const eye = h / 2 / Math.tan((fit.fov * Math.PI) / 360);
      expect((2 * Math.atan(fit.width / 2 / eye) * 180) / Math.PI).toBeCloseTo(90, 0);
    }
  });

  it("keeps the view's angle sane for a fisheye and a dome", () => {
    for (const fov of [20, 150, 360]) {
      const fit = fitPicture(1280, 800, 4 / 3, fov);
      expect(fit.fov).toBeGreaterThanOrEqual(20);
      expect(fit.fov).toBeLessThanOrEqual(132);
    }
  });

  it("finds the stream beside the still picture, token and all", () => {
    expect(streamPath("/api/camera_proxy/camera.door?token=abc")).toBe("/api/camera_proxy_stream/camera.door?token=abc");
  });
});
