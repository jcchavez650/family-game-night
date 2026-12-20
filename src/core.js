// ================= Family Game Night — core =================
const SUPA_URL = 'https://jwjckgwfhpslrhxfrubw.supabase.co';
const SUPA_KEY = 'sb_publishable_q5r0XVTDTDj46IZsWKUAeQ_wljutxBf';
const SEAT = ['#ff3b30', '#007aff', '#ff9500', '#34c759'];
const AVATARS = ['🦁','🐯','🐼','🦊','🐸','🐵','🦄','🐲','🐙','🦖','🐧','🐨','🚀','⚽','🏀','🎮','🌟','🍕','🤖','👾','🦈','🐝','🦉','🐶'];
const G = {}; const ORDER = [];
function reg(def) { G[def.id] = def; ORDER.push(def.id); }

// ---------- tiny DOM helper ----------
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (v[sk] == null) continue; if (sk.startsWith('--')) e.style.setProperty(sk, v[sk]); else e.style[sk] = v[sk]; } }
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) { if (c == null || c === false) continue; e.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return e;
}
const $ = s => document.querySelector(s);
const rand = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = n => [...Array(n).keys()];
const clone = o => JSON.parse(JSON.stringify(o));
function grid(R, C, fn, cls) { const g = h('div', { class: 'grid ' + (cls || ''), style: { gridTemplateColumns: `repeat(${C},1fr)` } }); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) g.append(fn(r, c)); return g; }
function dot(color, inner) { return h('div', { class: 'piece', style: { backgroundColor: color } }, inner); }
function topScorers(sc) { const m = Math.max(...sc); return sc.map((v, i) => v === m ? i : -1).filter(i => i >= 0); }
let toastT;
function toast(msg) { let t = $('.toast'); if (!t) { t = h('div', { class: 'toast' }); document.body.append(t); } t.textContent = msg; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', 2600); }

// ---------- identity ----------
let ME = null;
try { ME = JSON.parse(localStorage.getItem('fg_me') || 'null'); } catch (e) { }
function saveMe() { try { localStorage.setItem('fg_me', JSON.stringify(ME)); } catch (e) { } }
function uid() { return (crypto.randomUUID ? crypto.randomUUID() : 'u' + Date.now() + Math.random().toString(36).slice(2)); }

// ---------- data layer (Supabase, or in-memory mock for testing) ----------
const DB = (() => {
  if (window.FG_MOCK) {
    const rooms = new Map(), results = [], subs = [], msgs = [], msubs = [], players = new Map();
    const emit = row => setTimeout(() => subs.forEach(f => f(clone(row))), 5);
    return {
      mock: true, rooms,
      get: async code => rooms.has(code) ? clone(rooms.get(code)) : null,
      insert: async row => { if (rooms.has(row.code)) return false; const r = { ...clone(row), version: 0, updated_at: new Date().toISOString() }; rooms.set(row.code, r); emit(r); return true; },
      update: async (code, ver, patch) => { const r = rooms.get(code); if (!r || r.version !== ver) return null; Object.assign(r, clone(patch), { updated_at: new Date().toISOString() }); emit(r); return clone(r); },
      mine: async id => [...rooms.values()].filter(r => r.players.some(p => p.id === id)).map(clone).reverse(),
      results: async () => clone(results),
      addResult: async r => { results.unshift({ ...r, created_at: new Date().toISOString() }); },
      subscribe: f => subs.push(f),
      deleteRoom: async (code, pid) => { const r = rooms.get(code); if (!r || !r.players.some(p => p.id === pid)) return false; rooms.delete(code); setTimeout(() => subs.forEach(f => f({ code, _deleted: true })), 5); return true; },
      playerCode: async me => { for (const [c, p] of players) if (p.id === me.id) { players.set(c, { id: me.id, name: me.name, emoji: me.emoji }); return c; } const c = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rand(32)]).join(''); players.set(c, { id: me.id, name: me.name, emoji: me.emoji }); return c; },
      playerByCode: async code => clone(players.get(String(code).trim().toUpperCase().replace(/ /g, '')) || null),
      saveSub: async () => { }, notify: async b => { (window.FG_NOTIFS = window.FG_NOTIFS || []).push(b); },
      msgs: async room => clone(msgs.filter(m => m.room === room)),
      sendMsg: async m => { const r = { ...clone(m), id: msgs.length + 1, created_at: new Date().toISOString() }; msgs.push(r); setTimeout(() => msubs.forEach(f => f(clone(r))), 5); },
      subscribeMsgs: f => msubs.push(f),
    };
  }
  const sb = supabase.createClient(SUPA_URL, SUPA_KEY);
  return {
    get: async code => { const { data, error } = await sb.from('fg_rooms').select('*').eq('code', code).maybeSingle(); if (error) throw error; return data; },
    insert: async row => { const { error } = await sb.from('fg_rooms').insert(row); if (error) { if (error.code === '23505') return false; throw error; } return true; },
    update: async (code, ver, patch) => { const { data, error } = await sb.from('fg_rooms').update({ ...patch, updated_at: new Date().toISOString() }).eq('code', code).eq('version', ver).select(); if (error) throw error; return data && data.length ? data[0] : null; },
    mine: async id => { const { data, error } = await sb.from('fg_rooms').select('*').filter('players', 'cs', JSON.stringify([{ id }])).order('updated_at', { ascending: false }).limit(30); if (error) throw error; return data || []; },
    results: async () => { const { data, error } = await sb.from('fg_results').select('*').order('created_at', { ascending: false }).limit(1000); if (error) throw error; return data || []; },
    addResult: async r => { await sb.from('fg_results').insert(r); },
    saveSub: async (sub, pid) => { const { error } = await sb.rpc('fg_save_sub', { p_endpoint: sub.endpoint, p_player: pid, p_sub: sub }); if (error) throw error; },
    notify: async body => { await sb.functions.invoke('fg-notify', { body }); },
    msgs: async room => { const { data, error } = await sb.from('fg_messages').select('*').eq('room', room).order('created_at', { ascending: false }).limit(40); if (error) throw error; return (data || []).reverse(); },
    sendMsg: async m => { const { error } = await sb.from('fg_messages').insert(m); if (error) throw error; },
    subscribeMsgs: f => { sb.channel('fg_msgs_all').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fg_messages' }, p => { if (p.new) f(p.new); }).subscribe(); },
    subscribe: f => { sb.channel('fg_rooms_all').on('postgres_changes', { event: '*', schema: 'public', table: 'fg_rooms' }, p => { if (p.eventType === 'DELETE') { if (p.old && p.old.code) f({ code: p.old.code, _deleted: true }); } else if (p.new && p.new.code) f(p.new); }).subscribe(); },
    deleteRoom: async (code, pid) => { const { data, error } = await sb.rpc('fg_delete_room', { p_code: code, p_player: pid }); if (error) throw error; return !!data; },
    playerCode: async me => { const { data, error } = await sb.rpc('fg_player_code', { p_id: me.id, p_name: me.name, p_emoji: me.emoji }); if (error) throw error; return data; },
    playerByCode: async code => { const { data, error } = await sb.rpc('fg_player_by_code', { p_code: code }); if (error) throw error; return data; },
  };
})();

