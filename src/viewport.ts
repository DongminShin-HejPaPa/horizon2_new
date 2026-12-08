// Keeps the game exactly the height of the window. iPhone Safari sometimes leaves a full-screen fixed layer at an
// old height after the toolbars hide or the phone turns (a dark band below the game until you leave and return):
// the window's own height is right, so it is measured here and given to #app, and measured again after turns,
// toolbar changes and returns to the page.
const app = document.getElementById('app')!;
let last = 0;
function measure() {
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
  const h = Math.round(window.innerHeight);
  if (!h || h === last) return;
  last = h;
  document.documentElement.style.setProperty('--app-h', `${h}px`);
  app.classList.add('sized');
  // canvases size themselves on window resize; a toolbar change alone does not always send one
  window.dispatchEvent(new Event('resize'));
}
/** iOS reports the new size a little after a turn: look again a few times. */
function settle() { measure(); for (const ms of [60, 180, 400, 800]) setTimeout(measure, ms); }
measure();
window.addEventListener('resize', measure);
window.addEventListener('orientationchange', settle);
window.addEventListener('pageshow', settle);
window.visualViewport?.addEventListener('resize', settle);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') settle(); });
