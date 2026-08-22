import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Dices, Loader2, Music4, Sparkles, SquareStack, Wand2, X } from "lucide-react";
import { api } from "../api/client";
import { useApp } from "../store/useApp";
import { usePlayer } from "../store/usePlayer";
import { PeaksBars } from "./Waveform";

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-400">{label}</span>
        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-slate-200">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1 w-full cursor-pointer accent-fuchsia-400"
      />
    </label>
  );
}

export default function StudioView() {
  const { presets, jobs, tracks, toast, refreshModels, models } = useApp();
  const [presetId, setPresetId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(30);
  const [steps, setSteps] = useState(30);
  const [guidance, setGuidance] = useState(1.7);
  const [seed, setSeed] = useState<number | "">("");
  const [variants, setVariants] = useState(1);
  const [busy, setBusy] = useState(false);

  const activeJobs = useMemo(
    () =>
      Object.values(jobs)
        .filter((j) => j.status === "queued" || j.status === "running")
        .sort((a, b) => b.created_at - a.created_at),
    [jobs],
  );
  const recentDone = useMemo(
    () =>
      Object.values(jobs)
        .filter((j) => j.status === "done")
        .flatMap((j) => j.track_ids)
        .map((id) => tracks.find((t) => t.id === id))
        .filter(Boolean)
        .slice(0, 3),
    [jobs, tracks],
  );

  useEffect(() => {
    if (models === null) refreshModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modelsReady = !!models?.active_files;
  const preset = presets.find((p) => p.id === presetId);

  async function generate() {
    if (!modelsReady) {
      toast("Сначала установите модели на странице «Модели»", "error");
      return;
    }
    if (!prompt && !preset && !lyrics.trim()) {
      toast("Опишите стиль или добавьте лирику", "error");
      return;
    }
    setBusy(true);
    try {
      await api.generate({
        prompt: prompt.trim(),
        lyrics: lyrics.trim(),
        style_preset_id: presetId,
        duration_sec: duration,
        steps,
        guidance,
        seed: seed === "" ? null : Number(seed),
        variants,
        title: title.trim() || null,
      });
      toast("Задача поставлена в очередь", "success");
    } catch (e: any) {
      toast(e.message || "Не удалось запустить генерацию", "error");
    } finally {
      setBusy(false);
    }
  }

  function addTag(tag: string) {
    setLyrics((l) => (l ? `${l}\n\n[${tag}]\n` : `[${tag}]\n`));
  }

  return (
    <div className="flex h-full gap-6 overflow-hidden">
      {/* Left: composer */}
      <div className="glass flex w-[26rem] shrink-0 flex-col overflow-y-auto p-5">
        <h1 className="mb-1 text-xl font-extrabold tracking-tight">
          Создать <span className="text-aurora">трек</span>
        </h1>
        <p className="mb-4 text-xs leading-relaxed text-slate-500">
          Опишите стиль, добавьте структурированную лирику — всё считается локально на вашей GPU.
        </p>

        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Wand2 size={13} /> Стиль-пресет
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                data-active={presetId === p.id}
                onClick={() => {
                  setPresetId(presetId === p.id ? null : p.id);
                  if (presetId !== p.id) setPrompt("");
                }}
                className="chip"
              >
                {p.emoji} {p.name}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (e.target.value) setPresetId(null);
          }}
          rows={3}
          placeholder={
            preset ? `Пресет: ${preset.prompt}` : "Например: dreamy synth-pop with airy female vocals…"
          }
          className="input mb-3"
        />

        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-medium text-slate-400">
            <Music4 size={13} /> Лирика
          </span>
          <div className="flex gap-1">
            {["verse", "chorus", "bridge"].map((t) => (
              <button key={t} onClick={() => addTag(t)} className="chip !py-0.5 !text-[10px]">
                +{t}
              </button>
            ))}
          </div>
        </div>
        <textarea
          value={lyrics}
          onChange={(e) => setLyrics(e.target.value)}
          rows={6}
          placeholder={"[verse]\nГород спит, а мы летим…\n\n[chorus]\nСквозь неон, сквозь рассвет…"}
          className="input mb-3 font-mono !text-[13px]"
        />
        {!lyrics.trim() && (
          <p className="-mt-2 mb-3 text-[11px] text-slate-600">
            Пустая лирика → инструментал.
          </p>
        )}

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Название трека (необязательно)"
          className="input mb-4"
        />

        <div className="grid grid-cols-2 gap-x-5 gap-y-3.5">
          <Slider label="Длительность" value={duration} min={10} max={240} suffix=" c" onChange={(v) => setDuration(Math.round(v))} />
          <Slider label="Шаги диффузии" value={steps} min={8} max={80} onChange={(v) => setSteps(Math.round(v))} />
          <Slider label="Guidance" value={guidance} min={0.5} max={8} step={0.1} onChange={setGuidance} />
          <Slider label="Вариантов" value={variants} min={1} max={4} onChange={(v) => setVariants(Math.round(v))} />
        </div>

        <div className="mt-3.5 flex items-end gap-2">
          <label className="min-w-0 flex-1 text-xs">
            <span className="mb-1.5 block font-medium text-slate-400">Seed</span>
            <div className="relative">
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="случайный"
                className="input pr-9"
              />
              <button
                onClick={() => setSeed(Math.floor(Math.random() * 2147483647))}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                title="Случайный seed"
              >
                <Dices size={15} />
              </button>
            </div>
          </label>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={generate}
            disabled={busy || !modelsReady}
            className="btn-primary mt-5 h-[42px] flex-1"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Сгенерировать
          </motion.button>
        </div>

        {!modelsReady && (
          <p className="mt-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-[11px] text-amber-300/90">
            Модели не установлены — откройте страницу «Модели» и скачайте tier под вашу VRAM.
          </p>
        )}
      </div>

      {/* Right: queue & results */}
      <div className="flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto pb-2 pr-1">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            <SquareStack size={14} /> Очередь
          </h2>
          {activeJobs.length === 0 ? (
            <div className="glass flex h-28 items-center justify-center text-sm text-slate-600">
              Очередь пуста
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeJobs.map((j) => (
                <motion.div key={j.id} layout className="glass p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize text-slate-200">
                      {j.stage === "generating" ? "Генерация" : j.stage}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400">{Math.round(j.progress * 100)}%</span>
                      <button onClick={() => api.cancelJob(j.id)} className="text-slate-500 hover:text-rose-400">
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-aurora-violet to-aurora-pink"
                      animate={{ width: `${Math.max(3, j.progress * 100)}%` }}
                      transition={{ ease: "easeOut" }}
                    />
                  </div>
                  {j.message && <p className="mt-1.5 truncate font-mono text-[11px] text-slate-600">{j.message}</p>}
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {recentDone.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Свежие результаты
            </h2>
            <div className="flex flex-col gap-2.5">
              {recentDone.map(
                (t) =>
                  t && (
                    <TrackRowMini key={t.id} track={t} />
                  ),
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function TrackRowMini({ track }: { track: any }) {
  const playTrack = usePlayer((s) => s.playTrack);
  return (
    <button
      onClick={() => playTrack(track)}
      className="glass group flex items-center gap-4 p-3 text-left transition-colors hover:bg-white/[0.07]"
    >
      <PeaksBars peaks={track.peaks.slice(0, 48)} className="w-40" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{track.title}</div>
        <div className="truncate text-xs text-slate-500">
          {Math.round(track.duration_sec)}s · seed {track.seed}
        </div>
      </div>
      <span className="text-xs font-medium text-aurora-violet opacity-0 transition-opacity group-hover:opacity-100">
        ▶ слушать
      </span>
    </button>
  );
}
