import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  Heart,
  ListPlus,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { api } from "../api/client";
import { useApp } from "../store/useApp";
import { usePlayer } from "../store/usePlayer";
import { PeaksBars } from "./Waveform";

export default function LibraryView() {
  const { tracks, toast } = useApp();
  const playTrack = usePlayer((s) => s.playTrack);
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [list, setList] = useState<any[]>([]);

  useEffect(() => {
    api
      .tracks(q, favOnly)
      .then((r) => setList(r.tracks))
      .catch(() => undefined);
  }, [q, favOnly, tracks]);

  async function toggleFav(t: any) {
    setList((xs) => xs.map((x) => (x.id === t.id ? { ...x, favorite: !x.favorite } : x)));
    await api.patchTrack(t.id, { favorite: !t.favorite }).catch(() => undefined);
  }

  async function remove(t: any) {
    await api.deleteTrack(t.id).catch(() => undefined);
    setList((xs) => xs.filter((x) => x.id !== t.id));
  }

  async function exportTrack(t: any, format: string) {
    try {
      const r = await api.exportTrack(t.id, format);
      toast(`Экспортировано: ${r.path}`, "success");
    } catch (e: any) {
      toast(e.message, "error");
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-xl font-extrabold tracking-tight">
          Библио<span className="text-aurora">тека</span>
        </h1>
        <div className="relative ml-auto w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по названию, промпту, лирике…"
            className="input !pl-9"
          />
        </div>
        <button data-active={favOnly} onClick={() => setFavOnly((v) => !v)} className="chip">
          <Heart size={12} className={favOnly ? "fill-current" : ""} /> Избранное
        </button>
      </div>

      {list.length === 0 ? (
        <div className="glass flex flex-1 flex-col items-center justify-center gap-2 text-slate-600">
          <ListPlus size={28} className="opacity-50" />
          <p className="text-sm">Пока пусто — создайте первый трек в Студии</p>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-3.5 overflow-y-auto pr-1 xl:grid-cols-3">
          <AnimatePresence>
            {list.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="glass group relative p-4 transition-colors hover:bg-white/[0.06]"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{t.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {Math.round(t.duration_sec)} сек · {new Date(t.created_at * 1000).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleFav(t)}
                    className={`transition-transform hover:scale-110 ${
                      t.favorite ? "text-rose-400" : "text-slate-600 hover:text-rose-300"
                    }`}
                  >
                    <Heart size={16} className={t.favorite ? "fill-current" : ""} />
                  </button>
                </div>

                <PeaksBars peaks={t.peaks.slice(0, 56)} />

                <div className="mt-2 truncate text-[11px] italic text-slate-500">
                  {t.prompt || t.style_tags.join(", ") || "instrumental"}
                </div>

                <div className="pointer-events-none absolute inset-x-4 bottom-4 flex translate-y-1 items-center justify-between opacity-0 transition-all duration-200 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
                  <button onClick={() => playTrack(t, list)} className="btn-primary !px-4 !py-1.5 !text-xs">
                    <Play size={13} /> Слушать
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => exportTrack(t, "mp3")} title="Экспорт MP3" className="btn-ghost !rounded-lg !p-1.5">
                      <Download size={14} />
                    </button>
                    <button onClick={() => remove(t)} title="Удалить" className="btn-ghost !rounded-lg !p-1.5 hover:!text-rose-400">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
