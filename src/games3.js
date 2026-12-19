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

// ---------- 22. Tumble Tower (stack-and-pull, turn-based) ----------
// Tower = levels of 3 slots (1 = block there). On your turn pick a block below the top, then slide it out
// with your finger while the wobble meter rises. Knock the tower over and you lose; everyone else wins.
const TT_LEVELS = 18;
const ttCount = row => row[0] + row[1] + row[2];
function ttMaxPick(lv) { const top = lv.length - 1; return ttCount(lv[top]) === 3 ? top - 1 : top - 2; }
// How risky pulling this block is (0..0.95), or null if it can't be picked.
function ttRisk(lv, l, k) {
  const row = lv[l]; if (!row || !row[k] || l > ttMaxPick(lv)) return null;
  const cnt = ttCount(row); if (cnt <= 1) return null; // last block in a level would drop everything
  let r;
  if (cnt === 3) r = k === 1 ? 0.04 : 0.07; // full level: middle is easiest
  else { const after = row.slice(); after[k] = 0; r = after[1] ? 0.12 : 0.55; } // only the middle left is OK; only a side left is very wobbly
  r += lv.filter((x, i) => i !== l && ttCount(x) < 3).length * 0.008; // every weakened level makes it shakier
  if (l < lv.length * 0.3) r += 0.02; // bottom blocks carry more weight
  r += Math.max(0, lv.length - TT_LEVELS) * 0.006; // taller = shakier
  return Math.min(0.95, Math.round(r * 1000) / 1000);
}
const ttRiskWord = r => r < 0.08 ? ['Easy', '#34c759'] : r < 0.2 ? ['Tricky', '#ff9500'] : ['Super risky!', '#ff3b30'];

