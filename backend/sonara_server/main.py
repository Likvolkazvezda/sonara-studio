from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import __version__, db
from .config import settings
from .routers import events, generate, models, presets, system, tracks
from .services.events import bus
from .services.job_queue import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    import asyncio

    bus.bind_loop(asyncio.get_running_loop())
    db.init_db()
    db.init_presets()
    settings.ensure_model_dirs()
    await manager.start()
    yield
    await client_close()


async def client_close():
    from .services.comfy_client import client as comfy

    await comfy.close()


app = FastAPI(title="Sonara Studio", version=__version__, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (generate.router, tracks.router, presets.router, models.router, system.router, events.router):
    app.include_router(r)

# Serve built frontend if bundled (packaged mode).
_static = Path(__file__).resolve().parent / "static"
if _static.exists():
    app.mount("/assets", StaticFiles(directory=_static / "assets"), name="assets")

    @app.get("/")
    async def index():
        return FileResponse(_static / "index.html")


def main() -> None:
    import uvicorn

    uvicorn.run(
        "sonara_server.main:app",
        host=settings.host,
        port=settings.port,
        log_level="info",
    )


if __name__ == "__main__":
    main()
