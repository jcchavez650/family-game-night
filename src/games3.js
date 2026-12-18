// ---------- 21. Hippo Chomp (real-time marble munching) ----------
// Everyone plays at the same time. Marbles roll around the pond on a path every phone can compute
// from the round's seed and the clock, so only "who ate which marble" is ever written to the server.
// Each phone shows its own hippo at the bottom.
const HC_MARBLES = 16, HC_ROUNDS = 3, HC_ROUND_MS = 25000, HC_COUNTDOWN = 3000, HC_COOLDOWN = 380;
const HC_REACH = 0.30, HC_HALFW = 0.17, HC_R = 0.035;
const HC_COLORS = ['#ffd60a', '#ff6b6b', '#e64980', '#69db7c', '#da77f2', '#ffa94d', '#f8f9fa', '#94d82d'];
function hcRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hcMarbles(seed) {
  const r = hcRng(seed);
  return range(HC_MARBLES).map(i => { const a = r() * Math.PI * 2, sp = 0.14 + r() * 0.12; return { x: 0.3 + r() * 0.4, y: 0.3 + r() * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: HC_COLORS[i % HC_COLORS.length] }; });
}
const hcBounce = u => { const lo = HC_R + 0.02, hi = 1 - lo, w = hi - lo; let v = ((u - lo) % (2 * w) + 2 * w) % (2 * w); return lo + (v > w ? 2 * w - v : v); };
const hcPos = (m, t) => [hcBounce(m.x + m.vx * t), hcBounce(m.y + m.vy * t)]; // t in seconds
// Seat k sits on side: 0 bottom, 1 top, 2 left, 3 right. Returns marble ids inside that hippo's mouth zone.
function hcZone(side, x, y) {
  const [a, d] = side === 0 ? [x, 1 - y] : side === 1 ? [1 - x, y] : side === 2 ? [1 - y, x] : [y, 1 - x];
  return Math.abs(a - 0.5) < HC_HALFW && d < HC_REACH ? d : null;
}
function hcCatch(seed, eaten, side, t) {
  const ms = hcMarbles(seed), got = [];
  ms.forEach((m, i) => { if (eaten[i] != null) return; const [x, y] = hcPos(m, t); const d = hcZone(side, x, y); if (d != null) got.push([d, i]); });
  return got.sort((a, b) => a[0] - b[0]).slice(0, 2).map(g => g[1]); // a chomp eats up to 2 marbles
}
function hcNewRound(s) { s.phase = 'ready'; s.ready = s.bots.slice(); s.eaten = {}; s.t0 = null; }
function hcEndRound(s, nm, why) {
  const got = s.score.map((v, i) => v - (s.before ? s.before[i] : 0));
  const best = Math.max(...got), champs = got.map((v, i) => v === best ? i : -1).filter(i => i >= 0);
  s.round++;
  s.msg = (why === 'time' ? '⏰ Time! ' : '🍽️ Pond empty! ') + `Round ${s.round}: ` + got.map((v, i) => `${nm(i)} ${v}`).join(' · ') + (best > 0 && champs.length === 1 ? ` — ${nm(champs[0])} was hungriest!` : '');
  if (s.round >= s.rounds) { s.winners = topScorers(s.score); s.phase = 'done'; return; }
  hcNewRound(s);
}

