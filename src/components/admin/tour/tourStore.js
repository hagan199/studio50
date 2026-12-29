import { useSyncExternalStore } from 'react';
import { findGuide } from './guides';

// Kept outside React so the help panel, the greeting and the walkthrough itself
// can all start or stop one. What the admin has finished, and where they left
// off, is remembered in this browser only.
const KEY = 'studio50_tour';

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return { met: Boolean(saved.met), done: Array.isArray(saved.done) ? saved.done : [], last: saved.last || null };
  } catch {
    return { met: false, done: [], last: null };
  }
}

let state = { run: null, panelOpen: false, ...read() };
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  const { met, done, last } = state;
  try {
    localStorage.setItem(KEY, JSON.stringify({ met, done, last }));
  } catch { /* private window: works, just isn't remembered */ }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useTour = () => useSyncExternalStore(subscribe, () => state);

/** `dir` is the way the admin is moving, so a skipped step is skipped onwards. */
export function startGuide(id, index = 0) {
  if (findGuide(id)?.steps[index]) set({ run: { id, index, dir: 1 }, panelOpen: false, met: true });
}

export const setStep = (index, dir) => set({ run: { ...state.run, index, dir } });

/** Leave part-way: the help panel then offers to continue from here. */
export function exitGuide() {
  if (!state.run) return;
  const { id, index } = state.run;
  set({ run: null, last: index > 0 ? { id, index } : state.last });
}

export function finishGuide({ openPanel = false } = {}) {
  const { id } = state.run;
  set({
    run: null,
    panelOpen: openPanel,
    done: state.done.includes(id) ? state.done : [...state.done, id],
    last: state.last?.id === id ? null : state.last,
  });
}

export const openPanel = () => set({ panelOpen: true, met: true });
export const closePanel = () => set({ panelOpen: false });
export const dismissGreeting = () => set({ met: true });
/** Signing out or leaving the CMS ends a walkthrough. */
export const resetView = () => set({ run: null, panelOpen: false });
