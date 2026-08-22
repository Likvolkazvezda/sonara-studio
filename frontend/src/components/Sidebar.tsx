import { AudioLines, Library, Package, Settings, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useApp, type ViewName } from "../store/useApp";
import type { LucideIcon } from "lucide-react";

const items: { id: ViewName; label: string; icon: LucideIcon }[] = [
  { id: "studio", label: "Студия", icon: Sparkles },
  { id: "library", label: "Библиотека", icon: Library },
  { id: "models", label: "Модели", icon: Package },
  { id: "settings", label: "Настройки", icon: Settings },
];

export default function Sidebar() {
  const { view, setView } = useApp();
  return (
    <aside className="z-10 flex h-full w-56 shrink-0 flex-col border-r border-white/[0.06] bg-black/20 px-3 py-5 backdrop-blur-xl">
      <div className="mb-8 flex items-center gap-2.5 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-aurora-violet via-fuchsia-500 to-aurora-pink shadow-glow">
          <AudioLines size={18} className="text-white" />
        </div>
        <div>
          <div className="text-[15px] font-extrabold tracking-tight">
            Sonara<span className="text-aurora"> Studio</span>
          </div>
          <div className="text-[10px] uppercase tracking-widest text-slate-500">local ai music</div>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {items.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              onClick={() => setView(id)}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-xl bg-white/[0.07] ring-1 ring-white/10"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <Icon size={17} className="relative z-10" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto px-2 text-[11px] leading-relaxed text-slate-600">
        100% локально · офлайн
        <br />MiniMax-Music3 · GGUF
      </div>
    </aside>
  );
}
