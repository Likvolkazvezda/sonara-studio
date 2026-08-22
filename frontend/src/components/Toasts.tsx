import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "../store/useApp";

const icons = {
  info: <Info size={15} className="text-sky-400" />,
  error: <AlertCircle size={15} className="text-rose-400" />,
  success: <CheckCircle2 size={15} className="text-emerald-400" />,
};

export default function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-24 right-6 z-50 flex w-80 flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            className="glass pointer-events-auto flex items-start gap-2.5 px-4 py-3 text-sm text-slate-200"
          >
            {icons[t.kind]}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} className="text-slate-500 hover:text-white">
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
