// ================= Extras: sounds, confetti, push, messages, badges =================
const VAPID_PUB = 'BAN-tRQXvOyvDsoGWovTncBXXoPsQ82lJmk6FekYL0z2Ivb3PPzQiAzu7RhzTSoiOH75gHx6kaalVtLx_-Y59ro';
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
const isBot = p => p && (p.bot || String(p.id).startsWith('bot-'));

// ---------- sounds & haptics ----------
let actx = null;
const SND = { on: lsGet('fg_sound', '1') === '1' };
function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { } }
document.addEventListener('pointerdown', unlockAudio, { passive: true });
function tone(seq) {
  if (!SND.on || !actx) return;
  try {
    let t = actx.currentTime + 0.01;
    for (const [f, d, type, vol] of seq) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.14, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.85;
    }
  } catch (e) { }
}
const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
const sfx = {
  move: () => { tone([[700, .06, 'triangle', .1]]); buzz(12); },
  other: () => tone([[520, .07, 'triangle', .08]]),
  turn: () => { tone([[523, .1], [659, .1], [784, .18]]); buzz([60, 40, 60]); },
  win: () => { tone([[523, .11], [659, .11], [784, .11], [1047, .4]]); buzz([80, 50, 80, 50, 160]); },
  lose: () => tone([[392, .16], [330, .16], [262, .3]]),
  msg: () => { tone([[880, .06], [1320, .1]]); buzz(20); },
  badge: () => tone([[784, .09], [988, .09], [1175, .09], [1568, .3]]),
};
function toggleSound() { SND.on = !SND.on; lsSet('fg_sound', SND.on ? '1' : '0'); if (SND.on) { unlockAudio(); sfx.move(); } render(); }

// ---------- confetti ----------
function celebrate(big) {
  if (typeof confetti !== 'function') return;
  const colors = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#007aff', '#af52de'];
  confetti({ particleCount: big ? 140 : 70, spread: 80, origin: { y: 0.65 }, colors, disableForReducedMotion: true });
  if (big) setTimeout(() => { confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }); confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }); }, 250);
}
function floatEmoji(e) {
  const el = h('div', { class: 'floaty' }, e); document.body.append(el);
  el.style.left = (20 + rand(60)) + 'vw'; setTimeout(() => el.remove(), 1900);
}

// ---------- push notifications ----------
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); }
function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS && !isStandalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'granted' && lsGet('fg_push', '') === (ME && ME.id)) return 'on';
  if (Notification.permission === 'denied') return 'blocked';
  return 'off';
}
async function enablePush() {
  const st = pushState();
  if (st === 'ios-install') return toast('On iPhone: tap Share → Add to Home Screen, open the app from there, then turn on notifications.');
  if (st === 'unsupported') return toast('This browser can’t do notifications.');
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications are blocked — allow them in Settings.'); return render(); }
    await savePushSub(true);
    toast('🔔 Notifications on!'); render();
  } catch (e) { console.error(e); toast('Couldn’t turn on notifications'); }
}
async function savePushSub(force) {
  if (!ME || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) { if (!force && lsGet('fg_push', '') !== ME.id) return; sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUB) }); }
  await DB.saveSub(sub.toJSON(), ME.id);
  lsSet('fg_push', ME.id);
}
function notifyPlayers(row, ids, title, body, tag) {
  ids = ids.filter(id => id && id !== ME.id && !String(id).startsWith('bot-'));
  if (ids.length) DB.notify({ room: row.code, to: ids, title, body, tag }).catch(() => { });
}

