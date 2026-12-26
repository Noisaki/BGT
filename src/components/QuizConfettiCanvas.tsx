import { useEffect, useRef } from 'react';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  color: string;
  alpha: number;
  shape: 'rect' | 'dot';
}

const CONFETTI_COLORS = [
  '#10b981', // emerald
  '#34d399', // light emerald
  '#fbbf24', // amber
  '#38bdf8', // sky
  '#f472b6', // pink
  '#a78bfa', // violet
];

interface QuizConfettiCanvasProps {
  burstKey: number;
  particleCount: number;
  durationMs: number;
  paused?: boolean;
  onComplete?: () => void;
}

/**
 * Lightweight self-cleaning HTML5 Canvas confetti burst.
 * Automatically stops and clears its requestAnimationFrame loop once finished or unmounted.
 */
export function QuizConfettiCanvas({
  burstKey,
  particleCount,
  durationMs,
  paused = false,
  onComplete,
}: QuizConfettiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (burstKey <= 0 || particleCount <= 0 || durationMs <= 0 || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.parentElement?.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect?.width || window.innerWidth || 360));
    const height = Math.max(200, Math.round(rect?.height || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width * 0.5;
    const originY = height * 0.42;
    const particles: ConfettiParticle[] = Array.from({ length: particleCount }, (_, i) => {
      const spread = (Math.PI * 1.4) * (Math.random() - 0.5);
      const angle = -Math.PI / 2 + spread;
      const speed = 2.6 + Math.random() * 5.2;
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        alpha: 1,
        shape: i % 3 === 0 ? 'dot' : 'rect',
      };
    });

    let rafId = 0;
    let cancelled = false;
    const startAt = performance.now();

    const frame = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startAt;
      const t = Math.min(1, elapsed / durationMs);
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16; // gentle gravity
        p.vx *= 0.985;
        p.rotation += p.vr;
        p.alpha = Math.max(0, 1 - Math.pow(t, 1.8));
        if (p.alpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        }
        ctx.restore();
      }

      if (t < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current?.();
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, particleCount, durationMs, paused]);

  if (burstKey <= 0 || particleCount <= 0 || durationMs <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-30"
    />
  );
}
