from __future__ import annotations

import asyncio
import re
import threading
from dataclasses import dataclass
from pathlib import Path

from ..config import settings
from .events import bus

REGISTRY_PATH = "models.registry.json"


def _registry() -> dict:
    path = settings.engine_dir / REGISTRY_PATH
    return _load_json(path)


def _load_json(path: Path) -> dict:
    import json

    if not path.exists():
        raise FileNotFoundError(f"Registry not found: {path}")
    return json.loads(path.read_text("utf-8"))


@dataclass
class FileSpec:
    kind: str          # dit | te | vae
    repo: str
    filename: str
    dest_dir: Path
    size_gb: float
    pattern: str | None = None


def tier_names() -> list[str]:
    return ["fast", "balanced", "quality"]


def specs_for_tier(tier: str) -> list[FileSpec]:
    reg = _registry()
    out: list[FileSpec] = []

    d = reg["dit"]
    t = d["tiers"][tier]
    out.append(
        FileSpec("dit", d["primary_repo"], t["file"], settings.dit_dir,
                 float(t.get("size_gb", 0)), t.get("pattern"))
    )

    te = reg["te"]
    tt = te["tiers"][tier]
    out.append(
        FileSpec("te", te["repo"], tt["file"], settings.te_dir, float(tt.get("size_gb", 0)))
    )

    vae = reg["vae"]
    dv = vae["default"]
    out.append(
        FileSpec("vae", vae["repo"], dv["file"], settings.vae_dir, float(dv.get("size_gb", 0)))
    )
    return out


# ---------------------------------------------------------------------------
# Status
# ---------------------------------------------------------------------------

def status() -> dict:
    reg = _registry()
    active_tier = settings.user_cfg.get("active_tier", "balanced")
    tiers = {}
    for name in tier_names():
        files = []
        ready = True
        for spec in specs_for_tier(name):
            installed = _installed_match(spec)
            files.append(
                {
                    "kind": spec.kind,
                    "filename": spec.filename,
                    "repo": spec.repo,
                    "size_gb": spec.size_gb,
                    "installed": installed is not None,
                    "local_name": installed,
                }
            )
            if installed is None:
                ready = False
        tiers[name] = {
            "ready": ready,
            "files": files,
            "vram": reg.get("vram_profiles", {}).get(name, ""),
        }
    return {
        "active_tier": active_tier,
        "active_files": resolve_active_files(active_tier),
        "tiers": tiers,
        "models_root": str(settings.models_dir),
    }


def _installed_match(spec: FileSpec) -> str | None:
    """Return the local filename that satisfies the spec (exact or quant pattern)."""
    exact = spec.dest_dir / spec.filename
    if exact.exists():
        return spec.filename
    if spec.pattern:
        rx = re.compile(spec.pattern.replace("_", "_"))
        try:
            for p in sorted(spec.dest_dir.iterdir()):
                if rx.search(p.name) and p.suffix == ".gguf":
                    return p.name
        except OSError:
            pass
    return None


def resolve_active_files(tier: str | None = None) -> dict[str, str] | None:
    """Resolve concrete file names for generation; degrade tier gracefully."""
    tier = tier or settings.user_cfg.get("active_tier", "balanced")
    order = [tier] + [t for t in tier_names() if t != tier]
    resolved: dict[str, str] = {}
    kinds_seen = {"dit": False, "te": False, "vae": False}
    for t in order:
        for spec in specs_for_tier(t):
            key = spec.kind
            if kinds_seen[key]:
                continue
            local = _installed_match(spec)
            if local:
                resolved[key] = local
                kinds_seen[key] = True
    if all(kinds_seen.values()):
        resolved["tier"] = tier if resolved.get("dit") else "mixed"
        return resolved
    return None


# ---------------------------------------------------------------------------
# Download
# ---------------------------------------------------------------------------

_download_lock = threading.Lock()
_downloading = False
_cancel_event = threading.Event()


def cancel_download() -> bool:
    if not _downloading:
        return False
    _cancel_event.set()
    return True


async def download_tier(tier: str) -> dict:
    """Download all files of a tier. Runs blocking IO in a worker thread."""
    global _downloading
    with _download_lock:
        if _downloading:
            raise RuntimeError("A download is already in progress")
        _downloading = True
    _cancel_event.clear()
    try:
        settings.ensure_model_dirs()
        results = []
        for spec in specs_for_tier(tier):
            if _cancel_event.is_set():
                raise RuntimeError("cancelled")
            local = await asyncio.to_thread(_download_one, spec, tier)
            results.append({"kind": spec.kind, "file": local})
        settings.save_user_config({"active_tier": tier})
        await bus.publish({"type": "download", "event": "done", "tier": tier})
        return {"ok": True, "files": results}
    finally:
        _downloading = False


def _resolve_remote_name(spec: FileSpec, remote_files: list[str]) -> str:
    """Resolve the actual remote filename, tolerating repo naming drift."""
    if spec.filename in remote_files:
        return spec.filename
    if spec.pattern:
        rx = re.compile(re.escape(spec.pattern), re.I)
        matches = sorted(f for f in remote_files if f.endswith(".gguf") and rx.search(f))
        if matches:
            return matches[0]
    lowered = {f.lower(): f for f in remote_files}
    hit = lowered.get(spec.filename.lower())
    if hit:
        return hit
    raise RuntimeError(f"File '{spec.filename}' not found in {spec.repo}")


def _download_one(spec: FileSpec, tier: str) -> str:
    from huggingface_hub import get_hf_file_metadata, hf_hub_download, list_repo_files
    from huggingface_hub.utils import disable_progress_bars

    disable_progress_bars()

    try:
        remote_files = list_repo_files(spec.repo)
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"Cannot reach Hugging Face repo {spec.repo}: {exc}") from exc

    filename = _resolve_remote_name(spec, remote_files)

    url = f"https://huggingface.co/{spec.repo}/resolve/main/{filename}"
    try:
        expected = float(get_hf_file_metadata(url).size or 0) or spec.size_gb * 1024**3
    except Exception:  # noqa: BLE001
        expected = spec.size_gb * 1024**3

    spec.dest_dir.mkdir(parents=True, exist_ok=True)

    def emit(done: float) -> None:
        bus.publish_threadsafe(
            {
                "type": "download",
                "event": "progress",
                "tier": tier,
                "kind": spec.kind,
                "file": filename,
                "done_bytes": int(done),
                "total_bytes": int(expected),
                "percent": round(100.0 * done / max(1.0, expected), 1),
            }
        )

    stop = threading.Event()

    def poll() -> None:
        while not stop.wait(0.5):
            emit(min(_progress_size(spec.dest_dir, filename), expected))

    poller = threading.Thread(target=poll, daemon=True)
    poller.start()
    try:
        path = Path(
            hf_hub_download(
                repo_id=spec.repo,
                filename=filename,
                local_dir=str(spec.dest_dir),
                force_download=False,
            )
        )
    finally:
        stop.set()
        poller.join(timeout=2)

    if _cancel_event.is_set():
        path.unlink(missing_ok=True)
        raise RuntimeError("cancelled")

    emit(float(expected))
    return path.name


def _progress_size(d: Path, target_name: str) -> float:
    """Size of files belonging to the current download (incl. .incomplete parts)."""
    stem = Path(target_name).stem.lower()
    total = 0.0
    try:
        for p in d.rglob("*"):
            try:
                if p.is_file() and stem in p.name.lower():
                    total += p.stat().st_size
            except OSError:
                continue
    except OSError:
        pass
    return total
