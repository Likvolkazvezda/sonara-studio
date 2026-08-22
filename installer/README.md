# Инсталлятор

Сборка NSIS-инсталлятора выполняется через **electron-builder** (конфиг в
`desktop/package.json` → секция `build`). Отдельный NSIS-скрипт не требуется.

```powershell
.\scripts\build_all.ps1
# → desktop\dist\Sonara-Studio-Setup-<version>.exe
```

Инсталлятор:

- ставит приложение в Program Files (по выбору), ярлыки: рабочий стол + меню Пуск;
- кладёт sidecar `sonara-server.exe` (PyInstaller) и ресурсы движка в `resources\`;
- данные и модели живут отдельно — в `%LOCALAPPDATA%\Sonara`, поэтому
  обновление/переустановка не трогает библиотеку пользователя.

## Иконка

Положите `desktop/resources/icon.ico` (256×256, multi-size) и пересоберите.
Без неё используется дефолтная иконка Electron.

## Опционально: встроенный ComfyUI

Чтобы инсталлятор поднимал движок сам, распакуйте portable ComfyUI (с embedded
Python) в `desktop/resources/engine/comfyui/` перед сборкой и добавьте в
`config.json` пользователя:

```json
{
  "engine_command": [
    "C:\\Program Files\\Sonara Studio\\resources\\engine\\comfyui\\python_embeded\\python.exe",
    "-s", "ComfyUI/main.py", "--port", "8188"
  ]
}
```
