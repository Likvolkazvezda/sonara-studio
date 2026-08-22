import { create } from "zustand";
import type { Track } from "../api/types";

interface PlayerState {
  audio: HTMLAudioElement | null;
  current: Track | null;
  queue: Track[];
  playing: boolean;
  volume: number;
  position: number;
  duration: number;

  init: () => void;
  playTrack: (track: Track, queue?: Track[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
}

export const usePlayer = create<PlayerState>((set, get) => ({
  audio: null,
  current: null,
  queue: [],
  playing: false,
  volume: 0.85,
  position: 0,
  duration: 0,

  init: () => {
    if (get().audio) return;
    const a = new Audio();
    a.volume = get().volume;
    a.addEventListener("timeupdate", () => set({ position: a.currentTime }));
    a.addEventListener("durationchange", () => set({ duration: a.duration || 0 }));
    a.addEventListener("ended", () => get().next());
    a.addEventListener("play", () => set({ playing: true }));
    a.addEventListener("pause", () => set({ playing: false }));
    set({ audio: a });
  },

  playTrack: (track, queue) => {
    get().init();
    const a = get().audio!;
    if (queue && queue.length) set({ queue });
    if (get().current?.id === track.id) {
      a.paused ? a.play() : a.pause();
      return;
    }
    set({ current: track, position: 0, duration: track.duration_sec });
    a.src = `/api/tracks/${track.id}/file`;
    a.play().catch(() => undefined);
    fetch(`/api/tracks/${track.id}/play`, { method: "POST" }).catch(() => undefined);
  },

  toggle: () => {
    const a = get().audio;
    if (!a || !get().current) return;
    a.paused ? a.play() : a.pause();
  },

  next: () => {
    const { queue, current } = get();
    if (!queue.length || !current) return;
    const i = queue.findIndex((t) => t.id === current.id);
    const nxt = queue[(i + 1) % queue.length];
    if (nxt) get().playTrack(nxt);
  },

  prev: () => {
    const { queue, current } = get();
    if (!queue.length || !current) return;
    const i = queue.findIndex((t) => t.id === current.id);
    const prv = queue[(i - 1 + queue.length) % queue.length];
    if (prv) get().playTrack(prv);
  },

  seek: (t) => {
    const a = get().audio;
    if (a && Number.isFinite(t)) {
      a.currentTime = t;
      set({ position: t });
    }
  },

  setVolume: (v) => {
    const a = get().audio;
    if (a) a.volume = v;
    set({ volume: v });
  },
}));