reg({
  id: 'hippo', name: 'Hippo Chomp', emoji: '🦛', min: 2, max: 4, blurb: 'Everyone chomps at once! Gobble the most marbles.',
  init: (n, p, players) => { const bots = range(n).map(i => !!(players && players[i] && players[i].bot)); const s = { phase: 'ready', round: 0, rounds: HC_ROUNDS, score: Array(n).fill(0), bots, ready: bots.slice(), eaten: {}, seed: 0, rid: 0, t0: null, turn: 0, winners: null }; return s; },
  needs: (s, i) => !s.winners, // no turns: everyone plays together
  score: (s, i) => s.score[i] + ' 🔮',
  move(s, me, mv, nm) {
    if (s.winners) return false;
    if (mv === 'ready') {
      if (s.phase !== 'ready' || s.ready[me]) return false;
      s.ready[me] = true;
      if (s.ready.every(Boolean)) { s.phase = 'play'; s.rid = (s.rid || 0) + 1; s.seed = rand(2 ** 31); s.t0 = Date.now() + HC_COUNTDOWN; s.eaten = {}; s.before = s.score.slice(); s.msg = null; }
      return;
    }
    if (mv && mv.end) { if (s.phase !== 'play' || s.rid !== mv.rid) return false; return hcEndRound(s, nm, 'time'); }
    if (mv && mv.eat) {
      if (s.phase !== 'play' || s.rid !== mv.rid) return false;
      const fresh = mv.eat.filter(i => Number.isInteger(i) && i >= 0 && i < HC_MARBLES && s.eaten[i] == null);
      if (!fresh.length) return false; // someone else got there first
      fresh.forEach(i => { s.eaten[i] = me; }); s.score[me] += fresh.length;
      if (Object.keys(s.eaten).length >= HC_MARBLES) hcEndRound(s, nm, 'empty');
      return;
    }
    return false;
  },
  bot: (s, i) => s.phase === 'ready' && !s.ready[i] ? 'ready' : null, // chomping is done live in the pond loop
  render(c) {
    const s = c.s, ui = c.ui, me = c.me;
    c.el.append(h('p', { class: 'center muted', style: { margin: '0 0 8px' } }, `Round ${Math.min(s.round + 1, s.rounds)} of ${s.rounds} · ${HC_MARBLES} marbles a round`));
    if (s.phase === 'ready') {
      const waiting = c.players.map((p, i) => s.ready[i] ? null : p.emoji + ' ' + p.name).filter(Boolean);
      c.say(me >= 0 && !s.ready[me] ? 'Tap “I’m ready!” to start the round' : 'Waiting for ' + waiting.join(' & ') + '…');
      c.el.append(h('div', { class: 'center', style: { fontSize: '64px', margin: '6px 0' } }, '🦛'));
      c.el.append(h('div', { class: 'panel center' },
        h('p', null, 'When the round starts, marbles roll around the pond.', h('br'), 'Tap ', h('b', null, 'CHOMP'), ' when one rolls in front of your hippo!'),
        h('div', { class: 'row c' }, c.players.map((p, i) => h('span', { class: 'chip', style: { background: s.ready[i] ? SEAT[i] : null, color: s.ready[i] ? '#fff' : null } }, s.ready[i] ? '✓ ' : '… ', p.emoji, ' ', p.name)))));
      if (me >= 0 && !s.ready[me]) c.el2.append(h('div', { class: 'row c mt' }, h('button', { class: 'btn good', style: { fontSize: '20px', padding: '14px 28px' }, onclick: () => c.act(s => G.hippo.move(s, me, 'ready', c.nm)) }, '🦛 I’m ready!')));
      return;
    }
    if (s.phase !== 'play') return;
    c.say('CHOMP the marbles! 🔮');
    const rid = s.rid, code = c.row.code;
    c.fixedOnce('hc' + rid + ':' + me, f => hcPond(f, code, rid, me));
  }
});

