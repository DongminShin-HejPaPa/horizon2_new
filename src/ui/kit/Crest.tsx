import type { HeroId } from '../../game/types';

const EMBLEM: Record<HeroId, string> = {
  // balance over waves
  elena: 'M50 30v34M38 64h24M30 38h40M30 38l-7 15h14l-7-15zM70 38l-7 15h14l-7-15zM23 53a7 5 0 0 0 14 0M63 53a7 5 0 0 0 14 0M50 30l-2-3h4l-2 3M34 72c4 3 8 3 12 0s8-3 12 0 8 3 12 0',
  // compass rose and quill
  thomas: 'M50 24l5 21 21 5-21 5-5 21-5-21-21-5 21-5 5-21zM50 34l3 13 13 3-13 3-3 13-3-13-13-3 13-3 3-13zM64 26c8 2 12 8 10 16-3-1-6-1-8 1M66 40L56 58',
  // crossed swords and anchor
  rafael: 'M30 28l40 40M70 28L30 68M27 25l6 1-1 6M73 25l-6 1 1 6M36 62l-4 4M64 62l4 4M50 34a4 4 0 1 0 0-.1M50 38v34M42 44h16M36 62c3 8 9 11 14 11s11-3 14-11',
};

export function Crest({ hero, size = 72, motto, tone = 'ink' }: { hero: HeroId; size?: number; motto?: string; tone?: 'ink' | 'red' | 'light' }) {
  const ink = tone === 'light' ? '#ece0c3' : tone === 'red' ? '#8e2c1f' : '#2a2017';
  const id = `m-${hero}-${size}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style="flex:none" aria-hidden="true">
      <defs>
        <path id={id} d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" />
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke={ink} stroke-width="1.4" />
      <circle cx="50" cy="50" r="44" fill="none" stroke={ink} stroke-width=".6" opacity=".6" />
      <circle cx="50" cy="50" r="31" fill="none" stroke={ink} stroke-width="1" />
      {motto && (
        <text font-family="IM Fell English SC, Georgia, serif" font-size="8.2" letter-spacing="1.6" fill={ink}>
          <textPath href={`#${id}`} startOffset="2%">{`${motto.toUpperCase()} · ${motto.toUpperCase()} ·`}</textPath>
        </text>
      )}
      <g transform="translate(50 50) scale(.58) translate(-50 -50)">
        <path d={EMBLEM[hero]} fill="none" stroke={ink} stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      </g>
    </svg>
  );
}

/** Monogram roundel for officers and NPCs. */
export function Monogram({ name, size = 40, color = '#2a2017' }: { name: string; size?: number; color?: string }) {
  const ch = name.trim().charAt(0);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} style="flex:none" aria-hidden="true">
      <circle cx="20" cy="20" r="18.5" fill="none" stroke={color} stroke-width="1" />
      <circle cx="20" cy="20" r="16" fill="none" stroke={color} stroke-width=".5" opacity=".6" />
      <text x="20" y="26" text-anchor="middle" font-family="Nanum Myeongjo, serif" font-weight="800" font-size="16" fill={color}>{ch}</text>
    </svg>
  );
}
