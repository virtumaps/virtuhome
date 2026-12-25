# Architecture

## Pieces

| Path | What |
|---|---|
| `custom_components/virtuhome/` | Home Assistant integration: stores the plan (`.storage/virtuhome.plan` + restore points), WebSocket API (`virtuhome/plan/get|save|subscribe`, `virtuhome/history/*`, `virtuhome/info`, `virtuhome/background/upload|discard`, `virtuhome/checks`, `virtuhome/errors/report`), sidebar panel, serves the frontend. Floor plan images to trace over sit in `.virtuhome/backgrounds/` and are served to signed-in users at `/api/virtuhome/background/<file>`; one is deleted once neither the plan nor a restore point uses it, or when its upload is taken back (`discard`). |
| `frontend/src/loader.ts` | ~2 KB, loaded on every HA page. Defines `virtuhome-card` and `virtuhome-panel`; imports the engine only when one is shown. |
| `frontend/src/model/` | The plan format (`plan.ts`), 2D geometry, and wall layout derived from room outlines (`walls.ts`). |
| `frontend/src/scene/` | The 3D engine: mesh building, CPU lighting, materials, markers, the `Viewer`. |
| `frontend/src/live/` | Maps Home Assistant states onto the view; decides which refresh each state change needs. |
| `frontend/src/ui/` | The shared view with its controls, the card and the panel. |
| `frontend/src/demo/` | The demo house, a pretend Home Assistant for it and a pretend day of history to replay. |
| `frontend/dev/` | Dev harness, and the website (`site.mjs`: the online demo and the user guide). |

## The plan

Metres; x right, z down the plan, y up. Rooms are polygons along the middle of their walls; walls
are not stored but derived: room edges on the same line become one inside wall, edges with one room
become outside walls. Doors and windows reference a room edge and an offset along it. Furniture and
devices sit at plan points. Floors stack by elevation and link to HA floors; rooms link to HA areas.
A floor can carry a `background` image (only the 2D editor shows it; `floorKey` leaves it out, so
moving or fading it never rebuilds the 3D floor).

A bay window isn't stored either: it is corners of its room's outline, which `auto/bays.ts` finds again
by their shape (`findBays`), so dragging its wall takes it along. The same file builds, changes and
removes bays with their windows, on every storey that has them, and keeps their roofs (shape `bay`) in
step.

A floor's `roofs` sit on its walls: each a rectangle (`w` along the ridge, `d` across, along the
middle of the walls like rooms) with a shape. `scene/roofs.ts` makes every slope a plane rising from
its eave and takes the lowest plane at each point (the highest for a butterfly), so ridges, hips and
valleys follow without special cases; each slope's face is the outline clipped by one half-plane per
other plane. Gables are the walls filled up to the roof, and dormers and lanterns are small roofs of
their own. Roofs are built into two meshes of their own per floor (opaque and glass), keyed apart from
the floor (`roofKey`), so dragging a panel along a roof rebuilds only the roofs. `auto/roof.ts` works
roofs out from the plan; `scene/roof-info.ts` hands their slopes, panels and shading geometry to
extensions.