// ---------- reacting to game changes ----------
const seen = new Map(); // code -> {v, done, g}
function winText(row) { const w = row.state.winners; if (!w.length) return 'It’s a draw!'; if (w.length === row.players.length && w.length > 1) return 'It’s a tie!'; return w.map(i => row.players[i].name).join(' & ') + ' won!'; }
function afterCommit(prev, next) { // I just made a change that saved
  const def = G[next.game]; if (!def || !next.state) return;
  if (next.state.winners && !(prev.state && prev.state.winners)) {
    notifyPlayers(next, next.players.map(p => p.id), `${def.emoji} ${def.name}: game over`, winText(next), next.code);
    checkBadgesSoon();
    return;
  }
  const ids = next.players.map((p, i) => (needs(next, i) && !needs(prev, i)) ? p.id : null).filter(Boolean);
  if (ids.length) notifyPlayers(next, ids, `Your turn! ${def.emoji}`, prev.status === 'lobby' ? `${def.name} is starting — ${ME.name} is ready` : `${ME.name} made a move in ${def.name}`, next.code);
}
function onRoomChanged(prev, next, mine) { // any change to the room I’m looking at
  if (!prev || prev.code !== next.code || !next.state) return;
  const me = seatOf(next), done = next.state.winners, wasDone = prev.state && prev.state.winners;
  if (done && !wasDone) {
    if (me >= 0 && done.includes(me) && done.length < next.players.length) { sfx.win(); celebrate(true); }
    else if (me >= 0 && done.length && !done.includes(me)) sfx.lose();
    else { sfx.win(); celebrate(false); }
    if (!mine) checkBadgesSoon();
  } else if (me >= 0 && needs(next, me) && !needs(prev, me)) sfx.turn();
  else if (mine) sfx.move(); else sfx.other();
}

