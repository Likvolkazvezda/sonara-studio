# Sonara Engine

Эта папка содержит всё, что нужно инференс-движку.

## Модели (`models.registry.json`)

| Tier | DiT GGUF | VRAM peak | Качество |
|------|----------|-----------|----------|
| fast | MiniMax-Music-3-Q4_K_M.gguf (~1.5 GB) | ~2.9 GB | Хорошее |
| balanced | MiniMax-Music-3-Q6_K.gguf (~2.1 GB) | ~3.8 GB | Отличное |
| quality | MiniMax-Music-3-Q8_0.gguf (~2.6 GB) | ~4.8 GB | Максимум |

Все кванты — из [realrebelai/MiniMax-Music-3_GGUFs](https://huggingface.co/realrebelai/MiniMax-Music-3_GGUFs)
(базовая модель [MiniMaxAI/MiniMax-Music3](https://huggingface.co/MiniMaxAI/MiniMax-Music3)).
Text encoder и VAE берутся из [Comfy-Org/MiniMax-Music-3](https://huggingface.co/Comfy-Org/MiniMax-Music-3).

Файлы скачиваются в `%LOCALAPPDATA%/Sonara/models/{diffusion_models,text_encoders,vae}` —
структура совместима с ComfyUI.

## Шаблон workflow

Sonara управляет ComfyUI через API-format графы. Чтобы движок работал:

1. Откройте ComfyUI → включите **Dev Mode** в настройках.
2. Загрузите официальный шаблон **MiniMax Music 3** из библиотеки workflows.
3. Замените значения на токены (см. ниже) прямо в нодах.
4. **Workflow → Export (API)** → сохраните как `workflows/minimax_music3.json` здесь.

Токены, которые патчит Sonara в любом графе:

| Токен | Значение |
|-------|----------|
| `{{DIT_MODEL}}` | имя файла DiT (.gguf) активного tier |
| `{{TE_MODEL}}` | имя text encoder |
| `{{VAE_MODEL}}` | имя VAE |
| `{{PROMPT}}` | стилевое описание |
| `{{LYRICS}}` | текст песни с тегами [verse]/[chorus] |
| `{{SEED}}`, `{{STEPS}}`, `{{GUIDANCE}}`, `{{DURATION_SEC}}` | параметры сэмплирования |

Референсная топология — `minimax_music3.example.json`.

## Автозапуск движка

В `%LOCALAPPDATA%/Sonara/config.json` можно задать команду запуска встроенного
ComfyUI, например:

```json
{
  "engine_command": [
    "resources/engine/comfyui/python_embeded/python.exe",
    "-s", "ComfyUI/main.py", "--port", "8188", "--lowvram"
  ]
}
```

Если `engine_command` не задан, Sonara ожидает уже запущенный ComfyUI на
`127.0.0.1:8188`.