A home goes in and out as one file (`editor/home-file.ts` reads and writes it, `home-pictures.ts`
checks its pictures, `home-flow.ts` opens it; the format is in [import-format.md](import-format.md#the-home-file)).
The browser does all of it: the integration only gets the pictures, as normal uploads, and the plan,
as a normal save. Files come from anywhere, so a new part of the plan that the 3D view takes for
granted (a list, a number, a colour) needs its check in `faultIn` there.

## Extensions

VirtuHome has no licence code, downloads nothing and never imports code from outside this
repository. Extensions come with a separate integration the user installs themselves: VirtuHome Pro
([virtumaps/virtuhome-pro-integration](https://github.com/virtumaps/virtuhome-pro-integration)),
which handles the licence key, downloads and checks the signed extension bundles, and adds their
automations. How it does that, and what an extension may do in Home Assistant, is in that
repository's docs.

What the core offers (`frontend/src/ext/api.ts`):

- **No three.js for extensions.** Handing over the `THREE` namespace as a value would keep every part of the
  library in what each tablet loads (184 kB more); a test checks that it stays out.
- **Sources.** An integration that brings extensions registers an `ExtensionSource` from its own
  frontend module, `(window.virtuhomeSources ||= []).push(source)`, before or after the core loads
  (the core turns the array into an object whose `push` registers at once, with `apiVersion`).
  `source.extensions(hass)` lists them, and each one's `load()` imports its module: the source's
  code, not the core's. The core hands each extension the API (`EXT_API_VERSION`), and lists the
  ones that can't load in Check my setup.
- **Its part of Extras** (`source.extras(el, hass)`), **its lines in Check my setup**
  (`source.check(hass)`, with Renew now calling `source.renew(hass)`), and the WebSocket prefix for
  its extensions' automations (`source.automations`: `<prefix>/list`, `/preview`, `/add`,
  `/remove`). The dialog that asks before an automation is added is the core's.
- **Set up once installed.** VirtuHome Pro asks for nothing, so once HACS has put it in and Home
  Assistant restarted, VirtuHome starts its discovery flow (`__init__._set_up_pro`) and it creates its
  entry. A licence key stored by VirtuHome up to 0.17 (`.storage/virtuhome.licence`), with VirtuHome
  Pro not installed, raises the `pro_needed` repair.

## Performance rules (Fire HD 8 class tablets)

- **No frame without a reason.** Rendering is requested by state changes, camera movement and running
  animations only. Idle = 0 fps. Pulsing markers alone render at 11–20 fps, and so do twinkling
  Christmas lights (never at the Tablet level, on wall tablets or with reduced motion).
- **Few draw calls.** Per floor: one opaque mesh (floors, walls, furniture merged), one glass mesh, one
  small dynamic mesh (door leaves, blinds). Markers and halos are one instanced draw each for the house;
  the decorations' fairy lights are halos too (`scene/decor.ts`).
- **Unlit materials.** `MeshBasicMaterial` with vertex colours. Lighting is computed per vertex on the CPU
  when a light, door or theme changes (floors and walls carry a ~0.3 m lighting grid). Light stays in its
  room and spills one bounce through open doors.
- **Per-vertex extras only.** Cutaway and room tints run in the vertex shader from small uniform arrays.
- **Tablet tier** (auto on Fire/low-memory devices): pixel ratio 1, no MSAA, coarser grids, fewer segments.

## Room cards

A card with `room` gets a plan with that room only (`scene/room-plan.ts`: its walls as the storey laid
them out, the doors and windows in them, what stands in it), so building, live values and tapping work
as for a house. What else it needs is in `ui/room-card.ts`, loaded with the first room card.

Browsers keep only a few WebGL contexts (about 16, fewer on phones) and drop the oldest beyond that.
So room cards share one renderer per graphics level (`scene/shared-renderer.ts`): each card's `Viewer`
still decides when it needs a frame, draws it in the shared buffer and copies it to its own 2D canvas.
A card that isn't drawing costs nothing, and the renderer goes with the last card. A card with the
whole house keeps a renderer of its own, which is faster for turning it. A look that shares a renderer
sets what it needs of it (tone mapping, shadows, the weather's uniforms) before each frame.
`scene/room-camera.ts` works out where the camera stands from the room's outline and walls.

## Looks and graphics levels

`scene/tier.ts` decides the level per device (Tablet, Standard, Realistic, Ultra). Tablet and Standard
draw the model look: `MeshBasicMaterial` with colours lit on the CPU. Realistic and Ultra load
`scene/realistic.ts` on demand (tablets never download it):

- Every vertex the builder makes carries a surface key (`floor:oak`, `wall:wallpaper_damask`,
  `ext:brick`, `role:wood`, `uph:leather`, `out:lawn`) and planar texture coordinates in metres; the
  realistic geometry has one draw group per surface.
- `scene/textures.ts` draws the textures pixel by pixel (tiling seamlessly, with normal maps from
  their height); finishes that take a colour are detail maps the vertex colour shows through.
- Materials are `MeshStandardMaterial` with the same cutaway and room tint injection as the model
  look, plus the CPU lamp light (lamps still light only their room) and the glow of shades, screens
  and lit windows. The sun is a directional light placed from `sun.sun`; its shadow map is redrawn
  only when something in the scene moves, not when the camera does.
- Ultra renders through an `EffectComposer` with ambient occlusion (at half resolution, fed with
  normals drawn with the walls lowered as the cutaway shows them) and bloom.

`scene/finishes.ts` lists the finishes; `scene/furniture-lib.ts` the furniture, in families whose
styles can be swapped. Patios, paths, driveways and decks are textured to order from their look
(`scene/paving.ts`): the surface key carries the material, pattern, unit size, colours and joints
(`pave:sandstone.random.300x300.8e8c70.8a8781.85`, `deck:composite.8e8b87.145`), and
`scene/paving-tex.ts` lays the units out over a tile that repeats exactly and draws each unit's face.
An area's texture runs along its longest edge (or at its angle to it) through the mesh's `uvFrame`.
`scene/areas.ts` works out a raised area's open edges, steps, border and railing runs.
Stairs (`scene/stairs.ts`) are a furniture family too: `stairLayout` says where every step is, and the 3D
steps, the stairwell in the floor above (`stairwells` in `scene/build.ts`), the 2D plan's symbol and the
balustrade all follow it, so a new shape is one more layout. `?plan=stairs` in the dev harness shows them all.
Garden buildings and planters (`scene/garden.ts`) are furniture types whose options (a pergola's
top, a shed's roof, door, windows and trim, a planter's material and plants) are fields of the piece;
a shed with its door in the gable end is described front towards +x and drawn with `Part.turn`. The editor's 2D plan is `editor/plan2d.ts` (SVG, redrawn per frame while
dragging), going through the same change and undo path as the 3D editor.

The plan is in metres. How a length or an area shows, is read when typed, steps and snaps is in
`editor/units.ts` (`lengths(unitsOf(plan, hass))`, metric or imperial), and a box to type one in is
`lengthField()` (`editor/length-field.ts`; `this.length({…})` in the editor). A new length uses them
rather than a number box, so it follows the home's units and never writes back a rounded value.
