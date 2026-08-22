from __future__ import annotations

from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    prompt: str = ""
    lyrics: str = ""
    style_preset_id: str | None = None
    duration_sec: int = Field(default=30, ge=10, le=240)
    steps: int = Field(default=30, ge=4, le=100)
    guidance: float = Field(default=1.7, ge=0.1, le=15.0)
    seed: int | None = None
    variants: int = Field(default=1, ge=1, le=4)
    title: str | None = None


class JobOut(BaseModel):
    id: str
    status: str
    progress: float = 0.0
    stage: str = ""
    message: str = ""
    track_ids: list[str] = []
    created_at: float = 0
    error: str | None = None


class ExportRequest(BaseModel):
    format: str = Field(default="mp3", pattern="^(mp3|flac|wav)$")


class TrackPatch(BaseModel):
    title: str | None = None
    favorite: bool | None = None


class PresetIn(BaseModel):
    name: str
    emoji: str = ""
    prompt: str
    tags: list[str] = []


class DownloadRequest(BaseModel):
    tier: str = Field(default="balanced", pattern="^(fast|balanced|quality)$")
