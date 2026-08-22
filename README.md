# 🎧 Sonara Studio

**Локальная студия ИИ-музыки — аналог SUNO, работающий полностью офлайн на вашей GPU.**

Генерация полноценных треков с вокалом по текстовому описанию и лирике через
квантизованную модель **MiniMax-Music3 (GGUF)** — без облака, подписок и телеметрии.

![stack](https://img.shields.io/badge/stack-Electron%20%2B%20FastAPI%20%2B%20React-8b5cf6)
![vram](https://img.shields.io/badge/VRAM-~3%E2%80%935%20GB-22d3ee)
![license](https://img.shields.io/badge/license-MIT-f472b6)

---

## ✦ Возможности

| | |
|---|---|
| 🎵 **Text-to-Music + вокал** | Полноценные песни: описание стиля + структурированная лирика `[verse] / [chorus] / [bridge]` |
| 🪄 **Стиль-пресеты** | 8 встроенных пресетов + создание собственных |
| 🎚️ **Полный контроль** | Длительность 10–240 c, шаги диффузии, guidance scale, seed (воспроизводимость), до 4 вариантов за раз |
| 📚 **Библиотека** | SQLite: поиск, избранное, счётчик прослушиваний, пики волны для мгновенного рендера |
| 📤 **Экспорт** | MP3 320 kbps / FLAC / WAV + ID3-теги, loudness normalization −14 LUFS |
| 📦 **Менеджер моделей** | Скачивание квантов с HuggingFace с прогрессом и докачкой, авто-выбор tier под VRAM |
| 🖥️ **GPU монитор** | Реальный времени: занятость VRAM и утилизация (pynvml) |
| ⌨️ **Command Palette** | `Ctrl+K`, медиа-клавиши, тёмный «aurora» интерфейс на React + Framer Motion |
| 🔒 **100% локально** | Инференс в ComfyUI рядом с вами; интернет нужен только один раз — скачать модели |

## ✦ Модель и требования

Используется **DiT-трансформер MiniMax-Music3 (2.46B)** в GGUF-квантах из
[realrebelai/MiniMax-Music-3_GGUFs](https://huggingface.co/realrebelai/MiniMax-Music-3_GGUFs)
+ text encoder / VAE из [Comfy-Org/MiniMax-Music-3](https://huggingface.co/Comfy-Org/MiniMax-Music-3).

| Tier | Квант DiT | Размер весов | Пик VRAM* | Рекомендация |
|------|-----------|--------------|-----------|--------------|
| `fast` | Q4_K_M | ~1.5 ГБ | **~2.9 ГБ** | GTX 1660 / RTX 3050 (4–6 ГБ) |
| `balanced` ✅ | Q6_K | ~2.1 ГБ | **~3.8 ГБ** | RTX 3060 6–8 ГБ — золотая середина |
| `quality` | Q8_0 | ~2.6 ГБ | **~4.8 ГБ** | RTX 3070+ — максимум качества |

\* оценка с text encoder pruned bf16 + VAE; укладывается в бюджет ≤5 ГБ.
Для сравнения: полный пакет audio.cpp требует 9.8 GiB — поэтому выбран связка ComfyUI-GGUF.

**Системные требования:** Windows 10/11 x64 · NVIDIA GPU ≥4 ГБ VRAM (+ CUDA) · 12 ГБ RAM ·
~7 ГБ диска под модели · ffmpeg (для экспорта MP3).

## ✦ Установка

### Вариант 1 — готовый инсталлятор
1. Скачайте `Sonara-Studio-Setup-x.y.z.exe` со страницы
   [Releases](https://github.com/likvolkazvezda/sonara-studio/releases) (собирается CI).
2. Установите. При первом запуске откройте вкладку **Модели** → скачайте tier под вашу карту.
3. Нажмите **Запустить движок** → генерируйте в **Студии**.

### Вариант 2 — сборка из исходников
```powershell
git clone https://github.com/likvolkazvezda/sonara-studio.git
cd sonara-studio
.\scripts\build_all.ps1        # frontend → PyInstaller → NSIS
# результат: desktop\dist\Sonara-Studio-Setup-<ver>.exe
```

Нужно: Node 20+, Python 3.11+, git.

### Разработка
```powershell
.\scripts\dev.ps1   # uvicorn :8765 + vite :5173 (hot reload)
```

## ✦ Архитектура

```
┌────────────────────────────── Windows app ──────────────────────────────┐
│  Electron shell (NSIS installer)                                        │
│    └─ BrowserWindow → http://127.0.0.1:8765                             │
│                                                                          │
│  Sonara Server (FastAPI sidecar, PyInstaller onefile)                    │
│    ├─ REST: /api/generate · /api/tracks · /api/presets · /api/models     │
│    ├─ SSE : /api/events  (прогресс задач и загрузок)                     │
│    ├─ SQLite библиотека + очередь генераций (asyncio worker)             │
│    ├─ Постобработка: ffmpeg loudnorm, peaks, ID3                         │
│    └─ Model Manager (HF download, resume, tiers)                         │
│                                                                           │
│  Inference engine: ComfyUI + ComfyUI-GGUF (CUDA)                          │
│    └─ workflow-граф MiniMax-Music3 патчится токенами {{PROMPT}}…          │
│       DiT Q6_K GGUF + text encoder + VAE  →  WAV                          │
└───────────────────────────────────────────────────────────────────────────┘
```

Ключевая идея интеграции: Sonara не хардкодит граф ComfyUI, а **патчит любой
экспортированный API-format workflow токенами**
(`{{DIT_MODEL}}, {{TE_MODEL}}, {{VAE_MODEL}}, {{PROMPT}}, {{LYRICS}},
{{SEED}}, {{STEPS}}, {{GUIDANCE}}, {{DURATION_SEC}}`) — см. `engine/workflows/minimax_music3.example.json`.

<details>
<summary><b>Как установить шаблон workflow (один раз)</b></summary>

1. Откройте ComfyUI (порт 8188), включите **Dev Mode** в настройках.
2. Возьмите официальный шаблон **MiniMax Music 3** из встроенной библиотеки Workflows.
3. В нодах подставьте токены вместо значений (например, в поле prompt текстового энкодера — `{{PROMPT}}`,
   в поле lyrics — `{{LYRICS}}`, имя модели — `{{DIT_MODEL}}` и т.д.).
4. **Workflow → Export (API)** → сохраните как `%LOCALAPPDATA%\Sonara\engine\workflows\minimax_music3.json`
   (или `engine/workflows/` в dev).

Sonara найдёт токены в любом графе и подставит параметры автоматически.

</details>

## ✦ Структура репозитория

```
sonara-studio/
├── backend/          FastAPI-сервер (Python): API, очередь, БД, постобработка
│   └── sonara_server/{routers,services}/…
├── frontend/         React 18 + TS + Tailwind: студия, библиотека, плеер
├── desktop/          Electron-оболочка + electron-builder (NSIS)
├── engine/           реестр моделей + шаблоны workflow ComfyUI
├── scripts/          dev.ps1 · build_all.ps1
├── installer/        заметки по инсталлятору
└── .github/workflows/build.yml   CI: собирает Setup.exe на каждый push
```

## ✦ Troubleshooting

| Проблема | Решение |
|---|---|
| «Models are not installed» | Вкладка **Модели** → скачайте tier |
| «Engine is not running» | Настройте `engine_command` в `%LOCALAPPDATA%\Sonara\config.json` или запустите ComfyUI вручную на `:8188` |
| «Workflow template not found» | Экспортируйте API-workflow (инструкция выше) |
| OOM при генерации | Перейдите на tier `fast` или уменьшите длительность/шаги |
| Нет экспорта MP3 | Установите ffmpeg (`winget install ffmpeg`) |

## ✦ Лицензия

Код — MIT. Модели — свои лицензии (см. LICENSE: MiniMax Community License /
Apache-2.0). Коммерческое использование генераций проверяйте по лицензии базовой модели.

---

Made with ✦ by **likvolkazvezda**
