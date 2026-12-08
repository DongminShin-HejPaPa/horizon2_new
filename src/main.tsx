import './viewport';
import './update';
import { render } from 'preact';
import '@fontsource/nanum-myeongjo/400.css';
import '@fontsource/nanum-myeongjo/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/im-fell-english-sc/400.css';
import './styles/theme.css';
import './styles/screens.css';
import { App } from './ui/App';
import { loadWorld } from './map/geo';
import { startupSync } from './game/cloud';

loadWorld();
render(<App />, document.getElementById('app')!);
const boot = document.getElementById('boot');
if (boot) { boot.style.opacity = '0'; setTimeout(() => boot.remove(), 450); }
// bring in progress from other devices in the background; the title is already usable
void startupSync();

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'artifact') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

if (import.meta.env.DEV) {
  Promise.all([import('./game/store'), import('./game/systems/npc'), import('./ui/MapView'), import('./battle/engine'), import('./game/cloud'), import('./game/save'), import('./game/systems/story'), import('./game/game'), import('./game/systems/fog'), import('./audio')]).then(([store, npc, map, battle, cloud, saveMod, story, game, fog, audio]) => {
    (window as unknown as { __h: unknown }).__h = { store, npc, map, battle, cloud, save: saveMod, story, game, fog, audio };
  });
}
