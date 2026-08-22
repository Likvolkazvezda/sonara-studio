from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..db import now
from ..schemas import GenerateRequest
from ..services.job_queue import manager

router = APIRouter()


@router.post("/api/generate")
async def generate(req: GenerateRequest) -> dict:
    if not req.prompt and not req.style_preset_id and not req.lyrics:
        raise HTTPException(400, "Provide a prompt, a style preset or lyrics")
    jobs = manager.create_jobs(req)
    return {"jobs": [j.public() for j in jobs], "created_at": now()}


@router.get("/api/jobs")
async def jobs() -> dict:
    return {"jobs": manager.list_jobs()}


@router.get("/api/jobs/{job_id}")
async def job(job_id: str) -> dict:
    j = manager.get(job_id)
    if not j:
        raise HTTPException(404, "job not found")
    return j.public()


@router.post("/api/jobs/{job_id}/cancel")
async def cancel(job_id: str) -> dict:
    ok = manager.cancel(job_id)
    if not ok:
        raise HTTPException(404, "job not found or already finished")
    return {"ok": True}
