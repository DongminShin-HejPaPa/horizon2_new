// Hand-drawn style line icons (24×24, stroke = currentColor)
const P: Record<string, string> = {
  market: 'M12 3v18M7 21h10M4 7h16M4 7l-2.5 6h5L4 7zm16 0l-2.5 6h5L20 7zM1.5 13a2.5 2 0 0 0 5 0M17.5 13a2.5 2 0 0 0 5 0M12 3l-1 1M12 3l1 1',
  yard: 'M3 15c3 4 15 4 18 0M5 15l1-6M9 16V6M13 16V5M17 15l-1-6M9 6c2-1 3-1 4-1M6 9h11',
  tavern: 'M6 7h9v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7zM15 10h2.5a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H15M6 7c0-2 1.5-3 3-3 .7-1 2-1.5 3-1 1.5-.5 3 .5 3 2.2M9 11v6M12 11v6',
  guild: 'M6 4h10a2 2 0 0 1 2 2v13a1.5 1.5 0 0 1-3 0V6M6 4a2 2 0 0 0-2 2v1h4M8 9h5M8 12h5M8 15h3M15 19H7',
  palace: 'M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M3 10h18L12 4 3 10zM12 4V2M12 2l2 .8-2 .8',
  bank: 'M5 9h14v10H5zM8 9V7a4 4 0 0 1 8 0v2M12 13v2.5M10.5 13h3',
  shop: 'M3 13l13-5 2 4-13 5-2-4zM16 8l3-1 1.5 3-3 1.2M7 16.5l1.5 4M10.5 15l-1 6',
  harbor: 'M12 5a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 12 5zM12 5v16M8 9h8M4 14c0 4 3.5 7 8 7s8-3 8-7M4 14l-1.5 1.5M4 14l1.8 1M20 14l1.5 1.5M20 14l-1.8 1',
  fleet: 'M3 16c2 3 14 3 18 0l-2-1H5l-2 1zM12 15V3M12 4l7 9h-7M12 6l-6 7h6M2 20c2 1 4 1 6 0s4-1 6 0 4 1 6 0',
  cargo: 'M4 8l8-4 8 4v9l-8 4-8-4V8zM4 8l8 4 8-4M12 12v9M8 6l8 4',
  log: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11M9 8h6M9 11h4',
  chart: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3zM12 3v18M3 12h18',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.2 15.2L21 21M10.5 7.5v6M7.5 10.5h6',
  menu: 'M4 7h16M4 12h16M4 17h10',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M8 5l11 7-11 7V5z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M7 7h10v10H7z',
  coin: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 7v10M14.5 9c-.5-1-1.5-1.3-2.5-1.3-1.5 0-2.5.8-2.5 2s1.2 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.2-.5-2.6-1.5',
  water: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11zM9 15a3 3 0 0 0 3 3',
  food: 'M4 14c0-4 3.5-7 8-7s8 3 8 7H4zM3 14h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2zM9 10l1 2M13 9.5v2.5M16 10.5l-.8 1.8',
  crew: 'M9 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 21v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 3.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.6V21',
  morale: 'M5 21V4M5 4h11l-2.5 3.5L16 11H5',
  wind: 'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
  sword: 'M14.5 3H21v6.5L10 20.5 3.5 14 14.5 3zM6 16.5l-3 3M3 21l1.5-1.5M8 12.5l3.5 3.5',
  cannon: 'M3 12.5l13-4 1.5 4.5-13 4-1.5-4.5zM17.5 13a2 2 0 1 0 3-2.5M7 17a3 3 0 1 0 0 .1M20 7l1.5-1.5M18 6V4',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  flag: 'M5 21V4h12l-2 4 2 4H5',
  person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  save: 'M5 3h11l3 3v15H5V3zM8 3v5h7V3M8 21v-7h8v7',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v3M12 19v3M2 12h3M19 12h3M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  zoomout: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.2 15.2L21 21M7.5 10.5h6',
  zoomin: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.2 15.2L21 21M10.5 7.5v6M7.5 10.5h6',
  anchor: 'M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 7v14M5 13a7 7 0 0 0 14 0M9 10h6',
  scroll: 'M7 4h11a2 2 0 0 1 0 4h-1v10a3 3 0 0 1-3 3H6a3 3 0 0 1 0-6h1V4zM7 15h7M10 8h4M10 11h4',
  skull: 'M12 3a7 7 0 0 0-7 7c0 2.5 1.2 4 3 5v3h8v-3c1.8-1 3-2.5 3-5a7 7 0 0 0-7-7zM9.5 11.5h.01M14.5 11.5h.01M10 18v3M14 18v3',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.01',
  expedition: 'M3 20l6-10 4 6 3-4 5 8H3zM9 10V5l4 1.5L9 8',
  rest: 'M3 18v-7M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-7v3M7 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  sound: 'M4 10v4h4l5 4V6L8 10H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  mute: 'M4 10v4h4l5 4V6L8 10H4zM17 9l5 6M22 9l-5 6',
};

export function Icon({ name, size, class: cls, style }: { name: string; size?: number | string; class?: string; style?: string }) {
  const s = size !== undefined ? (typeof size === 'number' ? `${size}px` : size) : undefined;
  return (
    <svg class={`ic ${cls ?? ''}`} viewBox="0 0 24 24" aria-hidden="true" style={(s ? `width:${s};height:${s};` : '') + (style ?? '')}>
      <path d={P[name] ?? P.info} />
    </svg>
  );
}
