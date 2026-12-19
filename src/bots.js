// ================= Computer opponents =================
// Each game with a bot gets: G.x.moves(s, me) -> legal move list, G.x.bot(s, me, level) -> chosen move.
const NM = () => 'Robo';
const sim = (id, s, me, mv) => { const t = clone(s); if (G[id].move(t, me, mv, NM) === false) return null; return t; };
const pickR = a => a[rand(a.length)];
const BOT_LEVELS = { easy: { name: 'Robo', emoji: '🤖', label: 'Easy' }, smart: { name: 'Robo Pro', emoji: '🦾', label: 'Smart' } };

// ---- Tic-Tac-Toe: smart = perfect play ----
G.ttt.moves = s => range(9).filter(i => s.b[i] == null);
function tttWin(b) { for (const l of TTT_L) if (b[l[0]] != null && l.every(k => b[k] === b[l[0]])) return b[l[0]]; return b.every(x => x != null) ? -1 : null; }
function tttMM(b, p, me) { const w = tttWin(b); if (w === me) return 10; if (w === -1) return 0; if (w != null) return -10; let best = p === me ? -99 : 99; for (let i = 0; i < 9; i++) if (b[i] == null) { b[i] = p; const v = tttMM(b, 1 - p, me) * 0.9; b[i] = null; best = p === me ? Math.max(best, v) : Math.min(best, v); } return best; }
G.ttt.bot = (s, me, lv) => {
  const ms = G.ttt.moves(s);
  if (lv === 'easy') { const win = ms.find(i => { const b = s.b.slice(); b[i] = me; return tttWin(b) === me; }); if (win != null && Math.random() < .7) return win; const blk = ms.find(i => { const b = s.b.slice(); b[i] = 1 - me; return tttWin(b) === 1 - me; }); if (blk != null && Math.random() < .5) return blk; return pickR(ms); }
  let best = -999, out = []; for (const i of ms) { const b = s.b.slice(); b[i] = me; const v = tttMM(b, 1 - me, me); if (v > best) { best = v; out = [i]; } else if (v === best) out.push(i); } return pickR(out);
};

// ---- Connect Four: smart = alpha-beta search ----
G.c4.moves = s => range(7).filter(c => s.b[c] == null);
function c4Drop(b, col, p) { for (let r = 5; r >= 0; r--) if (b[r * 7 + col] == null) { b[r * 7 + col] = p; return r; } return -1; }
function c4Eval(b, me) {
  let sc = 0; for (let r = 0; r < 6; r++) if (b[r * 7 + 3] === me) sc += 3; else if (b[r * 7 + 3] === 1 - me) sc -= 3;
  const W = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of W) {
    const r3 = r + dr * 3, c3 = c + dc * 3; if (r3 < 0 || r3 > 5 || c3 < 0 || c3 > 6) continue;
    let m = 0, o = 0; for (let k = 0; k < 4; k++) { const v = b[(r + dr * k) * 7 + c + dc * k]; if (v === me) m++; else if (v === 1 - me) o++; }
    if (m && o) continue; if (m === 3) sc += 6; else if (m === 2) sc += 2; if (o === 3) sc -= 8; else if (o === 2) sc -= 2;
  }
  return sc;
}
function c4AB(b, depth, a, bb, p, me) {
  const ms = [3, 2, 4, 1, 5, 0, 6].filter(c => b[c] == null);
  if (!ms.length) return 0;
  if (!depth) return c4Eval(b, me);
  let best = p === me ? -1e9 : 1e9;
  for (const c of ms) {
    const r = c4Drop(b, c, p);
    let v; if (lineLen(b, 6, 7, r, c) >= 4) v = (p === me ? 1 : -1) * (1e6 + depth); else v = c4AB(b, depth - 1, a, bb, 1 - p, me);
    b[r * 7 + c] = null;
    if (p === me) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); bb = Math.min(bb, v); }
    if (a >= bb) break;
  }
  return best;
}
G.c4.bot = (s, me, lv) => {
  const ms = G.c4.moves(s);
  const wins = p => ms.filter(c => { const b = s.b.slice(); const r = c4Drop(b, c, p); return lineLen(b, 6, 7, r, c) >= 4; });
  if (lv === 'easy') { const w = wins(me); if (w.length && Math.random() < .8) return w[0]; const bl = wins(1 - me); if (bl.length && Math.random() < .5) return bl[0]; return pickR(ms); }
  let best = -1e9, out = [];
  for (const c of ms) { const b = s.b.slice(); const r = c4Drop(b, c, me); const v = lineLen(b, 6, 7, r, c) >= 4 ? 1e7 : c4AB(b, 4, -1e9, 1e9, 1 - me, me); if (v > best) { best = v; out = [c]; } else if (v === best) out.push(c); }
  return pickR(out);
};

