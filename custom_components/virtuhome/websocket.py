"""WebSocket API used by the VirtuHome card, panel and editor."""

from __future__ import annotations

import base64
import binascii
import time
from typing import Any
from urllib.parse import urlsplit

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, floor_registry as fr
from homeassistant.loader import async_get_integration

from . import card_resource
from .backgrounds import CHUNK_BYTES, FILE_PATTERN, MAX_BYTES, BackgroundError
from .const import DOMAIN
from .errors import LIMITS, private_strings
from .schema import ID, MAX_FLOORS, PLAN
from .report import CHECK_IDS
from .repair_issues import async_update_issues
from .storage import PlanStore


def async_register(hass: HomeAssistant) -> None:
    for command in (
        ws_info, ws_get, ws_save, ws_subscribe, ws_history_list, ws_history_restore,
        ws_background_upload, ws_background_discard, ws_checks, ws_checks_fix_card, ws_errors_report,
    ):
        websocket_api.async_register_command(hass, command)


def _store(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> PlanStore | None:
    store: PlanStore | None = hass.data.get(DOMAIN)
    if store is None:
        connection.send_error(msg["id"], "not_loaded", "VirtuHome is not set up")
    return store


@websocket_api.websocket_command({vol.Required("type"): "virtuhome/info"})
@websocket_api.async_response
async def ws_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Version and plan revision."""
    if (store := _store(hass, connection, msg)) is None:
        return
    integration = await async_get_integration(hass, DOMAIN)
    connection.send_result(msg["id"], {"version": str(integration.version), "revision": store.revision})


@websocket_api.websocket_command({vol.Required("type"): "virtuhome/plan/get"})
@callback
def ws_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (store := _store(hass, connection, msg)) is None:
        return
    connection.send_result(msg["id"], {"plan": store.plan, "revision": store.revision})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "virtuhome/plan/save",
        vol.Required("plan"): dict,
        # the revision the editor started from: a newer one on the server means someone else saved
        vol.Optional("base_revision"): int,
        vol.Optional("label"): vol.All(str, vol.Length(max=80)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (store := _store(hass, connection, msg)) is None:
        return
    base = msg.get("base_revision")
    if base is not None and base != store.revision:
        connection.send_error(
            msg["id"], "conflict", f"The plan changed meanwhile (revision {store.revision}, yours {base})"
        )
        return
    try:
        plan = PLAN(msg["plan"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_plan", str(err))
        return
    revision = await store.async_save(plan, label=msg.get("label"))
    connection.send_result(msg["id"], {"revision": revision})


@websocket_api.websocket_command({vol.Required("type"): "virtuhome/plan/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Sends the plan now and again after every save, so open cards follow the editor."""
    if (store := _store(hass, connection, msg)) is None:
        return

    @callback
    def send() -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], {"plan": store.plan, "revision": store.revision})
        )

    connection.subscriptions[msg["id"]] = store.async_listen(send)
    connection.send_result(msg["id"])
    send()


@websocket_api.websocket_command({vol.Required("type"): "virtuhome/history/list"})
@websocket_api.require_admin
@callback
def ws_history_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (store := _store(hass, connection, msg)) is None:
        return
    connection.send_result(
        msg["id"],
        [
            {"id": s["id"], "time": s["time"], "label": s.get("label"), "revision": s["revision"],
             "floors": len(s["plan"].get("floors", []))}
            for s in store.snapshots
        ],
    )


