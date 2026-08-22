from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .config import settings

_lock = threading.Lock()
_conn: sqlite3.Connection | None = None

SCHEMA = """
CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    prompt TEXT DEFAULT '',
    lyrics TEXT DEFAULT '',
    style_tags TEXT DEFAULT '[]',
    model TEXT DEFAULT '',
    quant TEXT DEFAULT '',
    seed INTEGER DEFAULT 0,
    duration_sec REAL DEFAULT 0,
    sample_rate INTEGER DEFAULT 44100,
    file_path TEXT NOT NULL,
    peaks TEXT DEFAULT '[]',
    favorite INTEGER DEFAULT 0,
    play_count INTEGER DEFAULT 0,
    created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tracks_created ON tracks(created_at DESC);

CREATE TABLE IF NOT EXISTS presets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    emoji TEXT DEFAULT '',
    prompt TEXT NOT NULL,
    tags TEXT DEFAULT '[]',
    builtin INTEGER DEFAULT 0,
    created_at REAL NOT NULL
);
"""


def _connect() -> sqlite3.Connection:
    db_path: Path = settings.data_dir / "sonara.db"
    c = sqlite3.connect(str(db_path), check_same_thread=False)
    c.row_factory = sqlite3.Row
    c.executescript(SCHEMA)
    return c


def init_db() -> None:
    global _conn
    with _lock:
        if _conn is None:
            _conn = _connect()


def execute(sql: str, params: tuple = ()) -> None:
    with _lock:
        assert _conn is not None
        _conn.execute(sql, params)
        _conn.commit()


def query_all(sql: str, params: tuple = ()) -> list[dict]:
    with _lock:
        assert _conn is not None
        rows = _conn.execute(sql, params).fetchall()
        return [dict(r) for r in rows]


def query_one(sql: str, params: tuple = ()) -> dict | None:
    rows = query_all(sql, params)
    return rows[0] if rows else None


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def now() -> float:
    return time.time()


# ---------------------------------------------------------------------------
# Track helpers
# ---------------------------------------------------------------------------

@dataclass
class Track:
    title: str
    file_path: str
    id: str = field(default_factory=new_id)
    prompt: str = ""
    lyrics: str = ""
    style_tags: list = field(default_factory=list)
    model: str = ""
    quant: str = ""
    seed: int = 0
    duration_sec: float = 0.0
    sample_rate: int = 44100
    peaks: list = field(default_factory=list)
    favorite: bool = False
    play_count: int = 0
    created_at: float = field(default_factory=now)

    def save(self) -> None:
        execute(
            """INSERT OR REPLACE INTO tracks
               (id,title,prompt,lyrics,style_tags,model,quant,seed,duration_sec,
                sample_rate,file_path,peaks,favorite,play_count,created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                self.id, self.title, self.prompt, self.lyrics,
                json.dumps(self.style_tags), self.model, self.quant, self.seed,
                self.duration_sec, self.sample_rate, self.file_path,
                json.dumps(self.peaks), int(self.favorite), self.play_count,
                self.created_at,
            ),
        )


def row_to_track(row: dict) -> dict:
    out = dict(row)
    out["style_tags"] = json.loads(out.get("style_tags") or "[]")
    out["peaks"] = json.loads(out.get("peaks") or "[]")
    out["favorite"] = bool(out.get("favorite"))
    return out


def get_track(track_id: str) -> dict | None:
    row = query_one("SELECT * FROM tracks WHERE id=?", (track_id,))
    return row_to_track(row) if row else None


def list_tracks(q: str = "", favorite_only: bool = False) -> list[dict]:
    sql = "SELECT * FROM tracks WHERE 1=1"
    params: list = []
    if q:
        sql += " AND (title LIKE ? OR prompt LIKE ? OR lyrics LIKE ?)"
        like = f"%{q}%"
        params += [like, like, like]
    if favorite_only:
        sql += " AND favorite=1"
    sql += " ORDER BY created_at DESC"
    return [row_to_track(r) for r in query_all(sql, tuple(params))]


# ---------------------------------------------------------------------------
# Presets
# ---------------------------------------------------------------------------

BUILTIN_PRESETS = [
    ("Neon Drive", "🌆", "Synthwave retrowave with pulsing analog arps, gated 80s drums and a warm male vocal", ["synthwave", "retro", "energetic"]),
    ("Midnight Soul", "🌙", "Smooth neo-soul ballad, velvet female vocals, electric piano and laid-back groove", ["soul", "chill", "romantic"]),
    ("Stadium Anthem", "🔥", "Epic pop-rock anthem, huge drums, gang vocals on the chorus, uplifting energy", ["rock", "anthemic", "uplifting"]),
    ("Lo-Fi Rain", "☔", "Chill lo-fi hip-hop beat, vinyl crackle, mellow keys, rainy night atmosphere, instrumental", ["lofi", "chill", "instrumental"]),
    ("Cyber Rap", "🤖", "Hard-hitting trap beat with dark 808s, glitchy synths and confident rap flow", ["hip-hop", "trap", "dark"]),
    ("Festival EDM", "⚡", "Big-room EDM drop, euphoric supersaw leads, four-on-the-floor kick at 128 bpm", ["edm", "festival", "energy"]),
    ("Acoustic Sunrise", "🌅", "Warm acoustic folk song, fingerpicked guitar, soft male vocal, morning vibes", ["folk", "acoustic", "warm"]),
    ("Orchestral Epic", "🎻", "Cinematic orchestral trailer music, soaring strings, epic choirs and taiko drums", ["cinematic", "epic", "instrumental"]),
]


def init_presets() -> None:
    for name, emoji, prompt, tags in BUILTIN_PRESETS:
        exists = query_one("SELECT id FROM presets WHERE name=? AND builtin=1", (name,))
        if not exists:
            execute(
                "INSERT INTO presets (id,name,emoji,prompt,tags,builtin,created_at) VALUES (?,?,?,?,?,1,?)",
                (new_id(), name, emoji, prompt, json.dumps(tags, ensure_ascii=False), now()),
            )


def list_presets() -> list[dict]:
    rows = query_all("SELECT * FROM presets ORDER BY builtin DESC, created_at ASC")
    for r in rows:
        r["tags"] = json.loads(r.get("tags") or "[]")
        r["builtin"] = bool(r.get("builtin"))
    return rows
