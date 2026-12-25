import { useSyncExternalStore } from 'react';

// Saved looks live in localStorage under the same key the booking context uses,
// so a heart tapped on the home page is still there on the inspo page.
const KEY = 'zuri-favs';

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

let favs = read();
const subs = new Set();

export function toggleFav(id) {
  favs = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(favs));
  } catch {
    /* private window: keep it for this visit only */
  }
  subs.forEach((fn) => fn());
}

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};

export function useFavs() {
  const list = useSyncExternalStore(subscribe, () => favs, () => favs);
  return { favs: list, toggleFav };
}