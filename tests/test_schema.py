"""The saved plan's schema (needs voluptuous; skipped where only cryptography and pytest are installed)."""

import importlib
import sys
import types
from pathlib import Path

import pytest

vol = pytest.importorskip("voluptuous")

# schema.py imports .backgrounds: load both as a package without running __init__.py (Home Assistant)
_pkg = types.ModuleType("vh_schema_pkg")
_pkg.__path__ = [str(Path(__file__).parents[1] / "custom_components/virtuhome")]
sys.modules["vh_schema_pkg"] = _pkg
schema = importlib.import_module("vh_schema_pkg.schema")

FLOOR = {"id": "g", "name": "Ground", "elevation": 0, "height": 2.6, "rooms": []}


def test_old_plans_without_links_still_load():
    out = schema.PLAN({"version": 1, "floors": [FLOOR]})
    assert "links" not in out


def test_links_keep_registry_and_device_ids():
    links = {"light.kitchen": {"id": "5f2b0c0d6a1e4f7d9c3b2a1908f7e6d5", "device_id": "a1b2c3"}, "sensor.pv": {"device_id": None}}
    out = schema.PLAN({"version": 1, "floors": [FLOOR], "links": links})
    assert out["links"] == links


def test_bad_links_are_refused():
    for links in ({"light.kitchen": {"id": "x" * 65}}, {"light.kitchen": "abc"}, {"x": {"id": "abc"}}, ["light.kitchen"]):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [FLOOR], "links": links})


ROOM = {"id": "k", "name": "Kitchen", "points": [[0, 0], [3, 0], [3, 3]]}
READING = {"id": "d1", "entity": "sensor.pond_temperature", "x": 1, "z": 1}


def test_labels_and_readings_are_kept():
    floor = {**FLOOR, "rooms": [{**ROOM, "label": ["humidity", "sensor.kitchen_co2"]}], "devices": [{**READING, "show": "value"}]}
    out = schema.PLAN({"version": 1, "floors": [floor]})
    assert out["floors"][0]["rooms"][0]["label"] == ["humidity", "sensor.kitchen_co2"]
    assert out["floors"][0]["devices"][0]["show"] == "value"


def test_plans_without_labels_gain_none():
    out = schema.PLAN({"version": 1, "floors": [{**FLOOR, "rooms": [ROOM], "devices": [READING]}]})
    assert "label" not in out["floors"][0]["rooms"][0]
    assert "show" not in out["floors"][0]["devices"][0]


def test_bad_labels_and_shows_are_refused():
    for room in ({**ROOM, "label": "temperature"}, {**ROOM, "label": [""]}, {**ROOM, "label": ["sensor.x"] * 9}):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [{**FLOOR, "rooms": [room]}]})
    with pytest.raises(vol.Invalid):
        schema.PLAN({"version": 1, "floors": [{**FLOOR, "devices": [{**READING, "show": "graph"}]}]})


def test_room_scenes_are_kept_and_bounded():
    room = {**ROOM, "scenes": ["script.goodnight", "scene.cooking"], "hide_scenes": ["scene.kitchen_off"]}
    out = schema.PLAN({"version": 1, "floors": [{**FLOOR, "rooms": [room]}]})
    assert out["floors"][0]["rooms"][0]["scenes"] == ["script.goodnight", "scene.cooking"]
    assert out["floors"][0]["rooms"][0]["hide_scenes"] == ["scene.kitchen_off"]
    for bad in ({**ROOM, "scenes": "scene.cooking"}, {**ROOM, "hide_scenes": [""]}, {**ROOM, "scenes": ["scene.x"] * 51}):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [{**FLOOR, "rooms": [bad]}]})


ROBOT = {"id": "r1", "entity": "vacuum.robbie", "x": 1, "z": 1, "mount": "floor"}


