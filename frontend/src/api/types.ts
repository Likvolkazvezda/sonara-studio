export interface Track {
  id: string;
  title: string;
  prompt: string;
  lyrics: string;
  style_tags: string[];
  model: string;
  quant: string;
  seed: number;
  duration_sec: number;
  sample_rate: number;
  peaks: number[];
  favorite: boolean;
  play_count: number;
  created_at: number;
}

export interface Preset {
  id: string;
  name: string;
  emoji: string;
  prompt: string;
  tags: string[];
  builtin: boolean;
}

export interface Job {
  id: string;
  status: "queued" | "running" | "done" | "error" | "cancelled";
  progress: number;
  stage: string;
  message: string;
  error: string | null;
  track_ids: string[];
  created_at: number;
}

export interface GenerateParams {
  prompt?: string;
  lyrics?: string;
  style_preset_id?: string | null;
  duration_sec?: number;
  steps?: number;
  guidance?: number;
  seed?: number | null;
  variants?: number;
  title?: string | null;
}

export interface ModelFile {
  kind: string;
  filename: string;
  repo: string;
  size_gb: number;
  installed: boolean;
  local_name: string | null;
}

export interface TierInfo {
  ready: boolean;
  files: ModelFile[];
  vram: string;
}

export interface ModelsStatus {
  active_tier: string;
  active_files: Record<string, string> | null;
  tiers: Record<string, TierInfo>;
  models_root: string;
}

export interface SystemInfo {
  app: string;
  version: string;
  platform: string;
  python: string;
  ffmpeg: boolean;
  gpu: { gpus: { name: string; vram_total_mb: number; vram_used_mb: number; util_percent: number }[] } | null;
  recommended_tier: string;
}

export type ServerEvent =
  | { type: "job"; id: string; status: Job["status"]; progress: number; stage: string; error?: string; track_ids: string[] }
  | { type: "track_created"; track: Track }
  | { type: "download"; event: string; tier?: string; kind?: string; file?: string; percent?: number };