// ---------- room logic ----------
let cur = null;           // current room row
const uiMap = new Map();  // per-room local UI state
const mineCache = new Map();
function seatOf(row) { return ME ? row.players.findIndex(p => p.id === ME.id) : -1; }
function needs(row, i) {
  if (!row || row.status !== 'playing' || !row.state || i < 0) return false;
  const def = G[row.game], s = row.state;
  if (s.winners) return false;
  return def.needs ? def.needs(s, i) : s.turn === i;
}
function playerNames(row, idxs) { return idxs.map(i => row.players[i] ? row.players[i].emoji + ' ' + row.players[i].name : '?'); }

async function mutate(code, fn) {
  for (let tries = 0; tries < 8; tries++) {
    let row = (cur && cur.code === code) ? cur : await DB.get(code);
    if (!row) { toast('Game not found'); return false; }
    const nx = clone(row);
    const wasDone = !!(row.state && row.state.winners);
    if (fn(nx) === false) return false;
    nx.version = row.version + 1;
    if (nx.state && nx.state.winners && nx.status === 'playing') nx.status = 'done';
    if (cur && cur.code === code) { cur = nx; render(); }
    let res;
    try { res = await DB.update(code, row.version, { players: nx.players, status: nx.status, state: nx.state, version: nx.version }); }
    catch (e) { console.error(e); toast('Connection hiccup — try that again'); cur = await DB.get(code).catch(() => cur); render(); return false; }
    if (res) {
      if (cur && cur.code === code && res.version >= cur.version) { cur = res; }
      try { afterCommit(row, res); if (cur && cur.code === code) onRoomChanged(row, res, true); } catch (e) { console.error(e); }
      if (!wasDone && nx.state && nx.state.winners) DB.addResult({ room: code, game: nx.game, players: nx.players, winners: nx.state.winners.map(i => nx.players[i] && nx.players[i].id).filter(Boolean) }).catch(() => { });
      return true;
    }
    // someone else moved first — reload and retry on the fresh state
    const fresh = await DB.get(code);
    if (!fresh) return false;
    if (cur && cur.code === code) { cur = fresh; render(); }
  }
  toast('Busy — try again'); return false;
}
function act(fn) { const code = cur.code; return mutate(code, row => { if (!row.state) return false; return fn(row.state, row); }); }