@websocket_api.websocket_command(
    {vol.Required("type"): "virtuhome/history/restore", vol.Required("snapshot_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_history_restore(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    if (store := _store(hass, connection, msg)) is None:
        return
    snapshot = next((s for s in store.snapshots if s["id"] == msg["snapshot_id"]), None)
    if snapshot is None:
        connection.send_error(msg["id"], "not_found", "No such restore point")
        return
    revision = await store.async_save(snapshot["plan"], label=f"Restored {snapshot['id']}")
    connection.send_result(msg["id"], {"revision": revision})


# ---------------------------------------------------------------------------- check my setup


async def _checks_state(hass: HomeAssistant, store: PlanStore) -> dict[str, Any]:
    version = str((await async_get_integration(hass, DOMAIN)).version)
    return {
        "version": version,
        "dashboard": await card_resource.async_state(hass, version),
        "room_cards": await card_resource.async_room_cards(hass),
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): "virtuhome/checks",
        # what Check my setup found: a count per check, nothing that names the home
        vol.Optional("report"): vol.Schema({vol.In(CHECK_IDS): vol.All(int, vol.Range(min=0, max=100000))}),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_checks(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The version and how dashboards get the card; keeps the frontend's counts for diagnostics."""
    if (store := _store(hass, connection, msg)) is None:
        return
    if "report" in msg:
        store.checks = {"time": time.time(), "counts": dict(msg["report"])}
        # what Check my setup found shows in Settings → Repairs too, and goes once it's put right
        await async_update_issues(hass, store)
    connection.send_result(msg["id"], await _checks_state(hass, store))


@websocket_api.websocket_command({vol.Required("type"): "virtuhome/checks/fix_card"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_checks_fix_card(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Adds the card to the dashboards' resources again, as at startup, and checks again."""
    if (store := _store(hass, connection, msg)) is None:
        return
    await card_resource.async_register(hass, str((await async_get_integration(hass, DOMAIN)).version))
    await async_update_issues(hass, store)
    connection.send_result(msg["id"], await _checks_state(hass, store))


# ---------------------------------------------------------------------------- errors


def _names(hass: HomeAssistant, store: PlanStore) -> list[str]:
    """Everything that names the home, its people or its devices, to strip from reports."""
    names: list[Any] = [hass.config.location_name]
    # the addresses Home Assistant is reached at turn up without their https:// too
    names += [urlsplit(url).hostname for url in (hass.config.internal_url, hass.config.external_url) if url]
    for state in hass.states.async_all():
        names += [state.entity_id, state.name]
    for area in ar.async_get(hass).async_list_areas():
        names += [area.id, area.name, *area.aliases]
    for floor in fr.async_get(hass).async_list_floors():
        names += [floor.floor_id, floor.name, *floor.aliases]
    for device in dr.async_get(hass).devices.values():
        names += [device.name, device.name_by_user]
    return private_strings(names, store.plan)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "virtuhome/errors/report",
        # stripped of names by the frontend, and again here; longer text is cut
        **{vol.Optional(field, default=""): vol.All(vol.Coerce(str), vol.Length(max=limit * 4)) for field, limit in LIMITS.items()},
    }
)
@callback
def ws_errors_report(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """An error from a card or the panel (any user: wall tablets rarely sign in as admins), for diagnostics."""
    if (store := _store(hass, connection, msg)) is None:
        return
    connection.send_result(msg["id"], {"kept": store.errors.add(msg, lambda: _names(hass, store), time.time())})


# ---------------------------------------------------------------------------- floor plan images

_UPLOAD_ID = vol.All(str, vol.Match(r"^[0-9a-f]{16}$"))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "virtuhome/background/upload",
        vol.Required("floor_id"): ID,
        # missing on the first piece: the answer gives the id for the rest
        vol.Optional("upload_id"): _UPLOAD_ID,
        vol.Required("offset"): vol.All(int, vol.Range(min=0, max=MAX_BYTES)),
        # base64 of at most CHUNK_BYTES
        vol.Required("data"): vol.All(str, vol.Length(max=(CHUNK_BYTES + 2) // 3 * 4)),
        vol.Optional("done", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_background_upload(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """One piece of a floor plan image. The last one (`done`) answers with the file's name for the plan."""
    if (store := _store(hass, connection, msg)) is None:
        return
    images = store.backgrounds
    try:
        data = base64.b64decode(msg["data"], validate=True)
    except (binascii.Error, ValueError):
        connection.send_error(msg["id"], "invalid_format", "The upload is not base64")
        return
    run = hass.async_add_executor_job
    try:
        upload_id = msg.get("upload_id") or await run(images.begin, msg["floor_id"])
        size = await run(images.append, upload_id, msg["offset"], data)
        if msg["done"]:
            connection.send_result(msg["id"], {"file": await run(images.finish, upload_id), "bytes": size})
        else:
            connection.send_result(msg["id"], {"upload_id": upload_id, "bytes": size})
    except BackgroundError as err:
        connection.send_error(msg["id"], "invalid_image", str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "virtuhome/background/discard",
        # images stored for a plan that wasn't saved, and an upload that stopped part of the way
        vol.Optional("files", default=list): vol.All([vol.All(str, vol.Match(FILE_PATTERN))], vol.Length(max=MAX_FLOORS)),
        vol.Optional("upload_id"): _UPLOAD_ID,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_background_discard(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Takes uploads back when a home file couldn't be opened. What the plan or a restore point uses stays."""
    if (store := _store(hass, connection, msg)) is None:
        return
    run = hass.async_add_executor_job
    if "upload_id" in msg:
        await run(store.backgrounds.abort, msg["upload_id"])
    connection.send_result(msg["id"], {"removed": await run(store.backgrounds.discard, msg["files"], store.images())})