// ---- Gomoku: pattern scoring ----
G.gomoku.moves = s => { const out = []; const any = s.b.some(x => x != null); for (let i = 0; i < 169; i++) { if (s.b[i] != null) continue; if (!any) { if (i === 84) out.push(i); continue; } const r = Math.floor(i / 13), c = i % 13; let near = false; for (let dr = -2; dr <= 2 && !near; dr++) for (let dc = -2; dc <= 2; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 13 && cc >= 0 && cc < 13 && s.b[rr * 13 + cc] != null) { near = true; break; } } if (near) out.push(i); } return out; };
function gmScore(b, i, p) { const r = Math.floor(i / 13), c = i % 13; b[i] = p; let sc = 0; for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { let k = 1, open = 0; for (const sg of [1, -1]) { let rr = r + dr * sg, cc = c + dc * sg; while (rr >= 0 && rr < 13 && cc >= 0 && cc < 13 && b[rr * 13 + cc] === p) { k++; rr += dr * sg; cc += dc * sg; } if (rr >= 0 && rr < 13 && cc >= 0 && cc < 13 && b[rr * 13 + cc] == null) open++; } sc += k >= 5 ? 1e6 : open === 0 ? 0 : Math.pow(10, k) * open; } b[i] = null; return sc; }
G.gomoku.bot = (s, me, lv) => {
  const ms = G.gomoku.moves(s), b = s.b.slice();
  const sc = ms.map(i => ({ i, a: gmScore(b, i, me), d: gmScore(b, i, 1 - me) }));
  const win = sc.find(x => x.a >= 1e6); if (win && (lv === 'smart' || Math.random() < .7)) return win.i;
  if (lv === 'easy') { if (Math.random() < .35) return pickR(ms); const top = sc.map(x => ({ i: x.i, v: x.a + x.d * 0.3 })).sort((p, q) => q.v - p.v).slice(0, 6); return pickR(top).i; }
  const block = sc.filter(x => x.d >= 1e6); if (block.length) return block[0].i;
  let best = -1, out = ms[0]; for (const x of sc) { const v = x.a * 1.15 + x.d + Math.random() * 5; if (v > best) { best = v; out = x.i; } } return out;
};

// ---- Checkers: material + one-reply lookahead ----
G.checkers.moves = (s, me) => ckLegal(s, me);
function ckVal(s, me) { if (s.winners) return s.winners.includes(me) ? 1e4 : -1e4; let v = 0; s.b.forEach((p, i) => { if (!p) return; const w = (p.k ? 1.7 : 1) + (p.k ? 0 : (p.p === 0 ? (7 - (i >> 3)) : (i >> 3)) * 0.04); v += p.p === me ? w : -w; }); return v; }
function ckPlay(s, me, depthReply) { // returns best value for 'me' to move from s (follows chains)
  const ms = G.checkers.moves(s, me); if (!ms.length) return -1e4;
  let best = -1e9;
  for (const m of ms) { const t = sim('checkers', s, me, m); if (!t) continue; let v; if (t.winners) v = ckVal(t, me); else if (t.turn === me) v = ckPlay(t, me, depthReply); else v = depthReply ? -ckPlay(t, 1 - me, 0) : ckVal(t, me); best = Math.max(best, v); }
  return best;
}
G.checkers.bot = (s, me, lv) => {
  const ms = G.checkers.moves(s, me);
  if (lv === 'easy') { const caps = ms.filter(m => m.cap != null); return caps.length && Math.random() < .8 ? pickR(caps) : pickR(ms); }
  let best = -1e9, out = [];
  for (const m of ms) { const t = sim('checkers', s, me, m); if (!t) continue; let v; if (t.winners) v = ckVal(t, me); else if (t.turn === me) v = ckPlay(t, me, 1); else v = -ckPlay(t, 1 - me, 0); v += Math.random() * 0.05; if (v > best) { best = v; out = [m]; } }
  return out[0] || pickR(ms);
};

