import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Command, CornerDownLeft, Search } from "lucide-react";
import { useApp, type ViewName } from "../store/useApp";

interface Cmd {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, setView } = useApp();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  const cmds = useMemo<Cmd[]>(
    () => [
      { id: "studio", label: "Студия генерации", hint: "перейти", run: () => setView("studio") },
      { id: "library", label: "Библиотека треков", hint: "перейти", run: () => setView("library" as ViewName) },
      { id: "models", label: "Менеджер моделей", hint: "перейти", run: () => setView("models") },
      { id: "settings", label: "Настройки системы", hint: "перейти", run: () => setView("settings") },
    ],
    [setView],
  );

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
      if (e.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [paletteOpen, setPaletteOpen]);

  const filtered = cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  const sel = Math.min(idx, Math.max(0, filtered.length - 1));

  return (
    <AnimatePresence>
      {paletteOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 pt-28 backdrop-blur-sm"
          onClick={() => setPaletteOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.96, y: -8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-[30rem] overflow-hidden p-2"
          >
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2.5">
              <Search size={15} className="text-slate-500" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") setIdx((i) => Math.min(i + 1, filtered.length - 1));
                  if (e.key === "ArrowUp") setIdx((i) => Math.max(i - 1, 0));
                  if (e.key === "Enter" && filtered[sel]) {
                    filtered[sel].run();
                    setPaletteOpen(false);
                  }
                }}
                placeholder="Команда…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-600"
              />
              <kbd className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-500">Ctrl K</kbd>
            </div>
            <ul className="max-h-64 overflow-y-auto py-1">
              {filtered.map((c, i) => (
                <li key={c.id}>
                  <button
                    onMouseEnter={() => setIdx(i)}
                    onClick={() => {
                      c.run();
                      setPaletteOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${
                      i === sel ? "bg-white/[0.07] text-white" : "text-slate-400"
                    }`}
                  >
                    <Command size={13} className="text-aurora-violet" />
                    {c.label}
                    <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-600">
                      {c.hint} <CornerDownLeft size={11} />
                    </span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && (
                <li className="px-4 py-6 text-center text-xs text-slate-600">Ничего не найдено</li>
              )}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
