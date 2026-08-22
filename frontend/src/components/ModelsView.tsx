import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, Cpu, Download, Loader2, MonitorPlay, XCircle } from "lucide-react";
import { api } from "../api/client";
import { useApp } from "../store/useApp";

const TIER_META: Record<string, { label: string; desc: string }> = {
  fast: { label: "Fast", desc: "Минимум VRAM · для 4–6 ГБ карт" },
  balanced: { label: "Balanced", desc: "Рекомендуется · отличное качество" },
  quality: { label: "Quality", desc: "Максимум детализации звука" },
};

export default function ModelsView() {
  const { models, refreshModels, system, toast, downloadProgress } = useApp();
  const [starting, setStarting] = useState(false);
  const [engineRunning, setEngineRunning] = useState<boolean | null>(null);

  useEffect(() => {
    refreshModels();
    api.engineStatus().then((r) => setEngineRunning(r.running)).catch(() => setEngineRunning(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function download(tier: string) {
    try {
      await api.downloadTier(tier);
      toast(`Загрузка tier «${tier}» запущена`, "success");
      pollModels();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }

  function pollModels() {
    const t = setInterval(async () => {
      try {
        const r = await api.models();
        useApp.setState({ models: r });
        if (Object.values(r.tiers).some((x: any) => x.ready)) clearInterval(t);
      } catch {
        /* ignore */
      }
    }, 1500);
    setTimeout(() => clearInterval(t), 1000 * 60 * 60);
  }

  async function startEngine() {
    setStarting(true);
    try {
      await api.engineStart();
      setEngineRunning(true);
      toast("Движок запущен", "success");
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
      <h1 className="text-xl font-extrabold tracking-tight">
        Модели <span className="text-aurora">и движок</span>
      </h1>

      {/* Engine */}
      <div className="glass flex items-center gap-4 p-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/40 to-indigo-500/30">
          <MonitorPlay size={20} />
        </div>
        <div className="flex-1">
          <div className="text-sm font-bold">Инференс-движок ComfyUI</div>
          <div className="text-xs text-slate-500">
            {engineRunning === null
              ? "Проверка…"
              : engineRunning
                ? "Запущен и готов к работе"
                : "Не запущен — стартуйте вручную или задайте engine_command"}
          </div>
        </div>
        {engineRunning ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 size={14} /> online
          </span>
        ) : (
          <button onClick={startEngine} disabled={starting} className="btn-primary !px-4 !py-2 !text-xs">
            {starting ? <Loader2 size={14} className="animate-spin" /> : null} Запустить
          </button>
        )}
      </div>

      {/* GPU hint */}
      {system?.gpu?.gpus?.[0] && (
        <div className="glass flex items-center gap-4 p-4 text-xs text-slate-400">
          <Cpu size={16} className="text-aurora-cyan" />
          <span className="font-semibold text-slate-200">{system.gpu.gpus[0].name}</span>
          <span>
            VRAM: {(system.gpu.gpus[0].vram_used_mb / 1024).toFixed(1)} /{" "}
            {(system.gpu.gpus[0].vram_total_mb / 1024).toFixed(1)} ГБ
          </span>
          <span className="ml-auto rounded-md bg-white/[0.06] px-2 py-1">
            рекомендуемый tier: <b className="text-aurora-violet">{system.recommended_tier}</b>
          </span>
        </div>
      )}

      {/* Tiers */}
      <div className="grid grid-cols-3 gap-4">
        {models &&
          Object.entries(models.tiers).map(([tier, info]) => {
            const meta = TIER_META[tier];
            const active = models.active_tier === tier;
            const downloadingThis = downloadProgress !== null && models.active_tier !== undefined && false;
            return (
              <motion.div
                key={tier}
                layout
                className={`glass relative overflow-hidden p-4 ${
                  active ? "ring-1 ring-aurora-violet/60" : ""
                }`}
              >
                {active && (
                  <div className="absolute right-3 top-3 rounded-full bg-gradient-to-r from-aurora-violet to-aurora-pink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    active
                  </div>
                )}
                <div className="mb-1 text-sm font-extrabold">{meta.label}</div>
                <div className="mb-3 text-[11px] leading-snug text-slate-500">{meta.desc}</div>

                <ul className="mb-3 space-y-1.5">
                  {info.files.map((f) => (
                    <li key={f.kind} className="flex items-center gap-2 text-[11px]">
                      {f.installed ? (
                        <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
                      ) : (
                        <CircleDashed size={13} className="shrink-0 text-slate-600" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-slate-400">{f.filename}</span>
                      <span className="font-mono text-slate-600">{f.size_gb.toFixed(1)}G</span>
                    </li>
                  ))}
                </ul>
                <div className="mb-3 font-mono text-[10px] text-slate-600">VRAM ≈ {info.vram}</div>

                <button
                  onClick={() => (info.ready ? useApp.getState().refreshModels() : download(tier))}
                  disabled={info.ready || downloadProgress !== null || downloadingThis}
                  className={`w-full ${info.ready ? "btn-ghost" : "btn-primary"} !py-2 !text-xs`}
                >
                  {info.ready ? (
                    <>
                      <CheckCircle2 size={13} /> Установлено
                    </>
                  ) : (
                    <>
                      <Download size={13} /> Скачать (~
                      {info.files.reduce((a, f) => a + f.size_gb, 0).toFixed(1)} ГБ)
                    </>
                  )}
                </button>
              </motion.div>
            );
          })}
      </div>

      {downloadProgress && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold">Загрузка: {downloadProgress.file}</span>
            <div className="flex items-center gap-3">
              <span className="font-mono text-slate-400">{downloadProgress.percent}%</span>
              <button onClick={() => api.cancelDownload()} className="flex items-center gap-1 text-slate-500 hover:text-rose-400">
                <XCircle size={13} /> отмена
              </button>
            </div>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-aurora-violet to-aurora-pink transition-all"
              style={{ width: `${Math.max(2, downloadProgress.percent)}%` }}
            />
          </div>
        </motion.div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-600">
        Источники: realrebelai/MiniMax-Music-3_GGUFs (кванты DiT) + Comfy-Org/MiniMax-Music-3
        (text encoder, VAE). Файлы кладутся в{" "}
        <code className="rounded bg-black/40 px-1">{models?.models_root ?? "%LOCALAPPDATA%/Sonara/models"}</code>.
      </p>
    </div>
  );
}
