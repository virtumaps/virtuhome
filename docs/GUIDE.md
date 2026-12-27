<!--
Keep this guide in step with the app. Any change that adds, removes, renames or changes something a
user sees or does updates this guide in the same pull request, with buttons and options named
exactly as the source names them. See docs/DEVELOPMENT.md (Definition of done).
-->

# VirtuHome guide

VirtuHome shows your home as a live 3D model in Home Assistant. This guide takes you from installing
it to a finished home on a wall tablet. Buttons and options are named exactly as VirtuHome shows
them.

To look around before installing, open the [online demo](https://virtumaps.github.io/virtuhome/demo/):
a house with pretend lights, sensors and people that change by themselves, in any browser, on a
phone or a computer. It opens by itself: the house turns slowly and its roofs come off to show the
rooms, with a line on what to try, until you touch it. Turn the house, tap the lights, try the
graphics levels, day and night and the
floors, and open **Edit** to change the plan in 3D or the **2D plan**. The demo can't save, so its
**Save** button stays off and a reload brings the house back as it was. Once VirtuHome is
installed, the same house is in Home Assistant too: see [The demo home](#the-demo-home).

The demo speaks 14 languages: English, German, Dutch, French, Italian, Spanish, Portuguese, Swedish,
Danish, Norwegian, Polish, Czech, Turkish and Bulgarian. It opens in the one you picked before, else
your browser's, else the one where you are (from the time zone; nothing is looked up), and the globe
in its bar changes it. The demo house's rooms are named in the language, and VirtuHome's own texts
follow where VirtuHome has them (German and Dutch).

**Take the tour** in the demo's bar plays a tour of under three minutes with a voice, music and
subtitles: Nell, a little house with a human voice, shows you round the demo house, then what the add-ons of
[VirtuHome Pro](#extensions-and-virtuhome-pro) do. Their parts are previews drawn on the demo house with pretend numbers. To end on the add-ons'
free trials only while they are open, it asks VirtuMaps' licence server, and sends nothing else. Nell
speaks 12 of the demo's languages; in Turkish and Bulgarian you hear her English, with the
subtitles in the language. The browser plays the music as it goes. The
buttons at the top right turn the sound off, pause, skip a line or close the tour (**Esc**); the
space bar pauses and **→** skips a line.

- [Install](#install)
- [Find your way around](#find-your-way-around)
- [Get your home in](#get-your-home-in): start from a house type, scan it, draw it, trace a floor plan
  picture, or import it
- [Place your devices](#place-your-devices)
- [Make it look like home](#make-it-look-like-home)
- [Outside: garden, fences and the roof](#outside-garden-fences-and-the-roof)
- [Energy and car charging](#energy-and-car-charging)
- [Sun and weather](#sun-and-weather)
- [Wall tablets](#wall-tablets)
- [The card and its options](#the-card-and-its-options)
- [Extensions and VirtuHome Pro](#extensions-and-virtuhome-pro)
- [FAQ](#faq)
- [Troubleshooting](#troubleshooting)

![The house view](screenshots/house.jpg)

## Install

You need Home Assistant 2025.4 or later. From 2026.11, Home Assistant has HACS built in as the
**Marketplace**; older versions need [HACS](https://hacs.xyz).

1. In Home Assistant 2026.11 or later: Settings → **Marketplace**, search for **VirtuHome**,
   **Install** it, and restart Home Assistant if it asks. On older versions: search for **VirtuHome**
   in HACS, download it, and restart Home Assistant. Or
   [open VirtuHome in the Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=virtumaps&repository=virtuhome&category=integration)
   (or HACS) straight from here.
2. Settings → Devices & services → **Add integration** → **VirtuHome**, unless the Marketplace has
   opened its setup already. One Home Assistant has one VirtuHome.
3. Reload the page in your browser. **VirtuHome** is now in the sidebar, and the VirtuHome card is
   in your dashboards' card picker.
4. Open **VirtuHome** in the sidebar. A new home shows **Let's get your home in**, with the demo
   house turning behind it in the evening, its lights on: pick **Trace a floor plan picture**,
   **Start from a house type** (the quickest), **Import a scan or plan** or **Draw it myself**, and
   the editor opens on that step (see [Get your home in](#get-your-home-in)). With a home saved from
   another Home Assistant, pick **I already have a home file**
   (see [The home as a file](#the-home-as-a-file)). To try a finished
   home first, tap **Look at the demo home** (see [The demo home](#the-demo-home)). People who aren't administrators see who can
   set it up.

![Let's get your home in](screenshots/first-run.jpg)

Everyone can open VirtuHome in the sidebar. Only administrators see **Edit**, and only there, not on
dashboard cards.

**Updating:** a new version shows under Settings → **Updates** (and in HACS on older versions).
Install it, restart Home Assistant and reload the page. Your plan stays as it is.

## Find your way around

The same view is in the sidebar and in every VirtuHome card.

**Top bar**
- **House** shows every storey; a button for each floor shows that floor alone. With the house shut
  under its roofs, what goes on inside (motion, an open door) isn't marked on the roof: take the roofs
  off to see it. A leak, smoke or an alarm going off still shows.
- The alarm chip (**Disarmed**, **Armed home**, **Armed away**…) shows your alarm panel. Tap it for
  the **Alarm** sheet:
  - each panel with its state and what it covers: the rooms of its area, or **The whole home** for a
    panel in no area (Alarmo's panel for each of its areas shows there when you give the panel the
    area in Home Assistant); tap its name for its dialog;
  - the doors and windows open in what it covers ("Back door is open"), their rooms tinted orange;
    tap one to go to it;
  - **Arm home**, **Arm away**, **Arm night**, **Arm vacation** (those the panel has) or **Disarm**.
    Each asks first ("Arm away? 2 doors or windows are open."), with a **Code** box when the panel
    wants one, and goes ahead only on **Yes**.
- While the alarm arms, and after Alarmo couldn't arm, the rooms with a door or window open are
  tinted orange. When it goes off, the view goes to what set it off and tints its room red, and the
  sheet says it: **Set off by** Alarmo's sensor, or for other panels the door, window or motion
  sensor in what it covers that went on last before (up to 10 minutes, for an entry delay).
- Values you chose to keep in sight, such as the outside temperature or the price now (Edit → **Home**
  → **Top bar**, or a card's `chips`). Tap one for its dialog.
- **Edit** (sidebar only, administrators only) opens the editor. A red dot on it means
  [Check my setup](#troubleshooting) found something that doesn't work.

**Under the top bar**
- A red banner when something needs you: a leak, smoke, gas. Tap it for the sensor's dialog.
- What the solar panels make, when the house has them. Tap it for the energy sheet (see
  [Energy](#energy-and-car-charging)).
- **N on**: how many lights are on, on the floor shown or in the whole house. Tap it to turn them
  off.
- Who is home, as pictures or initials (pointing at one names the room they are in, when VirtuHome
  knows it). Tap one for that person's dialog.

**Buttons on the right**, top to bottom (extensions add theirs above these):

| Button | What it does |
|---|---|
| **Search** | Finds a room, device, piece of furniture or scene by name (see **Search** below) |
| **List of rooms and devices** | Shows the house as a list: each floor's rooms with what their labels say, and the devices in them with their states. Tap a room to open it, or a device to switch it as a tap on it does (see [Keyboard and screen readers](#keyboard-and-screen-readers)) |
| **Walls** | Steps through smart cutaway (walls between you and a room slide away), low, and full height. Its picture shows the mode |
| **Roof** | Only when the house has a roof: takes the roofs off to look in from above, or puts them back. Each device remembers its own choice. A home you have just set up opens with its roofs off, once, on the device it was set up on, so its rooms and devices are the first thing you see |
| **Day / night** | Switches between the day and night looks. Normally the look follows the sun, and the picture fades from one to the other |
| **Sun and weather** | Opens the [sun and weather panel](#sun-and-weather) |
| **Show all** | Fits the house on the screen, with its garden, driveway and fences (a long garden is cut short, so the house stays big) |
| **Temperature map** | Colours the rooms by their temperature: blue is cold, red is warm. With air quality sensors it is **Maps**, and each tap shows the next map (see **Maps** below) |
| **Graphics** | Picks the graphics on this device (below) |

On a phone held upright the buttons are in **More**, on the bar along the bottom (see
[On a phone](#on-a-phone)). In a card with `phone: false` they keep behind one, **More buttons**, at
the bottom of the row, so the house has the screen; **Search** stays out. Tap it for the others, and
again (**Fewer buttons**) to put them away.

**Search**
- **Search** opens a box at the top: type a name such as "lamp", "kitchen" or "front door". It
  finds rooms and garden areas, the devices in the plan and in the rooms' areas, furniture, and scenes
  and scripts, by their names in Home Assistant, their aliases (as set for voice assistants), their
  area's name and aliases, and their entity ids. Every word typed has to start a word of what it
  finds. With nothing typed it lists the rooms, to tap one.
- Tap a result, or pick one with the arrow keys and **Enter**. The view goes there and opens the
  room's sheet, and a pulsing marker points out the device or piece of furniture for a few seconds. A
  scene or script in no room (and on no room's sheet) opens its dialog instead.
- On a keyboard, **/** opens it too, and so does **Ctrl+K** (⌘K on a Mac) where Home Assistant doesn't
  use it for its own search. **Escape** closes it.
- It is on dashboard cards and wall tablets too, for finding a room by touch. It isn't there while
  editing.
- With reduced motion turned on in the device's settings, the view jumps to a room or floor instead of
  flying there (here and everywhere), and the marker holds still.

**Help**
- A **?** beside the close button of the room, energy, alarm, sun and weather sheets and the list of
  rooms and devices, and beside the editor's tabs (for the tab shown), opens that part of this guide.
- A hint shows once the first time you need it: in the sidebar panel how to switch and open
  devices, in the editor how to select and move things, in the 2D plan how to type a measurement
  (the editor's two once the home has a room).
  **Got it** puts it away for good on that browser. Edit → **Home** → **Help** → **Show hints again** brings
  them back.
- After VirtuHome updates, the first time an administrator opens it in the sidebar it says **What's
  new in VirtuHome 0.17.0**: the new things, each with **More** where the guide explains it, and
  **Got it**. It never shows on dashboard cards (wall tablets), on a Fully Kiosk tablet or with
  `?kiosk`, nor on a first install. Edit → **Home** → **Help** → **What's new** shows it again; under it is the
  version, with **Everything that changed**.

**Maps**
- The **Temperature map** colours each room by its temperature, from blue at 16° to red at 26°.
- Homes with air quality sensors get more maps, one for each kind a room has a sensor for: the
  button steps through the temperature, **CO₂**, **Humidity**, **Fine particles (PM2.5)** and
  **VOC** maps, then off, and its picture shows the map that is on. A legend in the bottom left
  corner gives the bands.
- A room's sensor is one placed in the room in the plan, else one of its area. Rooms without one
  stay as they are.
- The bands, best first. Their colours are told apart with any kind of colour blindness, and get
  darker as the air gets worse.

| Map | Bands |
|---|---|
| CO₂ | Fresh under 800 ppm, OK to 1,000, Stuffy to 1,500, **Open a window** over 1,500 |
| Humidity | Dry under 30 %, Good to 60 %, Damp to 70 %, Mould likely over 70 % |
| Fine particles (PM2.5) | Clean under 15 µg/m³ (the WHO's guideline), Fair to 35, Poor to 55, Unhealthy over 55 |
| VOC | Clean under 300 µg/m³, Fair to 1,000, Poor to 3,000, Bad over 3,000 (sensors in ppb: 220, 660 and 2,200) |

- Whatever map is on, a room whose air needs something doing (stuffy, damp, too dry or dusty) says
  so on its label, in amber: "CO₂ 1,640 ppm". A tap on it opens the sensor.

**Room labels**
- Under each room's name: its temperature and humidity, and on the driveway the car's charge. You
  can choose what each room's and garden area's label shows (see [Labels and readings](#labels-and-readings)),
  and a value on it opens its dialog when tapped.
- A label slides in from the edge of the screen to stay whole, and hides rather than cover the
  buttons along the top; where two would overlap, the bigger room's shows.
- A room with a thermostat or radiator valve shows what it reads and its setpoint, **20.5° → 21°**
  (the warmest setpoint if it has several), in orange while it heats. Tap the numbers for the
  thermostat's dialog; tap the room's name to open the room.
- While a room heats it glows softly warm (blue while its air conditioner cools). With one thermostat
  for the whole home, as most homes have, every room glows while the heating is on.
- Someone in the room: their picture or initials sit over its name (see
  [People in their rooms](#people-in-their-rooms)), and the room glows softly amber, as it does
  while a motion or presence sensor in it is on. Tap a face for that person's dialog. In the house
  view, faces float over the rooms they are in.

**Readings**: a sensor's value in a small label where it was placed, such as the garden's temperature
(see [Labels and readings](#labels-and-readings)). Readings show on their floor, not in the
whole-house view. Tap one for its dialog.

**Gestures**
- **Tap a lamp or a device** to switch it. Things that can't be switched open their dialog instead. A
  switch with several gangs shows a small menu of them.
- **Tap a camera** to look through it (see [Look through a camera](#look-through-a-camera)).
- **Long-press** a lamp or a device for its Home Assistant dialog.
- **Tap a lock's badge** on its door to lock or unlock it: it asks first (see
  [By hand](#by-hand)). Tap what a TV or speaker plays to play or pause it.
- **Tap a room** to open it: in the house view this goes to its floor first. A sheet shows the
  room's temperature, who is here and its devices, with **All lights on** / **All lights off** and
  its scenes and scripts (below).
- **Double-tap a room** to switch all its lights.
- **Double-tap empty space** to go back to the whole house.

**Scenes and scripts**
- A room's sheet has a button for each scene and script of its Home Assistant area (given to the
  scene or script, or to its device), beside **All lights on** / **All lights off**. A tap runs it
  and says so: "Movie night: on".
- A scene that locks or unlocks a door, arms or disarms the alarm, or opens a garage door or gate
  asks first ("Run Leaving? It changes Front door.") and runs only on **Run**.
- Scripts that need details to run (a field they can't do without) are left out. One you add
  yourself opens its dialog, which asks for them.
- Edit → **Selected**, with a room or garden area selected, → **Scenes and scripts** chooses them:
  tap one to hide it, or tap it again to show it. **Add another** adds any scene or script, also one
  in another area or in none (such as a Goodnight for the whole house); those you add come first. A
  sheet shows up to 12.

**Graphics** (the sliders button, under **Graphics on this device**):

| Level | Look | For |
|---|---|---|
| **Automatic** | Picks a level for the device, and steps down if turning the view gets slow | most devices |
| **Tablet** | Fastest, for wall tablets: labels and buttons in solid colours, without the frosted glass | Fire tablets, old phones |
| **Standard** | Clean model look | phones, older laptops |
| **Realistic** | Textures, sunlight and shadows, the weather | computers, recent iPads |
| **Ultra** | Adds soft shading and glow; needs a strong GPU | gaming computers |

A level picked here is for this device only, and wins over the card's `quality`.

![Realistic look by day](screenshots/day.jpg)

### Look through a camera

Tap a camera in the 3D view and the view flies to its lens, looks the way it looks and shows its live
picture there, with the house around it, so it is clear where in the home the picture is.

- **Back**, or **Escape** on a keyboard, returns to the view you came from, and the live picture stops.
- **Show or hide the picture** takes the picture away to see the house as the camera sees it. If the
  two don't line up, set the camera's **Turn** and **View °** in the editor (see
  [By hand](#by-hand)). VirtuHome can't know how far a camera is tilted, so up and down may differ a
  little.
- **Details**, or a tap on the picture, opens the camera's dialog. So does a long press on the camera
  in the 3D view, and a tap on it on a [one-room card](#one-room-on-a-card).

The picture is Home Assistant's own, as on a dashboard's camera card: VirtuHome neither keeps nor
sends it anywhere. With **Tablet** graphics its edges are straight; with the others they fade into the
house. In the demo home there is no picture, only the house from where the camera hangs.

### On a phone

On a phone held upright, a bar along the bottom keeps everything in reach of your thumb. Turn the
phone sideways for the layout above. A card can have the bar always or never (`phone`, see
[The card and its options](#the-card-and-its-options)).

| Button | What it does |
|---|---|
| **Now** | What is going on, the most important first: alerts, doors and windows open, the lights on in each room, who is home and in which room, what is playing, washing machines and other appliances at work, and the alarm. Tap a line to go to its room (the alarm opens its sheet). A red number on **Now** counts the alerts and the doors and windows open; **All quiet** means there are none |
| **Rooms** | The whole house, each floor, and its rooms and garden areas with what their labels say. Tap one to go there |
| **Search** | Finds a room, device or scene, as on a bigger screen |
| **More** | The other buttons, each with its name: **List of rooms and devices**, **Walls**, **Roof**, **Day / night**, **Sun and weather**, **Show all**, the maps, **Graphics**, and those extensions add |

![On a phone: the house with the bar along the bottom, Now, and Leaving? asking first](screenshots/phone.jpg)

**Leaving?**, at the top of **Now**, is a check before you go out: alerts, doors and windows open,
the lights on in each room, TVs and speakers playing, locks unlocked, and an alarm that isn't set.
A line you can put right from here has a button: **Turn off**, **Pause**, **Lock**, **Close** (a garage
door or gate) or **Arm away**. Each asks first ("Turn off 3 lights in Living Room?"), with a **Code**
box when the lock or the alarm wants one, and goes ahead only on **Yes**. Doors and windows you
shut yourself: tap one to see where it is. **All set** means nothing is open, on or unlocked.

The buttons and lines are big enough for a thumb (at least 44 points high), and work with VoiceOver
and TalkBack as the rest of the view does.

[Extensions](#extensions-and-virtuhome-pro) put their buttons in **More** too (**Bin days**, **Damp
and mould**, **Device health**, **Reminders**…), and their panels sit above the bar. While Security
plays back the past, the bar steps aside and the buttons are on the right as on a bigger screen.

### Open VirtuHome from a notification

A link can open VirtuHome where something is. Add one of these to the address of the sidebar's
VirtuHome (`/virtuhome`) or of a dashboard with a VirtuHome card (such as `/lovelace/home`):

| Add | Opens |
|---|---|
| `?room=kitchen` | A room, by its area's id or name or the room's name, in any case (`?room=living room` works too). A floor's name opens the floor |
| `?device=binary_sensor.back_door` | The device's room, and its dialog |
| `?camera=camera.front_door` | [Looks through the camera](#look-through-a-camera), live. A doorbell's notification can open straight on it |
| `?show=now` | **Now**. Also `?show=leaving` (**Leaving?**), `?show=rooms`, `?show=alarm` and `?show=energy` |

A link only shows something: it never switches anything. A room or device that isn't in your home
opens the whole house. A notification from the Companion app opens the link when you tap it
(`url` on an iPhone, `clickAction` on Android):

```yaml
action: notify.mobile_app_your_phone
data:
  title: Back door
  message: The back door has been open for 10 minutes.
  data:
    url: /virtuhome?device=binary_sensor.back_door
    clickAction: /virtuhome?device=binary_sensor.back_door
```

### Open VirtuHome from your home screen

The Companion app can put VirtuHome on your phone's home screen, straight to the house or to a link
from the table above.

- **iPhone and iPad** (iOS 17 or later): add the Home Assistant app's **Open Page** widget and pick
  **VirtuHome** under its pages. For **Now** or a room, use its **Custom** widget with **Tap
  behavior** set to **Navigate** and the path `/virtuhome?show=now`. Or, in Apple's Shortcuts app,
  make a shortcut that opens the URL `homeassistant://navigate/virtuhome?show=now` and add it to the
  home screen.
- **Android** (8.0 or later): in the Companion app, **Settings** → **Companion app** → **Manage
  Shortcuts**, make a shortcut of the **Dashboard** type with the path `/virtuhome` (or
  `/virtuhome?show=leaving`), and pin it to the home screen.

### Keyboard and screen readers

VirtuHome works with a keyboard and a screen reader (VoiceOver, TalkBack, NVDA, JAWS), in the
sidebar and in a card.

**With a keyboard**
- **Tab** goes through the top bar, the row under it and the buttons on the right, with a ring
  around the one you are on; **Enter** or **Space** presses it.
- **List of rooms and devices** is the way into the house: **Tab** through its rooms and devices,
  **Enter** on a room opens its sheet, on a device switches it. **/** opens **Search**.
- A sheet, the **Graphics** menu or the sun and weather panel takes the focus when it opens.
  **Escape** closes it, and the focus goes back to the button that opened it.
- In the editor, the drawer keeps your place when a change redraws it, a question such as "Close
  without saving?" starts on **Cancel** (**Escape** cancels too), and the 2D plan has its own keys
  (see [Draw it in the 2D plan](#draw-it-in-the-2d-plan)).

**With a screen reader**
- Every button and field says what it is, and buttons that switch something (a floor, the roof,
  a map) say whether it is on. The 3D view is described, and **List of rooms and devices** holds
  what it shows in words: each room's temperature, who is there, and each device's state.
- Exploring by touch, a room's label reads its name and line, and a double tap opens it.
- A sheet says its name as it opens. What a tap did ("Kitchen light", "Walls: low") and a new alert
  (a leak, smoke) are read out once, not on every change in the house.

**Reduced motion**: with reduce motion turned on in the device's settings, the view jumps to a room
or floor instead of flying there, markers and the alert banner don't pulse, sheets appear without
sliding, the day and night looks change without fading, rain, snow, lightning, plants and fans
hold still, and blinds, gates and awnings jump to where they are going.

**Colours**: text on the buttons and labels is dark or light enough to read by day and by night,
alerts say what is wrong in words as well as in red, and the [maps](#find-your-way-around) use
colours told apart with any kind of colour blindness.

### The demo home

To see what VirtuHome does with a finished house before you draw yours, tap **Look at the demo
home** under **Let's get your home in**, or in Edit → **Home** → **Demo home, house type, import**
(administrators). The demo house
opens in the sidebar with pretend lights, doors, windows, blinds, sensors and people that change by
themselves, under the sky where your home is. (The house turning behind **Let's get your home in**
is the same one, as a picture: it shows early evening whatever the time, can't be tapped, and holds
still on Tablet graphics and for people who asked their device for less motion.)

- Tap a lamp or a device to switch it, and open the rooms, the floors, the **Temperature map**, day
  and night and the graphics levels, as in your own home. Long-presses open no dialogs: the devices
  are pretend.
- A banner at the bottom says it's a demo. **Start my own home** closes it and opens the editor;
  **Close** goes back to where you were.
- The demo can't be edited and never saves. It switches nothing in your Home Assistant and leaves
  your plan, and any changes you haven't saved yet, as they were.

## Get your home in

There are five ways, and they mix: start from a house type, scan it, draw it in the 2D plan, trace
an estate agent's floor plan, or import it from another program. Everything here is in **Edit**.

### Getting started

The Home tab's parts fold under their headings (**Getting started**, **Check my setup**, **Demo
home, house type, import**, **Devices**, **Outside walls**, **Roof**, **Sun and weather**,
**Floors**, **Energy**, **People**, **Top bar**, **Home file**, **Help**): tap a heading to open its
part, and again to fold it. Getting started is open while it has steps left, Check my setup while it
has found something. What the last step did (a house type, an import, Smart Setup) is listed at the
top of the tab.

Until a new home is set up, Edit → **Home** starts with **Getting started**: the steps left, each
with a button that does it or goes to where it is done.

- **Get your home in**: **Trace a picture**, **House type**, **Import a scan or plan…** or **Draw
  rooms**. Done once there is a room.
- **Link the rooms to areas**: done when every room is linked to a Home Assistant area, or no area
  is left for the rest. **Rooms** opens the Rooms tab.
- **Place your devices**: **Place devices automatically** (Smart Setup). Done once a device is in
  the plan.
- **Set north**: done once north is turned; if the top of the plan really faces north, tap
  **It's right**.
- **Put the house on a dashboard**: done once a dashboard has the VirtuHome card, or tap **Done**.
- **Set up a wall tablet (optional)**: **How** opens [Wall tablets](#wall-tablets); tap **Done**
  when it's up.

Tap a ticked step's tick to untick it. **Hide this list** puts it away, and **Show getting
started** brings it back until everything is done. Like any change, ticks are kept when you
**Save**.

Once everything is done, or when steps are still left after three days, the tab asks once how it
went. **Tell us** opens a short form on virtumaps.com, with your VirtuHome version and the step you
are on filled in; **No thanks** puts the question away. VirtuHome sends nothing itself: what you
write goes to us only when you press **Send** on the form.

![Getting started](screenshots/getting-started.jpg)

### Start from a house type

Most homes are one of a handful of layouts. A house type gives you a whole home in a minute: its
storeys, rooms named like Home Assistant's usual areas (Living Room, Kitchen, Hallway, Landing,
Bedroom 1…), doors, windows, stairs, a garden and a roof. Then you drag the walls to fit.

1. Edit → **Home** → **Demo home, house type, import** → **Start from a house type…** (on a new
   home: **Start from a house type**, or **House type** in Getting started).
2. Pick the one most like your home: **Two-bed mid-terrace**, **Three-bed semi-detached**,
   **Four-bed detached**, **Two-bed bungalow**, **Two-bed flat** or **Open-plan single storey**. The
   3D view shows it at once, its roofs off, as it would go in. Nothing is changed yet: pick another
   to compare, or close the picker to have your plan back.
3. **Fit to my home**: type your home's outside **Width** and **Depth**, as an estate agent's listing
   gives them (in metres, or [feet and inches](#draw-it-in-the-2d-plan)). The rooms, garden and roof
   stretch with the walls; doors, windows and stairs keep their size and stay on their walls.
   **Mirror left to right** turns it the other way round; for the semi, pick whether it **Joins next
   door on the** **Left** or **Right**. The 3D view follows each change.
4. **With furniture** (ticked to start with) puts a sofa and a TV in the living room, a table and
   chairs, a run of kitchen units with a sink and a cooker, beds, wardrobes and a bath or shower, each
   against a wall that is free for it at the size you gave: never across a door, nothing tall over a
   window, and left out where a room is too small. It is ordinary furniture, to move, swap or delete.
   Untick it for bare rooms.
5. **Use this house type**. If the plan already has rooms, it asks before replacing them.

Smart Setup then runs by itself: storeys are linked to Home Assistant's floors, rooms to the areas
named like them, and devices go into their rooms (see [Smart Setup](#smart-setup)). What it did is
listed in the Home tab, and one **Undo** takes it all back. Next, open the **2D plan** and drag the
walls to your rooms' sizes, or put your floor plan picture under it to drag them to (see [Trace a
floor plan picture](#trace-a-floor-plan-picture)).

![Start from a house type](screenshots/house-types.jpg)

![A semi-detached house and a bungalow, as they start](screenshots/house-types-3d.jpg)

### Scan it (iPhone or iPad with LiDAR)

VirtuHome imports Apple RoomPlan scans as JSON. VirtuMaps' own **House Scan** app scans a whole
home room by room and adds room names and decoration; it is not in the App Store yet. Any app that saves RoomPlan's JSON works too.

While scanning with House Scan:
- Walk each room slowly, and hold decoration (plants, pictures, mirrors, gym kit) in view for a
  second, or point the crosshair at it and tap **Tag item** (best for dumbbells, mirrors and rugs).
- Allow the location: the app notes which way the phone's compass points, so the plan faces north
  from the start.

To import: Edit → **Home** → **Demo home, house type, import** → **Import a scan or plan…**, and choose the scan's files together:
`house.json`, `manifest.json` (room names) and `detections.json` (decoration). Rooms, doors,
windows, furniture and decor come from the scan, with the walls straightened. A room whose floor the
scan measured more than 5 cm higher or lower than the rest of its storey comes in with that
**Floor level**. Importing replaces the plan you have, after asking.

Then go on to [Place your devices](#place-your-devices).

### Import from another program

Edit → **Home** → **Demo home, house type, import** → **Import a scan or plan…** also takes plan files from other
programs:

- **Sweet Home 3D** (`.sh3d` files saved by version 5.3 or later; open an older one in Sweet Home 3D
  and save it again). Each level becomes a floor. Rooms drawn along the inner faces of their walls
  move out to the middle of the walls, and walls on no room's edge stay as walls of their own, curved
  ones in short straight pieces. Doors and windows keep their width, height, sill and hinge side,
  and belong to the room they open into. Furniture and lights become the closest built-in pieces,
  and north comes from its compass. Colours, textures, labels and dimension lines stay behind.
- **The simple plan format** (`.json`): rooms as corner lists, doors and windows by a point on a
  room's edge, furniture by type. Write it by hand or with a script, or let an AI chat read your
  floor plan picture: see [the format, with a prompt to copy](import-format.md).

Rooms come in with their outlines along the middle of the walls, doors and windows go onto their
room's edge, and furniture becomes the closest built-in piece; anything without a match comes in as
a plain box of its size. Smart Setup then places your devices, and a list says what came in and
what was left out.

Importing replaces the whole plan, after asking. Until you save, **Undo** brings your plan back (or
close the editor and **Discard**); after saving, the plan from before the import is in **Restore
points**.

![A Sweet Home 3D home after importing](screenshots/import.jpg)

### Draw it in the 2D plan

Edit → **2D plan** shows the plan from above with every wall measured. The tools along the top say
what they do when you point at them:

- **Select and move**: select something, then drag it (furniture, devices, doors, windows, a room's
  corners and walls).
- **New room: drag a rectangle**
- **New room: click its corners, then the first one again** (or press Enter)
- **Door: click on a wall**, then slide it along. **Window: click on a wall** works the same.
- **Bay window: click on an outside wall** (more on bay windows below)
- **Corner: click on an edge where it goes, drag to place it** (rooms and garden areas)
- **Fence: click its corners, then the last one again** (or press Enter)
- **Floor plan image: trace the rooms over an estate agent's plan** (next section)
- **Fit to view** shows the whole floor.

- **Click a measurement** to type the exact length.
- Corners and walls snap to the grid and line up with other corners.
- Furniture, devices, doors and windows move only once they are selected, so nothing moves by
  mistake. Turn furniture with its handle.
- Keys: arrows nudge the selected piece by 1 cm (with Shift, 10 cm; in feet and inches ½" and 6"),
  **R** turns it (Shift+R the other way), **Delete** removes it, **Esc** cancels drawing.
- With more than one storey, buttons with the floors' names switch between them.

**Metres, or feet and inches:** the plan's measurements, the areas and every box for a length are in
the units your Home Assistant uses. Edit → **Home** → **Units** changes them for this home:
**Metric** or **Imperial**.
- Imperial shows feet and inches to the nearest half inch (**11' 4½"**) and areas in ft². Walls,
  doors and furniture then snap to round inches, and new doors, fences and patios start at sizes in
  feet and inches (a door is 2' 8" by 6' 8").
- Every box takes both, whichever you picked: `11'4"`, `11' 4 1/2"`, `11ft 4in`, `136in`, `3.45 m`,
  `345 cm` or `3450 mm`.
- A number on its own is in the unit of the box: metres, or the cm or mm its label names. In Imperial
  it is in feet, or in inches where the label says **in**.
- The arrow keys step a box up and down. Type something that isn't a length and the box goes back to
  the old one; the line at the bottom of the drawer says so.
- The plan is kept as you typed or drew it. Changing the units only changes how it shows, and never
  rounds it.

Name the rooms and link them to Home Assistant areas: tap a room, and **Selected** starts with its
**Name** and **Area** (the areas no room has yet come first). A room still called Room 3 or New room
takes the area's name when you link it. Edit → **Rooms** lists every room with the same two boxes.
**Add a room** there puts a 3 × 3 m room (10 × 10 ft) beside the house.

Until the home has its first room, the 3D view says **Your home will show here**.

**Rooms a few steps up or down** (a kitchen extension two steps down, a raised dining area): tap the
room and set its **Floor level** in **Selected**, with **2 steps down**, **1 step down**, **Level**,
**1 step up**, **2 steps up**, or any height in cm or inches (up to 1.5 m either way). The 2D plan
shows it under the room's name (**20.0 m² · −36 cm**, or **215 ft² · −14"**). Its floor and
everything in it move up or down; the ceiling stays where it is. A door or opening to a room at
another level stands on the higher floor, with steps down into the lower room, as wide as the opening
(a step for every 18 cm or so). For a longer flight, add **Stairs**.

**Bifold doors:** add a door, type how wide it is, and pick **Bifold doors** as its style. **Leaves**
sets how many there are (2 to 7), **Opens** whether they fold inwards or outwards, and **Fold the other
way** which side they stack on. With a **Sensor** they fold open and shut with it.

**Bay windows:** pick the bay window tool, point at an outside wall to see where the bay will stand, and
click. It needs 1.6 m of wall with no door in it and nothing built in front. A window that is there
becomes the bay's front one, with its sensor and its blind. Tap any of the bay's windows, or its room,
to change it:
- **Angled**, **Square** or **Curved**, with its **Width** and **Depth**.
- **Also on** another floor builds the same bay there. From then on the two change together.
- **Remove the bay** makes the wall straight again, with the front window in it.

Each side of a bay is an ordinary window with a style, sensor and blind of its own. On a home with
roofs the bay gets one too: a small roof against the wall above it, or, on the top floor, one that runs
back into the house's.

**Stairs:** add **Stairs** to a room (**Add furniture and decor** → search "stairs"). They are as tall
as the storey, and the floor above opens over them. In the 2D plan an arrow runs from the bottom step
to the top one. Pick how they turn under **Style**:
- **Stairs**: one straight flight.
- **L-shaped stairs**: a quarter turn at a landing.
- **U-shaped stairs**: back on themselves at a half landing.
- **Winder stairs**: a quarter turn on three wedge-shaped steps, as in many terraced houses.
- **Spiral stairs**: round a pole.

Stairs that turn have a few settings more:
- **Turns**: **Left** or **Right** on the way up.
- **Steps before the turn**: **−** and **+** move the turn. Winders can be right at the bottom or the
  top. L-shaped and winder stairs get longer on one side as they get shorter on the other, and their
  corner stays where it is; their **Width** and **Depth** do the same job.
- **Stair width**: how wide each flight is.
- **Balustrade**: starts on the inside of the turn; **Side going up** changes it. A spiral's goes
  round the outside.

For an upstairs, [add a floor](#storeys): the floor below shows faintly in the 2D plan, to draw the
new floor's rooms over.

![The 2D plan editor](screenshots/plan.jpg)

### Trace a floor plan picture

No LiDAR phone? Almost every home has an estate agent's floor plan.

1. Edit → **2D plan** → the **Floor plan image** tool → **Choose a picture…** (JPEG or PNG up to
   8 MB; a screenshot of a PDF works, and so does a photo of a sketch).
2. Click both ends of a wall you know the length of (an outside wall, or a room's width from the
   plan's labels), type its real length (`3.45`, `345 cm` or `11'4"`) and press Enter.
3. **Find the rooms** looks for the walls in the picture and shows the rooms it finds over it, with
   their doors and windows. The rooms it is sure of are ticked; tap a room's tick to keep it or leave
   it out (rooms over ones you have already drawn start unticked). **Add these rooms** puts the ticked
   ones on the plan as Room 1, Room 2…, with their doors and windows, and one **Undo** takes them all
   away again; **Cancel** adds nothing.
4. Draw any rooms it missed with the room tools, then tap each room to give it its **Name** and
   **Area** (picking the area names a room still called Room 3).

**A picture that shows every storey**, as most estate agents' plans do: **Find the rooms** tells the
drawings apart and asks **Which one is this floor?** (**Left** and **Right**, **Top** and **Bottom**,
or **Plan 1**, **Plan 2**…). The first one's rooms start ticked, and the paper between two drawings
is left out. After **Add these rooms**, the panel offers the next drawing: **Add it as the floor
above** puts a new storey on top with that drawing's rooms, moved to stand over the rooms below, and
the same picture under them, moved the same way (the floor below shows faintly, to check). One
**Undo** takes the storey away again; **Not now** leaves it. Drawings side by side are taken to be
drawn level, so the storey only moves sideways (one above the other: only up or down), to where most
of it stands over the rooms below; if that's not right, drag its rooms in the 2D plan.

![Rooms found in a floor plan picture, ticked to keep, then added](screenshots/find-rooms.jpg)

**Find the rooms** needs the scale set first. It works in your browser, so the picture goes nowhere,
and it does best on a clear plan with solid walls. Room names, measurements and furniture are left
out, a gap in a wall up to 3 m wide is taken for a door, window or opening, and wider gaps leave
rooms open to each other. Rooms come out along the middle of their walls, like rooms you draw.

Drag the picture to move it. Its panel fades it, turns it (also a quarter turn at a time), sets the
scale again, takes **Another picture…** or removes it. Each floor has its own picture: pick the floor
with the buttons at the top of the 2D plan. Only the 2D plan shows the picture. It is
kept in Home Assistant (`.virtuhome/backgrounds`, for signed-in users only). Once you remove it and
save, it is deleted with the last restore point that shows it.

### Storeys

Edit → **Home** → **Floors** lists each storey: its name, the Home Assistant floor it belongs to
(**HA floor**), its **Level (m)** (or **(ft)**) above the ground floor, its **Height**, and its
**Outside** walls (**Same as the house** or its own finish).

- **Add a floor** puts a new storey on top, as high as the one below, linked to the Home Assistant
  floor of its level when there is one. VirtuHome shows it, ready to draw its rooms in the 2D plan.
- **Add a half storey** does the same, but starting half way up the top storey: the other half of a
  split-level house. Draw its rooms beside the rooms below, not over them. Its outside walls reach
  down to the ground where nothing is under them, and the walls of the storey beside it stop under
  its floor, so a door or opening in its wall can take **Stairs** up from the lower rooms. Change its
  **Level (m)** for a storey that starts a third of the way up, or any other height.
- A room only a few steps up or down from the rest of its storey doesn't need a storey of its own:
  give it a **Floor level** ([Draw it in the 2D plan](#draw-it-in-the-2d-plan)).
- The bin beside a floor's name removes it, with everything on it, after asking. The other floors
  keep their levels.
- A house that already has a roof: once the new floor's rooms are drawn, tap the roof and set
  **Sits on** to the new floor. The roof moves up with everything on it.

### Saving and undoing

- **Undo** and **Redo** are in the editor's header (or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z).
- **Save** writes the plan to Home Assistant. Closing with changes asks first (**Discard**).
- If someone else saved meanwhile, VirtuHome asks before saving over it (**Save mine**).
- **Restore points:** every save keeps the version before it; the last 20 are in Edit → **Home** →
  **Home file** → **Restore points** (**Restore**), with their floor plan pictures.
- The plan and its pictures also go into Home Assistant's own backups.

### The home as a file

Edit → **Home** → **Home file** → **Download the home** saves your home as one `.virtuhome` file: a
copy to keep somewhere else, to take to another Home Assistant, or to give to someone who helps you.
It is the home as it stands in the editor, with changes you haven't saved yet.

**Open a home file…** puts such a file in place of your home. It first says what is in the file and
asks. The home you had becomes a restore point, and **Undo** brings it back too, with unsaved changes,
until you close the editor. The opened home is saved at once.

- **What is in it:** the plan (rooms, furniture, garden, roof, which way the house faces), its floor
  plan pictures, VirtuHome's settings, and the names of your rooms and of every linked entity: lights,
  sensors, people, cameras, locks. Someone who has the file can see how your home is laid out and where
  its cameras and sensors are, so give it only to people you trust.
- **What is not in it:** passwords and alarm codes, what your devices are doing, camera images, your
  address, restore points, your dashboards, licence keys, and extensions with their settings and
  automations. A photo of a floor plan loses the place and date it was taken.
- **On another Home Assistant** some of the linked entities may not exist. They stay on the plan, and
  **Check my setup** lists them so you can link others in their place
  (see [Troubleshooting](#troubleshooting)). **Place devices automatically** adds what is still missing.
- **Nothing changes unless all of it works.** A file that is damaged, not complete, over 50 MB or from
  a newer VirtuHome is refused with the reason, and your home stays as it was. If someone else saves
  while a file is being opened, VirtuHome asks before replacing theirs.
- Plan files downloaded with older versions (`.json`) open too. They have no pictures in them, so a
  floor keeps its picture only if this Home Assistant still has it.
- **In the Companion app** the file goes to your phone's downloads, or iOS asks where to put it. The
  app may give it another name; it opens all the same.
- The demo home can be downloaded, and a file can be opened in the online demo: it stays in your
  browser and nothing is saved.

## Place your devices

### Smart Setup

Edit → **Home** → **Devices** → **Place devices automatically**:
- links storeys to Home Assistant floors (by level) and rooms to areas (by name), so name the rooms
  as your areas, or link them in **Rooms** first;
- attaches door and window contacts, curtains and blinds to the doors and windows of their room,
  and a TV's media player to the TV;
- puts a smart lock on its door: a "front door" lock on the front door (the outside door lowest on
  the plan), a "back door" lock on the back door, any other on its room's outside door; a lock
  placed as a device moves onto the door nearest it;
- gives lights, cameras, motion sensors, thermostats, plugs and speakers a sensible spot in their
  room: ceiling lights spread over the ceiling, cameras in corners looking in, motion sensors high
  in a corner;
- puts a wall switch (a relay, a dimmer, a "light switch") beside its room's door, on the side away
  from the door's hinges, and a smart plug on a socket on a wall, with a gang for each of the
  device's switches;
- hangs a ceiling fan on its room's ceiling (with its light, when the fan's device has one; air
  purifiers and the like stay pins), and puts an air conditioner (a thermostat that can cool) high
  on its room's outside wall, with its outdoor unit on the ground outside;
- puts a heat pump on the ground outside its room's longest outside wall (or in a corner of its
  garden area), linked to its thermostat: a device with a water heater that has a heat pump mode, a
  compressor, defrost or leaving water sensor, or a name like "heat pump", "air source" or
  "monobloc". One whose thermostat can cool is taken for an air conditioner, unless it heats water
  too;
- links a washing machine, dryer or dishwasher you drew to the appliance whose device is named so
  ("Washer dryer" counts as a washing machine), in its room first, rather than adding a pin;
- puts a 3D printer (Bambu Lab, OctoPrint, PrusaLink or Moonraker) in its area's room: on a **3D
  printer** you drew there, else a new one against a wall;
- puts a car charger on the house wall at the driveway, with the car in front of it.

It never moves what is already placed, so run it again after adding devices. It reports what it
did, and how many devices are in areas without a room in the plan.

### By hand

- Edit → **Devices** → **Not placed** lists the devices in linked areas that aren't in the plan yet:
  **Add** puts one in its room.
- Tap a device in 3D to select it, then drag it. **Selected** shows its **Entity**, **Mount**
  (ceiling, wall, floor or table), **Height** and **Turn**, and **Remove from plan**.
- **Cameras** show where they hang (a bullet on a bracket, a ceiling dome, a doorbell, or a camera
  on a stand) with what they see lit up to the first walls: red on motion, grey while offline. Set
  **View °** and **Reach m** if the usual view is wrong, and **Turn** so that it looks where the
  camera looks: [looking through it](#look-through-a-camera) then puts its picture in the right place.
- **Doors and windows:** tap one, then pick its **Sensor** (it opens in 3D when the sensor does) and,
  for a window, its **Blind**, for a door, its **Lock**. The blind goes up and down with its
  position; one that reports a tilt (`current_tilt_position`) is drawn as a venetian blind, its
  slats at that angle.
- **Gates** open with a cover, lock, switch or contact sensor (see
  [Fences and garden walls](#fences-and-garden-walls)), and **Awnings** run out with their cover (see
  [Pergolas, sheds and planters](#pergolas-sheds-and-planters)). Tap one: it asks first, with what
  it can do. Blinds, gates and awnings move only while they move: one that says where it is goes
  there, one that only says it is opening or closing travels at about a gate's pace, and with
  reduce motion turned on in the device's settings they jump.
- **Smart locks** (Yale, Nuki, Ultion, Aqara, any `lock` in Home Assistant) go on their door with
  **Lock**. A badge on the door's handle side shows the lock: green while locked, orange while
  unlocked, red while jammed or when the door is open but its lock says locked (a deadbolt thrown
  with the door open), grey while unavailable. Tap the badge: it asks first, with **Lock** or
  **Unlock** (both while jammed), a **Code** box when the lock needs a code, **Open the door** when
  the lock can pull the latch, and **Details** for its dialog. Badges show on their floor, not in
  the whole-house view.
- **TVs and speakers**: a TV linked to its media player (**Linked to**) shows what it plays over its
  screen: the title, with the series or artist and the artwork when Home Assistant has them, or the
  app or source while it is on (**Netflix**, **HDMI 1**). A speaker (a **Smart speaker**, a floor
  speaker, or a media player placed as a device) shows the title and artist while it plays, and a
  **Smart speaker**'s light ring glows softly. Tap one, or its label, to play or pause; long-press
  for its dialog.
- **Lamps and TVs** that are furniture: **Linked to** picks the light, switch or media player.
- **Switches and sockets** (Add furniture and decor → **Devices** → **Light switch** or **Socket**):
  pick how many **Gangs** (1 to 4; the plate grows with them) and the light, switch, fan or toggle
  helper of each (**Gang 1**, **Gang 2**…). Each gang lights up while it is on. Tap a one-gang
  switch to switch it; with several gangs a small menu shows each with its state, and a tap on one
  switches it (a long press opens their dialogs instead). They sit 1.06 m (switches) and 0.3 m
  (sockets) up the wall; set **Above floor** for a socket over a worktop.
- **Wi-Fi access points** (on the ceiling) and **Mesh Wi-Fi points** (on a shelf): **Linked to**
  picks an entity of the access point: its connectivity sensor, its tracker, or any of its sensors.
  It glows soft blue while online and red while offline or unavailable. Tap it for its dialog.
- **Ceiling fans** (**Ceiling fan**, **Ceiling fan with light**): **Linked to** picks the fan, or the
  switch it is on, and **Light** the light of a fan that has one; the light works like any lamp. The
  blades turn with the fan's speed while it runs (on the floor shown, not in the whole-house view; at
  the Tablet level they are drawn fewer times a second), and stand still while it is off. A tap
  switches the fan, or offers the fan and its light.
- **Air conditioners** (**Air conditioner** for the wall, and its **Air conditioner outdoor unit**):
  link both to the air conditioner's thermostat. The unit's louvre shows what it does (blue cooling,
  orange heating, white fan only, green drying), and its room is tinted while it cools, heats or
  blows. Tap it for its dialog.
- **Heat pumps and outdoor units** (Add furniture and decor → **Devices** → **Heat pump**, or **Air
  conditioner outdoor unit**) stand outside, on the ground or on a wall bracket (raise **Above
  floor**). **Linked to** picks its thermostat, its water heater or its power sensor; the rest of its
  device is read too. Its fan turns while it runs: while the thermostat or water heater says it
  heats, cools, dries or blows, or its power is over 100 W (so heating the hot water counts while the
  heating is idle). It stops while it defrosts. A label over it shows its flow temperature and the
  power it draws when its device has sensors for them (**Flow 45° · 1.3 kW**), and **Defrosting**.
  The sensors are found by their kind and name, whatever the make: a temperature named flow,
  leaving water or supply, power it draws (not the heat it gives), a binary sensor named defrost.
  One outdoor unit can serve several indoor units: link each **Air conditioner** to its own
  thermostat, and their rooms are tinted as above. The fan turns on the floor shown, not in the
  whole-house view, and holds still with reduce motion on. Tap the unit for its dialog.
  ![The demo's heat pump under the kitchen window while it heats, its flow temperature and power over it](screenshots/heat-pump.jpg)
- **Radiators** (**Radiator**, **Column radiator**, **Towel radiator**) and **Underfloor heating**
  (a zone you size to the room): **Linked to** picks a thermostat, a radiator valve, a valve or a
  switch. They glow while it heats: a thermostat or valve that is heating, a valve that is open, a
  switch that is on, and their room glows warm with them. A radiator valve linked to one counts as
  the room's thermostat (its label shows what it reads); the house's thermostat linked to radiators
  in several rooms stays the thermostat of the room it is placed in.
- **Hot water** (**Hot water cylinder**, **Water heater**): **Linked to** picks the water heater, or
  a thermostat or temperature sensor of the cylinder. Its temperature shows over it, with what it
  heats to (**52.0° → 55°**). Tap the label or the cylinder for its dialog.
- **Washing machines, dryers and dishwashers** (**Washing machine**, **Dryer**, **Dishwasher**):
  **Linked to** picks any sensor, binary sensor, select or switch of the appliance, or the smart
  plug it runs on; the rest of its device is read too. That works with Home Connect (Bosch,
  Siemens, Neff), Miele, LG ThinQ and SmartThings (Samsung), a "running" binary sensor, or a plug's
  power (running above 8 W). Its display glows blue while it runs (amber paused or waiting, red when
  it needs attention, green when the integration says it's done), and a label over it says what it
  does: the programme or phase and the time left (**Eco 50 · 47 min left**), **Paused**, **Waiting
  to start**, **Done** or **Needs attention**. Nothing shows while it's off or idle.
- **3D printers** (Add furniture and decor → **Utility** → **3D printer**): **Linked to** picks any
  entity of the printer; the rest of its device is read too, so it works with Bambu Lab, OctoPrint,
  PrusaLink and Moonraker (Klipper). Linked, the printer is drawn open at the front: the print grows
  on the bed with its progress, the bed glows orange as it heats, and the label over it shows how
  far it is and the time left (**62% · 1 h 05 left**), **Paused**, **Done** or **Needs attention**.
  When a print is done it swells and pales once, and stays on the bed until the printer starts
  again or goes idle. It moves only when the printer says something new; with reduce motion on it
  jumps.
  ![A 3D printer a little over half way through its print, its bed warm](screenshots/printer.jpg)
- **Robot vacuums and mowers** go at their dock (Smart Setup puts them in a corner of their room, a
  mower on its lawn). Their pin shows what they do: blue while cleaning or mowing (pulsing as it
  starts), red on an error. When something says where the robot is, it moves on the plan while it works and
  leaves a soft trail where it has been this run (gone again once it's back on its dock):
  - a map camera with the robot's position: the **Xiaomi Cloud Map Extractor**, or **MQTT Vacuum
    Camera** for Valetudo;
  - **Valetudo**'s own map data camera (in Chrome 80 or Safari 16.4 and newer);
  - a mower's own GPS tracker.

  Edit → **Selected** with the robot selected → **Its map**: **Position from** shows what was found
  (or pick another). To line its map up with the plan: put the robot somewhere easy to find (its
  dock is easiest), drag its pin to the same spot and press **Spot 1**; then move the robot well
  away (pause a clean in another room), drag its pin there and press **Spot 2**. Then put its pin
  back on its dock, where it shows when nothing says where it is. If it moves the wrong way, change
  **Mirror image**. **Start again** forgets both spots. Its position is read every 2 seconds while
  it works (Valetudo's map every 4).
- **Thermostats and radiator valves**, and **motion and presence sensors**, count for the room you
  place them in. One you don't place counts for the rooms of its area, so the zones of an Aqara FP2
  count for the areas you gave them in Home Assistant.

### Labels and readings

**Readings** put a sensor's value on the plan, with an icon for what it measures: the garden's
temperature, the pond, the water tank, a weather station, the soil's moisture.
- Edit → **Devices** → **Add a reading**: pick the **Sensor**. It goes into the room or garden area
  selected, else the room of the sensor's area, else the first room of the floor shown. Drag it where
  it goes, and set its **Height** like any device.
- A sensor placed as a device shows its value this way. **Show** (on a selected device) picks
  **Its value** or **An icon** for any device: a door contact can say "Open", a sensor can be a pin.
- Numbers follow the sensor's display precision and unit (set them in the entity's settings in Home
  Assistant). A sensor that is unavailable shows "–".
- In the editor, readings show as pins so you can drag them.

**On its label** (Edit → **Selected**, with a room or garden area selected) chooses what shows under
its name:
- Tap a value to show it, or tap it again to hide it. They show in the order you pick them.
- **Temperature** and **Humidity** are a room's own; both show until you hide them. The **Temperature
  sensor** and **Humidity sensor** below pick which sensors they are (and what the temperature map
  reads); **auto** finds one in the room's area.
- The area's other sensors are offered next; **Add another** takes any entity.
- A garden area's label shows nothing but a car that is here until you add a value. A label shows up
  to 8 values.

**Top bar** (Edit → **Home**) keeps up to 6 values at the top of the view, beside the floor buttons:
the outside temperature, the electricity price now, the next bin day. **Add a value** takes any
entity, and the bin removes one. Cards show the same values unless they pick their own with
`chips` (see [The card and its options](#the-card-and-its-options)).

### People in their rooms

VirtuHome shows who is in which room when a room tracker in Home Assistant knows it:
- **Bermuda** (its **Area** sensor for each phone, watch or tag),
- **ESPresense**, through the `mqtt_room` sensor or the ESPresense Companion's trackers,
- any other sensor or tracker whose state is the name of an area.

Both need Bluetooth proxies in the rooms (ESPHome boards, ESPresense nodes or Shelly devices). The
tracker's area finds the room linked to it, so link your rooms to their areas (Edit → **Rooms** →
**Area**).

Edit → **Home** → **People** lists everyone in Home Assistant with the tracker found for them:
Bermuda's Area sensor on the device of one of their trackers (add Bermuda's tracker to the person
under Settings → People), or a tracker named after them or their phone ("Kadir's iPhone Area" for
Kadir). Pick another where that is wrong, or **Never in a room**. **Now** under the list says where
everyone is, to check the trackers. **Show people in their rooms** turns it off, and so does the
card's `people: false`.

Someone who is away is never shown in a room, even if their tracker still names one. Room trackers
stay out of the replays of the past: a replay shows people home or away, never where they went.

## Make it look like home

Tap a room in 3D (or **Show** in **Rooms**):
- **Floor**: the finish. Each finish is a tile showing what it looks like.
- **Floor level**: a few steps up or down from the rest of the storey (see
  [Draw it in the 2D plan](#draw-it-in-the-2d-plan)).
- **Walls**: paint or wallpaper and a colour; the tiles show the wallpapers in the colour picked.
  **Use these walls everywhere** copies them to every room.
- **Add furniture and decor**: search ("plant, sofa, dumbbells…") or pick a category, then tap an
  item. **In this room** lists what is there.

Tap a piece of furniture for its **Style** (swap a sofa for a corner sofa, keeping where it stands),
**Colour**, **Upholstery**, **Width**, **Depth**, **Height**, **Above floor**, **Turn** and mirror,
**Duplicate** and **Remove**. Stairs also have a **Balustrade**, and [can turn](#draw-it-in-the-2d-plan).

**Doors and drawers that open:** link a **Wardrobe**, **Cupboard**, **Sideboard**, **Chest of
drawers**, **Kitchen base unit**, **Wall cupboard**, **Tall unit / oven**, **Fridge** or **American
fridge** to a door or contact sensor (**Linked to**): while the sensor is open, its door swings
open in 3D, the dark inside showing (a wardrobe's first door, from the left, or the right when it
is mirrored), or a chest of drawers' top drawer slides out. It moves only when the sensor changes,
and jumps with reduce motion on.

![A wardrobe with its door open](screenshots/wardrobe.jpg)

Tap a door or window to make it a **Door**, **Window**, **Opening** or **Garage door**, and to set
its **Style**, **Frame** or **Finish**, colour, **Plain glass** or **Glazing bars**, size (**Width**,
**Height**, **Sill**, **From corner**), which way it **Opens**, and **Flip hinge**. **Same style on
every door** (or window) copies the look to all of them.

The outside walls are in Edit → **Home** → **Outside walls** (brick, render, stone, cladding…), and
per storey under **Floors**.

![Editing a room's look](screenshots/editor.jpg)

### Decorations

Edit → **Home** → **Decorations**:
- **Christmas lights**: lights along the eaves, under the gutters, and wound round every
  **Christmas tree** in the plan. Put a tree in a room or in the garden with **Add furniture and
  decor** → **Decor**.
- **Halloween pumpkins**: three pumpkins outside the front door (the outside door lowest on the
  plan), with a candle in each at night. **Pumpkin**s from **Decor** light up with them.

Each is **Off**, **On** or **In season**: Christmas from 1 December to 6 January, Halloween from 15
October to 1 November, by the home's clock (or the **Date** picked in the **Sun and weather** panel:
**Midwinter** shows the Christmas lights). Out of season the trees and pumpkins are put away; the editor still shows them, to move.

With the lights on:
- **On with**: a real light or plug, so the 3D lights are on while the real ones are (**Always**
  without one).
- **Coloured lights (else warm white)**.
- **Twinkle**: the lights twinkle softly. Twinkling draws the view many times a second, so it never
  happens at the **Tablet** graphics level, on a wall tablet or with reduced motion: there the
  lights are steady and the view draws nothing while nothing changes.

The lights glow in the night look (and as the realistic look gets dark); by day they don't show.

![The house's Christmas lights on a December evening](screenshots/decorations.jpg)

## Outside: garden, fences and the roof

### Garden

Edit → **Rooms** → **Add back garden** or **Add front area** adds an area as wide as the house;
**Add a patio** and **Add a deck** add one in the back garden. Tap an area for its **Name**,
**Ground** (Lawn, Patio, Deck, Path, Driveway, Flower bed or Gravel) and **Area** (its lights light
it up at night). Drag its blue corners to shape it; drag a + from the middle of an edge to add a
corner. Type a rectangle's **Size m**, or a round area's **Across m** (**ft** in
[Imperial](#draw-it-in-the-2d-plan), and inches for the small sizes below). **Duplicate** copies it.

**Patios, paths and driveways:**
- **Laid with**: Indian sandstone, Porcelain, Concrete slabs, Slate, Granite, Limestone, Travertine,
  Block paving, Clay pavers, Granite setts, Crazy paving, Resin bound or Tarmac, in its **Colour**.
- **Pattern** (Random, Grid, Staggered, Third offset, Herringbone or Basketweave) and **Size (mm)**,
  as the material comes.
- **Joints**: their colour. **Runs**: **Along**, **Diagonal** or **Across** the longest edge, or type
  an angle.
- **Border**: a course of Granite setts, Block paving, Clay pavers, Porcelain or Indian sandstone
  round the edge, and its colour.
- A gravel area has the colour of its **Stones**.

**Decks:** **Boards** (Softwood, Cedar, Hardwood or Composite) and their **Colour**, **Boards mm**,
**Runs**, and **Picture frame: boards along the edges**.

**Raised patios and decks:** a patio's **Raised (m)** or a deck's **Height (m)** (**Level with the
floor** is the usual for a deck). A raised patio's **Sides** are Brick, Stone, Render or Sleepers.
Under **Steps down**, tap **Steps** on any side away from the house and type their width. A
**Railing** (Spindles, Glass, Railings, Post and rail, Slatted or Picket) runs round the open sides,
with a gap at the steps.

On a lawn, **Add to this garden** adds a **Patio**, **Round patio**, **Deck** or **Path** in the
middle of it, **Draw a patio** drags one out in the 2D plan, and the list below adds garden
furniture, plants, pergolas, sheds and planters.

### Pergolas, sheds and planters

Add them from a lawn's **Add to this garden**, or from **Garden** in any room's list. Tap one to swap
its **Style** for another of its kind, and set its **Colour**, size and **Turn**:
- **Pergolas** (Pergola, Louvred pergola, Pergola on a wall, Gazebo, Garden arch, Arbour): **Top** is
  Open, Slats, Glass roof, Canvas sail, Climbing plants or Louvres, as the style has them; a gazebo
  has a **Roof**.
- **Sheds** (Apex shed, Reverse apex shed, Pent shed, Summerhouse, Log cabin, Garden office, Metal
  shed, Greenhouse): **Roof** (Felt, Shingles, Corrugated sheet, Rubber (EPDM) or Green roof
  (sedum)), **Door** (Left, Middle, Right or Double doors), **Windows**, and the **Trim** colour of
  the corner boards, fascias and frames, as the style has them.
- **Planters** (Trough planter, Raised bed, Cube planter, Round planter, Tall planter, Tiered
  planter): **Made of** (Timber, Sleepers, Painted wood, Corten steel, Galvanised steel, Fibreclay,
  Terracotta, Brick, Stone or Rattan) and **Planting** (Flowers, Shrubs, Grasses, Lavender, Herbs,
  Vegetables, Topiary ball, Small tree or Just soil).
- **Bins** (Wheelie bin 140 l, Wheelie bin 240 l, Wheelie bin 360 l, Communal bin, Food caddy,
  Recycling box): **Waste** (General waste, Recycling, Garden waste, Food waste or Glass, as the bin
  has them) and the **Lid** colour. A new bin, and one whose waste you change, takes the colours that
  bins for that waste usually have in your home's country (the country in Home Assistant's
  settings); change them with **Colour** and **Lid**.
- **Post boxes** (Post box, Post box on a post, Parcel box): pick a **Post sensor** (a binary
  sensor, a sensor that counts post, or a toggle helper) and the post box's window glows while it
  holds post. Tap the post box to open the sensor.
- **Awnings** (**Awning**): a folding-arm awning, its back against a wall (**Turn** it to face away
  from the wall); its width, how far it reaches out (**Depth**), its fall (**Height**) and
  **Above floor** (the bottom of its valance when it is out; raise it to sit on a pergola). **Colour**
  colours the fabric. **Linked to** picks its cover: it runs out and back with the cover's
  position, and a tap on it asks first, as a gate does (see
  [Fences and garden walls](#fences-and-garden-walls)). Without a cover it is drawn out.

### Fences and garden walls

- **Fence round it** on a garden area fences every edge that isn't along the house.
- **Draw a fence** (Edit → **Rooms**) opens the 2D plan's fence tool.
- Tap a fence for its **Style** (16 designs from closeboard to railings, spindles, glass and brick
  walls),
  height, **Colour**, **Posts**, the gravel board and a trellis on top, and its gates: **Add a gate**
  or **Add a driveway gate**, each with its place and width, single or **Double**.
- Each gate **Swings** on hinges or **Slides** along the fence. **Flip hinge** hangs a single gate
  on its other post, **Swing other way** swings it to the other side of the fence; a sliding gate
  has **Slide the other way** and **Other side** (the side of the fence it runs along).
- **Opener**: a cover (an electric gate), a lock, a switch or a contact sensor. The gate opens and
  closes with it in 3D. Tap the gate and it asks first: a cover offers **Open** (unless it is open
  all the way), **Close** (unless it is closed), **Stop** while it moves and a position slider, as
  the cover can; a lock **Lock**, **Unlock** and **Open** (with a **Code** box when it needs one); a
  switch **Open** and **Close**; and **Details** opens its dialog.

### The roof

Edit → **Home** → **Roof** works the roofs out from the plan:
1. **The house**: **Detached**, **Semi-detached** (and which side it is **Joined on the**) or
   **Terraced**. A ✓ marks what the walls suggest.
2. **Main roof**: **Hipped**, **Gable**, **Half-hipped**, **Dutch gable**, **Mansard**,
   **Gambrel**, **Pyramid**, **M-shaped**, **Flat**, **Butterfly** or **Lean-to** (point at one for
   what it looks like), and its **Covering**.
3. **Add the roof**: a roof over the top storey, and a lean-to (or flat roof) over each lower part
   that stands against the house. Bay windows get a small roof of their own.

Tap a roof in 3D for the storey it **Sits on**, its shape, **Pitch °**, which ends are **Joined
next door**, **Covering** and colour, **Fascias and soffits**, **Eaves out**, **Eaves at**,
**Length**, **Span** and **Turn**.
Drag its blue corners to size it. **Add a roof** adds one more; **Start again** takes them all off.

**Add on the roof:** **Solar panels**, **Roof window**, **Chimney**, and a **Dormer** (or on a flat
roof a **Roof lantern**). Drag them along the roof once selected.

**Solar panels** go on the sunniest slope, as many as fit. Tap them to set:
- **Across** and **Up**: how many panels; **Portrait** or **Landscape**; **All black** or **Blue**.
- **Panel size (mm)** (or **(in)**): pick a common size or type **Long** and **Short** from the label
  on the back of a panel. A new size changes every array of the same panels, and new arrays take the
  size and power of those already on the roof.
- **Each (W)**: each panel's peak power. On a flat roof, **Tilt °** puts them on frames.
- **Shines with**: the power sensor of their string (PV1, PV2…), so they shine with what it makes.
- **Fill the slope**: as many as fit.

**Roof windows:** **Centre-pivot** or **Conservation**, their size and colour, a **Sensor** (a
contact sensor, or the window's opener: a cover such as a motorised roof window; it glows warm while
open and counts in the rain warning) and a **Blind**, drawn under the glass with its position while
the roofs show.

## Energy and car charging

When Home Assistant's energy dashboard has solar, a battery or the grid, VirtuHome shows what the
panels make in the corner. Tap it for the energy sheet: the power flowing between solar, battery,
grid and the house, the price now, and today's totals. **Own power** is how much of the house's use
today came from its own solar and battery rather than the grid (grid power that charged the battery
doesn't count against it).

Edit → **Home** → **Energy** shows which sensors were found. Pick another only where one is wrong:
**Solar**, **House**, **Battery in**, **Battery out**, **Battery level**, **Grid import**, **Grid
export**, **Price to buy**, **Price to sell**. **Panels' peak (kW)** sets how brightly placed panels
shine (otherwise the best output seen). **Show solar, battery and grid** hides it all.

**Car charging:** Ohme, Zappi, Hypervolt, Pod Point, Wallbox, Easee and OCPP chargers are found by
themselves. The energy sheet shows the car's battery, what it charges to and by when, its charge
modes and **Approve charge**. The charger on the driveway lights up while it charges, and the car is
on the drive while it is plugged in or its tracker says it is home: tap the car for **Shown**
(**Always**, **While plugged in**, or a tracker) and **Shape it like the** (your car). **Charger**
and **Car battery** under **Car charging** fix wrong sensors; **Show the car charger** hides it.

**Power cuts:** when the grid goes down a red banner says **Power cut: the grid is off**, with the
battery left when there is one ("battery 64%"). It knows from **Grid status (power cuts)** (Edit →
**Home** → **Energy**: a binary sensor that is off when the grid is, a problem sensor that is on, or
a status such as "Off Grid" or "Grid lost"), else from a UPS on its battery (Network UPS Tools), else
from the grid's power sensor going unavailable for 2 minutes while the battery still reports. Shown
only while Home Assistant itself has power: on a battery, a UPS or a generator.

## Sun and weather

**Set north first:** Edit → **Home** → **Sun and weather**. Drag the N on the compass to where
north is, type the bearing the top of the plan **Faces**, or tap **Line up with the map**. That
sends Home Assistant's home location to a public OpenStreetMap server for the outline of your
building, turns the plan to match it, and offers the other ways it fits if your house faces
otherwise. The 2D plan also has a north arrow to drag.

Pick the **Weather** entity there too, or untick **Show the weather: clouds, rain, snow, fog and
wind**. With no weather entity, add Met.no (Settings → Devices & services).

The **Sun and weather** button in the view opens a panel to see the house at any **Date** (**Today**,
**Midwinter**, **Spring**, **Midsummer**, **Autumn**) and **Time** (**Now**, **Sunrise**, **Noon**,
**Sunset**, or play the day through), in any weather (**Live**, **Clear**, **Cloudy**, **Rain**,
**Storm**, **Snow**, **Fog**). Shadows, clouds and rain show with **Realistic** graphics. Close the
panel to go back to live.

**Rain with windows open:** when it rains, or rain is forecast within the hour, while a window or
roof window with a sensor is open, a banner names them ("Rain within the hour: Kitchen window open")
and their rooms are tinted blue; tap it for the first window's sensor. A rain sensor says best (a
binary sensor named for rain, or one of how hard it rains): when it reads dry, the weather's
condition isn't believed. Else the weather's condition now, else its hourly forecast (Met.no has
one). A window out of the rain (under a porch) can be left out: tap it in Edit and tick **Out of the
rain (no warning when it rains while open)**.

**Dusk and dawn:** while the look follows the sun, **Realistic** and **Ultra** go from day to night
gradually: the low sun turns golden, the sky goes rose and then blue, the moonlight comes up and
the lamps that are on light the house more and more, until it is dark about 9° after sunset (and
the same way back at dawn). Clouds keep the colours muted. With **Tablet** and **Standard** the sky
behind the house takes the colours of sunset, and the house fades from the day look to the night
look at sunset.

![The ground floor at night](screenshots/night.jpg)

## Wall tablets

VirtuHome is built for wall tablets: it draws nothing while nothing changes.

**The dashboard:** make a dashboard view of the **Panel** type with only the VirtuHome card, so it
fills the screen (or set `fill: true` on the card). Set `floor:` to open on one floor.

**Graphics:** on the tablet, pick **Tablet** under **Graphics**, or set `quality: low` on the card.
A Fire HD 8 runs well at **Tablet** and **Standard**; **Realistic** and above are too heavy for it.

**Which app:**
- **Amazon Fire tablets:** the Home Assistant Companion app from the Amazon Appstore, or Fully Kiosk
  Browser.
- **Android tablets:** the Companion app, or Fully Kiosk Browser.
- **iPad:** the Companion app. Guided Access (Settings → Accessibility) keeps it on the app.

**Kiosk tips**
- Open the tablet's dashboard at start, keep the screen on, and hide the system bars (Fully Kiosk
  has settings for each).
- A tablet that shows **VirtuHome** from the sidebar rather than a dashboard: sign it in as a Home
  Assistant user that isn't an administrator, so **Edit** isn't there to tap.
- With the kiosk-mode plugin hiding Home Assistant's header, a card in a panel view (or with **Fill the
  screen**) takes the header's place too.
- The roof button and the graphics level are kept per device, so the tablet can differ from your
  phone.
- The **Wall Tablet** extension adds a doorbell camera takeover, a return to the start view when
  nobody touches it, the screen on when someone comes near and off a while after, brightness by day
  and night or the room's light, and a screensaver with the time, the weather, who's home and the
  next event over the turning house or your photos (see [Extensions](#extensions-and-virtuhome-pro)).
  With Fully Kiosk Browser, turn on **Enable JavaScript Interface** in its settings (Advanced Web
  Settings) so VirtuHome can switch the screen itself; else pick the tablet's **Screen** switch from
  the Fully Kiosk integration, or VirtuHome blacks the screen out instead.

## The card and its options

Add the card from the dashboard's card picker (**VirtuHome**) and set it up in its visual editor,
or in YAML:

```yaml
type: custom:virtuhome-card
floor: ground
theme: auto
walls: smart
quality: auto
height: 440
```

| Option | Visual editor | Values | Default |
|---|---|---|---|
| `floor` | Open on floor | a floor's name, id or number | the whole house |
| `theme` | Look | `auto` (day or night by the sun), `day`, `night` | `auto` |
| `walls` | Walls | `smart` (cutaway), `low`, `full` | `smart` |
| `quality` | Graphics | `auto`, `low` (Tablet), `medium` (Standard), `high` (Realistic), `ultra` | `auto` |
| `height` | Height | pixels; ignored in a panel view or with `fill` | `440` |
| `room_panel` | Tap a room to open it | `true` / `false` | `true` |
| `floor_chips` | Floor buttons | `true` / `false` | `true` |
| `fill` | Fill the screen | `true` / `false` | `false` |
| `people` | Show who is home, and in which room | `true` / `false` | `true` |
| `energy` | Show solar, battery and grid | `true` / `false` | `true` |
| `roof` | Show the roofs (each device can change it) | `true` / `false` | `true` |
| `alarm` | Alarm panel in the top bar (and the only one in its sheet) | an `alarm_control_panel` entity, or `none` | the first alarm panel (the sheet shows every one) |
| `chips` | Values in the top bar | a list of entities (up to 6); `[]` shows none | the home's own (Edit → Home → Top bar) |
| `phone` | Phone layout: a bar along the bottom | `true` (always), `false` (never); the editor's **On phones held upright** leaves it out | on phones held upright (see [On a phone](#on-a-phone)) |
| `room` | Show one room → Room | a room's or garden area's name, id or Home Assistant area (see [One room on a card](#one-room-on-a-card)) | the whole house |
| `room_sheet` | Show one room → Its scenes and controls under it | `true` / `false` | `false` |
| `stats` | (YAML only) | `true` shows the frame rate and graphics level in a corner, for reporting a slow device | `false` |

Extensions add their own sections to the visual editor (below).

A card works with a keyboard and a screen reader as the sidebar does, with the **List of rooms and
devices** among its buttons (see [Keyboard and screen readers](#keyboard-and-screen-readers)).

### One room on a card

For a dashboard made room by room, a card can show one room on its own, close up. In the card's
visual editor, open **Show one room** and pick the **Room**; in YAML:

```yaml
type: custom:virtuhome-card
room: kitchen
room_sheet: true
```

- The card opens on the room and shows only that room, with its devices to tap and its name in the
  corner. Tap the name or the floor to open its sheet. **Its scenes and controls under it**
  (`room_sheet`) keeps the sheet under the room all the time.
- Drag sideways to turn the room; it always stays in view. Pinch to zoom (with a mouse: hold Ctrl
  and scroll), and double-tap beside the room to go back to the start. Swiping up or down scrolls
  the dashboard.
- `room` is the room's name, its id or its Home Assistant area. The visual editor uses the area or
  the id, so the card still finds the room after you rename it. If two rooms have the same name, add
  `floor` to say which one.
- Garden areas work as well: a lawn shows the patio and deck on it too.
- A card is as wide as you make it, and 240 pixels high unless you set **Height** (the sheet comes
  under that). In a sections view you can also drag it to a size.
- What belongs to the whole house isn't on the card: the floors, search, the alarm, energy, the
  weather's rain and wind, and extensions. An alert shows only if it is in this room. Next to an
  open doorway you see the opening, not the room behind it.
- Many room cards on one page are fine, also next to a card with the whole house: they are drawn one
  after another by one shared 3D view, and only when something changes.

If the card says **Room not found**, the room was removed, or its name in the card has a typo. Edit
the card and pick a room. **Check my setup** → **Dashboard card** lists every such card.

## Extensions and VirtuHome Pro

VirtuHome is free and open source. Extensions add more (the table below): they are paid add-ons
from VirtuMaps, and once the shop opens each one can be tried free for 14 days first. They come with **VirtuHome Pro**,
an integration of its own from VirtuMaps that isn't in the Marketplace's list.

**Install VirtuHome Pro (once):**
1. Edit → **Extras** → **Open in the Marketplace**. The Marketplace (HACS on older versions) asks
   to add the custom repository `virtumaps/virtuhome-pro-integration`: **Add**. Adding one needs a
   GitHub connection: if the Marketplace asks you to connect GitHub, do, then open it again. (By hand:
   Settings → **Marketplace** → **Add from link**, `virtumaps/virtuhome-pro-integration`, **Add**. In
   HACS: ⋮ → **Custom repositories**, that repository with the type **Integration**.)
2. **Install** (**Download** in HACS), then restart Home Assistant.
3. VirtuHome Pro sets itself up after the restart. Reload the page: **Extras** shows the licence and
   the extensions.

Its updates come like VirtuHome's, under Settings → **Updates**.

**Terms, refunds and help:** extensions come under their [licence terms](legal/terms.md) and
[refund policy](legal/refunds.md); [support](legal/support.md) says where to ask and how soon we
answer.

**Coming from VirtuHome 0.17 or earlier:** extensions used to come with VirtuHome itself. Since 0.18
they need VirtuHome Pro; until it's installed, **Settings → System → Repairs** says **Your VirtuHome
extensions now come with VirtuHome Pro**. Install it as above: your licence key, trials, extensions
and the automations they added carry on as they were, with nothing to enter again.

**Activate a key:** Edit → **Extras** → type the **Licence key** → **Activate** → **Reload now**.
The licence shows **Active**, the extensions it unlocks and their versions. **Check for updates**
fetches new versions; **Remove licence** frees the key for another Home Assistant. **Available
extensions** lists what there is.

**Buy one:** once the shop is open, **Available extensions** shows **Get it** with the price under
each extension. It opens the checkout on Polar, which sells them for VirtuMaps, and the licence key
arrives by email: activate it as above. Device health comes only in the bundle, which holds every
extension. A key works in up to 3 Home Assistants.

**Try one first:** when an extension can be tried, **Available extensions** shows **Try it free for
14 days** under it. Tap it, then **Reload now**: the extension works in this home until the trial
ends, with no key and no account, and shows **· trial, 9 days left** beside its name. At the end it
stops loading (**· trial ended**), the automations it added go, and nothing else in your home
changes; **Check my setup** says so for two weeks, with **Open Extras**. Each extension can be tried
once per Home Assistant. A trial sits beside a licence: trying one extension doesn't touch those
your key unlocks, and one you buy afterwards replaces its trial.

**What is sent:** VirtuHome itself sends nothing for extensions. With VirtuHome Pro, opening
**Extras** asks the VirtuMaps licence server (`license.virtumaps.com`, or
its first address if that can't be reached) for the list of extensions. Activating a key sends the
key and an anonymous code for this Home Assistant, nothing that names your home; starting a trial
sends the extension's name and the same code. The licence and trials are then renewed about once a
day while Home Assistant is online. Extensions are checked, stored in Home Assistant and keep working offline.
What the licence server keeps, and for how long: the [privacy notice](legal/privacy.md).

**What you bought keeps working:** a bought extension keeps working at the version you have, for
good, even if the licence server can't be reached or goes away. Only new versions need the licence
to renew. Past its renewal date the licence shows **Yours to keep — new versions once it renews
online**; **Check for updates** renews it when the server is back. A licence for a VirtuMaps
installation that has ended shows **Yours to keep — no new versions** and keeps the versions
installed then. A trial shows **Trial**, and its extensions stop at its end date (**Trial ended**).
A licence that is refunded or revoked stops at its next renewal, and its extensions are removed.

**Alerts with no screen open:** an extension can add automations to Home Assistant, such as a
reminder that the garage is still open at night. Home Assistant runs them by itself with no
dashboard open, and sends notifications through its own notify services (the Companion app).
Extensions never run their own code in Home Assistant: each automation comes from a blueprint that
is signed with the extension. Nothing is added until you agree. A window, **Add an automation to
Home Assistant?**, shows its name, what it does, its settings, where notifications go, and the
automation and its blueprint in YAML. **Add automation** adds it; **Not now** adds nothing. Only
Home Assistant administrators can add them. They are in Settings → Automations & scenes (their
blueprints under Blueprints, in the `virtuhome` folder), where you can change, turn off or delete
them like any other. They go when their extension does: when you **Remove licence**, when a
refunded or revoked licence stops, or when a trial ends.

| Extension | What it adds | Card options (visual editor section) |
|---|---|---|
| **Wall Tablet** | A camera (the doorbell) takes over the screen while a sensor is on; back to the start view when idle; a slow turn; dimming at night. The screen on while a motion or presence sensor sees someone (or the doorbell rings) and off a while after: through Fully Kiosk Browser on the tablet, its Screen switch, or a black screen. Brightness by day and night, or following a light sensor (dim in the dark, the day level from 300 lx). A screensaver after a while untouched: a large clock, the date, the weather, who's home and the next calendar event, over the slowly turning house or photos from a Home Assistant media folder (local media, Immich), changing every so often; at night a dim clock alone, or the screen off. A tap goes back to the start view | **Wall tablet**: Camera that takes over the view (`popup_camera`), while any of these is on (`popup_triggers`), and this long after (`popup_hold`, seconds), Back to the start view after (`idle_return`, seconds), Slowly turn the house while idle (`idle_orbit`), Night (`night_dim`: `sun`, or a time range like `22:00-06:30`), Screen on while any of these sees someone (`wake_on`), and off this long after (`sleep_after`, seconds, 120), Fully Kiosk tablet's Screen switch (`screen_switch`), Brightness by day (`brightness_day`, %), Brightness at night (`brightness_night`, %), or follow this light sensor (`light_sensor`), Screensaver (`screensaver`: Off, Clock over the turning house `house`, Clock over photos `photos`), Screensaver after (`screensaver_after`, seconds, 120), Photos from (`photo_folder`, a media folder such as `media-source://media_source/local/photos`), A new photo every (`photo_every`, seconds, 60), At night the screensaver is (`night_saver`: A dim clock `clock`, The screen off `off`) |
| **Energy** | The **Power map** button colours the rooms by what they use now; the energy sheet lists the biggest users, what isn't measured, and each device's energy today. Once there is a price (from the Octopus Energy integration, with Agile, Intelligent Octopus Go, Flux, Go, Cosy and Tracker; or a price entity or fixed price in Home Assistant's energy settings), each device and each room on the power map also shows what it costs an hour, at the price to buy while the house buys and at what selling earns while it sells or runs on its own power. **What it costs** shows **Today** and this month: **Bought**, **Earned selling**, **Standing charge**, **Gas** (when a gas meter is in the energy settings) and **Total**, a `~` where a past price had to be guessed; and **Ahead: when power is cheap and dear**, a strip of the next hours (green cheap, red dear, blue paid to use) with when the cheap and dear stretches are, and a thin second strip when the export price changes too. **The car** (once VirtuHome finds a charger, see [Energy and car charging](#energy-and-car-charging)): **Best time to charge** plans a charge from the car's battery **Now** to **Charge to** by **Ready by** (filled in from the charger; change them to plan another charge): the cheapest half-hours before then at your tariff, and spare solar when Home Assistant's energy settings have a solar forecast (counted at what selling it would earn), on a bar over the prices ahead, with what it costs against charging from now. It only shows the plan and never starts or stops the charger. What a percent of the car's battery takes is learnt from its past charges, or from the card option for the car's battery. **Charges** lists the last 30 charges from the charger's statistics, each with its energy, what it cost and how much was bought at which price, came from the panels or came from the home battery (priced at what filling the battery cost over the last 30 days), with the last 30 days' total and the cost a day; **Show all** when there are more than 5. Administrators **Add an alert** under **Alerts on your phone**: **When a charge finishes, with what it cost**, **If it's plugged in but not charging** (at the time you pick, in your cheap hours), **If it isn't plugged in** (at the time you pick in the evening) and **When the car's battery reaches** the level you pick. Each is an automation in Home Assistant, added after you agree; **Turn off** removes one. **Solar on the roof** → **Work it out** scores each part of the roof for solar panels through the year, with the shade of chimneys, dormers, taller walls and trees, and estimates what placed panels make. **What if** → **Try it** works out more panels or a battery from the house's own hourly statistics (it needs the grid meter in the energy settings) at its tariff: pick **Panels on** (a slope of the roof) and **How many**, **Add a battery**, correct **Your battery** if needed, choose **Fill the battery from the grid when power is cheap**, and give the **Cost of the work** for the payback. The table shows a year **Now** and **With them**: solar, used at home, sold, bought and the bill, the **Saving** and **Pays back in**, with what the sums rest on and how they compare with your meters. **Print summary** prints it, or saves it as a PDF | **Energy**: Start with rooms coloured by their power (`power_map`), Power sensors to leave out (`power_exclude`), The car's battery (kWh), for the charge planner until it learns it from the charges (`ev_battery`) |
| **Security** | **What happened (timeline)**: the last days played back on the house (doors, windows, motion, cameras, the doorbell, the alarm, locks, people home or away), a list of events, and **While you were out** when someone comes home. **Camera clips**: recordings in Home Assistant's media, in folders named after a camera (such as `/media/front_door/<date>/<time>_motion.mp4`), play beside the house as it was at that moment. A clip with damaged video (a camera that lost data over Wi-Fi) plays on past it, with **Skipped a damaged part** in the corner. While a camera sees something, the clips end with it, **Live**: tap it to watch the camera now (a doorbell that only keeps snapshots is watched through a camera of the same device or name). When the motion stops it shows **Saving clip…** until the recording arrives. The **Camera clips** button has a red dot while a camera sees something. With the Frigate integration, Frigate's events are clips too, each with what it saw (a person, a car, a package, a dog…) and its picture; one that kept only a snapshot shows that. Reolink cameras' recordings come through Home Assistant's Reolink media source: those that motion, a person or a vehicle set off, in low resolution. Under **Clips**, a chip for each thing seen (**Person 6**, **Car 2**) shows only those clips, on the list and on the timeline; tap it again for all of them. **Reminders** (administrators): **Garage open after dark**, **Door left open** (for longer than the minutes you pick), **Window open when everyone leaves** and **Alarm not set at bedtime** (at the time you pick), each with its own **Turn on** and **Turn off**, send a notification to the phone under **Notifications go to**. Each is an automation in Home Assistant, added after you agree. While one applies, the house lists it ("Back door open for 14 min"); tap a line to open it. Under **Summaries** in the same panel, **Daily digest** (once a day at the time you pick) and **While you were out** (when the first person comes home after everyone was out for the minutes you pick) send a short note to each phone you tick: the doors and windows that opened, the doorbell, what the cameras saw (a person, a vehicle, an animal: never whose face), motion by room and the alarm. A tap on it plays that stretch back in the VirtuHome panel from its first event. Each phone gets its own automation in Home Assistant, added after you agree; **Add** sends it to another phone and **Turn off** removes it from all. They count in Home Assistant itself, so they need no screen open, and Home Assistant 2025.4 or later; **While you were out** needs the people of the house in Home Assistant (Settings → People) | **Security**: Timeline button (`timeline`), Days the timeline goes back (`timeline_days`), Sensors to leave out of the timeline (`timeline_exclude`), When someone comes home, show what happened while everyone was out (`away_report`), once everyone was out for at least (`away_minutes`), Camera clips (`clips`), Media folders of camera recordings (`clip_folders`), Reminders: list what is left open or not set while it is (`reminders`) |
| **Household** | Bin day, from the UK Bin Collection Data or Waste Collection Schedule integration. The day before a collection the bin it is for (by its **Waste** and colour, Edit → the bin) is tagged in the garden, "General waste tomorrow", and from 17:00 it glows until it is put out (or until noon on the day). Tap the bin or its tag, or **Put out** in **Bin days**, once it is out: the tag says "Black bin is out" on every screen. **Bin days** lists the coming collections. Administrators turn on **Remember when they're out** (with a **Bin store or gate** sensor that marks them out when it opens on the evening before) and **Add an alert**: a notification to your phone at the time you pick, the evening before, unless the bins are already out. Both are automations in Home Assistant, added after you agree; **Turn off** removes one. **Appliances** (once a **Washing machine**, **Dryer** or **Dishwasher** is linked, see [Place your devices](#place-your-devices)): when one finishes, every open view says so ("The washing is done") and "Done 14:32" glows green on the machine until it's emptied: its door opens, or tap the tag or **Emptied** in **Appliances**. Administrators turn on **Remember when it's emptied** (so every screen agrees; the machine's door marks it too) and **Add an alert**: a notification to your phone when it finishes. A machine on a smart plug also shows "About 25 min left" while it runs, and **Appliances** says what its cycles usually take and use, learnt from the plug's last month. Both are automations in Home Assistant, added after you agree. **Damp and mould** (once a room has a humidity sensor: the one picked for its label, one placed in it, or one in its area): the rooms turn green (**Fine**), orange (**Damp**) or red (**Mould likely**) by their risk this week, and the room's label says for how long ("Damp 8 h"). It works out how humid the room's coldest wall gets, from the room's humidity and temperature and the temperature outside (a thermometer in the garden, else the weather the house shows), as building standards do (BS EN ISO 13788). An hour counts when that wall would be at 80 % or more (the room at 70 % when there is no temperature outside) for 3 hours or longer, so a shower that clears soon doesn't count. A room is **Damp** with 3 such hours in the last day or on 3 days of the week, and **Mould likely** with 12 in the last day or a third of the week. The list puts the worst first, with each room's hours at risk today and this week, its temperature, humidity, dew point and how humid a cold wall is now, and what to do: air it as its kind of room needs, heat it a little (to the temperature that keeps its walls dry), or run a dehumidifier. Tap a room to go to it. Administrators **Add an alert** for a room: pick the **Damp days in a row**, the **Time** and the **Phone**, then **Next**. The phone gets "Damp in Bedroom 2" once the room has been damp every day for those days, and again after as many days while it stays damp. It is two automations in Home Assistant, from the **Room damp** and **Damp alert** blueprints, added after you agree: "Bedroom 2 damp" remembers when the room was last damp, and "Bedroom 2 damp alert" sends the notification; **Turn off** removes them | **Household**: Bin day: tag the bin to put out, and light it on the evening before (`bins`), Always show the coming bin collections (`bin_strip`) |
| **Device health** | Rooms tinted where a device placed there is offline (red), keeps dropping out this week (purple), has a battery at 20% or under (amber) or a weak signal (yellow), with what it is in the room's label. A list, worst first: offline the longest, then the devices that dropped out most, the emptiest batteries and the weakest signals; tap a line to go to its room, ⓘ for its dialog. An integration with at least 3 and half of its devices offline is one line ("Synology DSM: all of its 6 devices offline"), and integrations whose devices dropped out together are listed apart, not counted against each device. **Batteries to buy** adds up the low ones by type (from the Battery Notes integration, else for models it knows). Not counted: cloud services, Bluetooth beacons passing by, TVs, consoles and computers that are only away when switched off, and batteries that are charged (phones, home batteries, cars). With ZHA, administrators also see link quality and when a Zigbee device was last heard | **Device health**: Start with device health shown (`health`), Devices to leave out (any of their entities) (`health_exclude`) |

## FAQ

**Do I need an iPhone with LiDAR?** No. Trace an estate agent's floor plan, draw the rooms in the 2D
plan floor by floor, or [import a plan](#import-from-another-program). A scan is quicker and brings
furniture and decoration.

**Does VirtuHome send my data anywhere?** No. It runs inside Home Assistant. Only these go out, and
only when you use them: **Line up with the map** (your home's location, to OpenStreetMap), and
VirtuHome Pro's licence keys and trials, if you install it (see [Extensions](#extensions-and-virtuhome-pro)).

**Will it slow down my tablet?** It draws nothing while nothing changes, and each floor is one or two
draw calls. On slow tablets pick **Tablet** graphics.

**Which languages does it speak?** English, German (Deutsch) and Dutch (Nederlands), following the
language in your Home Assistant profile (else Home Assistant's own); anything else shows in English.
Numbers follow the language too ("2,4 kW"). To correct a text or add a language, see
[Text and translations](https://github.com/virtumaps/virtuhome/blob/main/docs/DEVELOPMENT.md#text-and-translations):
it's a pull request with a file of texts.

**Which tablets and browsers work?** Anything with WebGL 2 and a browser at least as new as
**Chrome 87** or **Safari 15**. On Android that includes the Android System WebView, which Fully Kiosk
and the Home Assistant app use (on a Fire tablet, update it in the Amazon Appstore if it is older). On
iPhone and iPad it means iOS 15 or later, which runs from the iPad Air 2 and the 5th-generation iPad
on. A Fire HD 8 (2022) runs it well with **Tablet** graphics.

**Where is my plan kept?** In Home Assistant (`.storage/virtuhome.plan`, with the last 20 restore
points in `.storage/virtuhome.history`), so Home Assistant's backups include it. To keep a copy
somewhere else, or take it to another Home Assistant, see [The home as a file](#the-home-as-a-file).

**Can I have more than one home?** One Home Assistant has one VirtuHome plan.

**Does it work in feet and inches?** Yes. A Home Assistant set to US units shows them from the start;
Edit → **Home** → **Units** → **Imperial** does it for any home
([how to type them](#draw-it-in-the-2d-plan)).

**Is it free?** Yes, under the GPL-3.0 licence. Extensions are separate.

## Troubleshooting

**Check my setup**: Edit → **Home** starts with it. It lists what stops VirtuHome working as it
should, with a fix where there is a safe one. Nothing changes until you press a fix, and
**Check again** asks Home Assistant again.

**Settings → System → Repairs** in Home Assistant lists VirtuHome's problems too, so they show up
where Home Assistant users look first: **The VirtuHome card is missing from your dashboards** (with
**Submit** to add it again), devices linked to entities that no longer exist, an extension that
can't load, and a licence key from before VirtuHome 0.18 without VirtuHome Pro installed. The card is
checked when Home Assistant starts and each day; the others when someone opens Check my setup.
VirtuHome Pro adds its own: a licence that hasn't renewed for a month. Each goes away by itself once
it's put right.
- **Linked entities**: links to entities Home Assistant no longer has (see below).
- **Rooms and areas**: rooms not linked to an area (named), or linked to one that is gone. **Link
  rooms by name** links them to the areas named like them; **Open Rooms** to pick by hand.
- **Areas without a room**: areas with devices but no room in the plan. **Add a room** puts one,
  named and linked like the area, beside the house, to move where it belongs.
- **Dashboard card**: the card missing from your dashboards' resources, or an old version there
  (**Add it again**), or this page still running an older VirtuHome than the one installed
  (**Reload**). It also names the [room cards](#one-room-on-a-card) whose room isn't in your home.
  Just after Home Assistant restarts it says **Checking…** until Home Assistant has
  finished starting.
- **Graphics on this device**: Automatic stepped down because turning the view was slow (**Try
  again**), or the browser draws without the graphics card.
- **Extensions**: an extension that needs a newer VirtuHome or can't load, and what VirtuHome Pro
  says about its licence: expired or couldn't renew (**Renew now**), or a trial that ended.
- **Plan repairs**: what VirtuHome put right while loading the plan; **Save** keeps it.

![Check my setup](screenshots/check-setup.jpg)

**"Custom element doesn't exist: virtuhome-card"**, or the card stays empty
- Check the integration is added (Settings → Devices & services → VirtuHome), then reload the page.
- A dashboard opened while Home Assistant was still starting: reload the page once it has started.
- Dashboards with resources in YAML mode: add `/virtuhome_static/virtuhome-loader.js` as a
  `module` resource yourself. In storage mode VirtuHome adds it.
- After an update, reload the page, or clear the browser's cache on a tablet.

**"Part of VirtuHome didn't load"**: a page left open while VirtuHome was updated still runs the
old version, and the editor, the demo home or the Realistic look can't load its parts from the new
one. Tap the message to reload the page. A dropped connection shows it too.

**"Something went wrong drawing the house"**: the card or panel shows this instead of the house when
it can't draw it.
- **Reload** loads the page again.
- **Copy details** copies what went wrong: the VirtuHome version, the graphics level, the browser
  and the error. Names of rooms, areas, devices and people, entity ids and web addresses are taken
  out. Paste it into an [issue](https://github.com/virtumaps/virtuhome/issues/new/choose) if it
  keeps happening.
- The cards and the panel also send their last errors to your Home Assistant, stripped the same
  way, for the diagnostics file (see **Still stuck?** below). They go nowhere else.

**"VirtuHome is not set up"**: add the integration under Settings → Devices & services.

**"No home yet"**: an administrator opens **VirtuHome** in the sidebar and picks how to [get the
home in](#get-your-home-in). Dashboard cards only show the house once it is there.

**The tablet is slow**
- Pick **Tablet** under **Graphics** on that tablet (or `quality: low`).
- If it says "Switched to … graphics to keep it smooth", Automatic stepped down for you.
- Close other apps, and use a panel view with only the VirtuHome card.
- To measure it, open the VirtuHome panel on that tablet with `?bench` after its address
  (`http://homeassistant.local:8123/virtuhome?bench`, or in the Companion app a notification with
  `command_webview` and `/virtuhome?bench`). Leave the screen alone for about a minute: it
  times the first frame, turning the house and a floor, and tapping a few rooms (only rooms, never
  a switch). Then it turns the house again without the frosted glass (not on **Tablet**, which has
  none), with nothing over the house, and at half the resolution, and says what holds the tablet
  back: **fill rate** (the pixels it draws) or **compositing** (the labels and buttons over the
  house). It shows the numbers with **Copy**, and writes them to the logbook as **VirtuHome**.
  Post them in the [performance issue](https://github.com/virtumaps/virtuhome/issues/11) with the
  tablet's name.

**Devices are in the wrong room**
- Check the device's area in Home Assistant, and that the room is linked to that area (Edit →
  **Rooms** → **Area**).
- **Place devices automatically** never moves what is placed: select the device and drag it, or
  **Remove from plan** and run it again.

**A door or window doesn't open in 3D**: tap it in the editor and pick its **Sensor**.

**Something stopped working after a device was renamed, re-paired or replaced in Home Assistant**
- VirtuHome keeps the Home Assistant registry id of everything it links when you save, so an
  entity renamed later is followed by itself. Open **Edit** and **Save** to keep the new name in
  the plan.
- Edit → **Home** → **Check my setup** → **Linked entities** lists links to entities Home
  Assistant no longer has, with what most likely replaced each one (the same device, or a like name
  in the same room). **Relink** takes it and **Relink all** takes every suggestion. **Pick
  another…** links any entity of the same kind, or **Unlink** (**Remove from plan** for a device).

**Someone is in the wrong room, or in none**
- Check what their tracker says in Home Assistant: it must name an area (Bermuda's Area sensor, or a
  room of ESPresense named like the area).
- Link that room to the area (Edit → **Rooms** → **Area**).
- Pick the right tracker for them in Edit → **Home** → **People**.

**Shadows fall the wrong way**: set north (Edit → **Home** → **Sun and weather**).

**No solar, battery or grid in the corner**: set them up in Home Assistant's energy dashboard, or
pick the sensors in Edit → **Home** → **Energy**.

**Extras still says Open in the Marketplace after installing VirtuHome Pro**: restart Home Assistant
once it's installed, then reload the page.

**Extensions don't show after activating**: tap **Reload now**, or reload the page.

**An extension goes wrong**: the house carries on without it. Its room colours, labels, buttons and
the rest are left out.

**The house went blank for a moment**: when the browser drops the graphics (the graphics card
resets, or a tablet wakes from sleep), the house is drawn again by itself after a few seconds.

**Still stuck?** Ask in [Discussions →
Q&A](https://github.com/virtumaps/virtuhome/discussions/categories/q-a). To report something that
doesn't work, a device to support, a scan that came in wrong or a slow device, open an
[issue](https://github.com/virtumaps/virtuhome/issues/new/choose) with its form, and attach the
diagnostics file: Settings → Devices & services → VirtuHome → ⋮ → **Download diagnostics**. It holds
the versions, the plan's size and what each floor counts, how the card reaches your dashboards, how
many things each check of **Check my setup** found when an
administrator last opened VirtuHome, and the last 50 errors the cards and the panel ran into (where,
the error, the version, the graphics level and the browser). It has no room, area, device, people or
entity names and no web addresses. Errors are kept until Home Assistant or VirtuHome restarts. For
an extension, attach VirtuHome Pro's diagnostics file too (Settings → Devices & services → VirtuHome
Pro → ⋮ → **Download diagnostics**): the licence's state and which extensions are installed and
loaded, with no licence key or token.