// ---- Reversi: positional weights + mobility ----
const RV_W = [100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5, 5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100];
G.reversi.moves = (s, me) => rvMoves(s.b, me);
G.reversi.bot = (s, me, lv) => {
  const ms = rvMoves(s.b, me);
  if (lv === 'easy') return Math.random() < .6 ? pickR(ms) : ms.reduce((a, b) => rvFlips(s.b, b, me).length > rvFlips(s.b, a, me).length ? b : a);
  let best = -1e9, out = ms[0];
  for (const i of ms) { const t = sim('reversi', s, me, i); if (!t) continue; let v = 0; t.b.forEach((x, k) => { if (x === me) v += RV_W[k]; else if (x === 1 - me) v -= RV_W[k]; }); v -= rvMoves(t.b, 1 - me).length * 3; if (t.winners) v = t.winners.includes(me) ? 1e6 : -1e6; if (v > best) { best = v; out = i; } }
  return out;
};

// ---- Mancala: greedy with extra-turn chasing + reply check ----
G.mancala.moves = (s, me) => (me === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]).filter(i => s.p[i] > 0);
function mcVal(t, me) { const ms = me === 0 ? 6 : 13, os = me === 0 ? 13 : 6; if (t.winners) return t.winners.includes(me) ? 1e4 : (t.winners.length ? -1e4 : 0); return t.p[ms] - t.p[os]; }
function mcBest(s, me, depth) { const ms = G.mancala.moves(s, me); if (!ms.length) return mcVal(s, me); let best = -1e9; for (const i of ms) { const t = sim('mancala', s, me, i); if (!t) continue; let v; if (t.winners || !depth) v = mcVal(t, me); else if (t.turn === me) v = mcBest(t, me, depth - 1) + 0.5; else v = -mcBest(t, 1 - me, depth - 1); best = Math.max(best, v); } return best; }
G.mancala.bot = (s, me, lv) => {
  const ms = G.mancala.moves(s, me);
  if (lv === 'easy') { const extra = ms.find(i => { const t = sim('mancala', s, me, i); return t && !t.winners && t.turn === me; }); return extra != null && Math.random() < .6 ? extra : pickR(ms); }
  let best = -1e9, out = ms[0];
  for (const i of ms) { const t = sim('mancala', s, me, i); if (!t) continue; let v; if (t.winners) v = mcVal(t, me); else if (t.turn === me) v = mcBest(t, me, 3) + 0.5; else v = -mcBest(t, 1 - me, 3); if (v > best) { best = v; out = i; } }
  return out;
};

// ---- Dots & Boxes: grab boxes, never hand over a 3-sided box if avoidable ----
G.dots.moves = s => [...s.hz.map((v, i) => v == null ? { kind: 'hz', idx: i } : null), ...s.vt.map((v, i) => v == null ? { kind: 'vt', idx: i } : null)].filter(Boolean);
function dotsSides(s, br, bc) { const N = s.N; return (s.hz[br * N + bc] != null) + (s.hz[(br + 1) * N + bc] != null) + (s.vt[br * (N + 1) + bc] != null) + (s.vt[br * (N + 1) + bc + 1] != null); }
function dotsGift(s) { let k = 0; for (let r = 0; r < s.N; r++) for (let c = 0; c < s.N; c++) if (s.box[r * s.N + c] == null && dotsSides(s, r, c) === 3) k++; return k; }
G.dots.bot = (s, me, lv) => {
  const ms = G.dots.moves(s);
  const scored = ms.map(m => { const t = sim('dots', s, me, m); return { m, got: t ? t.score[me] - s.score[me] : 0, gift: t ? dotsGift(t) : 9 }; });
  const grab = scored.filter(x => x.got > 0); if (grab.length && (lv === 'smart' || Math.random() < .75)) return pickR(grab).m;
  if (lv === 'easy') return pickR(ms);
  const safe = scored.filter(x => x.gift === 0); if (safe.length) return pickR(safe).m;
  const min = Math.min(...scored.map(x => x.gift)); return pickR(scored.filter(x => x.gift === min)).m;
};

