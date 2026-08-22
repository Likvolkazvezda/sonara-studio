from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .. import db
from ..schemas import PresetIn

router = APIRouter()


@router.get("/api/presets")
async def presets() -> dict:
    return {"presets": db.list_presets()}


@router.post("/api/presets")
async def create(p: PresetIn) -> dict:
    pid = db.new_id()
    import json
    import time

    db.execute(
        "INSERT INTO presets (id,name,emoji,prompt,tags,builtin,created_at) VALUES (?,?,?,?,?,0,?)",
        (pid, p.name, p.emoji, p.prompt, json.dumps(p.tags, ensure_ascii=False), time.time()),
    )
    return db.query_one("SELECT * FROM presets WHERE id=?", (pid,))


@router.delete("/api/presets/{preset_id}")
async def remove(preset_id: str) -> dict:
    row = db.query_one("SELECT builtin FROM presets WHERE id=?", (preset_id,))
    if not row:
        raise HTTPException(404)
    if row["builtin"]:
        raise HTTPException(400, "Built-in presets cannot be deleted")
    db.execute("DELETE FROM presets WHERE id=?", (preset_id,))
    return {"ok": True}
