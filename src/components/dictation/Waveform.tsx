import { useEffect, useRef } from "react";
import { audioLevels } from "./dictationStore";

interface WaveformProps {
  width: number;
  height: number;
  /** When false the bars stop scrolling and dim (e.g. while transcribing). */
  live: boolean;
  barWidth?: number;
  barGap?: number;
  /** CSS color; defaults to the muted text color. */
  color?: string;
}

/** A new bar enters from the right this often. */
const SAMPLE_MS = 75;

/**
 * Maps the meter level (already square-root shaped by the backend) to a bar height ratio.
 * Room noise sits around 0.15–0.2, so it is gated down to a dot.
 */
const NOISE_FLOOR = 0.2;
const shape = (level: number) => Math.min(1, Math.max(0, (level - NOISE_FLOOR) / 0.65)) ** 1.15;

/**
 * Voice-memo style level meter: rounded vertical bars scroll from right to left, one per
 * time slice, each as tall as the loudest moment of its slice.
 */
export function Waveform({ width, height, live, barWidth = 3, barGap = 4, color: colorProp }: WaveformProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef(live);
  liveRef.current = live;

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    el.width = width * dpr;
    el.height = height * dpr;
    ctx.scale(dpr, dpr);

    const BAR_WIDTH = barWidth;
    const BAR_GAP = barGap;
    const PITCH = BAR_WIDTH + BAR_GAP;
    // Silence still draws a small dot, like a voice memo.
    const MIN_BAR = BAR_WIDTH;
    const color = colorProp ?? (getComputedStyle(document.documentElement).getPropertyValue("--fg-muted").trim() || "#9b9a97");
    const count = Math.ceil(width / PITCH) + 1;
    const bars: number[] = new Array(count).fill(0);
    let peak = 0;
    let lastSample = performance.now();
    let frozenAt = 0;
    let frame = 0;

    const drawBar = (x: number, ratio: number) => {
      const h = Math.max(MIN_BAR, ratio * height);
      const y = (height - h) / 2;
      ctx.beginPath();
      ctx.roundRect(x, y, BAR_WIDTH, h, BAR_WIDTH / 2);
      ctx.fill();
    };

    const draw = (now: number) => {
      const isLive = liveRef.current;
      if (isLive) {
        peak = Math.max(peak, audioLevels.level);
        while (now - lastSample >= SAMPLE_MS) {
          bars.shift();
          bars.push(shape(peak));
          peak = audioLevels.level;
          lastSample += SAMPLE_MS;
        }
        frozenAt = 0;
      } else if (!frozenAt) {
        frozenAt = now;
      }

      // Bars glide continuously between samples instead of jumping a whole step.
      const progress = isLive ? Math.min(1, (now - lastSample) / SAMPLE_MS) : 0;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const x = width - (count - i) * PITCH + BAR_GAP - progress * PITCH;
        if (x + BAR_WIDTH < 0) continue;
        // Older bars fade toward the left edge.
        const edge = Math.min(1, (x + BAR_WIDTH) / (width * 0.18));
        ctx.globalAlpha = (isLive ? 0.95 : 0.45) * edge;
        drawBar(x, bars[i]);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [width, height, barWidth, barGap, colorProp]);

  return <canvas ref={canvas} style={{ width, height }} />;
}
