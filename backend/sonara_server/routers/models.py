from __future__ import annotations

import asyncio

from fastapi import APIRouter, HTTPException

from ..config import settings
from ..services import model_manager
from ..services.comfy_client import client
from ..services.job_queue import manager

router = APIRouter()


@router.get("/api/models")
async def models() -> dict:
    return model_manager.status()


@router.post("/api/models/download")
async def download(tier: str) -> dict:
    try:
        result = await model_manager.download_tier(tier)
        return result
    except RuntimeError as exc:
        raise HTTPException(409, str(exc))


@router.post("/api/models/cancel-download")
async def cancel_download() -> dict:
    ok = model_manager.cancel_download()
    return {"ok": ok}


@router.get("/api/models/engine")
async def engine_status() -> dict:
    health = await client.health()
    return {"running": health is not None, "comfy_url": settings.comfy_base}


@router.post("/api/models/engine/start")
async def engine_start() -> dict:
    try:
        info = await manager.ensure_engine()
        return info
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(502, str(exc))
