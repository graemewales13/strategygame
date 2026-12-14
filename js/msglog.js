// The message history (T88, as AoE IV's and Total War's event log, CK3's notification list). Every message of the house fades from
// the screen in seconds; this keeps the last MSG_KEEP of them for the Log panel. Kept by the UI only: no rule reads it, nothing in the
// simulation changes, so there is nothing to save or reset (a loaded match starts its log afresh). Pure, so the rules tests can read it.

export const MSG_KEEP = 60;
// the panel's filters: each is a set of the game's message kinds
export const MSG_FILTERS = [
  { id: 'all', label: 'All', kinds: null },
  { id: 'alarm', label: 'Alarms', kinds: ['war', 'bad'] },
  { id: 'warn', label: 'Warnings', kinds: ['warn'] },
  { id: 'good', label: 'Good', kinds: ['good'] },
  { id: 'note', label: 'Notes', kinds: ['info'] },
  { id: 'news', label: 'News', kinds: ['news'] },
];
// the kinds that count as unread on the Log button: what the player would be sorry to miss
export const MSG_LOUD = new Set(['war', 'bad', 'warn']);

// Where a message points: the spot the game gave it, else the first village of the valley it names that the house has seen.
// News of other houses is given a spot only where the house sees it now; a named village only once the house has found it (fog-honest).
export function msgSpot(g, team, ev) {
  if (ev.at && (ev.team === team || (g.canSee ? g.canSee(team, ev.at.x, ev.at.y) : true))) return { x: ev.at.x, y: ev.at.y };
  let best = null;
  for (const v of g.villages || []) {
    if (!v.name || !(g.wasSeen ? g.wasSeen(team, v.x, v.y) : true)) continue;
    const i = ev.text.indexOf(v.name);
    if (i < 0 || /\w/.test(ev.text[i + v.name.length] || '') || /\w/.test(ev.text[i - 1] || '')) continue;   // a whole name only
    if (!best || i < best.i) best = { i, x: v.x, y: v.y };
  }
  return best && { x: best.x, y: best.y };
}

// Note one message (an event of the house, or news of the valley) in the log, newest last; at most MSG_KEEP are kept.
export function noteMsg(log, g, team, ev) {
  const kind = ev.team === team ? ev.kind || 'info' : 'news';
  const last = log[log.length - 1];
  if (last && last.text === ev.text && ev.t - last.t < 6) { last.n = (last.n || 1) + 1; last.t = ev.t; return last; }   // (a line repeated at once is counted, not listed twice)
  const m = { id: (last?.id || 0) + 1, t: ev.t, text: ev.text, kind, at: msgSpot(g, team, ev) };
  log.push(m);
  if (log.length > MSG_KEEP) log.splice(0, log.length - MSG_KEEP);
  return m;
}
// the messages a filter shows, newest first
export function msgRows(log, filter = 'all') {
  const f = MSG_FILTERS.find((x) => x.id === filter) || MSG_FILTERS[0];
  return log.filter((m) => !f.kinds || f.kinds.includes(m.kind)).reverse();
}
// how many loud messages came after the one last read
export const unreadMsgs = (log, readId) => log.filter((m) => m.id > readId && MSG_LOUD.has(m.kind)).length;
// game time as m:ss
export const msgClock = (t) => { const s = Math.max(0, Math.floor(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
