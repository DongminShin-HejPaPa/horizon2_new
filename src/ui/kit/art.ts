// Painted scene backdrops and engraved port views. Drop files into src/assets/{scenes,ports,rooms}
// (scripts/art makes them). Only the file names are bundled; each picture loads when it is first shown.
const SCENES = import.meta.glob('../../assets/scenes/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const PORTS = import.meta.glob('../../assets/ports/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const ROOMS = import.meta.glob('../../assets/rooms/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const byId = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([p, u]) => [p.split('/').pop()!.replace('.webp', ''), u]));
const SCENE = byId(SCENES), PORT = byId(PORTS), ROOM = byId(ROOMS);

export const sceneArt = (id?: string) => (id ? SCENE[id] : undefined);
export const portArt = (id: string) => PORT[id];
export const roomArt = (id: string) => ROOM[id];

/** Start fetching a picture before it is needed, so the next line of a scene changes without a blank. */
const warmed = new Set<string>();
export function warm(url?: string) {
  if (!url || warmed.has(url)) return;
  warmed.add(url);
  const im = new Image();
  im.decoding = 'async';
  im.src = url;
}
