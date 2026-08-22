import { Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { usePlayer } from "../store/usePlayer";
import { PeaksBars } from "./Waveform";

function fmt(t: number) {
  if (!Number.isFinite(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function PlayerBar() {
  const { current, playing, toggle, next, prev, position, duration, seek, volume, setVolume } =
    usePlayer();

  return (
    <footer className="z-20 border-t border-white/[0.06] bg-black/30 px-5 py-3 backdrop-blur-xl">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 w-64 shrink-0 items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-aurora-violet/70 to-aurora-pink/60 ${
              playing ? "animate-pulse-soft" : ""
            }`}
          >
            <span className="text-lg">🎧</span>
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-100">
              {current?.title ?? "Ничего не играет"}
            </div>
            <div className="truncate text-xs text-slate-500">
              {current ? current.style_tags.slice(0, 3).join(" · ") || "Sonara" : "выберите трек"}
            </div>
          </div>
        </div>

        <button onClick={prev} className="btn-ghost !rounded-full !p-2" title="Назад">
          <SkipBack size={16} />
        </button>
        <button
          onClick={toggle}
          className="btn-primary !rounded-full !p-3"
          disabled={!current}
          title="Play/Pause"
        >
          {playing ? <Pause size={18} /> : <Play size={18} className="translate-x-[1px]" />}
        </button>
        <button onClick={next} className="btn-ghost !rounded-full !p-2" title="Вперёд">
          <SkipForward size={16} />
        </button>

        <span className="w-10 text-right font-mono text-xs text-slate-400">{fmt(position)}</span>
        <div
          className="relative h-10 min-w-0 flex-1 cursor-pointer"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            seek(((e.clientX - r.left) / r.width) * (duration || current?.duration_sec || 0));
          }}
        >
          <PeaksBars peaks={current?.peaks ?? []} progress={duration ? position / duration : 0} />
        </div>
        <span className="w-10 font-mono text-xs text-slate-400">
          {fmt(duration || current?.duration_sec || 0)}
        </span>

        <div className="hidden items-center gap-2 lg:flex">
          <Volume2 size={15} className="text-slate-500" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="h-1 w-24 accent-fuchsia-400"
          />
        </div>
      </div>
    </footer>
  );
}
