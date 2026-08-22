import { create } from "zustand";
import { api, subscribeEvents } from "../api/client";
import type { Job, ModelsStatus, Preset, SystemInfo, ServerEvent, Track } from "../api/types";

export type ViewName = "studio" | "library" | "models" | "settings";

interface Toast {
  id: number;
  kind: "info" | "error" | "success";
  text: string;
}

interface AppState {
  view: ViewName;
  setView: (v: ViewName) => void;

  jobs: Record<string, Job>;
  tracks: Track[];
  presets: Preset[];
  models: ModelsStatus | null;
  system: SystemInfo | null;
  toasts: Toast[];
  downloadProgress: { file: string; percent: number } | null;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;

  toast: (text: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: number) => void;

  refreshTracks: () => Promise<void>;
  refreshPresets: () => Promise<void>;
  refreshModels: () => Promise<void>;
  refreshSystem: () => Promise<void>;
  connectEvents: () => void;
}

let toastSeq = 0;

export const useApp = create<AppState>((set, get) => ({
  view: "studio",
  setView: (view) => set({ view }),

  jobs: {},
  tracks: [],
  presets: [],
  models: null,
  system: null,
  toasts: [],
  downloadProgress: null,
  paletteOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),

  toast: (text, kind = "info") => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
    setTimeout(() => get().dismissToast(id), 5200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  refreshTracks: async () => {
    try {
      const { tracks } = await api.tracks();
      set({ tracks });
    } catch (e) {
      /* server offline */
    }
  },
  refreshPresets: async () => {
    try {
      const { presets } = await api.presets();
      set({ presets });
    } catch {
      /* ignore */
    }
  },
  refreshModels: async () => {
    try {
      set({ models: await api.models() });
    } catch {
      /* ignore */
    }
  },
  refreshSystem: async () => {
    try {
      set({ system: await api.system() });
    } catch {
      /* ignore */
    }
  },

  connectEvents: () => {
    subscribeEvents((e: ServerEvent) => {
      if (e.type === "job") {
        set((s) => ({ jobs: { ...s.jobs, [e.id]: e as Job } }));
        if (e.status === "error") get().toast(e.error || "Ошибка генерации", "error");
        if (e.status === "done") get().toast("Трек готов ✦", "success");
      } else if (e.type === "track_created") {
        get().refreshTracks();
      } else if (e.type === "download") {
        if (e.event === "progress" && typeof e.percent === "number" && e.file) {
          set({ downloadProgress: { file: e.file, percent: e.percent } });
          if (e.percent >= 100) set({ downloadProgress: null });
        } else if (e.event === "done") {
          set({ downloadProgress: null });
          get().refreshModels();
          get().toast("Модели загружены", "success");
        }
      }
    });
  },
}));