// The pond: canvas, CHOMP button, animation loop, and the computer hippos.
function hcPond(f, code, rid, me) {
  const N = () => (cur && cur.code === code && cur.state) ? cur.state : null;
  const st0 = N(); if (!st0) return;
  const n = st0.score.length, seed = st0.seed;
  const marbles = hcMarbles(seed);
  // Round clock: use the shared start time unless this phone's clock looks off, then count from when we saw it.
  const seen = Date.now();
  // (If the phone's clock is clearly wrong — the round seems to start before it was created, or ended long ago — count from now.)
  const start = (seen < st0.t0 - HC_COUNTDOWN - 2500 || seen > st0.t0 + HC_ROUND_MS + 5000) ? seen + HC_COUNTDOWN : st0.t0;
  const view = me >= 0 ? me : 0;
  // rotate world so `view`'s side is at the bottom
  const toView = (x, y) => view === 0 ? [x, y] : view === 1 ? [1 - x, 1 - y] : view === 2 ? [y, 1 - x] : [1 - y, x];
  const sides = range(n); // seat k sits on side k
  const cv = h('canvas', { class: 'hippo-pond', width: 640, height: 640 });
  const chomp = h('button', { class: 'chomp', style: { background: SEAT[view] } }, me >= 0 ? 'CHOMP!' : '👀 Watching');
  f.append(cv); if (me >= 0) f.append(chomp);
  const g = cv.getContext('2d'), W = 640;
  const gone = {}; // marbles I just ate (shown gone before the server confirms)
  const open = {}; let lastChomp = 0;
  const bot = {}; // per-seat bot memory
  const iRunBots = me === 0; // only the player who added the computer runs it
  let ended = false;

  const doChomp = (seat, isBot) => {
    const now = Date.now(); const s = N(); if (!s || s.phase !== 'play' || s.rid !== rid) return;
    if (now < start) return;
    open[seat] = now;
    const t = (now - start) / 1000, eatenNow = Object.assign({}, s.eaten, gone);
    const got = hcCatch(seed, eatenNow, seat, t);
    if (!got.length) return;
    got.forEach(i => gone[i] = seat);
    if (!isBot) { try { tone([[300, .05, 'square', .08], [200, .06, 'square', .06]]); buzz(25); } catch (e) { } }
    mutate(code, r => { if (!r.state) return false; return G.hippo.move(r.state, seat, { eat: got, rid }, i => r.players[i] ? r.players[i].name : '?'); });
  };
  const press = e => { e.preventDefault(); const now = Date.now(); if (now - lastChomp < HC_COOLDOWN) return; lastChomp = now; doChomp(me, false); chomp.classList.add('down'); setTimeout(() => chomp.classList.remove('down'), 120); };
  chomp.addEventListener('pointerdown', press);
  cv.addEventListener('pointerdown', e => { if (me >= 0) press(e); });

  const hippo = (seat, side, openAmt) => {
    // draw hippo on its side, in view space
    const [a, b] = toView(...(side === 0 ? [0.5, 1] : side === 1 ? [0.5, 0] : side === 2 ? [0, 0.5] : [1, 0.5]));
    const vside = b > 0.99 ? 0 : b < 0.01 ? 1 : a < 0.01 ? 2 : 3;
    g.save(); g.translate(W / 2, W / 2); g.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][vside]); g.translate(0, W / 2); g.scale(1.3, 1.3);
    const col = SEAT[seat], reach = openAmt * HC_REACH * W * 0.75;
    // neck / snout reaching into the pond
    g.fillStyle = col; g.beginPath(); g.roundRect(-58, -40 - reach, 116, 70 + reach, 30); g.fill();
    // jaws
    const jaw = 10 + openAmt * 26;
    g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(0, -36 - reach, 46, jaw, 0, Math.PI, 0); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(0, -44 - reach - jaw * 0.6, 54, 22, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0003'; g.lineWidth = 3; g.stroke();
    [-44, 44].forEach(x => { g.fillStyle = col; g.beginPath(); g.ellipse(x, -18 - reach * 0.3, 12, 9, 0, 0, 7); g.fill(); g.stroke(); }); // ears
    // nostrils + eyes
    g.fillStyle = '#00000055'; [-16, 16].forEach(x => { g.beginPath(); g.ellipse(x, -50 - reach - jaw * 0.6, 5, 4, 0, 0, 7); g.fill(); });
    g.fillStyle = '#fff'; [-30, 30].forEach(x => { g.beginPath(); g.arc(x, -8 - reach * 0.3, 11, 0, 7); g.fill(); });
    g.fillStyle = '#222'; [-30, 30].forEach(x => { g.beginPath(); g.arc(x, -10 - reach * 0.3, 5, 0, 7); g.fill(); });
    g.restore();
  };

  const frame = () => {
    if (!cv.isConnected) return; // round over or left the room
    const now = Date.now(), s = N();
    const t = Math.max(0, (now - start) / 1000);
    // pond
    g.clearRect(0, 0, W, W);
    const grd = g.createRadialGradient(W / 2, W / 2, 40, W / 2, W / 2, W * 0.7); grd.addColorStop(0, '#4fc3f7'); grd.addColorStop(1, '#0277bd');
    g.fillStyle = grd; g.beginPath(); g.roundRect(0, 0, W, W, 40); g.fill();
    // mouth zones (soft)
    sides.forEach(k => { const [a1, b1] = toView(...(k === 0 ? [0.5 - HC_HALFW, 1 - HC_REACH] : k === 1 ? [0.5 + HC_HALFW, HC_REACH] : k === 2 ? [HC_REACH, 0.5 + HC_HALFW] : [1 - HC_REACH, 0.5 - HC_HALFW])); const [a2, b2] = toView(...(k === 0 ? [0.5 + HC_HALFW, 1] : k === 1 ? [0.5 - HC_HALFW, 0] : k === 2 ? [0, 0.5 - HC_HALFW] : [1, 0.5 + HC_HALFW]));
      g.fillStyle = SEAT[k] + (k === view ? '40' : '22'); g.fillRect(Math.min(a1, a2) * W, Math.min(b1, b2) * W, Math.abs(a2 - a1) * W, Math.abs(b2 - b1) * W); });
    // marbles
    const eaten = s ? Object.assign({}, s.eaten, gone) : gone;
    marbles.forEach((m, i) => { if (eaten[i] != null) return; const [x, y] = toView(...hcPos(m, t)); g.fillStyle = m.c; g.beginPath(); g.arc(x * W, y * W, HC_R * W, 0, 7); g.fill(); g.fillStyle = '#ffffff99'; g.beginPath(); g.arc(x * W - 6, y * W - 6, 6, 0, 7); g.fill(); });
    // hippos
    sides.forEach(k => { const age = now - (open[k] || 0); hippo(k, k, age < 260 ? Math.sin(age / 260 * Math.PI) : 0); });
    // countdown / timer
    g.fillStyle = '#fff'; g.textAlign = 'center';
    if (now < start) { g.font = '900 120px system-ui'; g.fillText(String(Math.ceil((start - now) / 1000)), W / 2, W / 2 + 40); }
    else { const left = Math.max(0, Math.ceil((HC_ROUND_MS - (now - start)) / 1000)); g.font = '800 30px system-ui'; g.fillText('⏱ ' + left, W / 2, W / 2 + 10); }
    // computer hippos (run on the phone of the player who added them)
    if (iRunBots && s && s.phase === 'play' && s.rid === rid && now >= start) cur.players.forEach((p, k) => {
      if (!p.bot) return; const b = bot[k] || (bot[k] = { seenAt: null, next: 0 });
      const smart = p.bot === 'smart', inZone = hcCatch(seed, eaten, k, t).length > 0;
      if (!inZone) { b.seenAt = null; return; }
      if (b.seenAt == null) b.seenAt = now + (smart ? 180 + rand(160) : 450 + rand(500));
      if (now >= b.seenAt && now >= b.next) { b.next = now + HC_COOLDOWN + (smart ? 60 : 300); b.seenAt = null; if (Math.random() < (smart ? 0.9 : 0.6)) doChomp(k, true); else open[k] = now; }
    });
    // time's up: any phone may end the round (only the first write counts)
    if (!ended && s && s.phase === 'play' && s.rid === rid && now - start > HC_ROUND_MS) { ended = true; mutate(code, r => r.state ? G.hippo.move(r.state, me >= 0 ? me : 0, { end: true, rid }, i => r.players[i] ? r.players[i].name : '?') : false); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