// ---------- quick messages & reactions ----------
const REACTS = ['👍', '😂', '😮', '😢', '❤️', '🎉'];
const PRESETS = ['Good move! 👏', 'Your turn! 😄', 'Love you ❤️', 'On break, back soon ⏳', 'Nice try! 😅', 'Rematch? 🔁', 'Gotta work, play later 👋', 'Miss you! 🤗', 'Hmm, thinking… 🤔', 'You got this! 💪'];
const msgCache = new Map(); // room -> [msgs]
const unread = new Map();
let lastNudge = 0, chatOpen = false;
async function loadMsgs(code) { try { const m = await DB.msgs(code); msgCache.set(code, m); if (cur && cur.code === code) renderChat(); } catch (e) { } }
function sendMsg(text, kind) {
  const row = cur; if (!row || seatOf(row) < 0) return;
  const m = { room: row.code, player_id: ME.id, name: ME.name, emoji: ME.emoji, text: text.slice(0, 120), kind: kind || 'msg' };
  addMsg({ ...m, created_at: new Date().toISOString(), local: true });
  DB.sendMsg(m).catch(() => toast('Message didn’t send'));
  const others = row.players.filter(p => p.id !== ME.id && !isBot(p)).map(p => p.id);
  const def = G[row.game];
  if (kind === 'nudge') notifyPlayers(row, row.players.filter((p, i) => needs(row, i)).map(p => p.id), `👋 ${ME.name} nudged you`, `It’s your turn in ${def.name}!`, row.code);
  else notifyPlayers(row, others, `${ME.emoji} ${ME.name}`, kind === 'react' ? `reacted ${text} in ${def.name}` : text, row.code + '-msg');
  if (kind === 'react') floatEmoji(text);
}
function addMsg(m) {
  const list = msgCache.get(m.room) || [];
  if (!m.local && m.player_id === ME.id) { // replace my optimistic copy
    const k = list.findIndex(x => x.local && x.text === m.text && x.player_id === m.player_id); if (k >= 0) { list[k] = m; msgCache.set(m.room, list); return; }
  }
  list.push(m); if (list.length > 60) list.shift(); msgCache.set(m.room, list);
}
function onIncomingMsg(m) {
  if (!ME || m.player_id === ME.id) { addMsg(m); return; }
  addMsg(m);
  const viewing = cur && cur.code === m.room && route().name === 'room';
  const inRoom = (cur && cur.code === m.room && seatOf(cur) >= 0) || mineCache.has(m.room);
  if (!inRoom) return;
  if (viewing) {
    if (m.kind === 'react') { floatEmoji(m.text); sfx.msg(); }
    else { showBubble(m); sfx.msg(); if (!chatOpen) unread.set(m.room, (unread.get(m.room) || 0) + 1); }
    renderChat();
  } else if (m.kind !== 'react') { unread.set(m.room, (unread.get(m.room) || 0) + 1); if (route().name === 'home') render(); }
}
function showBubble(m) {
  document.querySelectorAll('.bubble').forEach(b => b.remove());
  const b = h('div', { class: 'bubble' }, h('span', { class: 'be' }, m.emoji || '💬'), h('div', null, h('b', null, m.name), h('div', null, m.kind === 'nudge' ? '👋 nudged you — your turn!' : m.text)));
  document.body.append(b); setTimeout(() => b.classList.add('out'), 3800); setTimeout(() => b.remove(), 4300);
}
function chatBar(row) {
  const me = seatOf(row); if (me < 0) return null;
  if (row.status !== 'lobby' && !row.players.some((p, i) => i !== me && !isBot(p))) return null;
  const waiting = row.status === 'playing' && !row.state.winners && row.players.some((p, i) => i !== me && !isBot(p) && needs(row, i));
  const n = unread.get(row.code) || 0;
  return h('div', { class: 'chatbar' },
    h('div', { class: 'reacts' }, REACTS.map(e => h('button', { onclick: () => sendMsg(e, 'react') }, e))),
    h('div', { class: 'row', style: { gap: '6px', flexWrap: 'nowrap' } },
      waiting ? h('button', { class: 'pillbtn', onclick: () => { if (Date.now() - lastNudge < 60000) return toast('Nudge sent — give them a minute 🙂'); lastNudge = Date.now(); sendMsg('👋 Nudge!', 'nudge'); toast('👋 Nudge sent!'); } }, '👋 Nudge') : null,
      h('button', { class: 'pillbtn', onclick: () => { chatOpen = true; unread.set(row.code, 0); openChat(); } }, '💬', n ? h('span', { class: 'dotn' }, n) : null)));
}
function renderChat() {
  const bar = $('.r-chat'); if (bar && cur) bar.replaceChildren(chatBar(cur) || '');
  const sheet = $('.sheet .msgs'); if (sheet && cur) fillMsgs(sheet, cur.code);
}
function fillMsgs(el, code) {
  const list = (msgCache.get(code) || []).filter(m => m.kind !== 'react').slice(-30);
  el.replaceChildren(...(list.length ? list.map(m => h('div', { class: 'm' + (m.player_id === ME.id ? ' mine' : '') }, m.player_id === ME.id ? null : h('small', null, m.emoji, ' ', m.name), h('div', null, m.kind === 'nudge' ? '👋 Nudge!' : m.text))) : [h('p', { class: 'muted center' }, 'No messages yet — say hi! 👋')]));
  el.scrollTop = el.scrollHeight;
}
function openChat() {
  document.querySelectorAll('.modal').forEach(m => m.remove());
  const msgs = h('div', { class: 'msgs' });
  const inp = h('input', { class: 'tin', placeholder: 'Message…', maxlength: 120, enterkeyhint: 'send' });
  const send = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; sendMsg(t, 'msg'); fillMsgs(msgs, cur.code); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  const close = () => { chatOpen = false; modal.remove(); renderChat(); };
  const modal = h('div', { class: 'modal sheetwrap', onclick: e => { if (e.target === modal) close(); } }, h('div', { class: 'sheet' },
    h('div', { class: 'grabber' }), h('div', { class: 'sheethead' }, h('b', null, 'Messages'), h('button', { class: 'navbtn', onclick: close }, 'Done')),
    msgs,
    h('div', { class: 'presets' }, PRESETS.map(p => h('button', { onclick: () => { sendMsg(p, 'msg'); fillMsgs(msgs, cur.code); } }, p))),
    h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '8px' } }, inp, h('button', { class: 'btn', style: { padding: '10px 16px' }, onclick: send }, 'Send'))));
  document.body.append(modal); fillMsgs(msgs, cur.code);
}