reg({
  id: 'tower', name: 'Tumble Tower', emoji: '🧱', min: 2, max: 4, blurb: 'Slide blocks out slowly. Don’t knock it over!',
  init: (n, p) => { const f = firstOf(n, p); return { n, lv: range(TT_LEVELS).map(() => [1, 1, 1]), turn: f, first: f, last: null, moves: 0, fell: null, winners: null }; },
  needs: (s, i) => !s.winners && i === s.turn,
  score: (s, i) => s.fell === i ? '💥' : '',
  move(s, me, mv, nm) {
    if (s.winners || me !== s.turn || !mv) return false;
    const r = ttRisk(s.lv, mv.l, mv.k); if (r == null) return false;
    if (!mv.ok) { s.fell = me; s.last = { l: mv.l, k: mv.k }; s.winners = range(s.n).filter(i => i !== me); s.msg = `💥 CRASH! ${nm(me)} knocked the tower over!`; return; }
    s.lv[mv.l][mv.k] = 0;
    const top = s.lv[s.lv.length - 1];
    if (ttCount(top) === 3) s.lv.push([1, 0, 0]); else top[top.indexOf(0)] = 1;
    s.last = { l: mv.l, k: mv.k }; s.moves++;
    s.msg = `${nm(me)} pulled a block from level ${mv.l + 1}. Tower is ${s.lv.length} levels tall!`;
    s.turn = (me + 1) % s.n;
  },
  bot(s, i, lv) {
    const opts = []; s.lv.forEach((row, l) => [0, 1, 2].forEach(k => { const r = ttRisk(s.lv, l, k); if (r != null) opts.push({ l, k, r }); }));
    if (!opts.length) return null;
    opts.sort((a, b) => a.r - b.r);
    const pick = lv === 'smart' ? opts[rand(Math.min(3, opts.length))] : opts[rand(Math.max(1, Math.ceil(opts.length * 0.6)))];
    const pFall = lv === 'smart' ? pick.r * 0.6 : Math.min(0.95, pick.r * 1.1 + 0.01);
    return { l: pick.l, k: pick.k, ok: Math.random() >= pFall };
  },
  render(c) {
    const s = c.s, me = c.me;
    c.el.append(h('p', { class: 'center muted', style: { margin: '0 0 6px' } }, `Tower: ${s.lv.length} levels · ${s.moves} blocks moved`));
    if (s.winners) c.say(s.fell === me ? 'Oops! You knocked it over 💥' : `${c.players[s.fell].emoji} ${c.nm(s.fell)} knocked it over!`);
    else if (c.my) c.say(c.ui.pick ? 'Slide it out slowly…' : 'Tap a block to pull out');
    c.fixedOnce('tt' + s.moves + ':' + (s.fell != null ? 'f' : '') + ':' + me + ':' + (s._g || 0), f => ttBoard(f, c));
  }
});
function ttBoard(f, c) {
  const s = c.s, me = c.me, ui = c.ui, mine = c.my;
  if (ui.pickAt !== s.moves) { ui.pick = null; ui.pickAt = s.moves; }
  const W = 360, H = 540, n = s.lv.length, bh = Math.min(26, (H - 50) / (n + 1)), bw = 62, cx = W / 2, floor = H - 16;
  const cv = h('canvas', { class: 'tower', width: W * 2, height: H * 2 }); const g = cv.getContext('2d'); g.scale(2, 2);
  const panel = h('div', { class: 'tt-panel' });
  f.append(cv, panel);
  const rect = (l, k) => ({ x: cx - 1.5 * bw + k * bw, y: floor - (l + 1) * bh, w: bw, h: bh });
  let wob = 0, pull = 0, sway = 0;
  const wood = (x, y, w, hh, odd, alpha, hi) => {
    g.save(); g.globalAlpha = alpha;
    const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, odd ? '#d9a066' : '#e8bb84'); gr.addColorStop(1, odd ? '#b97a3f' : '#c98e52');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, hh - 2, 3); g.fill();
    g.strokeStyle = '#8a5a2b55'; g.lineWidth = 1;
    if (odd) { g.beginPath(); g.ellipse(x + w / 2, y + hh / 2, w * 0.22, hh * 0.25, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x + w / 2, y + hh / 2, w * 0.1, hh * 0.12, 0, 0, 7); g.stroke(); }
    else { [0.35, 0.65].forEach(q => { g.beginPath(); g.moveTo(x + 4, y + hh * q); g.bezierCurveTo(x + w * 0.4, y + hh * q - 2, x + w * 0.6, y + hh * q + 2, x + w - 4, y + hh * q); g.stroke(); }); }
    if (hi) { g.strokeStyle = hi; g.lineWidth = 3; g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, hh - 2, 3); g.stroke(); }
    g.restore();
  };
  // falling blocks (same on every phone)
  let fall = null;
  if (s.fell != null) { const rr = hcRng(1000 + s.moves); fall = []; s.lv.forEach((row, l) => row.forEach((b, k) => { if (!b) return; const r0 = rect(l, k); fall.push({ x: r0.x, y: r0.y, vx: (rr() - 0.5) * 260 + (r0.x - cx) * 1.5, vy: -rr() * 120 - l * 4, a: 0, va: (rr() - 0.5) * 8, odd: l % 2, delay: (n - l) * 25 }); })); }
  const t0 = performance.now();
  const draw = () => {
    const now = performance.now(), T = (now - t0) / 1000;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#8d6e63'; g.fillRect(20, floor, W - 40, 10); g.fillStyle = '#6d4c41'; g.fillRect(20, floor + 10, W - 40, 4);
    if (fall) {
      fall.forEach(b => { const tt = Math.max(0, T - b.delay / 1000); let x = b.x + b.vx * tt, y = b.y + b.vy * tt + 450 * tt * tt, a = b.va * tt; if (y > floor - bh) { y = floor - bh + (b.x % 7); a = Math.round(a / (Math.PI / 2)) * (Math.PI / 2) * 0 + b.va * 0.15; } g.save(); g.translate(x + bw / 2, y + bh / 2); g.rotate(a); wood(-bw / 2, -bh / 2, bw, bh, b.odd, 1); g.restore(); });
      if (T < 3) requestAnimationFrame(draw); return;
    }
    const ang = Math.sin(T * 17) * wob * 0.00045 + Math.sin(T * 3.1) * sway;
    g.save(); g.translate(cx, floor); g.rotate(ang); g.translate(-cx, -floor);
    const maxP = ttMaxPick(s.lv);
    s.lv.forEach((row, l) => row.forEach((b, k) => {
      const r0 = rect(l, k);
      if (!b) { if (s.last && s.last.l === l && s.last.k === k) { g.save(); g.setLineDash([4, 3]); g.strokeStyle = '#ff950099'; g.lineWidth = 2; g.strokeRect(r0.x + 3, r0.y + 3, r0.w - 6, r0.h - 6); g.restore(); } return; }
      const sel = ui.pick && ui.pick.l === l && ui.pick.k === k;
      if (sel) return;
      const dim = mine && !ui.pick && ttRisk(s.lv, l, k) == null ? 0.45 : 1;
      wood(r0.x, r0.y, r0.w, r0.h, l % 2, dim);
    }));
    if (ui.pick) { const r0 = rect(ui.pick.l, ui.pick.k), dir = ui.pick.k === 0 ? -1 : 1; g.save(); g.shadowColor = '#0006'; g.shadowBlur = 8; wood(r0.x + dir * pull * bw * 1.15, r0.y - pull * 3, r0.w, r0.h, ui.pick.l % 2, 1, '#ffcc00'); g.restore(); }
    g.restore();
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);

  // ---- picking and pulling (only on my turn) ----
  const meter = h('div', { class: 'tt-meter' }, h('div', { class: 'tt-fill' }));
  const setMeter = () => { const fl = meter.firstChild; fl.style.width = Math.min(100, wob) + '%'; fl.style.background = wob < 45 ? '#34c759' : wob < 75 ? '#ff9500' : '#ff3b30'; };
  const showPanel = () => {
    panel.replaceChildren();
    if (!mine || s.winners) return;
    if (!ui.pick) { panel.append(h('p', { class: 'muted center' }, 'Tap any block below the top two levels. Faded blocks can’t be pulled.')); return; }
    const [word, col] = ttRiskWord(ui.pick.r);
    const thumb = h('div', { class: 'tt-thumb' }, '👉');
    const track = h('div', { class: 'tt-track' }, h('span', { class: 'tt-hint' }, 'slide slowly →'), thumb);
    panel.append(
      h('div', { class: 'row c', style: { alignItems: 'center', gap: '8px' } }, h('span', { class: 'chip', style: { background: col, color: '#fff' } }, word), h('span', { class: 'muted' }, `Level ${ui.pick.l + 1}`), h('button', { class: 'linkbtn', onclick: () => { if (pull > 0.2) return toast('Too late — it’s already sliding!'); ui.pick = null; pull = 0; wob = 0; showPanel(); } }, '↩️ Pick another')),
      h('div', { class: 'muted', style: { fontSize: '13px', margin: '8px 0 4px' } }, 'Wobble'), meter, track);
    setMeter();
    setTimeout(() => track.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
    let down = false, last = performance.now(), lastP = 0, speed = 0, done = false;
    const pos = e => { const r = track.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left - 24) / (r.width - 48))); };
    track.addEventListener('pointerdown', e => { e.preventDefault(); track.setPointerCapture(e.pointerId); down = true; last = performance.now(); });
    track.addEventListener('pointermove', e => { if (down && !done) pull = Math.max(pull, pos(e)); });
    const up = () => { down = false; }; track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    const tick = () => {
      if (done || !track.isConnected) return;
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      speed = speed * 0.8 + ((pull - lastP) / Math.max(dt, 0.001)) * 0.2; lastP = pull;
      if (down) {
        wob += dt * ui.pick.r * 70;                         // the tower shakes more for risky blocks
        if (speed > 0.7) wob += (speed - 0.7) * dt * 260;   // pulling too fast shakes it
        if (Math.random() < dt * ui.pick.r * 2.2) { wob += 12 + rand(20); buzz(30); } // surprise jolts
      }
      wob = Math.max(0, wob - dt * 6);
      thumb.style.left = `calc(${pull * 100}% - ${pull * 48}px)`; setMeter();
      if (wob >= 100) { done = true; buzz([120, 60, 200]); const p0 = ui.pick; c.act(st => G.tower.move(st, me, { l: p0.l, k: p0.k, ok: false }, c.nm)); return; }
      if (pull >= 1) { done = true; try { tone([[660, .07, 'triangle', .1], [990, .12, 'triangle', .1]]); } catch (e) { } const p0 = ui.pick; c.act(st => G.tower.move(st, me, { l: p0.l, k: p0.k, ok: true }, c.nm)); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  cv.addEventListener('pointerdown', e => {
    if (!mine || s.winners || ui.pick) return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    for (let l = 0; l < n; l++) for (let k = 0; k < 3; k++) { const q = rect(l, k); if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) {
      if (!s.lv[l][k]) return;
      const risk = ttRisk(s.lv, l, k);
      if (risk == null) return toast(l > ttMaxPick(s.lv) ? 'You can’t take from the top levels' : 'That’s the last block on its level — it would all fall!');
      ui.pick = { l, k, r: risk }; pull = 0; wob = 0; showPanel(); render(); return;
    } }
  });
  showPanel();
}