async function createRoom(gameId) {
  const def = G[gameId];
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let i = 0; i < 10; i++) {
    const code = range(4).map(() => L[rand(L.length)]).join('');
    const ok = await DB.insert({ code, game: gameId, status: 'lobby', players: [{ id: ME.id, name: ME.name, emoji: ME.emoji }], state: null, version: 0 }).catch(e => { console.error(e); toast('Could not reach the server'); return null; });
    if (ok === null) return;
    if (ok) { location.hash = '#/r/' + code; return; }
  }
}
function startGame(row) { const def = G[row.game]; row.status = 'playing'; row.state = def.init(row.players.length, null, row.players); }
async function joinRoom(code) {
  return mutate(code, row => {
    if (row.players.some(p => p.id === ME.id)) return false;
    const def = G[row.game];
    if (row.status !== 'lobby' || row.players.length >= def.max) { toast('That game is full or already started'); return false; }
    row.players.push({ id: ME.id, name: ME.name, emoji: ME.emoji });
    if (row.players.length >= def.max) startGame(row);
  });
}

// ---------- notifications ----------
const lastNeeds = new Map();
function checkAlert(row) {
  const i = seatOf(row); if (i < 0) return;
  const n = needs(row, i), was = lastNeeds.get(row.code);
  lastNeeds.set(row.code, n);
  if (n && was === false) {
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try { navigator.serviceWorker && navigator.serviceWorker.ready.then(r => r.showNotification('Your turn! ' + G[row.game].emoji, { body: G[row.game].name + ' — tap to play', tag: row.code, data: { code: row.code } })).catch(() => new Notification('Your turn! ' + G[row.game].emoji, { body: G[row.game].name })); } catch (e) { }
    }
  }
  updateTitle();
}
function updateTitle() {
  let k = 0; for (const r of mineCache.values()) if (needs(r, seatOf(r))) k++;
  if (cur && needs(cur, seatOf(cur)) && !mineCache.has(cur.code)) k++;
  document.title = (k ? `(${k}) ` : '') + 'Family Game Night';
}

DB.subscribe(row => {
  if (row._deleted) { onRoomDeleted(row.code); return; }
  if (ME && row.players && row.players.some(p => p.id === ME.id)) { mineCache.set(row.code, row); checkAlert(row); }
  if (cur && row.code === cur.code && row.version >= cur.version) { const prev = cur; cur = row; if (route().name === 'room') { render(); if (row.version > prev.version) onRoomChanged(prev, row, false); } }
  else if (route().name === 'home' && mineCache.has(row.code)) render();
});

DB.subscribeMsgs(m => { try { onIncomingMsg(m); } catch (e) { console.error(e); } });

