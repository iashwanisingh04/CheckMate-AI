import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface Props {
  score: number;         // 0–1
  label: string;        // HIGH | MEDIUM | LOW
  size?: 'sm' | 'md' | 'lg';
}

const COLOR_MAP: Record<string, { stroke: string; bg: string; glow: string }> = {
  HIGH:   { stroke: '#10b981', bg: '#10b98115', glow: '0 0 20px rgba(16, 185, 129, 0.4)' },
  MEDIUM: { stroke: '#f59e0b', bg: '#f59e0b15', glow: '0 0 20px rgba(245, 158, 11, 0.4)' },
  LOW:    { stroke: '#ef4444', bg: '#ef444415', glow: '0 0 20px rgba(239, 68, 68, 0.4)'  },
};

const SIZE_MAP = {
  sm: { r: 36, stroke: 5, viewBox: '0 0 88 88', cx: 44, cy: 44, font: 'text-lg' },
  md: { r: 52, stroke: 7, viewBox: '0 0 120 120', cx: 60, cy: 60, font: 'text-2xl' },
  lg: { r: 68, stroke: 8, viewBox: '0 0 154 154', cx: 77, cy: 77, font: 'text-3xl' },
};

export default function ConfidenceMeter({ score, label, size = 'md' }: Props) {
  const [displayScore, setDisplayScore] = useState(0);
  const color = COLOR_MAP[label] ?? COLOR_MAP.MEDIUM;
  const { r, stroke, viewBox, cx, cy, font } = SIZE_MAP[size];

  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - displayScore);

  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const duration = 1200;
    const from = 0;
    const to = score;

    const animate = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setDisplayScore(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ filter: 'drop-shadow(0 0 12px ' + color.stroke + '30)' }}>
        <svg viewBox={viewBox} className={clsx(size === 'sm' ? 'w-20' : size === 'md' ? 'w-28' : 'w-36')}>
          {/* Background track */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={stroke}
          />
          {/* Progress arc */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={color.stroke}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: 'stroke-dashoffset 0.05s linear' }}
          />
        </svg>

        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={clsx('font-black text-white', font)}>
            {Math.round(displayScore * 100)}%
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: color.stroke }}>
            {label}
          </span>
        </div>
      </div>

      <div className="text-center">
        <p className="text-xs text-gray-400">Confidence Score</p>
      </div>
    </div>
  );
}
