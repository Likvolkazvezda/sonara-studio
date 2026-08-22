from __future__ import annotations

import platform
import shutil

from fastapi import APIRouter

from .. import __version__
from ..config import settings
from ..services import audio_post as ap

router = APIRouter()


def _gpu_info() -> dict | None:
    try:
        import pynvml

        pynvml.nvmlInit()
        count = pynvml.nvmlDeviceGetCount()
        gpus = []
        for i in range(min(count, 4)):
            h = pynvml.nvmlDeviceGetHandleByIndex(i)
            name = pynvml.nvmlDeviceGetName(h)
            mem = pynvml.nvmlDeviceGetMemoryInfo(h)
            util = pynvml.nvmlDeviceGetUtilizationRates(h)
            gpus.append(
                {
                    "name": name.decode() if isinstance(name, bytes) else str(name),
                    "vram_total_mb": round(mem.total / 1024**2),
                    "vram_used_mb": round(mem.used / 1024**2),
                    "util_percent": int(util.gpu),
                }
            )
        return {"gpus": gpus}
    except Exception:  # noqa: BLE001 — no NVIDIA GPU or driver
        return None


@router.get("/api/system")
async def system() -> dict:
    gpu = _gpu_info()
    vram_total_mb = gpu["gpus"][0]["vram_total_mb"] if gpu and gpu["gpus"] else None
    recommended = "quality" if (vram_total_mb or 0) >= 8000 else (
        "balanced" if (vram_total_mb or 0) >= 5000 else "fast"
    )
    return {
        "app": "Sonara Studio",
        "version": __version__,
        "platform": platform.platform(),
        "python": platform.python_version(),
        "ffmpeg": ap.ffmpeg_available(),
        "gpu": gpu,
        "recommended_tier": recommended,
        "models_dir": str(settings.models_dir),
        "loudnorm_lufs": settings.loudnorm_lufs,
    }


@router.get("/health")
async def health() -> dict:
    return {"ok": True}