// ---------- routing ----------
function route() {
  const m = location.hash.match(/^#\/r\/([A-Za-z]{4})/);
  if (m) return { name: 'room', code: m[1].toUpperCase() };
  if (location.hash.startsWith('#/scores')) return { name: 'scores' };
  return { name: 'home' };
}
window.addEventListener('hashchange', () => { onRoute(); });
async function onRoute() {
  const r = route();
  if (!ME) { render(); return; }
  if (r.name === 'room') {
    if (!cur || cur.code !== r.code) { cur = null; render(); try { cur = await DB.get(r.code); } catch (e) { toast('Could not load game'); } if (!cur) cur = { code: r.code, missing: true }; }
    render();
    if (cur && !cur.missing) loadMsgs(cur.code);
    if (cur && !cur.missing) { lastNeeds.set(cur.code, needs(cur, seatOf(cur))); if (seatOf(cur) < 0 && cur.status === 'lobby') { /* show join button */ } }
  } else { cur = null; render(); if (r.name === 'home') loadMine(); if (r.name === 'scores') loadScores(); }
  window.scrollTo(0, 0);
}
async function loadMine() {
  try { const rows = await DB.mine(ME.id); mineCache.clear(); rows.forEach(r => { mineCache.set(r.code, r); lastNeeds.set(r.code, needs(r, seatOf(r))); }); updateTitle(); if (route().name === 'home') render(); } catch (e) { console.error(e); }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !ME) return;
  if (cur && !cur.missing) { const f = await DB.get(cur.code).catch(() => null); if (f && f.version >= cur.version) { cur = f; render(); } }
  if (route().name === 'home') loadMine();
});
setInterval(async () => { // safety net if realtime drops
  if (document.hidden || !cur || cur.missing) return;
  const f = await DB.get(cur.code).catch(() => null);
  if (f && cur && f.code === cur.code && f.version > cur.version) { cur = f; render(); checkAlert(f); }
}, 8000);

// ---------- views ----------
function render() {
  const app = $('#app');
  if (!ME) return renderProfile(app, true);
  const r = route();
  if (r.name === 'room') return renderRoom(app);
  app.dataset.view = r.name;
  app.innerHTML = '';
  if (r.name === 'scores') return renderScores(app);
  renderHome(app);
}

function topbar(title, left, right) { return h('div', { class: 'top' }, left || h('span'), h('h1', null, title), right || h('span')); }
function meChip() { return h('button', { class: 'chip', onclick: () => renderProfile($('#app'), false) }, ME.emoji, ' ', ME.name); }

