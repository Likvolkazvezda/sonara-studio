import { useEffect } from "react";
import { FolderOpen, HardDrive, Info, Terminal } from "lucide-react";
import { useApp } from "../store/useApp";

export default function SettingsView() {
  const { system, refreshSystem } = useApp();

  useEffect(() => {
    refreshSystem();
    const t = setInterval(refreshSystem, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
      <h1 className="text-xl font-extrabold tracking-tight">Настройки</h1>

      <div className="glass p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-300">
          <Info size={14} /> Система
        </h2>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
          <Row k="Версия" v={`Sonara ${system?.version ?? "—"}`} />
          <Row k="ОС" v={system?.platform ?? "—"} />
          <Row k="Python" v={system?.python ?? "—"} />
          <Row
            k="ffmpeg"
            v={system?.ffmpeg ? "найден" : "не найден (экспорт MP3 недоступен)"}
            ok={system?.ffmpeg}
          />
        </dl>
      </div>

      <div className="glass p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-300">
          <HardDrive size={14} /> GPU монитор
        </h2>
        {system?.gpu?.gpus?.length ? (
          <div className="flex flex-col gap-3">
            {system.gpu.gpus.map((g, i) => {
              const pct = Math.round((g.vram_used_mb / Math.max(1, g.vram_total_mb)) * 100);
              return (
                <div key={i}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold">{g.name}</span>
                    <span className="font-mono text-slate-500">
                      {(g.vram_used_mb / 1024).toFixed(1)} / {(g.vram_total_mb / 1024).toFixed(1)} ГБ · util{" "}
                      {g.util_percent}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-aurora-violet transition-all"
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">NVIDIA GPU не обнаружен (pynvml недоступен).</p>
        )}
      </div>

      <div className="glass p-5 text-xs leading-relaxed text-slate-400">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-300">
          <FolderOpen size={14} /> Расположение данных
        </h2>
        Библиотека и модели хранятся в{" "}
        <code className="rounded bg-black/40 px-1.5 py-0.5">%LOCALAPPDATA%\Sonara</code>.
        Конфиг: <code className="rounded bg-black/40 px-1.5 py-0.5">config.json</code> — там же задаётся
        автозапуск движка (<code className="rounded bg-black/40 px-1.5 py-0.5">engine_command</code>) и путь к ffmpeg.
        <div className="mt-3 flex items-center gap-2 text-slate-500">
          <Terminal size={13} /> Порт API: 8765 · ComfyUI: 8188
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, ok }: { k: string; v: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-white/[0.05] pb-2">
      <dt className="text-slate-500">{k}</dt>
      <dd className={ok === false ? "font-medium text-amber-400" : "font-medium text-slate-200"}>{v}</dd>
    </div>
  );
}
