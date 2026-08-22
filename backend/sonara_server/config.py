from __future__ import annotations

import json
import os
import sys
from pathlib import Path

APP_DIR_NAME = "Sonara"


def is_frozen() -> bool:
    return getattr(sys, "frozen", False)


def default_data_dir() -> Path:
    if is_frozen():
        base = os.getenv("LOCALAPPDATA") or str(Path.home())
        return Path(base) / APP_DIR_NAME
    return Path(__file__).resolve().parents[2] / "data"


class Settings:
    def __init__(self) -> None:
        self.data_dir = Path(os.getenv("SONARA_DATA_DIR", str(default_data_dir())))
        self.tracks_dir = self.data_dir / "library"
        self.models_dir = self.data_dir / "models"
        self.engine_dir = self._engine_dir()
        self.config_path = self.data_dir / "config.json"

        self.host = "127.0.0.1"
        self.port = int(os.getenv("SONARA_PORT", "8765"))
        self.comfy_host = "127.0.0.1"
        self.comfy_port = int(os.getenv("SONARA_COMFY_PORT", "8188"))
        self.ffmpeg_path = os.getenv("SONARA_FFMPEG", "ffmpeg")

        # Generation defaults (MiniMax-Music3 flow sampler)
        self.default_steps = 30
        self.default_guidance = 1.7
        self.default_duration = 30
        self.loudnorm_lufs = -14.0

        self._ensure_dirs()
        self.user_cfg: dict = {}
        self._load_user_config()

    def _engine_dir(self) -> Path:
        if is_frozen():
            # <install>\resources\engine\sonara-server\sonara-server.exe -> <install>\resources\engine
            return Path(sys.executable).resolve().parent.parent
        root = Path(__file__).resolve().parents[2]
        return root / "engine"

    def _ensure_dirs(self) -> None:
        for d in (self.data_dir, self.tracks_dir, self.models_dir):
            d.mkdir(parents=True, exist_ok=True)

    def _load_user_config(self) -> None:
        if self.config_path.exists():
            try:
                self.user_cfg = json.loads(self.config_path.read_text("utf-8"))
            except Exception:
                self.user_cfg = {}

    def save_user_config(self, patch: dict) -> dict:
        self.user_cfg.update(patch)
        self.config_path.write_text(json.dumps(self.user_cfg, indent=2), "utf-8")
        return self.user_cfg

    @property
    def comfy_base(self) -> str:
        return f"http://{self.comfy_host}:{self.comfy_port}"

    # Model subfolders follow the ComfyUI convention so the engine can load them directly.
    @property
    def dit_dir(self) -> Path:
        return self.models_dir / "diffusion_models"

    @property
    def te_dir(self) -> Path:
        return self.models_dir / "text_encoders"

    @property
    def vae_dir(self) -> Path:
        return self.models_dir / "vae"

    def ensure_model_dirs(self) -> None:
        for d in (self.dit_dir, self.te_dir, self.vae_dir):
            d.mkdir(parents=True, exist_ok=True)


settings = Settings()