const HUES = [['#ff6961', '#ff3b30'], ['#bf8bff', '#af52de'], ['#64d2ff', '#007aff'], ['#ffd60a', '#ff9f0a'], ['#ff8fab', '#ff2d55'], ['#66e08a', '#34c759'], ['#7d7aff', '#5856d6'], ['#ffb340', '#ff9500'], ['#70d7ff', '#30b0c7'], ['#a2845e', '#8e6e4c']];
const hueOf = id => { const k = ORDER.indexOf(id) % HUES.length, [a, b] = HUES[k < 0 ? 0 : k]; return { '--hue': `linear-gradient(135deg,${a},${b})`, '--hue2': a }; };
function renderHome(app) {
  const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  app.append(h('div', { class: 'hero' }, bixSVG('cheer', 74), h('div', { class: 'hi' }, h('small', null, greet + ', ' + ME.name), h('h1', null, 'Game Night')), h('button', { class: 'avatar', onclick: () => renderProfile($('#app'), false) }, ME.emoji)));
  const inp = h('input', { class: 'codein', maxlength: 4, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off' });
  const go = () => { const c = inp.value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.hash = '#/r/' + c; else toast('Enter the 4-letter code'); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const ps = pushState();
  app.append(h('div', { class: 'joincard' }, h('div', { class: 'lbl' }, h('b', null, 'Join a game'), h('small', null, 'Type the code you were sent')), inp, h('button', { class: 'btn', style: { padding: '10px 16px', fontSize: '16px' }, onclick: go }, 'Join')));
  if (ps !== 'on' && ps !== 'unsupported') app.append(h('button', { class: 'notifcard', onclick: enablePush }, h('span', { class: 'ni' }, '🔔'), h('div', { style: { flex: 1, textAlign: 'left' } }, h('b', null, ps === 'blocked' ? 'Notifications are blocked' : 'Turn on notifications'), h('small', null, ps === 'ios-install' ? 'First: Share → Add to Home Screen, then open from there' : ps === 'blocked' ? 'Allow them for this site in your phone’s Settings' : 'Get a buzz when it’s your turn or someone messages')), h('span', { class: 'chev' }, '›')));
  if (myStats && (myStats.streak >= 2 || myStats.badges.length)) app.append(h('button', { class: 'streak', onclick: () => { scoreTab = 'badges'; location.hash = '#/scores'; } }, myStats.streak >= 2 ? h('span', null, '🔥 ', h('b', null, myStats.streak), '-day streak') : null, h('span', null, '🏅 ', h('b', null, myStats.badges.length), ' badge', myStats.badges.length === 1 ? '' : 's'), h('span', null, '🏆 ', h('b', null, myStats.wins), ' wins'), h('span', { class: 'chev' }, '›')));
  const rows = [...mineCache.values()].filter(r => G[r.game] && (r.status !== 'done' || Date.now() - new Date(r.updated_at) < 36e5 * 24)).sort((a, b) => (needs(b, seatOf(b)) - needs(a, seatOf(a))) || (new Date(b.updated_at) - new Date(a.updated_at)));
  if (rows.length) {
    const nTurn = rows.filter(r => needs(r, seatOf(r))).length;
    app.append(h('div', { class: 'sect' }, 'Your games', h('small', null, nTurn ? `${nTurn} need you` : '')));
    app.append(h('div', { class: 'mine' }, rows.slice(0, 12).map(r => {
      const def = G[r.game], i = seatOf(r), myT = needs(r, i);
      const others = r.players.filter(p => p.id !== ME.id).map(p => p.emoji + ' ' + p.name).join(', ') || 'Waiting for players';
      let badge;
      if (r.status === 'lobby') badge = h('span', { class: 'badge wait' }, 'Lobby');
      else if (r.status === 'done') badge = h('span', { class: 'badge done' }, r.state.winners.includes(i) ? 'Won 🏆' : 'Done');
      else badge = myT ? h('span', { class: 'badge go' }, 'Your turn') : h('span', { class: 'badge wait' }, 'Waiting');
      return h('button', { class: 'mrow' + (myT ? ' go' : ''), onclick: () => location.hash = '#/r/' + r.code }, h('span', { class: 'e', style: hueOf(r.game) }, def.emoji), h('div', { class: 't' }, h('div', null, h('b', null, def.name)), h('div', { class: 'sub' }, others, ' · ', r.code)), unread.get(r.code) ? h('span', { class: 'dotn' }, '💬') : null, badge, h('span', { class: 'chev' }, '›'));
    })));
  }
  app.append(h('div', { class: 'sect' }, 'All Games', h('small', null, ORDER.length)));
  app.append(h('div', { class: 'gamegrid' }, ORDER.map(id => { const d = G[id]; return h('button', { class: 'gcard', style: hueOf(id), onclick: () => createRoom(id) }, h('span', { class: 'e' }, d.emoji), h('b', null, d.name), h('small', null, d.blurb), h('span', { class: 'pp' }, d.min === d.max ? `${d.min} players` : `${d.min}–${d.max} players`)); })));
  const extras = h('div', { class: 'row c', style: { marginTop: '22px' } }, h('button', { class: 'btn sec sm', onclick: () => location.hash = '#/scores' }, '🏆 Scoreboard'), h('button', { class: 'btn sec sm', onclick: toggleSound }, SND.on ? '🔊 Sound on' : '🔇 Sound off'));
  app.append(extras);
  if (!isStandalone) app.append(h('p', { class: 'muted center' }, 'Tip: Share → “Add to Home Screen” to use it like an app.'));
}

function renderProfile(app, first) {
  let emoji = (ME && ME.emoji) || AVATARS[rand(AVATARS.length)];
  const name = h('input', { class: 'tin', maxlength: 14, placeholder: 'Your name', value: ME ? ME.name : '' });
  const pick = h('div', { class: 'emojis' });
  const draw = () => { pick.innerHTML = ''; AVATARS.forEach(a => pick.append(h('button', { class: a === emoji ? 'on' : '', onclick: () => { emoji = a; draw(); } }, a))); };
  draw();
  const save = () => {
    const n = name.value.trim(); if (!n) return toast('Type your name');
    const hadCode = ME && localStorage.getItem('fg_code_' + ME.id);
    ME = { id: ME ? ME.id : uid(), name: n, emoji }; saveMe(); modal.remove(); onRoute();
    if (hadCode) DB.playerCode(ME).catch(e => console.error(e)); // keep name/avatar in sync on other phones
  };
  // --- Same player on another phone ---
  const codeBox = h('div', { class: 'pcode' });
  const showMyCode = async () => {
    codeBox.replaceChildren(h('p', { class: 'muted center' }, 'Getting your code…'));
    try {
      const code = await DB.playerCode(ME);
      try { localStorage.setItem('fg_code_' + ME.id, code); } catch (e) { }
      codeBox.replaceChildren(
        h('div', { class: 'muted center' }, 'Your player code'),
        h('div', { class: 'bigcode' }, code.slice(0, 3) + ' ' + code.slice(3)),
        h('p', { class: 'muted center', style: { fontSize: '14px' } }, 'On the other phone, open Game Night, tap “I already have a player code”, and type this in. Keep it in the family — anyone with it can play as you.'));
    } catch (e) { console.error(e); codeBox.replaceChildren(h('p', { class: 'center' }, 'Could not reach the server. Try again.')); }
  };
  const useCode = () => {
    const inp = h('input', { class: 'tin', maxlength: 8, placeholder: 'ABC 123', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', style: { textAlign: 'center', fontSize: '24px', letterSpacing: '.15em', textTransform: 'uppercase' } });
    const go = async () => {
      const code = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) return toast('Player codes have 6 letters and numbers');
      let p = null;
      try { p = await DB.playerByCode(code); } catch (e) { console.error(e); return toast('Could not reach the server'); }
      if (!p || !p.id) return toast('No player with that code — check it and try again');
      if (ME && ME.id !== p.id && !confirm(`Switch this phone to ${p.emoji} ${p.name}? ${ME.emoji} ${ME.name} stays on any other phone that uses their code.`)) return;
      ME = { id: p.id, name: p.name, emoji: p.emoji }; saveMe();
      try { localStorage.setItem('fg_code_' + ME.id, code); } catch (e) { }
      modal.remove(); mineCache.clear(); onRoute();
      toast(`Welcome back, ${ME.name}! ${ME.emoji}`);
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    codeBox.replaceChildren(h('div', { class: 'muted center' }, 'Type the player code from your other phone'), inp, h('div', { class: 'row c mt' }, h('button', { class: 'btn', onclick: go }, 'Use this code')));
    setTimeout(() => inp.focus(), 50);
  };
  const other = first
    ? h('div', { class: 'center mt' }, h('button', { class: 'linkbtn', onclick: useCode }, '📱 I already have a player code'))
    : h('div', { class: 'mt' }, h('div', { class: 'muted', style: { fontSize: '13px', textTransform: 'uppercase', letterSpacing: '.04em', marginBottom: '6px' } }, 'Play on another phone'),
        h('div', { class: 'row c' }, h('button', { class: 'btn sec sm', onclick: showMyCode }, '🔑 Show my player code'), h('button', { class: 'btn sec sm', onclick: useCode }, '📱 Enter a code')));
  const modal = h('div', { class: 'modal' }, h('div', { class: 'panel' }, h('h2', null, first ? '👋 Who’s playing?' : 'Your profile'), h('p', { class: 'muted' }, first ? 'Pick a name and a buddy.' : 'Change your name or buddy.'), name, pick, h('div', { class: 'row' }, h('button', { class: 'btn', style: { flex: 1 }, onclick: save }, first ? "Let's play!" : 'Save'), first ? null : h('button', { class: 'btn sec', onclick: () => modal.remove() }, 'Cancel')), other, codeBox));
  document.querySelectorAll('.modal').forEach(m => m.remove());
  document.body.append(modal);
  if (first) setTimeout(() => name.focus(), 50);
}

function renderRoom(app) {
  const row = cur;
  if (!row) { app.innerHTML = ''; app.append(topbar('Loading…', backBtn())); return; }
  if (row.missing) { app.innerHTML = ''; app.append(topbar('Not found', backBtn()), h('div', { class: 'panel center' }, h('p', null, row.deleted ? 'This game was deleted.' : `No game with code ${row.code}.`), h('button', { class: 'btn', onclick: () => location.hash = '#/' }, 'Back home'))); return; }
  const def = G[row.game];
  let shell = app.querySelector('.room');
  if (!shell || shell.dataset.code !== row.code) {
    app.innerHTML = ''; app.dataset.view = 'room';
    shell = h('div', { class: 'room', 'data-code': row.code },
      h('div', { class: 'r-top' }), h('div', { class: 'r-players' }), h('div', { class: 'r-status' }), h('div', { class: 'r-el' }), h('div', { class: 'r-fixed' }), h('div', { class: 'r-el2' }), h('div', { class: 'r-foot' }), h('div', { class: 'r-chat' }));
    app.append(shell);
  }
  const Q = s => shell.querySelector(s);
  const me = seatOf(row);
  Q('.r-top').replaceChildren(topbar(def.emoji + ' ' + def.name, backBtn(), h('button', { class: 'navbtn', onclick: () => share(row) }, row.code, ' ', h('span', { style: { fontSize: '19px' } }, '⇪'))));
  const el = Q('.r-el'), el2 = Q('.r-el2'), fixed = Q('.r-fixed'), foot = Q('.r-foot'), status = Q('.r-status');
  el.replaceChildren(); el2.replaceChildren(); foot.replaceChildren(); status.replaceChildren();
  // players bar
  const s = row.state;
  Q('.r-players').replaceChildren(h('div', { class: 'players' }, row.players.map((p, i) => h('div', { class: 'pl' + (row.status === 'playing' && needs(row, i) ? ' active' : '') }, h('span', { class: 'sw', style: { background: SEAT[i] } }), p.emoji, ' ', p.name, i === me ? ' (you)' : '', s && def.score ? h('span', { class: 'sc' }, def.score(s, i)) : null))));
  shell.querySelector('.r-chat').replaceChildren(chatBar(row) || '');
  const sv = seen.get(row.code); shell.classList.toggle('anim', !!(sv && row.version > sv.v)); seen.set(row.code, { v: row.version });
  if (row.status === 'lobby') { fixed.replaceChildren(); fixed.dataset.k = ''; return renderLobby(row, def, el, me); }
  // status line
  let text, mine = false;
  if (s.winners) text = s.winners.length === 0 ? "It's a draw! 🤝" : (s.winners.length === row.players.length && row.players.length > 1 ? "It's a tie! 🤝" : (s.winners.includes(me) ? (s.winners.length > 1 ? 'You tied for the win! 🎉' : 'You win! 🎉') : playerNames(row, s.winners).join(' & ') + (s.winners.length > 1 ? ' win!' : ' wins!')));
  else if (me >= 0 && needs(row, me)) { text = 'Your turn!'; mine = true; }
  else { const w = row.players.map((p, i) => needs(row, i) ? p.emoji + ' ' + p.name : null).filter(Boolean); text = w.length ? 'Waiting for ' + w.join(' & ') + '…' : '…'; }
  let custom = null;
  let usedFixed = false;
  const ctx = {
    s: clone(s), me, n: row.players.length, players: row.players, row, el, el2,
    my: me >= 0 && needs(row, me), ui: uiMap.get(row.code + ':' + row.state._g) || (() => { const u = {}; uiMap.set(row.code + ':' + row.state._g, u); return u; })(),
    act, say: t => custom = t, nm: i => row.players[i] ? row.players[i].name : '?',
    fixedOnce: (k, build) => { usedFixed = true; if (fixed.dataset.k !== k) { fixed.replaceChildren(); fixed.dataset.k = k; build(fixed); } return fixed; },
    fixed,
  };
  try { def.render(ctx); } catch (e) { console.error(e); el.append(h('p', null, 'Oops: ' + e.message)); }
  if (!usedFixed) { fixed.replaceChildren(); fixed.dataset.k = ''; }
  status.append(h('div', { class: 'status' + (mine ? ' me' : '') }, custom && !s.winners ? custom : text));
  if (s.msg) status.append(h('div', { class: 'msg' }, s.msg));
  setTimeout(maybeBot, 0);
  if (s.winners) {
    foot.append(h('div', { class: 'result' }, bixSVG(s.winners.includes(me) ? 'cheer' : (s.winners.length ? (me >= 0 ? 'sad' : 'happy') : 'think'), 92), h('h2', null, s.winners.includes(me) ? 'You Won!' : (s.winners.length ? 'Good Game!' : 'Draw')), h('div', { class: 'row c' },
      me >= 0 ? h('button', { class: 'btn', onclick: () => mutate(row.code, r => { if (!r.state.winners) return false; r.state = def.init(r.players.length, r.state, r.players); r.state._g = (s._g || 0) + 1; r.status = 'playing'; }) }, '🔁 Play again') : null,
      h('button', { class: 'btn sec', onclick: () => location.hash = '#/' }, 'Home'))));
  }
  if (me >= 0) foot.append(deleteBtn(row));
}
function onRoomDeleted(code) {
  mineCache.delete(code); lastNeeds.delete(code); updateTitle();
  if (cur && cur.code === code) { cur = { code, missing: true, deleted: true }; if (route().name === 'room') render(); }
  else if (route().name === 'home') render();
}
async function deleteGame(row) {
  if (!confirm(`Delete this ${G[row.game].name} game for everyone? This can't be undone. Scores already earned are kept.`)) return;
  let ok = false;
  try { ok = await DB.deleteRoom(row.code, ME.id); } catch (e) { console.error(e); toast('Could not reach the server'); return; }
  if (!ok) return toast('Only players in this game can delete it');
  onRoomDeleted(row.code); toast('Game deleted'); location.hash = '#/';
}
function deleteBtn(row) { return h('div', { class: 'center mt' }, h('button', { class: 'linkbtn danger', onclick: () => deleteGame(row) }, '🗑️ Delete game')); }
function backBtn() { return h('button', { class: 'navbtn', onclick: () => location.hash = '#/' }, h('span', { class: 'chev' }, '‹'), 'Games'); }
function share(row) {
  const url = location.origin + location.pathname + '#/r/' + row.code;
  const text = `Come play ${G[row.game].name} with me! Code: ${row.code}`;
  if (navigator.share) navigator.share({ title: 'Family Game Night', text, url }).catch(() => { });
  else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => toast('Invite link copied!'));
  else toast(text);
}
function renderLobby(row, def, el, me) {
  const box = h('div', { class: 'panel lobby' },
    h('div', { class: 'muted' }, 'Game code'), h('div', { class: 'bigcode' }, row.code),
    h('p', { class: 'muted' }, `Send this code to your ${def.max > 2 ? 'players' : 'opponent'}. They open the app, type the code and tap Join.`),
    h('button', { class: 'btn sec', onclick: () => share(row) }, '📤 Send invite'));
  el.append(box);
  const st = h('div', { class: 'mt center' });
  if (me < 0) {
    if (row.players.length < def.max) st.append(h('button', { class: 'btn good', onclick: () => joinRoom(row.code) }, `Join as ${ME.emoji} ${ME.name}`));
    else st.append(h('p', null, 'This game is full.'));
  } else {
    st.append(h('p', { class: 'muted' }, `${row.players.length} of ${def.max} players joined${row.players.length < def.min ? ' — waiting…' : ''}`));
    if (me === 0 && def.bot && row.players.length < def.max) st.append(h('div', { class: 'panel mt', style: { textAlign: 'center' } }, h('div', { class: 'muted', style: { marginBottom: '10px' } }, 'No one free? Play the computer:'), h('div', { class: 'row c' }, Object.entries(BOT_LEVELS).map(([lv, b]) => h('button', { class: 'btn sec', onclick: () => mutate(row.code, r => { if (r.status !== 'lobby' || r.players.length >= def.max) return false; r.players.push({ id: 'bot-' + lv + '-' + rand(1e6), name: b.name, emoji: b.emoji, bot: lv }); if (r.players.length >= def.min) startGame(r); }) }, b.emoji, ' ', b.name, ' (', b.label, ')')))));
    if (me === 0 && row.players.length >= def.min && row.players.length < def.max) st.append(h('button', { class: 'btn good', onclick: () => mutate(row.code, r => { if (r.status !== 'lobby' || r.players.length < def.min) return false; startGame(r); }) }, `Start with ${row.players.length} players`));
  }
  el.append(st);
  if (me >= 0) el.append(deleteBtn(row));
}

async function loadScores() {
  const app = $('#app');
  try { const res = await DB.results(); if (route().name === 'scores') { app.innerHTML = ''; renderScores(app, res); } } catch (e) { toast('Could not load scores'); }
}
window.addEventListener('load', () => {
  if ('serviceWorker' in navigator && !window.FG_MOCK && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  onRoute();
  if (ME) { savePushSub(false).catch(() => { }); checkBadges(); }
});
