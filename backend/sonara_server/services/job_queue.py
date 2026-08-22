from __future__ import annotations

import asyncio
import asyncio.subprocess as subprocess
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from .. import db
from ..config import settings
from ..schemas import GenerateRequest
from . import audio_post as ap
from . import model_manager
from .comfy_client import ComfyError, client
from .events import bus
from .workflow import WorkflowError, build_graph, load_template


@dataclass
class Job:
    id: str
    request: GenerateRequest
    status: str = "queued"          # queued|running|done|error|cancelled
    progress: float = 0.0
    stage: str = "queued"
    message: str = ""
    error: str | None = None
    track_ids: list[str] = field(default_factory=list)
    prompt_id: str | None = None
    created_at: float = field(default_factory=time.time)
    cancel: asyncio.Event = field(default_factory=asyncio.Event)

    def public(self) -> dict:
        return {
            "id": self.id,
            "status": self.status,
            "progress": round(self.progress, 3),
            "stage": self.stage,
            "message": self.message,
            "error": self.error,
            "track_ids": self.track_ids,
            "created_at": self.created_at,
        }


class JobManager:
    def __init__(self) -> None:
        self.jobs: dict[str, Job] = {}
        self.queue: asyncio.Queue[Job] = asyncio.Queue()
        self._worker_task: asyncio.Task | None = None
        self._engine_proc: asyncio.subprocess.Process | None = None

    # -- lifecycle ----------------------------------------------------------

    async def start(self) -> None:
        if self._worker_task is None or self._worker_task.done():
            self._worker_task = asyncio.create_task(self._worker())

    async def _worker(self) -> None:
        while True:
            job = await self.queue.get()
            try:
                await self._run_job(job)
            except Exception as exc:  # noqa: BLE001 — never kill the worker
                job.status = "error"
                job.error = str(exc)[:500]
                job.stage = "failed"
                await bus.publish({"type": "job", **job.public()})
            finally:
                self.queue.task_done()

    # -- public API ---------------------------------------------------------

    def create_jobs(self, req: GenerateRequest) -> list[Job]:
        preset_prompt = ""
        if req.style_preset_id:
            row = db.query_one("SELECT prompt FROM presets WHERE id=?", (req.style_preset_id,))
            preset_prompt = row["prompt"] if row else ""
        jobs: list[Job] = []
        for i in range(req.variants):
            j = Job(id=uuid.uuid4().hex[:12], request=req.model_copy(deep=True))
            if req.variants > 1 and req.title:
                j.request.title = f"{req.title} #{i + 1}"
            j.message = preset_prompt  # stash resolved style prompt
            self.jobs[j.id] = j
            jobs.append(j)
        for j in jobs:
            self.queue.put_nowait(j)
        return jobs

    def get(self, job_id: str) -> Job | None:
        return self.jobs.get(job_id)

    def list_jobs(self) -> list[dict]:
        return [j.public() for j in sorted(self.jobs.values(), key=lambda x: -x.created_at)]

    def cancel(self, job_id: str) -> bool:
        job = self.jobs.get(job_id)
        if not job or job.status in ("done", "cancelled"):
            return False
        job.cancel.set()
        if job.status == "queued":
            job.status = "cancelled"
            job.stage = "cancelled"
            return True
        return True

    # -- engine supervision ---------------------------------------------------

    async def ensure_engine(self) -> dict:
        health = await client.health()
        if health:
            return {"started": False, "healthy": True}
        cmd = settings.user_cfg.get("engine_command")
        if not cmd:
            raise ComfyError(
                "ComfyUI engine is not running. Start it from the Models page "
                "(or set 'engine_command' in config.json)."
            )
        if self._engine_proc is None or self._engine_proc.returncode is not None:
            self._engine_proc = await asyncio.create_subprocess_exec(
                *cmd, cwd=str(settings.engine_dir),
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        deadline = time.time() + 90
        while time.time() < deadline:
            if await client.health():
                return {"started": True, "healthy": True}
            await asyncio.sleep(1.5)
        raise ComfyError("Engine did not become healthy within 90 s")

    # -- pipeline --------------------------------------------------------------

    async def _run_job(self, job: Job) -> None:
        req = job.request

        async def set_stage(stage: str, progress: float | None = None, message: str = "") -> None:
            job.stage = stage
            if progress is not None:
                job.progress = progress
            if message:
                job.message = message
            await bus.publish({"type": "job", **job.public()})

        if job.status == "cancelled":
            await bus.publish({"type": "job", **job.public()})
            return

        job.status = "running"
        await set_stage("engine", 0.02)

        await self.ensure_engine()

        files = model_manager.resolve_active_files()
        if not files:
            raise ComfyError(
                "Models are not installed. Open the Models page and download a quality tier."
            )

        style = job.message  # resolved preset/style prompt
        prompt_text = ", ".join(x.strip() for x in (style, req.prompt) if x and x.strip())

        await set_stage("preparing", 0.05)
        template = load_template()
        seed = req.seed if req.seed is not None else int(time.time() * 1000) % 2**31
        graph = build_graph(
            template,
            dit_model=files["dit"],
            te_model=files["te"],
            vae_model=files["vae"],
            prompt=prompt_text,
            lyrics=req.lyrics or "",
            seed=seed,
            steps=req.steps,
            guidance=req.guidance,
            duration_sec=req.duration_sec,
        )
        job.prompt_id = await client.submit(graph)

        last_stage_node = {"v": ""}

        def on_progress(value: float, maximum: float) -> None:
            job.progress = 0.05 + 0.85 * (value / max(1.0, maximum))

        def on_stage(node_key: str) -> None:
            node = node_key.split(":")[-1]
            if node != last_stage_node["v"]:
                last_stage_node["v"] = node
                job.message = f"node {node}"

        await set_stage("generating", 0.06)
        outputs = await client.watch(job.prompt_id, on_progress, on_stage, cancel=job.cancel)

        await set_stage("downloading", 0.92)
        raw_paths: list[Path] = []
        for ref in outputs:
            data = await client.fetch_output_bytes(ref["filename"], ref["subfolder"], ref["type"])
            tmp = settings.tracks_dir / f"_tmp_{job.id}_{uuid.uuid4().hex[:6]}.wav"
            tmp.write_bytes(data)
            raw_paths.append(tmp)

        final_tracks: list[str] = []
        for idx, raw in enumerate(raw_paths):
            title = _auto_title(req, prompt_text, idx)
            wav_final = settings.tracks_dir / f"{job.id}_{idx}.wav"
            try:
                ap.normalize_loudness(raw, wav_final)
            except RuntimeError:
                wav_final = settings.tracks_dir / f"{job.id}_{idx}.raw.wav"
                raw.replace(wav_final)
            finally:
                raw.unlink(missing_ok=True)

            duration, sr = ap.probe(wav_final)
            peaks = ap.compute_peaks(wav_final)
            track = db.Track(
                title=title,
                file_path=str(wav_final),
                prompt=prompt_text,
                lyrics=req.lyrics or "",
                style_tags=_style_tags(prompt_text),
                model="MiniMax-Music3",
                quant=files.get("tier", ""),
                seed=seed + idx,
                duration_sec=duration,
                sample_rate=sr,
                peaks=peaks,
            )
            track.save()
            final_tracks.append(track.id)
            job.track_ids = final_tracks

            ext_path = wav_final.with_suffix(".mp3")
            try:
                ap.export_audio(wav_final, ext_path, "mp3")
                ap.tag_file(ext_path, title=title, genre=", ".join(_style_tags(prompt_text)))
            except Exception:  # noqa: BLE001 — mp3 export optional
                pass

        job.status = "done"
        await set_stage("done", 1.0)
        await bus.publish({"type": "job", **job.public()})
        for tid in final_tracks:
            t = db.get_track(tid)
            if t:
                await bus.publish({"type": "track_created", "track": t})


# -- helpers -----------------------------------------------------------------


def _auto_title(req: GenerateRequest, prompt_text: str, idx: int) -> str:
    if req.title:
        return req.title if req.variants == 1 else f"{req.title} #{idx + 1}"
    words = [w for w in prompt_text.replace(",", " ").split() if len(w) > 2][:4]
    base = " ".join(words).title() or "Untitled"
    stamp = time.strftime("%d %b %H:%M")
    return f"{base} — {stamp}"


def _style_tags(prompt: str) -> list[str]:
    return [w.strip().lower() for w in prompt.split(",") if 2 < len(w.strip()) <= 24][:6]


manager = JobManager()
