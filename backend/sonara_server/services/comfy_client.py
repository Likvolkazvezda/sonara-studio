from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any, Callable

import httpx
import websockets

from ..config import settings


class ComfyError(RuntimeError):
    pass


class ComfyClient:
    """Async client for the ComfyUI HTTP + WebSocket API."""

    def __init__(self) -> None:
        self.client_id: str = uuid.uuid4().hex
        self._http = httpx.AsyncClient(base_url=settings.comfy_base, timeout=30)

    async def close(self) -> None:
        await self._http.aclose()

    async def health(self) -> dict | None:
        try:
            r = await self._http.get("/system_stats")
            r.raise_for_status()
            return r.json()
        except Exception:
            return None

    async def object_info(self) -> dict:
        r = await self._http.get("/object_info")
        r.raise_for_status()
        return r.json()

    async def submit(self, graph: dict[str, Any]) -> str:
        payload = {"prompt": graph, "client_id": self.client_id}
        r = await self._http.post("/prompt", json=payload)
        if r.status_code != 200:
            detail = r.text[:800]
            raise ComfyError(f"ComfyUI rejected the workflow: {detail}")
        data = r.json()
        return data["prompt_id"]

    async def history(self, prompt_id: str) -> dict | None:
        r = await self._http.get(f"/history/{prompt_id}")
        if r.status_code != 200:
            return None
        return r.json().get(prompt_id)

    async def fetch_output_bytes(self, filename: str, subfolder: str, folder_type: str) -> bytes:
        r = await self._http.get(
            "/view",
            params={"filename": filename, "subfolder": subfolder, "type": folder_type},
        )
        r.raise_for_status()
        return r.content

    async def interrupt(self) -> None:
        try:
            await self._http.post("/interrupt")
        except Exception:
            pass

    # -- WebSocket progress -------------------------------------------------

    async def watch(
        self,
        prompt_id: str,
        on_progress: Callable[[float, float], None] | None = None,
        on_stage: Callable[[str], None] | None = None,
        cancel: asyncio.Event | None = None,
        timeout: float = 1200.0,
    ) -> list[dict]:
        """Listen to ComfyUI WS until prompt completes. Returns output file refs."""
        url = f"ws://{settings.comfy_host}:{settings.comfy_port}/ws?clientId={self.client_id}"
        outputs: list[dict] = []
        deadline = asyncio.get_event_loop().time() + timeout

        async with websockets.connect(url, max_size=2**26, open_timeout=10) as ws:
            while True:
                if cancel is not None and cancel.is_set():
                    await self.interrupt()
                    raise ComfyError("cancelled")
                remaining = deadline - asyncio.get_event_loop().time()
                if remaining <= 0:
                    raise ComfyError("generation timed out")
                try:
                    msg_raw = await asyncio.wait_for(ws.recv(), timeout=min(remaining, 5.0))
                except asyncio.TimeoutError:
                    hist = await self.history(prompt_id)
                    if hist and hist.get("status", {}).get("completed"):
                        break
                    continue

                if isinstance(msg_raw, bytes):
                    continue  # binary preview frame

                msg = json.loads(msg_raw)
                mtype = msg.get("type")

                if mtype == "progress":
                    v, m = msg.get("value", 0), msg.get("max", 1)
                    if on_progress:
                        on_progress(float(v), max(1.0, float(m)))
                elif mtype == "executing":
                    node = msg.get("node")
                    if on_stage and node:
                        on_stage(f"node:{msg.get('prompt_id', '')}:{node}")
                    if msg.get("node") is None and msg.get("prompt_id") == prompt_id:
                        break  # execution finished
                elif mtype == "execution_error":
                    if msg.get("prompt_id") == prompt_id:
                        raise ComfyError(str(msg.get("exception_message", "execution error"))[:500])
                elif mtype == "execution_success":
                    if msg.get("prompt_id") == prompt_id:
                        break

        hist = await self.history(prompt_id)
        if not hist:
            raise ComfyError("no history for completed job")
        for _node_id, node_out in (hist.get("outputs") or {}).items():
            for key in ("audio", "gifs", "images"):
                for item in node_out.get(key, []) or []:
                    outputs.append(
                        {
                            "filename": item.get("filename", ""),
                            "subfolder": item.get("subfolder", ""),
                            "type": item.get("type", "output"),
                        }
                    )
        if not outputs:
            raise ComfyError("workflow produced no audio output")
        return outputs


client = ComfyClient()