def test_robot_maps_are_kept():
    robot = {"source": "camera.robbie_map", "spots": [{"robot": [25500, 25700], "plan": [1.2, 3.4]}, {"robot": [31000, 22000], "plan": [5.5, 0.4]}], "mirror": None}
    out = schema.PLAN({"version": 1, "floors": [{**FLOOR, "devices": [{**ROBOT, "robot": robot}]}]})
    assert out["floors"][0]["devices"][0]["robot"] == robot
    # a mower's GPS spots, in metres from home
    gps = {"source": None, "spots": [{"robot": [-12.5, 40.1], "plan": [0, -8]}]}
    assert schema.PLAN({"version": 1, "floors": [{**FLOOR, "devices": [{**ROBOT, "robot": gps}]}]})["floors"][0]["devices"][0]["robot"] == gps


def test_bad_robot_maps_are_refused():
    for robot in ({"spots": [{"robot": [1, 2]}]}, {"spots": [{"robot": [1, 2], "plan": [0, 0]}] * 3}, {"mirror": "yes"}, {"spots": [{"robot": [1, 2, 3], "plan": [0, 0]}]}):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [{**FLOOR, "devices": [{**ROBOT, "robot": robot}]}]})


def test_decorations_are_kept():
    deco = {"christmas": "season", "halloween": "off", "entity": "switch.tree_lights", "colours": True, "twinkle": False}
    out = schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"decorations": deco, "north": 12}})
    assert out["settings"] == {"decorations": deco, "north": 12}
    assert schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"decorations": None}})["settings"]["decorations"] is None


def test_bad_decorations_are_refused():
    for deco in ({"christmas": "always"}, {"halloween": True}, {"entity": 5}, {"twinkle": "yes"}, "on"):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"decorations": deco}})


def test_units_are_kept():
    for units in ("metric", "imperial", None):
        out = schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"units": units}})
        assert out["settings"] == {"units": units}
    # a plan from before there was a choice stays without one
    assert schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"north": 12}})["settings"] == {"north": 12}


def test_bad_units_are_refused():
    for units in ("feet", True, 1):
        with pytest.raises(vol.Invalid):
            schema.PLAN({"version": 1, "floors": [FLOOR], "settings": {"units": units}})


def test_stairs_that_turn_keep_where_and_how_wide():
    stairs = {"id": "s", "type": "stairs_u", "x": 1, "z": 1, "rotation": 0, "w": 1.8, "d": 2.5, "h": 2.6}
    plan = lambda **more: {"version": 1, "floors": [{**FLOOR, "furniture": [{**stairs, **more}]}]}
    out = schema.PLAN(plan(turn_at=7, flight=0.85, mirror=True))["floors"][0]["furniture"][0]
    assert (out["turn_at"], out["flight"], out["mirror"]) == (7, 0.85, True)
    schema.PLAN(plan(turn_at=None, flight=None))
    for bad in ({"turn_at": -1}, {"turn_at": "half"}, {"flight": -2}):
        with pytest.raises(vol.Invalid):
            schema.PLAN(plan(**bad))


def test_bifold_doors_and_bay_roofs_are_kept():
    door = {"id": "d", "room_id": "r", "edge": 0, "offset": 2, "width": 2.4, "height": 2.1, "sill": 0, "kind": "door", "style": "bifold"}
    plan = lambda **more: {"version": 1, "floors": [{**FLOOR, "openings": [{**door, **more}]}]}
    out = schema.PLAN(plan(leaves=5))["floors"][0]["openings"][0]
    assert (out["style"], out["leaves"]) == ("bifold", 5)
    schema.PLAN(plan(leaves=None))
    for bad in ("many", 0, 400):
        with pytest.raises(vol.Invalid):
            schema.PLAN(plan(leaves=bad))
    roof = {"id": "b", "x": 1, "z": 1, "w": 2.4, "d": 0.6, "rotation": 0, "shape": "bay", "bay": {"kind": "bow", "depth": 0.6}}
    assert schema.PLAN({"version": 1, "floors": [{**FLOOR, "roofs": [roof]}]})["floors"][0]["roofs"][0]["bay"] == roof["bay"]
