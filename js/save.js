// Auld World - save slots in the browser's localStorage, and saves to a file (T89). The Game does the (de)serialising; this only stores
// text, checks a save's shape before the Game is handed it, and keeps a small note per slot (house, people, minute, when) for the menu.
import { FACTIONS, PEOPLE_KEYS } from './config.js';
const KEY = (slot) => `auld-world.save.${slot}`;
const META = (slot) => `auld-world.savemeta.${slot}`;
export const LAST_SLOT = 'auld-world.save.last';
// Five named manual slots; slot 1 keeps the old 'manual' key, so a game saved before T89 still loads as slot 1.
export const MANUAL = ['manual', 'slot2', 'slot3', 'slot4', 'slot5'];
export const SLOTS = ['auto', ...MANUAL];
export const FILE_KIND = 'auld-world-save';
export const slotLabel = (slot) => (slot === 'auto' ? 'Autosave' : MANUAL.includes(slot) ? `Slot ${MANUAL.indexOf(slot) + 1}` : String(slot));
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const full = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

// What the menu shows of a save, read from the save itself (a few fields; the units and fog are not looked at).
export function metaOf(d) {
  if (!d || typeof d !== 'object') return null;
  const p0 = Array.isArray(d.players) ? d.players[0] : null, seat = Array.isArray(d.peopleOrder) ? d.peopleOrder[0] : null;
  const people = typeof seat === 'number' ? PEOPLE_KEYS[seat] : seat;   // (the seating is saved as indexes into the peoples)
  return { saved: d.saved || 0, minutes: Math.floor((d.time || 0) / 60), houses: d.houses, seed: d.seed, size: d.size || 320,
    house: p0?.name || '', people: FACTIONS[people]?.label || '', tutorial: !!d.tutorial && !d.tutorial.done };
}
// null when the save can be handed to Game.restore, else why not (said to the player). restore() itself throws part-way through on a
// save missing what it reads after reset(), which left the match in progress wiped (T-173): so the shape is checked first.
export function checkSave(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'That is not an Auld World save.';
  if (d.kind != null && d.kind !== FILE_KIND) return 'That is not an Auld World save.';
  if (d.v !== 1) return `That save is from a different version of Auld World (save format ${d.v == null ? 'unknown' : 'v' + d.v}; this game reads v1).`;
  const arrays = ['units', 'buildings', 'villages', 'players', 'known', 'seen', 'resAmt', 'named'];
  const miss = arrays.filter((k) => !Array.isArray(d[k]));
  if (miss.length || !Number.isFinite(d.time) || !Number.isFinite(d.seed) || !Number.isInteger(d.houses)) return `That save is damaged (${miss.length ? 'no ' + miss.join(', ') : 'no clock or seed'}).`;
  if (d.players.length !== d.houses || d.houses < 2) return 'That save is damaged (its houses do not add up).';
  if (d.size != null && !(Number.isInteger(d.size) && d.size >= 32 && d.size <= 1024)) return 'That save is damaged (its board size).';
  return null;
}
// { ok: true } or { ok: false, full, why }; a refused write leaves the slot's earlier save as it was.
export function writeSave(slot, data) {
  const ls = store(); if (!ls) return { ok: false, full: false, why: 'this browser keeps no storage here (a private window?)' };
  let text;
  try { text = JSON.stringify(data); } catch (e) { return { ok: false, full: false, why: 'the game could not be written out (' + e.message + ')' }; }
  try { ls.setItem(KEY(slot), text); } catch (e) { console.warn('[auld-world] save failed', e); return { ok: false, full: full(e), why: full(e) ? 'the browser\'s storage is full' : 'the browser refused storage' }; }
  try { ls.setItem(META(slot), JSON.stringify(metaOf(data))); } catch { /* the note is only a convenience: saveInfo reads the save itself */ }
  return { ok: true, bytes: text.length };
}
export function readSave(slot) {
  try { const s = store()?.getItem(KEY(slot)); return s ? JSON.parse(s) : null; } catch (e) { console.warn('[auld-world] save unreadable', e); return null; }
}
export function saveInfo(slot) {
  const ls = store(); if (!ls) return null;
  try {
    if (ls.getItem(KEY(slot)) == null) return null;
    const m = ls.getItem(META(slot)); if (m) return JSON.parse(m);
  } catch { return null; }
  const d = readSave(slot); if (!d) return null;   // (a save made before T89 has no note: read it once and write one)
  const meta = metaOf(d); try { ls.setItem(META(slot), JSON.stringify(meta)); } catch { /* full */ }
  return meta;
}
export function clearSave(slot) { try { store()?.removeItem(KEY(slot)); store()?.removeItem(META(slot)); } catch { /* storage unavailable */ } }
export function lastSlot() { try { const s = store()?.getItem(LAST_SLOT); return MANUAL.includes(s) ? s : 'manual'; } catch { return 'manual'; } }
export function setLastSlot(slot) { if (!MANUAL.includes(slot)) return; try { store()?.setItem(LAST_SLOT, slot); } catch { /* private window */ } }
// The first empty manual slot, else the oldest (for a Save with no slot named).
export function freeSlot() {
  const infos = MANUAL.map((s) => [s, saveInfo(s)]);
  return (infos.find(([, i]) => !i) || infos.sort((a, b) => a[1].saved - b[1].saved)[0])[0];
}
// A save as a file: the save itself, marked as ours; named after the house and the minute.
export function fileText(data) { return JSON.stringify({ kind: FILE_KIND, ...data }); }
export function fileName(data, now = Date.now()) {
  const m = metaOf(data) || {}, day = new Date(now).toISOString().slice(0, 10);
  const house = String(m.house || 'house').replace(/^(House|Clan|Khanate)\s+/, '').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase();
  return `auld-world-${house}-${m.minutes || 0}min-${day}.json`;
}
// Text from a file back to a save: { data } or { why }.
export function parseFile(text) {
  let d; try { d = JSON.parse(text); } catch { return { why: 'That file is not an Auld World save (it is not JSON).' }; }
  const why = checkSave(d); if (why) return { why };
  delete d.kind; return { data: d };
}
export function downloadSave(data) {
  const doc = globalThis.document; if (!doc) return false;
  try {
    const url = URL.createObjectURL(new Blob([fileText(data)], { type: 'application/json' }));
    const a = doc.createElement('a'); a.href = url; a.download = fileName(data); doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch (e) { console.warn('[auld-world] save to file failed', e); return false; }
}
export const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