// ---- Chess: smart = short alpha-beta search with capture follow-up; easy = grabs pieces, otherwise wanders ----
const CH_V = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const CH_CENTER = range(64).map(i => { const r = i >> 3, c = i & 7; return 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); }); // 0 edge .. 3 centre
function chEval(b, col) { // positive = good for col
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    let x = CH_V[p[1]];
    if (p[1] === 'N' || p[1] === 'B') x += CH_CENTER[i] * 6;
    else if (p[1] === 'P') x += (p[0] === 'w' ? 6 - (i >> 3) : (i >> 3) - 1) * 6 + CH_CENTER[i] * 3;
    else if (p[1] === 'Q') x += CH_CENTER[i] * 2;
    v += p[0] === col ? x : -x;
  }
  return v;
}
const chOpp = col => (col === 'w' ? 'b' : 'w');
const chNode = s => ({ b: s.b.slice(), castle: { ...s.castle }, ep: s.ep, cap: { w: [], b: [] } });
const chGain = (b, m) => (m.ep ? 100 : (b[m.to] ? CH_V[b[m.to][1]] : 0)) * 10 - CH_V[b[m.from][1]] / 10 + (b[m.from][1] === 'P' && (m.to < 8 || m.to >= 56) ? 8000 : 0);
const chOrder = (b, ms) => ms.map(m => ({ m, g: chGain(b, m) })).sort((x, y) => y.g - x.g).map(x => x.m);
function chQuiet(s, col, a, bb, qd) { // follow captures only, so a search never ends in the middle of a trade
  const stand = chEval(s.b, col); if (stand >= bb) return stand; if (stand > a) a = stand; if (!qd) return a;
  const caps = chOrder(s.b, chLegal(s, col).filter(m => s.b[m.to] || m.ep));
  for (const m of caps) { const t = chNode(s); chApply(t, m); const v = -chQuiet(t, chOpp(col), -bb, -a, qd - 1); if (v >= bb) return v; if (v > a) a = v; }
  return a;
}
function chSearch(s, col, depth, a, bb, ply) {
  const ms = chLegal(s, col);
  if (!ms.length) return chAttacked(s.b, s.b.indexOf(col + 'K'), chOpp(col)) ? -1e6 + ply : 0; // checkmated / stalemate
  if (!depth) return chQuiet(s, col, a, bb, 3);
  for (const m of chOrder(s.b, ms)) { const t = chNode(s); chApply(t, m); const v = -chSearch(t, chOpp(col), depth - 1, -bb, -a, ply + 1); if (v >= bb) return v; if (v > a) a = v; }
  return a;
}
G.chess.moves = (s, me) => chLegal(s, me === s.white ? 'w' : 'b');
G.chess.bot = (s, me, lv) => {
  const col = me === s.white ? 'w' : 'b', ms = chLegal(s, col); if (!ms.length) return null;
  const pick = m => ({ from: m.from, to: m.to });
  const mates = ms.filter(m => { const t = chNode(s); chApply(t, m); return !chLegal(t, chOpp(col)).length && chAttacked(t.b, t.b.indexOf(chOpp(col) + 'K'), col); });
  if (lv === 'easy') {
    if (mates.length && Math.random() < .6) return pick(mates[0]);
    const caps = ms.filter(m => s.b[m.to] || m.ep);
    if (caps.length && Math.random() < .6) return pick(chOrder(s.b, caps)[0]);
    return pick(pickR(ms));
  }
  if (mates.length) return pick(mates[0]);
  let best = -1e9, out = [];
  for (const m of chOrder(s.b, ms)) {
    const t = chNode(s); chApply(t, m);
    let v = -chSearch(t, chOpp(col), 1, -1e9, 1e9, 1) + Math.random() * 8;
    const key = chKey(t, chOpp(col)); if (s.rep && s.rep[key] >= 2 && v > 0) v -= 300; // don't throw away a winning game by repeating
    if (v > best) { best = v; out = [m]; }
  }
  return pick(out[0]);
};

