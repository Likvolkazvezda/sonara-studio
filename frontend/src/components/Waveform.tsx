import { useEffect, useRef } from "react";
import WaveSurfer from "wavesurfer.js";

export default function Waveform({
  url,
  height = 56,
  progressColor = "#a78bfa",
  onProgressTick,
  onSeekRatio,
}: {
  url: string;
  height?: number;
  progressColor?: string;
  onProgressTick?: (current: number, duration: number) => void;
  onSeekRatio?: (ratio: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    let destroyed = false;
    const ws = WaveSurfer.create({
      container: ref.current,
      height,
      waveColor: "rgba(148,163,184,0.30)",
      progressColor,
      barWidth: 2,
      barGap: 2,
      barRadius: 3,
      cursorWidth: 0,
      normalize: true,
    });
    let raf = 0;
    const tick = () => {
      onProgressTick?.(ws.getCurrentTime(), ws.getDuration());
      raf = requestAnimationFrame(tick);
    };
    ws.on("decode", () => {
      raf = requestAnimationFrame(tick);
    });
    ws.on("interaction", () => {
      onSeekRatio?.(ws.getCurrentTime() / Math.max(0.01, ws.getDuration()));
    });
    fetch(url)
      .then((r) => r.blob())
      .then((blob) => !destroyed && ws.loadBlob(blob))
      .catch(() => undefined);
    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      ws.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return <div ref={ref} className="min-w-0 flex-1 cursor-pointer" />;
}

export function PeaksBars({
  peaks,
  progress = 1,
  className = "",
}: {
  peaks: number[];
  progress?: number;
  className?: string;
}) {
  const n = peaks.length ? peaks : Array.from({ length: 64 }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i / 5)));
  return (
    <div className={`flex h-10 items-center gap-[2px] ${className}`}>
      {n.map((v, i) => (
        <div
          key={i}
          className="min-w-[2px] flex-1 rounded-full"
          style={{
            height: `${Math.max(8, v * 100)}%`,
            background:
              i / n.length <= progress
                ? "linear-gradient(180deg,#a78bfa,#e879f9)"
                : "rgba(148,163,184,0.22)",
          }}
        />
      ))}
    </div>
  );
}
