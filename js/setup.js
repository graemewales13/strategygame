// Auld World - the Skirmish setup kept in the browser (T74). Houses, difficulty, each rival's tier, the player's handicap and the fog
// survive a reload; your people keeps its own older key (`auld.people`) and the board size its own (`auld-world.mapsize`). Pure helpers with an
// injectable store (no DOM), so the rules tests can check them; a store that is missing, blocked or holds rubbish gives the defaults.
// The rules never read this: it only fills the menu's cfg before the first valley is dealt.
import { MIN_HOUSES, MAX_HOUSES, LEVEL_KEYS, HANDICAP } from './config.js';

export const SETUP_KEY = 'auld-world.setup';
export const SETUP_DEFAULTS = Object.freeze({ houses: MAX_HOUSES, diff: 'mid', levels: [], handicap: 'fair', fog: true });
const DIFFS = ['easy', 'mid', 'hard'];

// a clean copy of what a setup may hold: anything unknown or out of range falls back to the default for that field
export function cleanSetup(raw) {
  const d = SETUP_DEFAULTS, o = raw && typeof raw === 'object' ? raw : {};
  const n = Math.round(+o.houses);
  const houses = Number.isFinite(n) && n >= MIN_HOUSES && n <= MAX_HOUSES ? n : d.houses;
  const diff = DIFFS.includes(o.diff) ? o.diff : d.diff;
  const handicap = typeof o.handicap === 'string' && Object.prototype.hasOwnProperty.call(HANDICAP, o.handicap) ? o.handicap : d.handicap;
  const levels = [];
  if (Array.isArray(o.levels)) for (let i = 1; i < Math.min(o.levels.length, MAX_HOUSES); i++) if (LEVEL_KEYS.includes(o.levels[i])) levels[i] = o.levels[i];
  for (let i = 0; i < levels.length; i++) if (levels[i] === undefined) levels[i] = null;   // seat 0 is the player: never a tier
  const fog = typeof o.fog === 'boolean' ? o.fog : d.fog;
  return { houses, diff, levels, handicap, fog };
}

// what the store holds, cleaned; null when nothing was kept (so a caller can tell "never set" from "set to the defaults")
export function loadSetup(store) {
  try { const s = store && store.getItem(SETUP_KEY); if (!s) return null; return cleanSetup(JSON.parse(s)); } catch { return null; }
}

// keep the setup fields of cfg; false when the browser refuses (private window, full storage)
export function saveSetup(store, cfg) {
  try { if (!store) return false; store.setItem(SETUP_KEY, JSON.stringify(cleanSetup(cfg))); return true; } catch { return false; }
}

export function clearSetup(store) {
  try { if (store) { store.removeItem(SETUP_KEY); store.removeItem('auld.people'); } return true; } catch { return false; }
}

// copy a kept setup onto the menu's cfg (levels copied, never shared)
export function applySetup(cfg, s) {
  if (!s) return cfg;
  cfg.houses = s.houses; cfg.diff = s.diff; cfg.levels = s.levels.slice(); cfg.handicap = s.handicap; cfg.fog = s.fog;
  return cfg;
}