// ---- Battleship: smart = hunt with a ship-fitting heat map, then finish off wounded ships ----
function bsKnown(s, me) { // only what the shooter can see: hits, misses, and which ships are sunk
  const o = 1 - me, shots = s.shots[o];
  const sunkShips = s.ships[o].filter(sh => sh.every(k => shots[k] === 2));
  const sunkCells = new Set(sunkShips.flat());
  const open = range(100).filter(k => shots[k] === 2 && !sunkCells.has(k)); // hits on ships still afloat
  const left = BS_SHIPS.slice(); sunkShips.forEach(sh => { const j = left.indexOf(sh.length); if (j >= 0) left.splice(j, 1); });
  return { shots, open, left, sunkCells };
}
const bsNbr = k => { const r = k / 10 | 0, c = k % 10, o = []; if (r > 0) o.push(k - 10); if (r < 9) o.push(k + 10); if (c > 0) o.push(k - 1); if (c < 9) o.push(k + 1); return o; };
function bsHeat(kn) {
  const heat = Array(100).fill(0), openSet = new Set(kn.open);
  for (const len of kn.left) for (let hz = 0; hz < 2; hz++) for (let r = 0; r < (hz ? 10 : 11 - len); r++) for (let c = 0; c < (hz ? 11 - len : 10); c++) {
    const cells = range(len).map(q => hz ? r * 10 + c + q : (r + q) * 10 + c);
    if (cells.some(k => kn.shots[k] === 1 || kn.sunkCells.has(k))) continue;
    const covers = cells.filter(k => openSet.has(k)).length;
    const w = kn.open.length ? (covers ? 1 + covers * 20 : 0) : 1;
    cells.forEach(k => { if (!kn.shots[k]) heat[k] += w; });
  }
  return heat;
}
G.battleship.bot = (s, me, lv) => {
  if (s.phase === 'setup') return s.ready[me] ? null : 'ready';
  const kn = bsKnown(s, me), free = range(100).filter(k => !kn.shots[k]); if (!free.length) return null;
  if (lv === 'easy') {
    if (kn.open.length && Math.random() < .6) { const nb = [...new Set(kn.open.flatMap(bsNbr))].filter(k => !kn.shots[k]); if (nb.length) return pickR(nb); }
    return pickR(free);
  }
  const heat = bsHeat(kn);
  let best = -1, out = [];
  for (const k of free) { const v = heat[k] + (!kn.open.length && ((k / 10 | 0) + k % 10) % 2 ? 0.5 : 0); if (v > best) { best = v; out = [k]; } else if (v === best) out.push(k); }
  return pickR(out);
};

// ---- Pig: smart banks around 20 points (and chases the win when someone is close); easy banks early ----
G.pig.bot = (s, me, lv) => {
  if (!s.tt) return 'roll';
  const mine = s.scores[me], need = s.goal - mine, them = Math.max(...s.scores.filter((_, i) => i !== me));
  if (lv === 'easy') return s.tt >= 8 + rand(8) ? 'hold' : 'roll';
  if (them >= s.goal - 8 && s.tt < need) return 'roll'; // they're about to win: go for it
  const target = Math.min(need, mine < them - 15 ? 25 : 20);
  return s.tt >= target ? 'hold' : 'roll';
};

// ---- Snakes & Ladders: just roll ----
G.snakes.bot = () => 'roll';

// ---- Ludo: smart likes bumping, getting home, launching and keeping tokens safe ----
function ldDanger(s, me, abs) { // can another player land on this ring square with one roll?
  const n = s.tok.length;
  for (let j = 0; j < n; j++) if (j !== me) for (const x of s.tok[j]) { if (x < 0 || x >= 40) continue; const d = (abs - ldAbs(n, j, x) + 40) % 40; if (d >= 1 && d <= 6) return true; }
  return false;
}
G.ludo.bot = (s, me, lv) => {
  if (s.phase === 'roll') return 'roll';
  const n = s.tok.length, ok = [0, 1, 2].filter(t => ldCan(s, me, t, s.die)); if (!ok.length) return null;
  const score = t => {
    const p = s.tok[me][t], q = p === -1 ? 0 : Math.min(p + s.die, LFIN); let v = q * 0.5;
    if (q < 40) { const a = ldAbs(n, me, q); for (let j = 0; j < n; j++) if (j !== me && s.tok[j].some(x => x >= 0 && x < 40 && ldAbs(n, j, x) === a)) v += 100; if (ldDanger(s, me, a)) v -= 25; }
    if (q === LFIN) v += 60; else if (q >= 40 && p < 40) v += 30;
    if (p === -1) v += 40;
    if (p >= 0 && p < 40 && ldDanger(s, me, ldAbs(n, me, p))) v += 20;
    return v;
  };
  if (lv === 'easy') { const bump = ok.filter(t => score(t) >= 100); return bump.length && Math.random() < .5 ? bump[0] : pickR(ok); }
  return ok.reduce((a, b) => score(b) > score(a) ? b : a);
};

