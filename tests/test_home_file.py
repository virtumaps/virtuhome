"""What opening a home file needs of the integration: restore points that keep their floor plan
images, and uploads taken back when the plan wasn't saved (Home Assistant is stubbed)."""

import asyncio
import importlib
import json
import sys
import types
from pathlib import Path
from types import SimpleNamespace

import pytest

pytest.importorskip("voluptuous")

ROOT = Path(__file__).parents[1]


class FakeStore:
    """Home Assistant's Store: what was saved last, as JSON would keep it."""

    kept: dict = {}

    def __init__(self, hass, version, key):
        self.key = key

    async def async_load(self):
        data = self.kept.get(self.key)
        return None if data is None else json.loads(data)

    async def async_save(self, data):
        self.kept[self.key] = json.dumps(data)


def _same(fn):
    return fn


def _load():
    """storage.py and websocket.py in a package of their own, with stand-ins for what they import of
    Home Assistant, which are taken away again afterwards."""
    ws_api = SimpleNamespace(websocket_command=lambda schema: lambda fn: setattr(fn, "schema", schema) or fn,
                             require_admin=lambda fn: setattr(fn, "admin", True) or fn, async_response=_same, ActiveConnection=object)
    stubs = {
        "homeassistant": {}, "homeassistant.core": {"HomeAssistant": object, "callback": _same}, "homeassistant.helpers": {
            "area_registry": None, "device_registry": None, "floor_registry": None, "issue_registry": None},
        "homeassistant.helpers.storage": {"Store": FakeStore}, "homeassistant.components": {"websocket_api": ws_api},
        "homeassistant.loader": {"async_get_integration": None, "IntegrationNotFound": Exception},
    }
    before = {name: sys.modules.get(name) for name in stubs}
    for name, attrs in stubs.items():
        module = types.ModuleType(name)
        module.__dict__.update(attrs)
        sys.modules[name] = module
    package = types.ModuleType("vh_home_pkg")
    package.__path__ = [str(ROOT / "custom_components/virtuhome")]
    sys.modules["vh_home_pkg"] = package
    try:
        return tuple(importlib.import_module(f"vh_home_pkg.{m}") for m in ("backgrounds", "storage", "websocket"))
    finally:
        for name, module in before.items():
            if module is None:
                del sys.modules[name]
            else:
                sys.modules[name] = module


bg, storage, websocket = _load()

PNG = b"\x89PNG\r\n\x1a\n"


class Hass:
    def __init__(self):
        self.data = {}

    async def async_add_executor_job(self, fn, *args):
        return fn(*args)


class Connection:
    def __init__(self):
        self.result = self.error = None

    def send_result(self, _id, result=None):
        self.result = result

    def send_error(self, _id, code, message):
        self.error = (code, message)


@pytest.fixture
def store(tmp_path):
    FakeStore.kept = {}
    hass = Hass()
    s = storage.PlanStore(hass)
    s.backgrounds = bg.Backgrounds(tmp_path)
    hass.data["virtuhome"] = s
    return s


def picture(store, floor, content):
    up = store.backgrounds.begin(floor)
    store.backgrounds.append(up, 0, PNG + content)
    return store.backgrounds.finish(up)


def home(*files):
    return {"version": 1, "settings": {}, "floors": [
        {"id": f"f{i}", "name": "", "elevation": i, "height": 2.5, "rooms": [],
         "background": {"file": file, "width": 10, "height": 10, "scale": 0.01} if file else None} for i, file in enumerate(files)]}


def save(store, plan):
    return asyncio.run(store.async_save(plan))


def names(store):
    return {p.name for p in store.backgrounds.folder.iterdir()}


def discard(store, **msg):
    connection = Connection()
    msg = {"files": [], **msg, "id": 1, "type": "virtuhome/background/discard"}
    asyncio.run(websocket.ws_background_discard(store.hass, connection, msg))
    return connection.result


def test_a_restore_point_keeps_its_images(store):
    mine, theirs = picture(store, "f0", b"mine"), picture(store, "f0", b"theirs")
    save(store, home(mine))
    # another home is opened: the one before goes to the restore points with its picture
    save(store, home(theirs))
    assert store.images() == {mine, theirs}
    assert names(store) == {mine, theirs}
    # and comes back whole
    save(store, store.snapshots[0]["plan"])
    assert store.plan == home(mine)
    assert store.backgrounds.path(mine) is not None


def test_an_image_goes_with_the_last_restore_point_that_has_it(store):
    old = picture(store, "f0", b"old")
    save(store, home(old))
    save(store, home(None))
    for _ in range(storage.HISTORY_LIMIT - 1):
        save(store, home(None))
        assert names(store) == {old}
    save(store, home(None))
    assert names(store) == set()


def test_uploads_are_taken_back_but_not_what_is_in_use(store):
    now, before = picture(store, "f0", b"now"), picture(store, "f0", b"before")
    save(store, home(before))
    save(store, home(now))
    # the same picture for the same floor has the same name: it stays, whoever takes it back
    assert picture(store, "f0", b"now") == now
    fresh = picture(store, "f1", b"fresh")
    half = store.backgrounds.begin("f2")
    store.backgrounds.append(half, 0, PNG)
    assert discard(store, files=[now, before, fresh, "f9-0123456789ab.png"], upload_id=half) == {"removed": [fresh]}
    assert names(store) == {now, before}
    # twice does no harm
    assert discard(store, files=[fresh], upload_id=half) == {"removed": []}


def test_only_our_own_names_are_taken_and_only_from_admins(store):
    import voluptuous as vol

    command = websocket.ws_background_discard
    assert command.admin
    schema = vol.Schema(command.schema)
    good = {"type": "virtuhome/background/discard", "files": ["f1-0123456789ab.png"]}
    assert schema(good) == good
    for files in (["../secrets.yaml"], ["a/b-0123456789ab.png"], ["f-0123456789ab.svg"], ["f-0123456789ab.png"] * 21, "x"):
        with pytest.raises(vol.Invalid):
            schema({**good, "files": files})
    with pytest.raises(vol.Invalid):
        schema({**good, "upload_id": "../../x"})
    # past the schema, the folder still only gives up names it made
    (store.backgrounds.folder / "notes.txt").write_text("not ours")
    assert store.backgrounds.discard(["notes.txt", "../notes.txt"], set()) == []
    assert names(store) == {"notes.txt"}
