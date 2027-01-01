import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * Refined champagne-metal EMV chip drawn in SVG so it stays crisp at any card
 * size. Replaces the old glossy yellow PNG chip and uses no external asset.
 */
export function CardChip({ className }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const metal = `chip-metal-${uid}`;
  const sheen = `chip-sheen-${uid}`;
  const clip = `chip-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 46 34"
      className={cn('h-[26px] w-auto', className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={metal} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#F8F3E9" />
          <stop offset="0.32" stopColor="#DDD3C0" />
          <stop offset="0.66" stopColor="#B9AC94" />
          <stop offset="1" stopColor="#8F836D" />
        </linearGradient>
        <linearGradient id={sheen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.14" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="1" y="1" width="44" height="32" rx="7" />
        </clipPath>
      </defs>

      <rect
        x="1"
        y="1"
        width="44"
        height="32"
        rx="7"
        fill={`url(#${metal})`}
        stroke="rgb(52 43 30 / 0.38)"
        strokeWidth="1"
      />
      <rect x="1" y="1" width="44" height="32" rx="7" fill={`url(#${sheen})`} />

      <g
        clipPath={`url(#${clip})`}
        fill="none"
        stroke="rgb(69 57 39 / 0.52)"
        strokeWidth="1.05"
        strokeLinecap="round"
      >
        <path d="M16 1v32" />
        <path d="M30 1v32" />
        <path d="M1 11.5h15M30 11.5h15" />
        <path d="M1 22.5h15M30 22.5h15" />
        <path d="M16 11.5h14v11H16z" />
      </g>

      <rect
        x="1.65"
        y="1.65"
        width="42.7"
        height="30.7"
        rx="6.35"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.42"
        strokeWidth="0.7"
      />
    </svg>
  );
}
