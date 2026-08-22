from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from ..config import settings

TOKEN_RE = re.compile(r"\{\{(\w+)\}\}")

WORKFLOW_FILE = "minimax_music3.json"

HELP_URL = "https://github.com/likvolkazvezda/sonara-studio#workflow-template"


class WorkflowError(RuntimeError):
    pass


def load_template() -> dict[str, Any]:
    path = settings.engine_dir / "workflows" / WORKFLOW_FILE
    if not path.exists():
        raise WorkflowError(
            f"Workflow template not found: {path}. "
            f"Export the official MiniMax-Music-3 graph from ComfyUI in API format "
            f"(Enable Dev Mode -> Export (API)) and save it as '{WORKFLOW_FILE}'. See {HELP_URL}"
        )
    try:
        return json.loads(path.read_text("utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise WorkflowError(f"Invalid workflow template: {exc}") from exc


def _coerce(value: str):
    """Convert pure-number strings produced by substitution back to numbers."""
    try:
        return int(value)
    except ValueError:
        try:
            return float(value)
        except ValueError:
            return value


def build_graph(
    template: dict[str, Any],
    *,
    dit_model: str,
    te_model: str,
    vae_model: str,
    prompt: str,
    lyrics: str,
    seed: int,
    steps: int,
    guidance: float,
    duration_sec: int,
) -> dict[str, Any]:
    """Patch a template with run parameters via {{TOKEN}} substitution.

    Works with any topology: every string field is scanned, so users can export
    any official/custom workflow and it will be parameterized automatically.
    """
    mapping = {
        "DIT_MODEL": dit_model,
        "TE_MODEL": te_model,
        "VAE_MODEL": vae_model,
        "PROMPT": prompt,
        "LYRICS": lyrics,
        "SEED": str(seed),
        "STEPS": str(steps),
        "GUIDANCE": str(guidance),
        "DURATION_SEC": str(duration_sec),
    }

    def walk(node: Any) -> Any:
        if isinstance(node, dict):
            return {k: walk(v) for k, v in node.items()}
        if isinstance(node, list):
            return [walk(v) for v in node]
        if isinstance(node, str) and "{{" in node:
            def sub(m: re.Match) -> str:
                key = m.group(1)
                if key not in mapping:
                    raise WorkflowError(f"Unknown placeholder {{{{{key}}}}} in template")
                return mapping[key]
            out = TOKEN_RE.sub(sub, node)
            return _coerce(out) if out.strip() and re.fullmatch(r"-?\d+(\.\d+)?", out.strip()) else out
        return node

    raw = json.dumps(template)
    if "{{PROMPT}}" not in raw:
        raise WorkflowError(
            'Template has no {{PROMPT}} placeholder — add it to the text-encoder prompt field.'
        )
    graph = walk(template)
    # Randomize any leftover fixed seeds the template author did not tokenize.
    import random

    for node in graph.values():
        inputs = node.get("inputs") if isinstance(node, dict) else None
        if isinstance(inputs, dict):
            for k, v in list(inputs.items()):
                if k == "seed" and not isinstance(v, str):
                    inputs[k] = random.randint(0, 2**31 - 1)
    return graph
