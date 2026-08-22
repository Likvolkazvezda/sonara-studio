from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

from ..config import settings


def ffmpeg_path() -> str | None:
    p = settings.ffmpeg_path
    found = shutil.which(p)
    return found


def ffmpeg_available() -> bool:
    return ffmpeg_path() is not None


def _run_ffmpeg(args: list[str]) -> None:
    exe = ffmpeg_path()
    if not exe:
        raise RuntimeError("ffmpeg not found. Install ffmpeg or set SONARA_FFMPEG.")
    cmd = [exe, "-hide_banner", "-loglevel", "error", "-y", *args]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {proc.stderr[-400:]}")


def probe(path: Path) -> tuple[float, int]:
    info = sf.info(str(path))
    return float(info.frames / max(1, info.samplerate)), int(info.samplerate)


def compute_peaks(path: Path, buckets: int = 200) -> list[float]:
    """Waveform peaks (0..1) for instant UI rendering."""
    peaks: list[float] = []
    with sf.SoundFile(str(path)) as f:
        frames = len(f)
        per = max(1, frames // buckets)
        while True:
            block = f.read(per, dtype="float32", always_2d=True)
            if len(block) == 0:
                break
            m = float(np.max(np.abs(block)))
            peaks.append(round(min(1.0, m), 3))
            if len(block) < per:
                break
    while len(peaks) > buckets:
        peaks.pop()
    return peaks


def normalize_loudness(src: Path, dst: Path, lufs: float | None = None) -> None:
    target = lufs if lufs is not None else settings.loudnorm_lufs
    _run_ffmpeg(
        [
            "-i", str(src),
            "-af", f"loudnorm=I={target}:TP=-1.5:LRA=11",
            "-ar", "44100", "-ac", "2",
            "-c:a", "pcm_s16le",
            str(dst),
        ]
    )


def export_audio(src: Path, dst: Path, fmt: str) -> None:
    if fmt == "wav":
        _run_ffmpeg(["-i", str(src), "-c:a", "pcm_s16le", str(dst)])
    elif fmt == "flac":
        _run_ffmpeg(["-i", str(src), "-c:a", "flac", str(dst)])
    elif fmt == "mp3":
        _run_ffmpeg(
            ["-i", str(src), "-c:a", "libmp3lame", "-b:a", "320k",
             "-id3v2_version", "3", str(dst)]
        )
    else:
        raise ValueError(f"unsupported format: {fmt}")


def tag_file(path: Path, *, title: str, album: str = "Sonara Studio",
             artist: str = "Sonara Studio", genre: str = "", comment: str = "") -> None:
    ext = path.suffix.lower()
    try:
        if ext == ".mp3":
            from mutagen.easyid3 import EasyID3

            audio = EasyID3(str(path))
            audio["title"] = title
            audio["artist"] = artist
            audio["album"] = album
            if genre:
                audio["genre"] = genre
            audio.save()
        elif ext == ".flac":
            from mutagen.flac import FLAC

            audio = FLAC(str(path))
            audio["title"] = title
            audio["artist"] = artist
            audio["album"] = album
            if genre:
                audio["genre"] = genre
            if comment:
                audio["comment"] = comment
            audio.save()
    except Exception:  # noqa: BLE001 — tagging must never fail the pipeline
        pass
