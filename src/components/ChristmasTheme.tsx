import { useMemo } from 'react';
import { useApp } from '../contexts/AppContext';

export function ChristmasTheme() {
  const { xmasThemeEnabled, loginGateOpen, isHorrorTriggered } = useApp();

  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: (i * 3.7 + (i % 5) * 4.3) % 100,
        size: 3 + (i % 4) * 2,
        dur: 8 + (i % 7) * 2.2,
        delay: -(i * 0.9),
        opacity: 0.42 + (i % 4) * 0.14,
      })),
    []
  );

  if (!xmasThemeEnabled || loginGateOpen || isHorrorTriggered) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[25] overflow-hidden" aria-hidden="true">
      {/* Subtle frost corner glow */}
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-sky-200/18 via-white/8 to-transparent dark:from-sky-300/10 dark:via-white/3" />

      {/* Warm festive corner lights */}
      <div className="xmas-garland-bar fixed top-0 inset-x-0 h-[3px] z-[45]" />

      {/* Drifting Snowflakes */}
      {flakes.map((f) => (
        <span
          key={f.id}
          className="xmas-snowflake"
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}

      {/* Subtle snowy bottom edge frost */}
      <div className="fixed bottom-0 inset-x-0 h-3 bg-gradient-to-t from-white/30 dark:from-sky-100/12 to-transparent" />
    </div>
  );
}
