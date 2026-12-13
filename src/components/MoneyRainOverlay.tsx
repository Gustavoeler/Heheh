import React from 'react';

interface MoneyRainOverlayProps {
  active: boolean;
  label?: string;
}

export const MoneyRainOverlay: React.FC<MoneyRainOverlayProps> = ({
  active,
  label,
}) => {
  if (!active) return null;

  const bills = Array.from({ length: 18 }, (_, i) => {
    const left = (i * 5.7) % 94 + 2;
    const delay = (i % 6) * 0.14;
    const duration = 2.1 + (i % 4) * 0.35;
    const drift = (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 8);
    const spin = (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90);

    return (
      <div
        key={i}
        className="animate-money-fall fixed top-0 z-50 pointer-events-none select-none"
        style={{
          left: `${left}%`,
          animationDelay: `${delay}s`,
          ['--fall-duration' as string]: `${duration}s`,
          ['--drift' as string]: `${drift}px`,
          ['--spin' as string]: `${spin}deg`,
        }}
      >
        <div className="px-2 py-1 rounded bg-emerald-600 border border-emerald-300 text-white font-mono text-xs font-bold shadow-md">
          R$
        </div>
      </div>
    );
  });

  return (
    <div aria-hidden="true" className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
      {bills}
      {label && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-slate-900/95 text-emerald-300 border border-emerald-500/40 px-5 py-2.5 rounded-xl shadow-xl font-bold text-sm whitespace-nowrap">
          {label}
        </div>
      )}
    </div>
  );
};