// ---------- badges & streaks ----------
const BADGES = [
  { id: 'first', e: '🥇', n: 'First Win', d: 'Win your first game', t: x => x.wins >= 1 },
  { id: 'w10', e: '🏅', n: '10 Wins', d: 'Win 10 games', t: x => x.wins >= 10 },
  { id: 'w25', e: '🏆', n: '25 Wins', d: 'Win 25 games', t: x => x.wins >= 25 },
  { id: 'w50', e: '👑', n: 'Champion', d: 'Win 50 games', t: x => x.wins >= 50 },
  { id: 'hot', e: '🔥', n: 'Hot Streak', d: 'Win 3 games in a row', t: x => x.bestRun >= 3 },
  { id: 'spec', e: '🎯', n: 'Specialist', d: 'Win 5 times at one game', t: x => x.topGame >= 5 },
  { id: 'exp', e: '🧭', n: 'Explorer', d: 'Play 5 different games', t: x => x.kinds >= 5 },
  { id: 'all', e: '🌈', n: 'Game Master', d: 'Play 15 different games', t: x => x.kinds >= 15 },
  { id: 'd3', e: '📅', n: '3-Day Streak', d: 'Play 3 days in a row', t: x => x.bestDays >= 3 },
  { id: 'd7', e: '🗓️', n: 'Week Warrior', d: 'Play 7 days in a row', t: x => x.bestDays >= 7 },
  { id: 'robo', e: '🤖', n: 'Robot Beater', d: 'Beat Robo', t: x => x.beatEasy },
  { id: 'pro', e: '🦾', n: 'Pro Beater', d: 'Beat Robo Pro', t: x => x.beatSmart },
  { id: 'fam', e: '🏠', n: 'Family Time', d: 'Play 20 games with family', t: x => x.famGames >= 20 },
];
const dayKey = d => { const x = new Date(d); return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); };
function statsFor(res, id) {
  const mine = res.filter(r => r.players.some(p => p.id === id)).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const won = r => r.winners.includes(id) && r.winners.length < r.players.length;
  let run = 0, bestRun = 0; const perGame = {}, kinds = new Set(), days = new Set();
  let beatEasy = false, beatSmart = false, famGames = 0;
  for (const r of mine) {
    kinds.add(r.game); days.add(dayKey(r.created_at));
    if (won(r)) { run++; bestRun = Math.max(bestRun, run); perGame[r.game] = (perGame[r.game] || 0) + 1; if (r.players.some(p => String(p.id).startsWith('bot-easy'))) beatEasy = true; if (r.players.some(p => String(p.id).startsWith('bot-smart'))) beatSmart = true; } else run = 0;
    if (r.players.filter(p => !isBot(p)).length >= 2) famGames++;
  }
  // day streaks
  const ds = [...days].map(k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }).sort((a, b) => a - b);
  let bestDays = 0, curRun = 0, prev = null;
  for (const t of ds) { curRun = prev != null && Math.round((t - prev) / 864e5) === 1 ? curRun + 1 : 1; bestDays = Math.max(bestDays, curRun); prev = t; }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const lastDay = ds.length ? ds[ds.length - 1] : null;
  const streak = lastDay != null && (today.getTime() - lastDay) / 864e5 <= 1 ? curRun : 0;
  const x = { wins: mine.filter(won).length, played: mine.length, bestRun, topGame: Math.max(0, ...Object.values(perGame)), kinds: kinds.size, bestDays, streak, beatEasy, beatSmart, famGames };
  x.badges = BADGES.filter(b => b.t(x)).map(b => b.id);
  return x;
}
let badgeTimer = null;
function checkBadgesSoon() { clearTimeout(badgeTimer); badgeTimer = setTimeout(checkBadges, 1800); }
let myStats = null;
async function checkBadges() {
  if (!ME) return;
  try {
    const res = await DB.results(); myStats = statsFor(res, ME.id);
    const key = 'fg_badges_' + ME.id, had = lsGet(key, null);
    const known = had ? had.split(',') : null;
    lsSet(key, myStats.badges.join(','));
    if (known) { const fresh = myStats.badges.filter(b => !known.includes(b)); fresh.forEach((id, k) => setTimeout(() => { const b = BADGES.find(x => x.id === id); sfx.badge(); celebrate(false); toast(`${b.e} New badge: ${b.n}!`); }, 900 + k * 2800)); }
    if (route().name === 'home') render();
  } catch (e) { }
}

