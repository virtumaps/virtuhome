# Changelog

## Unreleased

### New
- **Heat pumps** (Add furniture and decor → **Devices** → **Heat pump**) stand outside, linked to
  their thermostat, water heater or power sensor. Their fan turns while they run, the same for an
  **Air conditioner outdoor unit**, and stops while they defrost. A label over them shows their flow
  temperature and power when their device has sensors for them (**Flow 45° · 1.3 kW**), and
  **Defrosting**. Smart Setup puts a heat pump on the ground outside its room. The demo house has one
  under the kitchen window.
- **Room cards**: a dashboard card can show one room on its own, close up, with its devices to tap
  (the card's visual editor → **Show one room**, or `room: kitchen`). Pick a room or a garden area
  there, and the card still finds it after it is renamed. **Its scenes and controls under it** (`room_sheet`)
  keeps the room's sheet under it. Many room cards fit on one page, on a wall tablet too. A card whose
  room has gone says so, and **Check my setup** lists it.
- **Feet and inches**: the 2D plan's measurements, room areas (ft²) and every box for a length can
  be in feet and inches, to the nearest half inch. A home uses Home Assistant's units until you pick
  **Metric** or **Imperial** in Edit → **Home** → **Units**. Every box takes `11'4"`, `11' 4 1/2"`,
  `11ft 4in`, `136in` and metric with its unit, whichever is picked, and in Imperial walls and
  furniture snap to round inches. The plan stays in metres and is never rounded by changing units.
- **Download the home** (Edit → **Home** → **Home file**) saves the plan and its floor plan pictures as
  one `.virtuhome` file, to keep a copy, take it to another Home Assistant or get help with it. **Open a
  home file…** opens one after asking, with your home kept in the restore points; linked entities that
  this Home Assistant doesn't have are listed under **Check my setup**. A new home can start from one
  too (**I already have a home file**). Plan files from older versions still open.

- **Stairs that turn**: under a staircase's **Style** there are now **L-shaped stairs** (a quarter landing),
  **U-shaped stairs** (a half landing), **Winder stairs** and **Spiral stairs**. Each turns left or right, with
  the turn after as many steps as you like and any balustrade, and the floor above opens in their shape.
- **Look through a camera**: tap a camera and the view flies to its lens and shows its live picture in
  place, fading into the house around it. **Back** returns. A long press still opens its dialog, and a
  link (`?camera=camera.front_door`) lets a doorbell's notification open straight on it.
- **Bifold doors**: a new door style, with 2 to 7 leaves that fold inwards or outwards to either side, and
  fold open and shut with their sensor.
- **Bay windows**: a tool in the 2D plan builds an angled, square or curved bay on an outside wall, with a
  window on each side and a roof of its own. A window that was there becomes its front, and one button
  puts the same bay on the floor above or below.
- **How did setting up go?** Edit → **Home** asks once, when a new home is set up or its steps have waited
  three days. **Tell us** opens a short form on virtumaps.com. VirtuHome sends nothing itself, and
  **No thanks** puts the question away.

### Changed
- **Opens faster**: what a tablet downloads to show the house is a seventh smaller.
- Stairs in the 2D plan show their steps, with an arrow going up.
- **Restore points keep their floor plan pictures**: going back to a plan from before you removed or
  replaced a picture brings the picture back too.

### Fixed
- **On an iPhone**, the bar along the bottom (**Now**, **Rooms**, **Search**, **More**) no longer sits
  under the phone's home bar: since Home Assistant 2026.7 the VirtuHome page ran past the bottom of
  the screen. The page now keeps clear of the status bar, home bar and notch on every Home Assistant
  version, upright or sideways; so does a card that fills the screen (`fill`, or in a panel view),
  and the online demo.
- With the kiosk-mode plugin hiding Home Assistant's header, a card that fills the screen left an empty
  strip at the bottom, as high as the header. It takes that place too now.
- Walls that meet at an angle other than a right angle close cleanly at their corner, inside and out.
- New stairs are as tall as their storey, so they reach the floor above and open it; they were always 2.6 m.
- Clicking a measurement in the 2D plan opens the box to type it again; it closed at once.
- On a phone, the demo house behind a new home's first choices no longer shows a bar of its own over
  their heading.
- The red buttons that remove something are easier to read.

## 0.23.0

### New
- **On a phone**: held upright, VirtuHome has a bar along the bottom, in reach of a thumb: **Now**,
  **Rooms**, **Search** and **More** (the buttons that were on the right, each with its name). **Now**
  says what is going on, the most important first: alerts, doors and windows open, the lights on in
  each room, who is home, what is playing, appliances at work and the alarm; each line goes to its
  room, and a red number on **Now** counts what needs a look. Sideways, the layout stays as it was;
  the card's new `phone` option has the bar always or never. Extensions' buttons are in **More**,
  and their panels sit above the bar once the extensions are updated.
- **Leaving?** (in **Now**): a check before going out, with a button on each line that puts it
  right, asked first: **Turn off** lights in a room, a TV or a speaker, **Lock** a lock, **Close** a
  garage door or gate, **Arm away** the alarm.
- **Links that open VirtuHome where something is**: `?room=kitchen`, `?device=binary_sensor.back_door`
  or `?show=now` (also `leaving`, `rooms`, `alarm`, `energy`) after `/virtuhome` or a dashboard's
  address. A notification from the Companion app can open the right room, and the app's widgets and
  shortcuts can put VirtuHome, or **Now**, on the phone's home screen. Links only show; they never
  switch anything.
- The guide's website has the extensions' **licence terms**, **refund policy**, **privacy notice**
  for the licence server and **support** page (from `docs/legal/`), linked from the footer of every
  page, from the guide's Extensions part and from SUPPORT.md.
- **Rooms a few steps up or down**: a room's **Floor level** (Edit → the room) moves its floor and
  everything in it, such as a kitchen two steps down or a raised dining area. A door or opening to a
  room at another level stands on the higher floor, with steps down into the lower room, and the 2D
  plan shows the level under the room's name. Scans bring in rooms measured more than 5 cm off level.
- **Split-level houses**: **Add a half storey** starts a storey half way up the top one. Its outside
  walls reach down to the ground, the storey beside it stops under its floor, and stairs from the
  lower rooms meet it.

### Changed
- Extensions are paid add-ons that anyone can try and buy, no longer only for VirtuMaps installation
  clients: the README, the guide (with how to buy one), SUPPORT.md and the licence terms, refunds
  and support pages say so.
- The **Network** extension is now called **Device health**, as its panel already was (Extras' text
  and the guide).

## 0.22.0

### New
- **Decorations** (Edit → **Home**): **Christmas lights** along the eaves and wound round Christmas
  trees (a tree goes in a room or the garden from **Decor**), and **Halloween pumpkins** outside the
  front door with a candle in each. Each is **Off**, **On** or **In season**, so they come out and go
  away by themselves. The lights can follow a real light or plug, come in warm white or colours, and
  glow in the night look; they twinkle except at the Tablet level, on wall tablets and with reduced
  motion, where they stay steady.
- **3D printers that show their print**: a **3D printer** linked to any entity of a Bambu Lab,
  OctoPrint, PrusaLink or Moonraker printer is drawn open at the front; the print grows on the bed
  with its progress, the bed glows as it heats, and the label says how far it is and the time left
  (**62% · 1 h 05 left**). A finished print swells once. **Place devices automatically** puts
  printers in their area's room.
- **Cupboards, wardrobes, fridges and chests of drawers that open**: linked to a door sensor, the
  door swings open in 3D (or the top drawer slides out) while the sensor is open.
- The demo house has both: its 3D printer prints on the clock, and the main bedroom's wardrobe opens
  now and then.

### Changed
- The online demo's tour has a new host: **Nell**, a little house with big eyes and a recorded human
  voice that turns to what she shows. She speaks 12 of the demo's 14 languages; Turkish and
  Bulgarian hear her English, with the subtitles in the language. Three lines say more exactly what
  the add-ons do (the alarm is set, not set by Security; Household says what to do before mould sets
  in).

## 0.21.0

### New
- **Let's get your home in**, the first thing a new home shows, has the demo house turning behind it
  in the evening with its lights on, and its ways to start as buttons with a picture each (**Start
  from a house type** says it is the quickest). It holds still on Tablet graphics and with reduced
  motion.
- **A floor plan picture that shows every storey** (as most estate agents' plans do): **Find the
  rooms** tells the drawings apart, asks **Which one is this floor?**, and leaves out the paper
  between them. After **Add these rooms**, **Add it as the floor above** puts the next drawing on a
  new storey, its rooms and the picture moved to stand over the floor below.
- The online demo opens by itself: the house turns slowly and its roofs come off to show the rooms and
  who is in them, with a line on what to try (in its 14 languages), until it is touched. Its tour opens
  on the open house, its rooms lighting up one by one, and a chapter's title dims the house behind it
  so it can be read over a floor full of labels.
- After setting VirtuHome up, Home Assistant's dialog says where it is (the sidebar), and the setup
  text names the ways to get a home in.
- **House types come furnished and show in 3D while you choose.** Picking a house type shows it in
  the 3D view at once, its roofs off, and follows the width, depth and side as you set them; nothing
  changes until **Use this house type**. **With furniture** (on to start with) puts a sofa and TV,
  a table and chairs, kitchen units with a sink and cooker, beds, wardrobes and a bath or shower in
  their rooms, against walls that are free for them at the home's size.
- **The editor's Home tab folds into parts** under their headings (Getting started, Check my setup,
  Demo home, house type, import, Devices, Outside walls, Roof, Sun and weather, Floors, Energy,
  People, Top bar, Plan file, Help), instead of one long page. What the last step did is listed at
  the top.
- **A home just set up opens with its roofs off**, once, on the device it was set up on, so its rooms
  and devices are the first thing seen. The Roof button puts them back.
- **On a phone the buttons on the right keep behind one** (**More buttons**), leaving the screen to
  the house; Search stays out.
- A selected room starts with its **Name** and **Area**, in 3D and in the 2D plan, so rooms traced
  from a picture are named where they are tapped. A room still called Room 3 or New room takes the
  area's name when it is linked.

### Fixed
- First-time hints show where they belong: the editor's no longer stays after the editor closes, the
  one about tapping lights no longer shows over the editor, they keep clear of the editor's panel,
  and the editor's wait until the home has a room.
- The 3D view goes to the whole house when a new home gets its first rooms (rooms added from a floor
  plan picture used to leave it looking at a wall from close up), and again after the house grew or
  shrank in the 2D plan.
- The editor's 3D view on a home with no room yet says **Your home will show here** instead of
  showing an empty disc of ground.
- With the house shut under its roofs, motion and open doors inside are no longer marked on the roof.
  A leak, smoke or an alarm going off still shows.
- What Smart Setup did reads right for one device, door or room ("1 device is in an area without a
  room in the plan").

## 0.20.0

### New
- **Take the tour** in the online demo: a tour of about two and a half minutes with a voice, music and
  subtitles. A host shows you round the demo house at night: who's home, a room's scenes, then its sky
  through sun, rain, thunder, fog and snow. She makes it over in the editor, scans a room, and shows
  what the Security, Energy, Household and Wall Tablet add-ons do: the day played back with a doorbell
  clip and a phone alert, every room's power, the roof's solar and a what-if as the Energy sheet shows
  them, and a wall tablet with its screensaver and the doorbell. The add-ons' parts are previews: the
  solar scores are the Energy add-on's for the demo house, the rest are pretend numbers.
- The online demo and its tour speak 14 languages: English, German, Dutch, French, Italian, Spanish,
  Portuguese, Swedish, Danish, Norwegian, Polish, Czech, Turkish and Bulgarian. It opens in the one
  picked before, else the browser's, else the one where the viewer is (from the time zone, nothing is
  looked up); the globe in its bar changes it. The host has a recorded voice in English, French,
  Spanish, Italian and Portuguese; in the others she speaks English, with the subtitles in the
  language (a browser's own voices sound robotic). The demo house's rooms are named in the language, and
  VirtuHome's own texts follow where the app has them (German, Dutch).
- The editor's finishes are tiles that show what each looks like (bricks, wallpaper, herringbone…), the
  wallpapers in the colour picked, for floors, walls, the outside walls, upholstery, doors and windows,
  and roofs.

### Fixed
- Labels no longer flicker as the view turns: one giving way to another fades, and once gone it comes
  back only when there is room for it.
- The demo home's people have pictures (drawn portraits), as a Home Assistant user's own photos show
  in the rooms they are in and among who is home, instead of their initials.
- The demo house's drive runs up to the front of its side extension, where there was a gap outside the
  side door. Its garden has a pergola over a patio at the end, with a table and lamps.
- The demo house's solar panels are all on the south slope, three with two above them, instead of
  some on the north slope. Its roof window sits on the back slope clear of the hip, where it stuck out
  past it, and the garden fence closes the gap beside the side extension. The tour's what-if tries
  three more panels on the west slope.

### Changed
- The demo home's lights take the colour and brightness they are switched on with, and a new colour
  or brightness alone no longer makes a light pulse as if it had just been switched (as in Home
  Assistant, only a change of state does).
- A speaker or TV that's playing, and a robot that's cleaning or mowing, pulse only in their first
  minute, as everything else does; they still show over the whole house while they play or work.
  Music can play for hours, and its pulse kept a wall tablet drawing about ten frames a second all
  that time.
- Home Assistant 2026.11 has HACS built in as the Marketplace, so VirtuHome's texts now send you
  there (or to HACS on older versions): Edit → **Extras** has **Open in the Marketplace**, and Repairs,
  Check my setup, the README, the guide's install steps and the online demo's tour say so.

## 0.19.0

### New
- **Scenes and scripts** on a room's sheet: a button for each scene and script of the room's area
  (its own or its device's), and a tap runs it. A scene that locks, arms or opens a garage door asks
  first; scripts that need details are left out. Edit → **Selected** → **Scenes and scripts** hides
  some and adds others, also from another area or none.
- **Search** (the magnifier over the buttons on the right, or **/** on a keyboard) finds a room,
  device, piece of furniture or scene by its name in Home Assistant, an alias, its area or its entity
  id. Picking one goes there, opens the room's sheet and points the device out with a pulsing marker.
- **List of rooms and devices**: a new button on the right shows the house as a list of floors and
  rooms, with what their labels say, and the devices in them with their states. A room opens its
  sheet and a device switches as a tap on it does. It is how a keyboard or a screen reader gets
  around the house.
- Keyboard and screen readers: a ring shows where the keyboard is, sheets, menus and the sun and
  weather panel take the focus when they open and **Escape** closes them, every button and field
  has a name, and what a tap did and new alerts are read out once.
- **Gates that open**: a gate's **Opener** (a cover, lock, switch or contact sensor) opens and closes
  it in 3D, swinging to either side or sliding along the fence (**Swings**, **Slides**, **Flip
  hinge**, **Swing other way**). A tap on the gate asks first, with **Open**, **Close**, **Stop** and a
  position slider for a cover, as it can do them.
- **Awnings** (in **Garden**) run out and back with their cover, and a tap asks first like a gate's.
- A window's blind that reports a tilt is drawn as a **venetian blind** with its slats at that angle,
  and a **roof window** can have a **Blind**, and a motorised window's cover as its **Sensor**.
- Blinds, gates and awnings move smoothly (at a gate's pace while one only says it is opening or
  closing), draw nothing once they have stopped, and jump with reduce motion turned on.

### Changed
- VirtuHome needs Home Assistant 2025.4 or later (it was 2025.1). The Security extension's daily
  summaries are automations that need it, and HACS won't offer this version to an older Home
  Assistant.
- With reduce motion turned on in the device's settings, the view jumps instead of flying, markers
  and the alert banner don't pulse and sheets don't slide.
- **Tablet** graphics draws labels and buttons in nearly solid colours instead of frosted glass, and
  the labels that move with the house without shadows. Blurring the house behind each of them again
  on every frame costs a wall tablet's graphics a lot while the house turns, most of all in a floor,
  which has a label per room.
- `?bench` then turns the house again without the frosted glass, with nothing over the house and at
  half the resolution, and says what holds the device back: the pixels it draws (fill rate) or the
  labels and buttons put together over the house (compositing).
- Text that was hard to read got darker or lighter: grey text and blue buttons by day, the red
  alert banner, and buttons at night now have dark text on the light blue.
- In the editor, the drawer keeps the focus on the field you changed, and **Close without saving?**
  and the other questions start on **Cancel** and close with **Escape**.
- The pictures in the guide and the README show VirtuHome as it is now. They are made from the demo
  home, so they no longer go out of date.

## 0.18.0

### Changed
- Extensions come with **VirtuHome Pro**, an integration of its own installed from HACS. While it
  isn't installed, Edit → **Extras** explains it and has **Open in HACS**; once it is, its licence
  key, trials and extensions show there as before. **Check my setup** calls its check **Extensions**.
- VirtuHome itself has no licence code any more, downloads nothing and loads no code from outside
  its repository. A licence key from an earlier version carries over to VirtuHome Pro with its
  trials, extensions and their automations; until VirtuHome Pro is installed, Repairs says so. The
  integration's options (the licence server) moved to VirtuHome Pro, and so did the licence part of
  the diagnostics file and the repair for a licence that hasn't renewed.
- The dashboard card's resource is `/virtuhome_static/virtuhome-loader.js`, served by VirtuHome
  itself. VirtuHome no longer writes a loader into the `www` folder, and removes the one older
  versions put there (`www/virtuhome/card-loader.js`). A dashboard opened while Home Assistant is
  still starting can show "Custom element doesn't exist: virtuhome-card" until the page is reloaded.

### Fixed
- Each card and panel that opened looked for the extension files on disk while Home Assistant
  waited, which could hold everything up on a slow SD card.
- A card or panel that couldn't load its 3D engine (Home Assistant restarting, a dropped connection)
  tries again every 5 seconds for 10 minutes, instead of staying on "VirtuHome could not load".

## 0.17.0

### New
- Measuring a device: add `?bench` to the VirtuHome panel's address (`/virtuhome?bench`) and it
  times the first frame, turning the house and a floor, and tapping rooms, then shows the numbers
  and writes them to Home Assistant's logbook. For reporting how a tablet does.
- **Try it free** under **Available extensions** (Edit → **Extras**): an extension that can be
  tried works in the home for its trial days with no key, beside any licence, shows the days left,
  and stops at the end with a note in **Check my setup**. Once per extension and Home Assistant.

- Washing machines, dryers and dishwashers link to their appliance (Home Connect, Miele, LG ThinQ,
  SmartThings, a running sensor or a smart plug's power): the display glows while it runs and a label
  says the programme and time left, **Paused**, **Done** or **Needs attention**. Smart Setup links
  one already drawn to the appliance named like it.

- VirtuHome's problems in Home Assistant's **Settings → System → Repairs**: the dashboard card's
  resource missing (with a fix), links to entities that are gone, an extension that can't load, and
  a licence that hasn't renewed for 30 days. Each goes away once it's put right.

- Help where you need it: a **?** on each sheet and beside the editor's tabs opens that part of the
  guide; first-time hints, once each (Edit → **Home** → **Show hints again**); and **What's new**
  after an update, once, for administrators in the sidebar (Edit → **Home** → **What's new**).

- German and Dutch: everything VirtuHome shows, and Home Assistant's own screens for it (setting up,
  options, Repairs), follow the language in your Home Assistant profile. Numbers follow it too.

### Changed
- The licence server is reached at `license.virtumaps.com`, and at its first address when that can't
  be reached. A licence server set in the integration's options is still the only one used.

### Fixed
- The map button said **Temperature map** after the page loaded, though the home had air quality
  maps too, until a sensor changed; and a robot lined up with the plan was first placed only then.
- On a new Home Assistant 2026.11, dashboard cards showed "Custom element doesn't exist: virtuhome-card"
  until the next restart: its Marketplace makes the `www` folder while Home Assistant starts, and
  VirtuHome took that to mean `/local` was served already.

## 0.16.0

### New
- Air quality maps beside the temperature map: **CO₂**, **Humidity**, **Fine particles (PM2.5)** and
  **VOC**, from a sensor placed in each room or of its area. The map button steps through those the
  home has sensors for, a legend gives the bands, and the colours are safe for colour blindness. A
  room whose air needs something doing says so on its label ("CO₂ 1,640 ppm").
- The temperature map has a legend too, from 16° to 26°.
- Robot vacuums and mowers move on the plan while they work, with a soft trail where they have been
  this run: from a map camera with the robot's position (Xiaomi Cloud Map Extractor, MQTT Vacuum
  Camera), Valetudo's map data, or a mower's GPS tracker. **Its map** (Edit → Selected) lines the
  robot's map up with the plan from two spots. Robots without one stay at their dock, their pin
  showing what they do (red on an error). Smart Setup places mowers on their lawn.

- The alarm chip opens an **Alarm** sheet: each panel with what it covers, the doors and windows
  open there, and arming or disarming that asks first, with the code when the panel wants one. Rooms
  with a door or window open are tinted orange while it arms (and after Alarmo couldn't arm); when it
  goes off, the view goes to what set it off (Alarmo's sensor, or the last to go on before) and tints
  its room red.

- Warnings: a banner when it rains, or rain is forecast within the hour, while windows are open
  (naming them and tinting their rooms; a window can be marked out of the rain), and on a power cut,
  with the battery left (from a grid status sensor picked under Energy, a UPS on battery, or the
  grid's power gone while the battery still reports).

- Guide: the Wall Tablet extension's screen control (on when someone is near, brightness) and
  screensaver, and Fully Kiosk's JavaScript interface.

### Fixed
- A page left open while VirtuHome was updated did nothing when Edit was pressed (its editor had
  gone with the old version). It now says part of VirtuHome didn't load and reloads when tapped; the
  same for the demo home and the Realistic look.
- **Show all** and the floor buttons cut the driveway or garden off at the edge of the screen: they
  now fit the garden, driveway and fences too (only so far beyond the house, so a long garden doesn't
  shrink it), with what is shown in the middle of the view.
- Room labels were cut in half at the edge of the screen and could sit over the buttons along the
  top. They now slide in to stay whole, and hide rather than cover a button.
- The error reports kept for the diagnostics took a name out of the middle of words (`Failed` became
  `Fai<name>` when something was called "LED"): names now go only as whole words.
- Check my setup names the rooms that aren't linked to an area.
- The room panel of the demo home writes values as Home Assistant does (units, decimals, "–" when
  unavailable).

## 0.15.0

### New
- Wall switches and sockets (**Devices** in Add furniture and decor): 1 to 4 **Gangs**, each linked to
  a light, switch, fan or toggle helper. Each gang lights up while it is on; a tap switches a
  one-gang switch, and with several a small menu by your finger switches each one. Smart Setup puts
  a wall switch beside its room's door (on the side away from the hinges) and a smart plug on a
  socket, a gang for each of the device's switches.
- Wi-Fi access points (on the ceiling) and mesh Wi-Fi points: linked to an entity of the access
  point, they glow soft blue while it is online and red while it is offline or unavailable.
- Ceiling fans, with or without a light: linked to a fan (or the switch it is on), their blades turn
  with its speed while it runs, more slowly drawn at the Tablet level, and hold still while it is off.
  The light (**Light**) works as a lamp, and a tap offers the fan and its light. Smart Setup hangs a
  fan on its room's ceiling, with its light when the device has one.
- Air conditioners: a split unit for the wall and its outdoor unit, linked to a `climate`. The unit's
  louvre shows what it does (blue cooling, orange heating, white fan, green drying) and its room is
  tinted while it cools, heats or blows. Smart Setup puts one that cools high on its room's outside
  wall, with its outdoor unit on the ground outside. An air conditioner never warms the whole home
  the way the house's one thermostat does.
- Radiators, column radiators, towel rails and underfloor heating glow while what they are linked to
  heats: a thermostat or radiator valve that is heating, a valve that is open, a switch that is on.
  Radiators can now be linked to a thermostat or valve. One linked to a radiator valve makes it the
  room's thermostat; one linked to the house's thermostat, a valve or a switch warms only its room's
  glow, and the room's label keeps its own temperature.
- Smart locks on their doors: pick a door's **Lock** (Yale, Nuki, Ultion, Aqara or any other `lock`)
  and a small badge on the door's handle side shows it locked (green), unlocked (orange), jammed or
  unavailable. A door that is open while its lock says locked shows as a problem in red. A tap on the
  badge asks first, then locks or unlocks, asks for the code when the lock needs one, and offers
  **Open the door** where the lock can pull the latch. Smart Setup puts a "front door" or "back door"
  lock on that door, another lock on its room's outside door, and moves a lock placed as a pin onto
  the door nearest it.
- What TVs and speakers play: a TV shows the title (and series or artist) of what it plays over its
  screen, with the artwork when Home Assistant has it, or its app or source while it is on; a
  speaker shows the title and artist while it plays. A tap on it plays or pauses, a long press opens
  its dialog. New **Smart speaker**, whose light ring glows softly while it plays.
- Hot water cylinders and water heaters show their temperature over them (**52.0° → 55°**, what it
  is and what it heats to), from a `water_heater`, a thermostat or a temperature sensor.
- Extensions can light up a piece of furniture and put a tag over it, such as a bin on the evening
  before it is collected; a tap on the tag or the piece goes to the extension.

## 0.14.0

### New
- **Readings**: any sensor's value in a small label on the plan, with an icon for what it measures:
  the garden's temperature, the pond, the water tank, a weather station. Edit → Devices → **Add a
  reading** puts one in the selected room or garden area (else its area's room); drag it where it
  goes. Sensors placed as devices now show their value this way, and **Show** on any device picks its
  value or an icon. Numbers follow the sensor's display precision and unit, an unavailable one shows
  "–", and a tap opens its dialog. Readings show with their floor, never in the whole-house view.
- **On its label**, for each room and garden area in Edit → Selected: pick which values show under
  its name and in what order. Temperature and humidity are still there by default and can be hidden;
  any of the area's sensors, or any other entity, can be added. The **Temperature sensor** and
  **Humidity sensor** a room's label (and the temperature map) read can now be picked too.
- Values in the top bar: Edit → Home → **Top bar** keeps up to 6 entities' values beside the floor
  buttons (the outside temperature, the price now, the next bin day), and a tap opens one. Cards show
  them too, or their own with the new `chips` option (in the visual editor as **Values in the top
  bar**).
- Extensions can add automations to Home Assistant, so alerts such as "the garage is still open"
  work with no screen open. Nothing is added until you agree in a window that shows what the
  automation does, its settings and where its notifications go. It then shows in Settings →
  Automations like any other, and goes when the extension does. Extensions never run their own code
  in Home Assistant: the automations come from blueprints signed with the extension.

### Changed
- What you bought keeps working: a paid extension keeps loading the version you have after the
  licence's renewal date, even if the licence server can't be reached or is gone; only new versions
  need a renewal. A VirtuMaps installation's licence that has ended keeps its installed versions.
  Trials stop at their end date, and a refunded or revoked licence at its next renewal. Extras and
  Check my setup say which it is.

### Fixed
- Leaving VirtuHome for another dashboard left its 3D house behind in memory: every visit to the
  panel, and every return to a dashboard with the card, kept another scene and graphics context, so
  a wall tablet got slower with each page change. Ten seconds after it leaves the page, a view now
  lets all of it go and is made again when it comes back (not while the editor is open).
- **Own power** in the energy sheet showed 0% on a day the battery charged from the grid overnight,
  because all the power bought counted as the house's. It now counts, hour by hour, only what the
  house itself took from the grid, the way Home Assistant's self-sufficiency gauge does.
- On a phone, the editor's drawer covered the buttons on the right (walls, graphics and the others);
  they now stay above it, beside the house.
- On a phone, Home Assistant's menu button covered **House** in the sidebar's top bar, so tapping
  House opened the sidebar. The top bar now starts after it.
- On a short view (a dashboard card, a phone on its side) the buttons on the right slid under the
  people and lights chips; they now stay below them and make a second column when they don't fit.
  On a phone, a leak or smoke banner covered the people chips; it now sits under them.
- At night in the Standard and Tablet looks, a garden with someone in it (or a camera seeing a
  person) turned khaki, with brown fences, as if a dim yellow lamp lit all of it. A room's soft glow
  for someone there, heating, cooling or an alert now tints what it covers without lighting it up,
  so the lawn stays green and dark things stay dark.
- While a motion sensor's marker pulsed, the view could draw up to 60 frames a second instead of
  a calm 10 to 20, a little faster with every change in the house (a wall tablet's battery and
  warmth). It draws the pulse at its own pace again.
- Let's get your home in drew the empty view 60 times a second for as long as it showed. It draws
  nothing now until there is a house.
- Tapping a room on a phone, or a tablet held upright, came in so close that the room didn't fit
  across the screen. It fits now.
- On a phone, Edit's drawer covered the house in 3D. The house now shows above it, as the 2D plan
  does.
- A room's **Doors and windows** in the editor called openings "passage" and garage doors "garage",
  and the undo history said "Move a passage". They have their names now.
- The close buttons of the room and energy sheets have a name for screen readers, the demo's rows
  of devices can be reached with the keyboard, and a closed sheet can't be tabbed to any more (that
  pushed the whole view up off the screen).
- A card in a panel view was 440 pixels high instead of filling the view (unless **Fill the
  screen** was on): it didn't see the panel view it was in. It fills it, as the guide says.
- The 2D plan's hint for a home with no floors yet ran off both sides on a phone, or a tablet held
  upright beside the editor. It is in lines that fit now.

## 0.13.0

### New
- Bins and post boxes for the garden: wheelie bins (140, 240 and 360 l), a communal bin, a food
  caddy and a recycling box, each with the **Waste** it holds and a **Lid** colour, starting in the
  colours bins for that waste have in your home's country. A post box (on a wall or a post) or a
  parcel box can have a **Post sensor**, and its window glows while it holds post.

## 0.12.0

### New
- **Look at the demo home**, under Let's get your home in and in Edit → Home, opens the demo house
  in the sidebar with pretend devices that change by themselves: tap the lights, doors and blinds and
  try the temperature map. A banner says it's a demo, with **Start my own home** and **Close**. It
  never saves, switches nothing in Home Assistant and leaves your plan as it was. Its code is only
  downloaded when it is opened. In the online demo, too, the devices now change by themselves.
- The user guide as a website at virtumaps.github.io/virtuhome: a page for each part, with its
  sections at the top and the contents beside it, and search. It reads well on a phone, in light or
  dark and without JavaScript. It is rebuilt from docs/GUIDE.md with each release, keeps the guide
  for the version before, and **How** in Getting started opens it.
- When the house can't be drawn, the card or panel says "Something went wrong drawing the house"
  with **Copy details** and **Reload** instead of staying blank. Copy details leaves out the names
  of rooms, areas, devices and people, entity ids and web addresses.
- The diagnostics file holds the last 50 errors the cards and the panel ran into (where, the error,
  the version, the graphics level and the browser), with names, entity ids and web addresses
  taken out.

### Fixed
- Check my setup no longer calls the dashboard card a problem just after Home Assistant restarts
  (after an update it still named the version before). It says it's checking until Home Assistant
  has finished starting, and looks again by itself.
- An extension that goes wrong no longer stops the house: its room colours, labels, roof colours,
  buttons and listeners are left out and the rest keeps working.
- When the browser drops the graphics (the graphics card resets, a tablet wakes from sleep), the
  house is drawn again by itself, on a new canvas if the browser doesn't give the old one back.

## 0.11.0

### New
- Cosy dusk and dawn: with Realistic and Ultra graphics the evening goes from day to night
  gradually. The low sun turns golden, the sky and its light go rose and then blue, the moonlight
  fades in once the sun has gone, and lit rooms glow more as it gets dark (window glow and lamp
  halos fade in too), and the same way back in the morning. A warm haze closes in on the garden
  around sunset. With Tablet and Standard graphics the sky behind the house takes sunset's colours.
- A new day or night look fades in over the old one instead of switching at once.

### Fixed
- Sunset and sunrise flashed white and then flickered: for a moment after sunset the day look lit
  the house with its studio sun, and the change of look rebuilt the whole house. The realistic look
  no longer rebuilds anything when day turns to night.
- Rain and snow only started to fall after the house was redrawn (another floor, an edit), not
  when the weather turned.
- The moonlight no longer jumps as the moon rises or sets.

## 0.10.0

### New
- Start from a house type: a two-bed mid-terrace, three-bed semi-detached, four-bed detached,
  two-bed bungalow, two-bed flat or open-plan single storey, with its storeys, rooms named like Home
  Assistant's usual areas, doors, windows, stairs, garden and roof. Fit to my home stretches it to
  your home's outside width and depth (doors, windows and stairs keep their size) and mirrors it,
  or picks the side a semi joins next door on. Smart Setup then links the rooms to areas and places
  the devices. Offered on a new home, in Getting started and in Edit → Home.
- Import Sweet Home 3D homes: Edit → Home → Import a scan or plan… takes .sh3d files (saved by
  Sweet Home 3D 5.3 or later). Levels become floors, rooms come in on the middle of their walls,
  doors and windows keep their size, sill and hinge side and go to the room they open into,
  furniture and lights become built-in pieces (anything else a plain box), walls on no room edge
  stay, curved ones as short straight pieces, and north comes from the compass.
- Import plans from other programs: Edit → Home → Import a scan or plan… also takes a plan in a
  simple JSON format (rooms as corner lists along the wall middles or the inner faces, doors and
  windows by a point, furniture by type or name; described in docs/import-format.md with a prompt
  that turns a floor plan picture into one with an AI chat).
  Furniture without a match comes in as a plain box. An import is one step to undo, and its report
  says what came in and what was left out.
- A first run that needs no guide: a new home shows Let's get your home in with four ways to
  start (trace a floor plan picture, start from a house type, import a scan or plan, or draw it),
  and each opens the editor on that step. Edit → Home then has Getting started: getting the home in, linking rooms to areas,
  placing devices, setting north, putting the house on a dashboard and (optionally) a wall tablet,
  each with a button that does it. Steps tick themselves off as they are done; north, the dashboard
  and the tablet can be ticked by hand. Hide this list puts it away. People who can't edit are
  told who can set VirtuHome up.
- An online demo at virtumaps.github.io/virtuhome/demo: the demo house in any browser, on a phone or
  a computer, with no Home Assistant. Everything works except saving. It is rebuilt with each release.
- Find the rooms in the 2D plan's floor plan picture: once its scale is set, VirtuHome finds the
  walls in the picture and offers the rooms it sees, with their doors and windows, to tick and add in
  one go (one Undo takes them away again). It works in the browser; the picture goes nowhere.
- People in their rooms: when a room tracker knows where someone is (Bermuda, ESPresense through
  mqtt_room or the ESPresense Companion), their picture or initials show over the room's name, and in
  the house view over the room, and the room glows softly. Tap a face for the person's dialog. The
  room's sheet says who is here, and the avatars in the corner name the room. Each person's tracker is
  found on their devices or by its name; Edit → Home → People picks another, or none, and **Show
  people in their rooms** turns it off. Replays of the past never show rooms, only home or away.
- A motion or presence sensor (an Aqara FP2, Everything Presence or Apollo mmWave sensor) placed in
  the plan counts for the room it is in, like a thermostat; one that isn't placed counts for its area.
- Renamed entities are followed: the plan keeps the Home Assistant registry id of every entity it
  links (devices, furniture, doors and windows, room sensors, solar strings, energy, weather, people),
  so a link survives a new entity id. Links to entities that were removed or re-paired are listed in
  Edit → Home → Check my setup, with the likely replacement (the same device, or a like name in the
  same room) to Relink one by one or all at once, or another entity to pick.
- Check my setup, at the top of Edit → Home: missing entities, rooms without an area and areas with
  devices but no room, the dashboard card missing or an old version still loaded, graphics that
  stepped down by themselves and why, extensions that need a newer VirtuHome or a licence that
  expired or couldn't renew, and what was repaired while loading the plan. Each comes with a fix
  where there is a safe one, and nothing changes until it is pressed. A red dot on Edit shows when
  something doesn't work, and the diagnostics file says how many things each check found.

### Fixed
- The editor opens on browsers older than Chrome 98 and Safari 15.4 (older wall tablets and iPads); it
  stopped with an error there before.
- On a wide screen the Graphics menu opened far from its button, in the middle of the view; it sits
  beside the buttons again (and left of the editor while editing).
- The greenhouse's door and floor flickered where its glass lay on the frame, and a pane ran across
  it at the eaves. It is glazed properly now, with a sliding door and a path of slabs down the soil
  inside. The windows and glass doors of sheds, summerhouses, log cabins and garden offices
  flickered the same way and no longer do.
- Dragging something with glass in it (a greenhouse, a summerhouse, a shower) left its glass behind
  until it was let go; the glass moves with it now.


## 0.9.0

### New
- Add a floor without a scan: Edit → Home → Floors → Add a floor puts a storey on top, and the 2D
  plan shows the floor below faintly to draw its rooms over. A floor can be removed too. A roof's
  Sits on moves it, with everything on it, onto another storey.
- A user guide, [docs/GUIDE.md](docs/GUIDE.md): installing, getting a home in by scanning, drawing or
  tracing a floor plan, placing devices, looks, the garden and roof, energy, the sun and weather,
  wall tablets, the card's options, extensions, a FAQ and troubleshooting.
- Solar panels can have their real size: tap the panels and pick a common size, or type the length
  and width in mm from the label on the back of a panel. The array is sized from it, and Fill the
  slope fits as many as there is room for. A new size changes every array of the same panels, and
  new panels take the size and power of those already on the roof.
- Patios in the popular materials: Indian sandstone, porcelain, concrete slabs, slate, granite,
  limestone, travertine, block paving, clay pavers, granite setts, crazy paving, resin bound and
  tarmac. Each comes in its usual colours (or any colour), patterns (random, grid, staggered, third
  offset, herringbone, basketweave) and slab sizes, with a joint colour, laid along, across or
  diagonally, and with an optional border of setts, blocks, clay pavers, porcelain or sandstone. Paths
  and driveways take the same materials; gravel areas take the colour of their stones. Patios laid
  before show as Indian sandstone and paths as grey block paving until something else is picked.
- Decks in softwood, cedar, hardwood or composite boards, in their colours and widths, laid along,
  across or diagonally, with an optional picture frame of boards round the edge.
- Raised patios and decks: set the height, and a raised patio's sides (brick, stone, render or
  sleepers). Add steps down from any open side, and a railing round the open sides (spindles, glass,
  railings, post and rail, slatted or picket) with a gap at the steps. Spindles is a new fence style
  too.
- Pergolas: timber (open, slats, a glass roof, a canvas sail or climbing plants on top), louvred
  aluminium, a pergola on a wall, a gazebo with a hipped roof, a garden arch and an arbour with a seat.
- Sheds and garden buildings: apex, reverse apex and pent sheds, a summerhouse and a log cabin with a
  porch, a garden office, a metal shed and a greenhouse. Pick the roof (felt, shingles, corrugated
  sheet, rubber or a sedum green roof), where the door is or double doors, how many windows, and the
  trim's colour as well as the cladding's.
- Planters: trough, raised bed, cube, round, tall and tiered, made of timber, sleepers, painted wood,
  corten or galvanised steel, fibreclay, terracotta, brick, stone or rattan, planted with flowers,
  shrubs, grasses, lavender, herbs, vegetables, a topiary ball, a small tree or just soil.
- Edit → Rooms → **Add a patio** and **Add a deck**. A lawn's panel has **Add to this garden**: a
  patio, a round patio, a deck or a path in the middle of it, **Draw a patio** in the 2D plan, and
  the garden's furniture and plants. A rectangular area's size, or a round one's width, can be typed.
- Heating per room: a room with a thermostat or radiator valve shows its temperature and setpoint under
  its name, "20.5° → 21°" (warmest setpoint when it has several), in orange while it heats, and the
  room glows softly warm. With one thermostat for the whole home, as most homes have, every room glows
  while the heating is on. Tap the temperatures for the thermostat's dialog; the room's name still
  opens the room. A thermostat counts for the room it is placed in, else for its area's rooms.
- Rooms with a thermostat or valve but no temperature sensor show on the temperature map too.

### Fixed
- Activating a licence key no longer sends the home's name from Home Assistant to the licence
  server: only the key and an anonymous code for the installation.
- Solar panels on a roof look dark in the realistic look, as anti-reflective panel glass does; they
  used to mirror a bright sky almost white.
- With the roofs on, taps no longer reach what is inside the house: a tap on a solar panel used to
  pick a light, a camera or (in the editor) a sensor under the roof that happened to be near it on
  screen, and a tap on a window went through the glass to whatever stood behind it. Doors, windows
  and the garden still take taps: in the editor a window's pane selects the window, and in the view
  it opens the window's sensor, or the room behind it.

## 0.8.0

### New
- Roofs: gable, hipped, half-hipped, Dutch gable, pyramid, mansard, gambrel, lean-to, flat (with
  eaves or a parapet), butterfly and M-shaped, with ridge and hip tiles, fascias, soffits and gutters.
  Coverings: concrete and clay plain tiles, slate, clay pantiles, thatch, standing seam metal, mineral
  felt, rubber, fibreglass, lead, sedum and conservatory glass, in the realistic look too. Semi-detached
  and terraced roofs are cut off at the party wall.
- Edit → Home → Roof works the roofs out from the plan: a main roof over the top storey, and a lean-to
  (or a flat roof when deep) over each part of a lower storey that stands against the house. It sees
  from the walls whether the house is detached, semi-detached or terraced.
- On a roof: solar panels (on the sunniest slope, as many as fit, shining with their string's power
  sensor), roof windows (centre-pivot or conservation, lit from the room under them at night), chimneys
  with pots, box, gable and hipped dormers, and roof lanterns. Drag them along the roof.
- A roof button beside the view takes the roofs off to look in from above. With the roofs on, the
  whole-house view shows the storeys standing together as the house does outside.
- Extension API 4: the roofs' slopes and solar panels, what can shade them, the home's location and
  north, and colours painted over the roofs.

## 0.7.0

### New
- Trace a floor plan picture in the 2D plan: put an estate agent's plan (or a photo of a sketch) under
  a floor, set its scale by clicking both ends of a wall you know and typing its length (metres, or feet
  and inches as the plans give them), then draw the rooms over it. Drag it into place, fade it or turn
  it. Only the 2D plan shows it, and Home Assistant keeps it for signed-in users only. A picture that
  isn't a JPEG or PNG, or is very large, is turned into a smaller JPEG first.
- Download diagnostics (Settings → Devices & services → VirtuHome → ⋮): versions, the plan's size and
  counts per floor, linked entities that no longer exist, the dashboard card's resource and the
  extensions, for attaching to an issue. Names, entity ids and the licence key stay out of it.

### Fixed
- Picking a garden area or the driveway flies the view to it, as it does for a room; it used to stay
  where it was.
- A new home's Edit button can be tapped: the "No home yet" text lay over it, so a fresh install
  couldn't start editing.

## 0.6.0

### New
- The sun where it really is. VirtuHome works out the sun's and the moon's position itself from Home
  Assistant's home location (to a tenth of a degree, the same as `sun.sun`), every minute and for any
  moment, so the realistic look's shadows fall as they do outside at every hour and season: long and
  low in winter, short at midsummer.
- Light comes into rooms through their windows and open doors. For the sun every wall stands at its
  full height (the cutaway only lowers them for you), each storey has a ceiling, and closed blinds keep
  the sun out. Storeys hidden above the one you look at still shade the garden.
- The weather from a weather entity (Met.no's `weather.forecast_home`, or the one picked): clouds dim
  the sun and soften its shadows, the sky turns grey or dark, fog closes in, rain falls and wets the
  paving, the drive and the garden (it stays wet for a while after), snow falls and lies on what faces
  up, plants sway in a strong wind, and a storm flashes now and then (not with "reduce motion"). With
  solar panels, what they make now against what they made in clear sun lately tells whether the sun
  is out right now. Replays show the weather of their moment.
- The sun and weather button: the house at any date and time of day (midwinter, midsummer, sunrise,
  noon, sunset…), a day played through, and the weather picked by hand. "Now" goes back to live.
- Edit → Home → Sun and weather: which way the top of the plan faces, on a compass to drag or as a
  bearing, or **Line up with the map**, which turns the plan to match the building's outline on
  OpenStreetMap (it sends Home Assistant's home location to a public OpenStreetMap server). The 2D plan
  has a north arrow to drag. Also: the weather entity, and the weather on or off.
- Scans from House Scan carry the phone's compass reading: an imported scan faces its own way.

### Changed
- The realistic look no longer keeps the sun at least 18° up, and its shadow covers the house as the
  sun sees it, so low-sun shadows are no longer cut short. Clear days have more contrast between sun
  and shade; rooms keep their light.
- The Tablet and Standard looks show the weather in their sky (greyer under cloud, darker in a storm)
  and white ground under snow.

## 0.5.0

### New
- Fences and garden walls in 15 designs: closeboard, lap panel, slatted, venetian, hit and miss,
  louvre, composite, trellis, picket, post and rail, railings, estate fencing, palisade, glass and a
  brick wall with piers. Any height and colour; timber, concrete or metal posts at any spacing; a
  concrete gravel board and a trellis topper on timber panels; single gates and double driveway
  gates in the fence's own style. Draw them with the fence tool in the 2D plan, or tap "Fence round
  it" on a garden area to fence every edge that isn't along the house. Drag their points in 3D or 2D,
  add corners with the +s, or drag a whole fence.
- Cameras are models of their kind where they hang: a camera on a bracket against its wall (its body
  turned to where it looks), a dome on the ceiling, a doorbell flat on the outside wall, or a camera
  on a stand on a table or the floor. Tap one for its live picture; a pin floats over it while it sees
  motion.
- Edit → a camera: its field of view and reach.
- Asphalt driveways: Edit → a driveway → Surface picks block paving or asphalt.
- 2D plan: a corner tool. Click the edge of a room or garden area where the new corner goes (it lines
  up with other corners and the grid along the edge) and drag it into place.

### Changed
- Every camera shows what it sees, also in the whole-house view and in the editor. A camera without a
  direction looks away from its wall (a dome all round), and the view is a clear glow on the floor
  with an outline and a faint beam from the lens, stopping at the first walls. It is red while the
  camera is live or sees motion and grey while it is offline. Before, a camera without a direction
  showed nothing and the view was too faint to see indoors.
- In the editor, furniture, devices, doors and windows move only once they are selected: tap or
  click one first, then drag it. Dragging anything else turns the 3D view (or moves the 2D plan),
  so turning the view no longer shifts a piece by mistake.
- A selected room or garden area has a + in the middle of each edge: drag it out to where the new
  corner goes, or tap it for a corner in the middle of that edge. This replaces the Add a corner
  button, which always split the longest edge, often on the far side of the shape.
- Block-paved driveways are laid in herringbone with brindle blocks. Before, a driveway was the
  path's paving, only larger.
- "Same style on every door" (and window) copies the style and glazing bars too, not only the
  finish and colour.
- Barn doors can hang on either side of their wall: Edit → the door → Hangs.
- Stairs: each step is a wooden tread with a small nosing on a white riser. A picked colour changes
  the treads only; before, every other step was darker.
- A deck stands raised, level with the floor inside, with board sides down to the garden, and can
  be tapped and resized even where it lies inside a lawn.

### Fixed
- A closed door leaves a 4 mm gap all round with a door stop behind it, so no daylight shows past the
  handle side (it was a 3 cm gap). French and side-hinged garage doors meet the same way.
- Saving twice in one editing session no longer says someone else saved the plan in the meantime.

## 0.4.0

### New
- Car charging: EV chargers (Ohme, Zappi, Hypervolt, Pod Point, Wallbox, Easee, OCPP and others) are
  found by themselves. The energy sheet shows the car next to the house with what it draws, a card
  per car with its battery, the level and time it charges to, what the charger is doing and its
  charge modes to pick from (and Approve for a charge that waits), and today's energy into the car.
  The corner chip shows the car's battery while it is plugged in. The charger and the car's battery
  can be changed in Edit → Home → Energy.
- An EV charger (on the wall or on a post) to place on the driveway: its light is green while
  charging, blue while plugged in and amber while waiting. A car's charging port lights up the same
  way, and the driveway's label says how full the car is.
- Place devices automatically puts the charger on the house's wall at the driveway with a car in
  front of it, instead of the charger's switches as plugs. The car takes the shape and size of the
  charger's car when it names a popular one (Nissan Leaf, Tesla, MG4, ID.3, Ioniq 5…).
- Cars come as a hatchback, saloon, SUV or estate, with wheels, lights, plates and mirrors (the old
  boxy car becomes the hatchback). "Shape it like…" in Edit fits a car to its charger's car.
- A car can be shown only while it is here: while plugged in, or while a tracker (a tag in the car,
  the car's own integration) or a sensor says so. Away, it is left out of the 3D view.
- Extension API 3: replays of the past. An extension can show the house as it was at any moment
  from Home Assistant's history (doors, windows, lights, motion, cameras, the alarm and who was
  home, day or night as it was then), while live states wait and nothing can be switched. It can
  also ask where an entity is in the plan and move between floors and rooms. The Security
  extension's timeline uses it.
- Dev harness: the demo house has a pretend day of history to replay, and an alarm.

## 0.3.1
- Nothing changes in VirtuHome itself. Releases are now also checked with Home Assistant's hassfest.

## 0.3.0

VirtuHome is now licensed under the GNU GPL v3 (it was PolyForm Shield). The paid extensions are
unchanged.

### New
- Solar, battery and grid: a chip in the corner with what the panels make (or the house uses after
  dark) and the battery's level, and an energy sheet with the power flowing between solar, battery,
  grid and the house, the price now (with Octopus and other tariff sensors) and today's totals. The
  sensors are found from Home Assistant's energy settings and can be changed in Edit → Home → Energy.
  Card option `energy: false` hides it.
- Solar panels to place in the garden or on an outbuilding; their cells shine with the house's solar.
- Doors and windows have styles, finishes and colours. Doors can be flush, panelled, glazed, French,
  sliding glass or barn doors. Windows can be casement, tilt and turn, top-hung, sliding sash,
  sliding or fixed. Garage doors can be up and over, roller or side-hinged. Frames and leaves come
  in painted wood, uPVC, aluminium, oak, light wood or walnut, in any colour, with glazing bars if
  wanted. They open inwards or outwards, and "Same finish on every window" copies a look house-wide.
- Windows open in 3D when their contact sensor does, as doors already did: casements swing, tilt
  and turn windows tilt in, sashes slide up, sliders slide across and garage doors roll up.
- Staircase balustrades: spindles, slim bars, glass or a solid panel, in white primed, pine,
  softwood, oak, walnut, black metal or steel, on either side or both.
- Doors and windows can be tapped in 3D to edit them, and dragged along their wall.
- Extension API 2: tool buttons, room tints and texts, and the house's energy (the Energy extension
  colours rooms by their power and lists the biggest users).

### Better
- Furniture keeps out of walls and other furniture when it is moved, turned or resized, and slides
  along what it meets. A chair still tucks under a table, and a vase still stands on a sideboard.
- Dragging stays smooth: the piece moves on its own, and only its storey is rebuilt when it is
  dropped. Materials and textures are kept between edits instead of being rebuilt.
- The selected piece's blue dot can be grabbed even when something stands in front of it.
- Backspace or Delete removes the selected piece, device, door or window.
- Save is greyed out while there is nothing to save.
- Edit mode keeps the walls the way the walls button has them, instead of always lowering them. A
  selected door or window's wall slides up to full height, so it is seen whole.
- The walls button shows which mode it is in: smart cutaway, low or full height.

### Fixed
- Flickering where two surfaces met: door thresholds, window boards on their sills, the walls over
  doors and windows once walls are lowered, door and window frames at the cut, a bath's water, the
  top step under the landing, kitchen worktops in a run, walls where a straight wall is split,
  overlapping garden areas, and the parts of sofas, armchairs, shelves and beds.
- Wall cupboards, pictures and ceiling lamps no longer drop to the floor after saving. The
  integration stored a missing height as 0; plans saved like that are repaired when loaded.
- A wall's end is no longer open when the wall it meets slides down in the cutaway.
- A garden area's corners can be dragged whichever storey was shown last.
- The selection's blue dot no longer stays behind after closing the editor.

## 0.2.0

### New
- Graphics levels: Tablet, Standard, Realistic and Ultra. Realistic adds textured materials, light
  from the sky and the real sun with soft shadows; Ultra adds ambient occlusion and glow. Automatic
  picks per device and steps down when the view gets slow; each device can pick its own level.
- Finishes: floors (woods, herringbone, tiles, marble, carpet…), wall paint and wallpaper with any
  colour, and the outside walls in brick, render, stone, cladding or concrete (per storey too).
- About 110 pieces of furniture and decor, in families whose styles can be swapped (a sofa for a
  corner sofa or a Chesterfield), with any colour, upholstery (fabric, linen, velvet, bouclé,
  leather) and mirroring. Plants, pictures, mirrors, gym kit, kids' things, garden furniture, cars.
- 2D plan editor: every wall measured, corners and walls dragged with snapping and guides, lengths
  typed in, rooms drawn, doors and windows placed and slid along walls, furniture turned by a handle.
- Live: alert banner for leaks, smoke, gas and a triggered alarm; who is home; lights-on count that
  turns them off; temperature map; camera view cones that stop at walls and turn red on motion.
- Scan import picks furniture styles from RoomPlan (corner sofas, stools, round tables, bookcases…)
  and adds the decoration House Scan found or was told about (`detections.json`).

### Better
- Undo and redo are proper buttons with keyboard shortcuts, and say what they undo.
- Overlapping room labels make way for bigger rooms.
- The camera frames the house to fill the view.

## 0.1.2
- Room sheet: one tile per device.

## 0.1.1
- The card loads as a dashboard resource, so it works next to cards that replace the element registry.

## 0.1.0
- First release.
