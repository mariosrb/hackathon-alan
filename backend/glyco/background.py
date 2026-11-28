"""Background loops started with the app: demo replays and LibreLinkUp polling."""
from __future__ import annotations

import asyncio
import logging

from .config import Settings
from .service import GlycoService

log = logging.getLogger("glyco")


async def replay_loop(service: GlycoService) -> None:
    """Releases the readings of running demo replays, once a second."""
    while True:
        for uid in list(service.replays):
            try:
                await asyncio.to_thread(service.tick_replay, uid)
            except Exception:
                log.exception("replay tick failed for %s", uid)
        await asyncio.sleep(1)


async def librelinkup_loop(service: GlycoService, poll_seconds: int) -> None:
    """Reads the Libre sensor every `poll_seconds`, backing off when the API refuses."""
    delay = poll_seconds
    while True:
        try:
            res = await asyncio.to_thread(service.sync_librelinkup)
            log.info("LibreLinkUp: %s", res)
            delay = poll_seconds
        except Exception as e:
            retry = getattr(e, "retry_after", None)
            delay = retry or min(delay * 2, 600)
            log.warning("LibreLinkUp sync failed (%s), next try in %ss", e, delay)
        await asyncio.sleep(delay)


def start(service: GlycoService, settings: Settings) -> list[asyncio.Task]:
    tasks = [asyncio.create_task(replay_loop(service))]
    if service.llu is not None:
        tasks.append(asyncio.create_task(librelinkup_loop(service, settings.poll_seconds)))
    if settings.demo_autostart:
        source, _, scenario = settings.demo_autostart.partition(":")
        try:
            service.start_replay("demo", source, scenario or "hypo", 60)
        except Exception:
            log.exception("demo autostart failed")
    return tasks
