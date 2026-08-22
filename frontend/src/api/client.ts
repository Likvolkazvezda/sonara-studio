const BASE = "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let detail = `${res.status}`;
    try {
      const j = await res.json();
      detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  system: () => req<any>("/api/system"),
  tracks: (q = "", favorite = false) =>
    req<{ tracks: any[] }>(`/api/tracks?q=${encodeURIComponent(q)}&favorite=${favorite}`),
  patchTrack: (id: string, patch: Record<string, unknown>) =>
    req<any>(`/api/tracks/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteTrack: (id: string) => req<{ ok: boolean }>(`/api/tracks/${id}`, { method: "DELETE" }),
  exportTrack: (id: string, format: string) =>
    req<{ ok: boolean; path: string }>(`/api/tracks/${id}/export`, {
      method: "POST",
      body: JSON.stringify({ format }),
    }),
  presets: () => req<{ presets: any[] }>("/api/presets"),
  createPreset: (p: { name: string; emoji: string; prompt: string; tags: string[] }) =>
    req<any>("/api/presets", { method: "POST", body: JSON.stringify(p) }),
  deletePreset: (id: string) => req<{ ok: boolean }>(`/api/presets/${id}`, { method: "DELETE" }),
  generate: (params: GenerateParams) =>
    req<{ jobs: any[] }>("/api/generate", { method: "POST", body: JSON.stringify(params) }),
  jobs: () => req<{ jobs: any[] }>("/api/jobs"),
  cancelJob: (id: string) => req<{ ok: boolean }>(`/api/jobs/${id}/cancel`, { method: "POST" }),
  models: () => req<ModelsStatus>("/api/models"),
  downloadTier: (tier: string) =>
    req<{ ok: boolean }>(`/api/models/download?tier=${tier}`, { method: "POST" }),
  cancelDownload: () => req<{ ok: boolean }>("/api/models/cancel-download", { method: "POST" }),
  engineStatus: () => req<{ running: boolean; comfy_url: string }>("/api/models/engine"),
  engineStart: () => req<{ started: boolean }>("/api/models/engine/start", { method: "POST" }),

  trackUrl: (id: string) => `${BASE}/api/tracks/${id}/file`,
};

export function subscribeEvents(onEvent: (e: any) => void): () => void {
  const es = new EventSource(`${BASE}/api/events`);
  es.onmessage = (m) => {
    try {
      onEvent(JSON.parse(m.data));
    } catch {
      /* ignore malformed */
    }
  };
  return () => es.close();
}