// ---------- 23. Fix-It Bot (steady-hand part removal, turn-based) ----------
// A friendly robot full of loose parts. On your turn, drag one part out along its twisty slot to the
// tray without touching the sides. The tweezers float above your fingertip so your finger doesn't hide them.
// Coordinates are in a 360 x 490 canvas.
const FX_PARTS = [
  { name: 'Light bulb', icon: '💡', w: 34, coins: 100, path: [[180, 98], [209, 55], [180, 12]] },
  { name: 'Gear', icon: '⚙️', w: 34, coins: 100, path: [[118, 186], [72, 159], [26, 186]] },
  { name: 'Battery', icon: '🔋', w: 34, coins: 100, path: [[242, 186], [288, 213], [334, 186]] },
  { name: 'Microchip', icon: '💾', w: 26, coins: 200, path: [[180, 218], [203, 182], [180, 146]] },
  { name: 'Magnet', icon: '🧲', w: 26, coins: 200, path: [[118, 282], [72, 261], [26, 282]] },
  { name: 'Key', icon: '🔑', w: 26, coins: 200, path: [[112, 412], [69, 390], [26, 412]] },
  { name: 'Fuse', icon: '🧯', w: 26, coins: 200, path: [[248, 412], [291, 434], [334, 412]] },
  { name: 'Bolt', icon: '🔩', w: 20, coins: 300, path: [[242, 282], [288, 300], [334, 282]] },
  { name: 'Spring', icon: '🌀', w: 20, coins: 300, path: [[180, 290], [160, 329], [200, 368], [160, 408], [200, 447], [180, 486]] },
];
const fxLevel = p => p.w >= 34 ? ['Easy', '#34c759'] : p.w >= 26 ? ['Medium', '#ff9500'] : ['Hard', '#ff3b30'];
// distance from point to the part's slot (polyline)
function fxDist(path, x, y) {
  let best = 1e9;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

reg({
  id: 'fixit', name: 'Fix-It Bot', emoji: '🔧', min: 2, max: 4, blurb: 'Steady hands! Pull parts out without touching the sides. BZZT!',
  init: (n, p) => { const f = firstOf(n, p); return { n, parts: FX_PARTS.map(() => true), coins: Array(n).fill(0), turn: f, first: f, last: null, moves: 0, winners: null }; },
  needs: (s, i) => !s.winners && i === s.turn,
  score: (s, i) => '🪙' + s.coins[i],
  move(s, me, mv, nm) {
    if (s.winners || me !== s.turn || !mv || !s.parts[mv.p]) return false;
    const part = FX_PARTS[mv.p];
    s.last = { p: mv.p, ok: !!mv.ok, by: me }; s.moves++;
    if (mv.ok) { s.parts[mv.p] = false; s.coins[me] += part.coins; s.msg = `${nm(me)} fixed the ${part.name.toLowerCase()}! +${part.coins} 🪙`; }
    else s.msg = `⚡ BZZT! ${nm(me)} touched the side pulling the ${part.name.toLowerCase()}.`;
    if (s.parts.every(x => !x)) { s.winners = topScorers(s.coins); s.msg += ' The robot is all fixed! 🤖'; return; }
    s.turn = (me + 1) % s.n;
  },
  bot(s, i, lv) {
    const left = FX_PARTS.map((p, k) => ({ k, p })).filter(x => s.parts[x.k]); if (!left.length) return null;
    const chance = p => lv === 'smart' ? (p.w >= 34 ? 0.92 : p.w >= 26 ? 0.75 : 0.5) : (p.w >= 34 ? 0.7 : p.w >= 26 ? 0.45 : 0.25);
    const pick = lv === 'smart' ? left.sort((a, b) => chance(b.p) * b.p.coins - chance(a.p) * a.p.coins)[0] : left[rand(left.length)];
    return { p: pick.k, ok: Math.random() < chance(pick.p) };
  },
  render(c) {
    const s = c.s;
    c.el.append(h('p', { class: 'center muted', style: { margin: '0 0 6px' } }, `${s.parts.filter(Boolean).length} parts left to fix`));
    if (!s.winners && c.my) c.say(c.ui.pick != null ? 'Slide it to the green tray — don’t touch the sides!' : 'Tap a part to fix');
    c.fixedOnce('fx' + s.moves + ':' + c.me + ':' + (s._g || 0), f => fxBoard(f, c));
  }
});

function fxBoard(f, c) {
  const s = c.s, me = c.me, ui = c.ui, mine = c.my && !s.winners;
  if (ui.fxAt !== s.moves) { ui.pick = null; ui.fxAt = s.moves; }
  const W = 360, H = 490, OFFSET = 58; // tweezers float this many screen px above the finger
  const cv = h('canvas', { class: 'fixit', width: W * 2, height: H * 2 }); const g = cv.getContext('2d'); g.scale(2, 2);
  const panel = h('div', { class: 'tt-panel' });
  f.append(cv, panel);
  let held = null, tip = null, partAt = null, zap = 0, done = false;
  // a recent BZZT by anyone flashes once on every phone
  if (s.last && !s.last.ok && ui.zapSeen !== s.moves) { ui.zapSeen = s.moves; zap = performance.now(); }
  const roundRect = (x, y, w, hh, r, fill, stroke) => { g.beginPath(); g.roundRect(x, y, w, hh, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); } };
  const drawBot = (now) => {
    const red = now - zap < 700 && Math.floor((now - zap) / 120) % 2 === 0;
    // antenna, head, neck, body, arms, legs
    g.strokeStyle = '#90a4ae'; g.lineWidth = 6; g.beginPath(); g.moveTo(180, 40); g.lineTo(180, 22); g.stroke();
    roundRect(108, 36, 144, 96, 26, '#80cbc4', '#4f9a94');
    roundRect(128, 54, 104, 54, 14, red ? '#ff5252' : '#263238');
    g.fillStyle = red ? '#fff' : '#69f0ae';
    if (red) { g.font = '800 26px system-ui'; g.textAlign = 'center'; g.fillText('x   x', 180, 90); }
    else { [158, 202].forEach(x => { g.beginPath(); g.arc(x, 78, 8, 0, 7); g.fill(); }); g.fillRect(166, 94, 28, 4); }
    roundRect(160, 130, 40, 16, 4, '#90a4ae');
    roundRect(30, 168, 26, 150, 13, '#80cbc4', '#4f9a94'); roundRect(304, 168, 26, 150, 13, '#80cbc4', '#4f9a94');
    roundRect(70, 142, 220, 312, 30, red ? '#ef9a9a' : '#a7ffeb', '#4f9a94');
    roundRect(110, 452, 40, 30, 8, '#90a4ae'); roundRect(210, 452, 40, 30, 8, '#90a4ae');
    g.fillStyle = '#4f9a94'; [[86, 158], [274, 158], [86, 438], [274, 438]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); });
  };
  const draw = () => {
    if (!cv.isConnected) return;
    const now = performance.now();
    g.clearRect(0, 0, W, H); drawBot(now);
    FX_PARTS.forEach((p, k) => {
      if (!s.parts[k]) return;
      const sel = ui.pick === k;
      // slot: metal edge, dark channel
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); p.path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.strokeStyle = sel ? '#ffca28' : '#607d8b'; g.lineWidth = p.w + 6; g.stroke();
      g.strokeStyle = '#1c262b'; g.lineWidth = p.w; g.stroke();
      if (sel) { const [ex, ey] = p.path[p.path.length - 1]; g.fillStyle = '#34c759'; g.beginPath(); g.arc(ex, ey, 14, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 14px system-ui'; g.textAlign = 'center'; g.fillText('✓', ex, ey + 5); }
      const [px, py] = sel && partAt ? partAt : p.path[0];
      g.font = '22px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (mine && ui.pick == null) { g.fillStyle = '#ffffff33'; g.beginPath(); g.arc(px, py, 15 + Math.sin(now / 250) * 2, 0, 7); g.fill(); }
      g.fillText(p.icon, px, py + 1); g.textBaseline = 'alphabetic';
    });
    if (tip && ui.pick != null) { // tweezers
      g.strokeStyle = '#cfd8dc'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tip[0] - 4, tip[1]); g.lineTo(tip[0] - 14, tip[1] + 46); g.moveTo(tip[0] + 4, tip[1]); g.lineTo(tip[0] + 14, tip[1] + 46); g.stroke();
      g.fillStyle = held ? '#34c759' : '#ffca28'; g.beginPath(); g.arc(tip[0], tip[1], 3.5, 0, 7); g.fill();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);

  const showPanel = () => {
    panel.replaceChildren();
    if (!mine) return;
    if (ui.pick == null) { panel.append(h('p', { class: 'muted center' }, 'Easy parts are worth 🪙100, medium 🪙200, hard 🪙300.')); return; }
    const p = FX_PARTS[ui.pick], [word, col] = fxLevel(p);
    panel.append(h('div', { class: 'row c', style: { alignItems: 'center', gap: '8px' } },
      h('span', { class: 'chip', style: { background: col, color: '#fff' } }, word), h('span', null, `${p.icon} ${p.name} · 🪙${p.coins}`),
      h('button', { class: 'linkbtn', onclick: () => { if (partAt) return toast('You already started — finish it!'); ui.pick = null; showPanel(); render(); } }, '↩️ Pick another')),
      h('p', { class: 'muted center', style: { fontSize: '14px', margin: '6px 0 0' } }, 'Put your finger just below the part — the tweezers float above it. Slide to the ✓.'));
    setTimeout(() => cv.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30);
  };
  const toCanvas = e => { const r = cv.getBoundingClientRect(), sc = W / r.width; return [(e.clientX - r.left) * sc, (e.clientY - r.top - OFFSET) * sc]; };
  const finish = ok => {
    if (done) return; done = true; held = null;
    if (ok) { try { tone([[660, .07, 'triangle', .1], [880, .07, 'triangle', .1], [1320, .14, 'triangle', .1]]); } catch (e) { } }
    else { zap = performance.now(); try { tone([[110, .35, 'sawtooth', .18], [90, .25, 'square', .12]]); } catch (e) { } buzz([200, 80, 200]); }
    const k = ui.pick; setTimeout(() => c.act(st => G.fixit.move(st, me, { p: k, ok }, c.nm)), ok ? 250 : 700);
  };
  cv.addEventListener('pointerdown', e => {
    if (!mine || done) return;
    const [x, y] = toCanvas(e), [fx, fy] = (() => { const r = cv.getBoundingClientRect(), sc = W / r.width; return [(e.clientX - r.left) * sc, (e.clientY - r.top) * sc]; })();
    if (ui.pick == null) { // choose a part by tapping right on it
      const k = FX_PARTS.findIndex((p, k) => s.parts[k] && Math.hypot(p.path[0][0] - fx, p.path[0][1] - fy) < 24);
      if (k < 0) return;
      ui.pick = k; showPanel(); render(); return;
    }
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    tip = [x, y];
    const at = partAt || FX_PARTS[ui.pick].path[0];
    if (Math.hypot(at[0] - x, at[1] - y) < 16) held = true;
  });
  cv.addEventListener('pointermove', e => {
    if (!mine || done || ui.pick == null || !tip) return;
    const [x, y] = toCanvas(e), p = FX_PARTS[ui.pick];
    if (!held) { tip = [x, y]; const at = partAt || p.path[0]; if (Math.hypot(at[0] - x, at[1] - y) < 16) held = true; return; }
    // check every few pixels between the last and new tip so fast moves can't skip through a wall
    const steps = Math.max(1, Math.ceil(Math.hypot(x - tip[0], y - tip[1]) / 3));
    for (let i = 1; i <= steps; i++) {
      const qx = tip[0] + (x - tip[0]) * i / steps, qy = tip[1] + (y - tip[1]) * i / steps;
      if (fxDist(p.path, qx, qy) > p.w / 2) { tip = [qx, qy]; partAt = null; return finish(false); }
      const [ex, ey] = p.path[p.path.length - 1];
      if (Math.hypot(qx - ex, qy - ey) < 12) { tip = [qx, qy]; partAt = [ex, ey]; return finish(true); }
    }
    tip = [x, y]; partAt = [x, y];
  });
  const up = () => { held = null; tip = null; }; // let go: the part stays where it is; grab it again to keep going
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  showPanel();
}
