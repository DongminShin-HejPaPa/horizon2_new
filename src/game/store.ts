import { useEffect, useState } from 'preact/hooks';
import type { GameState } from './types';

type Listener = () => void;

export let G: GameState = null as unknown as GameState;
const listeners = new Set<Listener>();

export function setGame(g: GameState | null) {
  G = g as GameState;
  emit();
}

let queued = false;
export function emit() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    listeners.forEach((l) => l());
  });
}

export function useGame(): GameState {
  const [, set] = useState(0);
  useEffect(() => {
    const l = () => set((v) => v + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return G;
}

// ---------- UI store ----------
export type Screen = 'title' | 'newgame' | 'port' | 'sea' | 'battle' | 'ending';
export interface Toast { id: number; text: string; tone?: 'good' | 'bad' }
export interface UIState {
  screen: Screen;
  facility: string;
  panel: string | null; // fleet/cargo/log... overlay
  panelTab?: string;
  modal: { kind: string; data?: unknown } | null;
  toasts: Toast[];
  speed: number;
  paused: boolean;
}

export const ui: UIState = { screen: 'title', facility: 'harbor', panel: null, modal: null, toasts: [], speed: 2, paused: true };
const uiListeners = new Set<Listener>();
export function uiEmit() { uiListeners.forEach((l) => l()); }
export function useUI(): UIState {
  const [, set] = useState(0);
  useEffect(() => {
    const l = () => set((v) => v + 1);
    uiListeners.add(l);
    return () => { uiListeners.delete(l); };
  }, []);
  return ui;
}
export function setUI(p: Partial<UIState>) { Object.assign(ui, p); uiEmit(); }

let toastId = 1;
export function toast(text: string, tone?: 'good' | 'bad', ms = 2600) {
  const t = { id: toastId++, text, tone };
  ui.toasts = [...ui.toasts.slice(-2), t];
  uiEmit();
  setTimeout(() => { ui.toasts = ui.toasts.filter((x) => x.id !== t.id); uiEmit(); }, ms);
}

const modalQueue: { kind: string; data?: unknown }[] = [];
export function openModal(kind: string, data?: unknown, front = false) {
  const m = { kind, data };
  if (!ui.modal) ui.modal = m;
  else if (front) { modalQueue.unshift(ui.modal); ui.modal = m; }
  else modalQueue.push(m);
  uiEmit();
}
export function closeModal() { ui.modal = modalQueue.shift() ?? null; uiEmit(); }
export function clearModals() { modalQueue.length = 0; ui.modal = null; uiEmit(); }
export function modalPending() { return !!ui.modal; }