// ---- Crazy Eights: smart saves its 8s and steers to its longest suit ----
G.eights.bot = (s, me, lv) => {
  const hand = s.hands[me], top = s.discard[s.discard.length - 1];
  const can = hand.map((cd, i) => ({ cd, i })).filter(x => x.cd.r === '8' || x.cd.r === top.r || x.cd.s === s.suit);
  if (!can.length) return s.drew ? 'pass' : 'draw';
  const suitCount = (skip) => { const k = {}; SUITS.forEach(su => k[su] = 0); hand.forEach((cd, i) => { if (i !== skip && cd.r !== '8') k[cd.s]++; }); return k; };
  const bestSuit = skip => { const k = suitCount(skip); return SUITS.reduce((a, b) => k[b] > k[a] ? b : a); };
  if (lv === 'easy') { const x = pickR(can); return { play: x.i, suit: x.cd.r === '8' ? (Math.random() < .5 ? bestSuit(x.i) : pickR(SUITS)) : undefined }; }
  const plain = can.filter(x => x.cd.r !== '8');
  if (plain.length) { const k = suitCount(-1); const x = plain.reduce((a, b) => k[b.cd.s] > k[a.cd.s] ? b : a); return { play: x.i }; }
  return { play: can[0].i, suit: bestSuit(can[0].i) };
};

// ---- Memory Match: Robo only remembers cards that have been face up (smart remembers them all, easy about half) ----
G.memory.bot = (s, me, lv) => {
  const live = range(s.cards.length).filter(i => s.owner[i] == null && !s.open.includes(i)); if (!live.length) return null;
  const remembers = i => (s.known || []).includes(i) && (lv === 'smart' || Math.random() < .5);
  const mem = live.filter(remembers), unknown = live.filter(i => !(s.known || []).includes(i));
  if (s.open.length === 1) {
    const a = s.open[0], twin = mem.find(i => s.cards[i] === s.cards[a]);
    if (twin != null) return twin;
    return unknown.length ? pickR(unknown) : pickR(live);
  }
  const pair = mem.find(i => mem.some(j => j !== i && s.cards[j] === s.cards[i]));
  if (pair != null) return pair;
  return unknown.length ? pickR(unknown) : pickR(live);
};

// ---- Rock Paper Scissors: easy is random; smart notices a favourite throw (never peeks at this round) ----
G.rps.bot = (s, me, lv) => {
  if (lv === 'smart' && s.hist && s.hist.length >= 2 && Math.random() < .6) {
    const k = [0, 0, 0]; s.hist.slice(-6).forEach(r => k[r[1 - me]]++);
    const fav = k.indexOf(Math.max(...k)); return (fav + 1) % 3; // what beats their favourite
  }
  return rand(3);
};

// ---- Code Breaker: Robo makes a random code, then only guesses codes that fit every clue so far ----
const CB_ALL = range(CB.length ** 4).map(n => [n % 6, (n / 6 | 0) % 6, (n / 36 | 0) % 6, (n / 216 | 0) % 6]);
G.codebreaker.bot = (s, me, lv) => {
  if (s.phase === 'set') return s.code[me] ? null : { set: range(4).map(() => rand(CB.length)) };
  const hist = s.guesses[me], clues = lv === 'smart' ? hist : hist.slice(-2); // easy only keeps the last two clues in mind
  if (!hist.length) return { guess: lv === 'smart' ? [0, 0, 1, 1] : range(4).map(() => rand(CB.length)) };
  const fits = CB_ALL.filter(code => clues.every(g => { const [b, w] = cbScore(g.g, code); return b === g.b && w === g.w; }) && !hist.some(g => g.g.join() === code.join()));
  return { guess: fits.length ? pickR(fits) : range(4).map(() => rand(CB.length)) };
};

// ---- driver: whichever human is looking at the room makes the robot's move ----
let botTimer = null, botKey = '';
function maybeBot() {
  const row = cur; if (!row || row.missing || row.status !== 'playing' || !row.state || row.state.winners) return;
  if (seatOf(row) < 0) return;
  const bi = row.players.findIndex((p, i) => p.bot && needs(row, i)); if (bi < 0) return;
  const key = row.code + ':' + row.version; if (botKey === key) return; botKey = key;
  clearTimeout(botTimer);
  botTimer = setTimeout(() => {
    const code = row.code, def = G[row.game], lv = row.players[bi].bot;
    mutate(code, r => {
      const s = r.state; if (!s || s.winners || !needs(r, bi)) return false;
      const mv = def.bot(s, bi, lv); if (mv == null) return false;
      return def.move(s, bi, mv, i => r.players[i] ? r.players[i].name : '?');
    });
  }, 650 + rand(500));
}