// ---------- scoreboard (week / all time / badges) ----------
let scoreTab = 'week';
function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return d; }
function renderScores(app, res) {
  app.append(topbar('Scoreboard', backBtn()));
  if (!res) { app.append(h('p', { class: 'muted center' }, 'Loading…')); return; }
  app.append(h('div', { class: 'seg' }, [['week', 'This Week'], ['all', 'All Time'], ['badges', 'Badges']].map(([k, l]) => h('button', { class: scoreTab === k ? 'on' : '', onclick: () => { scoreTab = k; app.innerHTML = ''; renderScores(app, res); } }, l))));
  const humans = new Map();
  for (const r of res) for (const p of r.players) if (!isBot(p) && !humans.has(p.id)) humans.set(p.id, p);
  if (!humans.size) { app.append(h('div', { class: 'panel center' }, 'No finished games yet — go play one! 🎲')); return; }
  if (scoreTab === 'badges') {
    const ids = [ME.id, ...[...humans.keys()].filter(i => i !== ME.id)];
    for (const id of ids) {
      const p = humans.get(id) || ME, st = statsFor(res, id);
      app.append(h('div', { class: 'sect' }, h('span', null, p.emoji, ' ', p.name), h('small', null, st.badges.length, ' / ', BADGES.length, st.streak >= 2 ? ` · 🔥 ${st.streak}-day streak` : '')));
      app.append(h('div', { class: 'badges' }, BADGES.map(b => { const got = st.badges.includes(b.id); if (!got && id !== ME.id) return null; return h('div', { class: 'bdg' + (got ? '' : ' locked') }, h('div', { class: 'be' }, b.e), h('b', null, b.n), h('small', null, b.d)); })));
    }
    return;
  }
  const since = scoreTab === 'week' ? weekStart() : new Date(0);
  const rs = res.filter(r => new Date(r.created_at) >= since);
  const rows = [...humans.values()].map(p => { const mine = rs.filter(r => r.players.some(q => q.id === p.id)); return { p, w: mine.filter(r => r.winners.includes(p.id) && r.winners.length < r.players.length).length, g: mine.length }; }).filter(x => x.g || scoreTab === 'all').sort((a, b) => b.w - a.w || b.g - a.g);
  if (!rows.length) { app.append(h('div', { class: 'panel center' }, 'No games yet this week — start one! 🎲')); return; }
  app.append(h('div', { class: 'mine' }, rows.map((x, i) => h('div', { class: 'mrow' }, h('span', { class: 'rank' }, ['🥇', '🥈', '🥉'][i] || (i + 1)), h('span', { class: 'e', style: { background: 'var(--fill)' } }, x.p.emoji), h('div', { class: 't' }, h('div', null, h('b', null, x.p.name)), h('div', { class: 'sub' }, `${x.g} game${x.g === 1 ? '' : 's'} played`)), h('b', { style: { fontSize: '22px' } }, x.w), h('small', { class: 'muted' }, ' wins')))));
  if (scoreTab === 'week') app.append(h('p', { class: 'muted center', style: { fontSize: '13px' } }, 'Resets every Monday'));
  const per = new Map();
  for (const r of rs) for (const w of r.winners) { if (r.winners.length >= r.players.length || String(w).startsWith('bot-')) continue; const k = r.game + '|' + w; per.set(k, (per.get(k) || 0) + 1); }
  const people = rows.map(x => x.p);
  const lines = ORDER.filter(id => people.some(p => per.get(id + '|' + p.id)));
  if (lines.length) {
    app.append(h('div', { class: 'sect' }, 'Wins by game'));
    app.append(h('div', { class: 'panel', style: { padding: '6px 14px' } }, h('table', { class: 'sc' }, h('tr', null, h('th', null, 'Game'), people.map(p => h('th', null, p.emoji))), lines.map(id => h('tr', null, h('td', null, G[id].emoji, ' ', G[id].name), people.map(p => h('td', null, per.get(id + '|' + p.id) || '·')))))));
  }
}
