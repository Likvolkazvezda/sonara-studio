from __future__ import annotations

import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from .. import db
from ..config import settings
from ..schemas import ExportRequest, TrackPatch
from ..services import audio_post as ap

router = APIRouter()


@router.get("/api/tracks")
async def tracks(q: str = "", favorite: bool = False) -> dict:
    return {"tracks": db.list_tracks(q, favorite)}


@router.get("/api/tracks/{track_id}")
async def track(track_id: str) -> dict:
    t = db.get_track(track_id)
    if not t:
        raise HTTPException(404)
    return t


@router.patch("/api/tracks/{track_id}")
async def patch_track(track_id: str, patch: TrackPatch) -> dict:
    t = db.get_track(track_id)
    if not t:
        raise HTTPException(404)
    if patch.title is not None:
        db.execute("UPDATE tracks SET title=? WHERE id=?", (patch.title, track_id))
    if patch.favorite is not None:
        db.execute("UPDATE tracks SET favorite=? WHERE id=?", (int(patch.favorite), track_id))
    return db.get_track(track_id)


@router.post("/api/tracks/{track_id}/play")
async def play(track_id: str) -> dict:
    db.execute("UPDATE tracks SET play_count=play_count+1 WHERE id=?", (track_id,))
    return db.get_track(track_id)


@router.delete("/api/tracks/{track_id}")
async def delete_track(track_id: str) -> dict:
    t = db.get_track(track_id)
    if not t:
        raise HTTPException(404)
    for key in ("file_path",):
        p = Path(t.get(key, ""))
        if p.exists() and settings.tracks_dir in p.parents:
            p.unlink(missing_ok=True)
    db.execute("DELETE FROM tracks WHERE id=?", (track_id,))
    return {"ok": True}


@router.get("/api/tracks/{track_id}/file")
async def file(track_id: str) -> FileResponse:
    t = db.get_track(track_id)
    if not t:
        raise HTTPException(404)
    p = Path(t["file_path"])
    if not p.exists():
        raise HTTPException(404, "audio file missing")
    return FileResponse(p, media_type="audio/wav", filename=f"{t['title']}.wav")


@router.post("/api/tracks/{track_id}/export")
async def export(track_id: str, req: ExportRequest) -> dict:
    t = db.get_track(track_id)
    if not t:
        raise HTTPException(404)
    src = Path(t["file_path"])
    if not src.exists():
        raise HTTPException(404, "audio file missing")
    out_dir = Path.home() / "Music" / "Sonara"
    out_dir.mkdir(parents=True, exist_ok=True)
    dst = out_dir / f"{t['title']}.{req.format}"
    i = 2
    while dst.exists():
        dst = out_dir / f"{t['title']} ({i}).{req.format}"
        i += 1
    ap.export_audio(src, dst, req.format)
    ap.tag_file(dst, title=t["title"], genre=", ".join(t.get("style_tags", [])),
                comment=t.get("prompt", ""))
    return {"ok": True, "path": str(dst)}
