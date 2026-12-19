// ================= Games part 2: word, party & dice games =================
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const QWERTY = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const guessers = (s, n) => range(n).filter(i => i !== s.setter);

// Shared "type a secret word" screen for Hangman & Word Guess
function pickWordUI(c, key, opts) {
  const s = c.s;
  if (c.me !== s.setter) { c.say(`${c.nm(s.setter)} is picking a secret word…`); c.el.append(h('div', { class: 'center', style: { fontSize: '60px' } }, '🤫')); return; }
  c.say('Pick a secret word!');
  c.fixedOnce(key, f => {
    const inp = h('input', { class: 'tin', placeholder: opts.ph, maxlength: opts.max, autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', type: 'text' });
    const hint = opts.hint ? h('input', { class: 'tin', placeholder: 'Hint (optional) e.g. an animal', maxlength: 30 }) : null;
    const go = () => {
      const w = inp.value.toUpperCase().replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim();
      if (!opts.ok(w)) return toast(opts.err);
      c.act(s => { if (s.phase !== 'pick' || s.setter !== c.me) return false; s.word = w; s.hint = hint ? hint.value.trim().slice(0, 30) : ''; s.phase = 'guess'; });
    };
    f.append(h('div', { class: 'panel' }, h('p', { class: 'muted', style: { marginTop: 0 } }, opts.help), h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, inp, hint, h('button', { class: 'btn', onclick: go }, 'Lock it in 🔒'))));
  });
}

// ---------- 10. Hangman (Balloon Pop) ----------
reg({
  id: 'hangman', name: 'Hangman', emoji: '🎈', min: 2, max: 3, blurb: 'Guess the secret word before all the balloons pop.',
  init: (n, p) => { const setter = p ? (p.setter + 1) % n : 0; return { phase: 'pick', setter, word: '', hint: '', guessed: [], wrong: 0, max: 6, turn: setter, winners: null }; },
  needs: (s, i) => s.phase === 'pick' ? i === s.setter : i !== s.setter,
  render(c) {
    const s = c.s;
    if (s.phase === 'pick') return pickWordUI(c, 'hm-pick', { ph: 'Secret word or phrase', max: 20, hint: true, ok: w => /[A-Z]/.test(w) && w.replace(/ /g, '').length >= 3, err: 'Use at least 3 letters', help: 'Type a word (or short phrase). The others will guess letters — 6 wrong guesses and the balloons are gone!' });
    const isSetter = c.me === s.setter;
    if (isSetter && !s.winners) c.say('Watch them guess your word! 👀');
    c.el.append(h('div', { class: 'balloons' }, '🎈'.repeat(s.max - s.wrong) + '💨'.repeat(s.wrong)));
    if (s.hint) c.el.append(h('p', { class: 'center muted' }, 'Hint: ', h('b', null, s.hint)));
    c.el.append(h('div', { class: 'word' }, s.word.split('').map(ch => ch === ' ' ? h('span', { class: 'sp' }) : h('span', { style: !s.guessed.includes(ch) && (isSetter || s.winners) ? { color: 'var(--dim)' } : null }, s.guessed.includes(ch) || isSetter || s.winners ? ch : ''))));
    const guess = L => c.act(s => {
      if (s.winners || s.phase !== 'guess' || c.me === s.setter || s.guessed.includes(L)) return false;
      s.guessed.push(L);
      if (!s.word.includes(L)) { s.wrong++; s.msg = `${c.nm(c.me)} guessed ${L} — pop! 💨`; } else s.msg = `${c.nm(c.me)} found ${L}!`;
      if (s.word.replace(/ /g, '').split('').every(ch => s.guessed.includes(ch))) { s.winners = guessers(s, c.n); s.msg = 'Solved it! 🎉'; }
      else if (s.wrong >= s.max) { s.winners = [s.setter]; s.msg = `All popped! The word was ${s.word}.`; }
    });
    c.el2.append(h('div', { class: 'kbd' }, ALPHA.map(L => { const used = s.guessed.includes(L); return h('button', { class: used ? (s.word.includes(L) ? 'g' : 'x') : '', disabled: used || !c.my, onclick: () => guess(L) }, L); })));
  }
});

// ---------- 11. Memory Match ----------
const MEM_EMO = ['🐶', '🐱', '🦁', '🐸', '🐵', '🦄', '🐙', '🐢', '🦋', '🐞', '🐳', '🦊'];
reg({
  id: 'memory', name: 'Memory Match', emoji: '🃏', min: 2, max: 3, blurb: 'Flip two cards — find matching pairs.',
  init: (n, p) => { const pairs = n === 3 ? 10 : 8, f = firstOf(n, p); const em = shuffle(MEM_EMO.slice()).slice(0, pairs); const cards = shuffle([...em, ...em]); return { cards, owner: Array(cards.length).fill(null), open: [], pending: [], known: [], score: Array(n).fill(0), turn: f, first: f, winners: null }; },
  score: (s, i) => s.score[i],
  render(c) {
    const s = c.s, cols = 4, rows = s.cards.length / 4;
    const flip = i => c.act(s => G.memory.move(s, c.me, i, c.nm));
    c.el.append(grid(rows, cols, (r, col) => {
      const i = r * cols + col, up = s.owner[i] != null || s.open.includes(i) || s.pending.includes(i);
      return h('button', { class: 'cell' + (up ? '' : ' back') + (s.pending.includes(i) ? ' pend' : ''), style: s.owner[i] != null ? { background: SEAT[s.owner[i]] + '66' } : null, onclick: () => c.my && !up && flip(i) }, up ? s.cards[i] : null);
    }, 'memo'));
  }
});

// Shared move rules (used by the cards and by Robo). mv = card index to flip.
// s.known lists every card that has been face up, so Robo only "remembers" what everyone has seen.
G.memory.move = function (s, me, i, nm) {
  if (s.winners || s.turn !== me || !(i >= 0 && i < s.cards.length) || s.owner[i] != null || s.open.includes(i)) return false;
  s.pending = []; s.open.push(i); s.msg = null;
  s.known = s.known || []; if (!s.known.includes(i)) s.known.push(i);
  if (s.open.length === 2) {
    const [a, b] = s.open;
    if (s.cards[a] === s.cards[b]) { s.owner[a] = s.owner[b] = me; s.score[me]++; s.open = []; s.msg = `${nm(me)} found a pair — go again!`; if (s.owner.every(x => x != null)) s.winners = topScorers(s.score); }
    else { s.pending = s.open; s.open = []; s.turn = (me + 1) % s.score.length; s.msg = 'No match!'; }
  }
};

// ---------- 12. Rock Paper Scissors ----------
const RPS = ['✊', '✋', '✌️'], RPSN = ['Rock', 'Paper', 'Scissors'];
reg({
  id: 'rps', name: 'Rock Paper Scissors', emoji: '✊', min: 2, max: 2, blurb: 'Pick secretly — first to 3 wins.',
  init: () => ({ picks: [null, null], wins: [0, 0], last: null, round: 1, turn: null, winners: null }),
  needs: (s, i) => s.picks[i] == null,
  score: (s, i) => s.wins[i],
  render(c) {
    const s = c.s;
    if (s.last) {
      const [a, b] = s.last.picks;
      c.el.append(h('div', { class: 'panel center' }, h('div', { class: 'muted' }, 'Last round'), h('div', { class: 'row c', style: { gap: '18px', alignItems: 'flex-end' } },
          h('div', { class: 'center' }, h('div', { style: { fontSize: '50px' } }, RPS[a]), h('div', { class: 'muted' }, c.players[0].emoji, ' ', c.nm(0))),
          h('div', { style: { fontSize: '20px', paddingBottom: '28px' } }, 'vs'),
          h('div', { class: 'center' }, h('div', { style: { fontSize: '50px' } }, RPS[b]), h('div', { class: 'muted' }, c.players[1].emoji, ' ', c.nm(1)))),
        h('b', null, s.last.r < 0 ? 'Tie!' : `${c.nm(s.last.r)} wins the round (${RPSN[s.last.picks[s.last.r]]})`)));
    }
    if (s.winners) return;
    c.el.append(h('h3', { class: 'center mt' }, `Round ${s.round} — first to 3`));
    if (c.me < 0) return;
    if (s.picks[c.me] != null) { c.el.append(h('p', { class: 'center' }, `You picked ${RPS[s.picks[c.me]]} — waiting for ${c.nm(1 - c.me)}…`)); return; }
    c.el.append(h('div', { class: 'row c mt' }, RPS.map((e, x) => h('button', {
      class: 'rps', onclick: () => c.act(s => G.rps.move(s, c.me, x, c.nm))
    }, e))));
  }
});

// Shared move rules (used by the buttons and by Robo). mv = 0 rock, 1 paper, 2 scissors.
G.rps.move = function (s, me, x, nm) {
  if (s.winners || s.picks[me] != null || ![0, 1, 2].includes(x)) return false;
  s.picks[me] = x;
  if (s.picks.every(v => v != null)) {
    const [a, b] = s.picks, r = a === b ? -1 : ((a - b + 3) % 3 === 1 ? 0 : 1);
    if (r >= 0) s.wins[r]++;
    s.last = { picks: [a, b], r }; s.picks = [null, null]; s.round++;
    s.hist = (s.hist || []).concat([[a, b]]).slice(-10);
    if (r >= 0 && s.wins[r] >= 3) s.winners = [r];
  }
};

// ---------- 13. Word Guess ----------
function wgScore(g, w) {
  const res = Array(g.length).fill('x'), left = {};
  for (let i = 0; i < g.length; i++) { if (g[i] === w[i]) res[i] = 'g'; else left[w[i]] = (left[w[i]] || 0) + 1; }
  for (let i = 0; i < g.length; i++) { if (res[i] !== 'g' && left[g[i]]) { res[i] = 'y'; left[g[i]]--; } }
  return res;
}
reg({
  id: 'wordguess', name: 'Word Guess', emoji: '🟩', min: 2, max: 3, blurb: 'Wordle-style: crack the secret word in 6 tries.',
  init: (n, p) => { const setter = p ? (p.setter + 1) % n : 0; return { phase: 'pick', setter, word: '', guesses: [], max: 6, turn: setter, winners: null }; },
  needs: (s, i) => s.phase === 'pick' ? i === s.setter : i !== s.setter,
  render(c) {
    const s = c.s, ui = c.ui;
    if (s.phase === 'pick') return pickWordUI(c, 'wg-pick', { ph: '3–7 letter word', max: 7, ok: w => /^[A-Z]{3,7}$/.test(w), err: 'One word, 3–7 letters', help: 'Pick a word with 3–7 letters. Guessers get 6 tries; green = right spot, yellow = in the word.' });
    const L = s.word.length; ui.cur = ui.cur || '';
    const isSetter = c.me === s.setter;
    if (isSetter && !s.winners) c.say('Watch them crack your word: ' + s.word);
    const rows = [];
    for (let r = 0; r < s.max; r++) {
      const g = s.guesses[r];
      const word = g ? g.w : (r === s.guesses.length && c.my ? ui.cur : '');
      const sc = g ? wgScore(g.w, s.word) : null;
      for (let k = 0; k < L; k++) rows.push(h('div', { class: sc ? sc[k] : '' }, word[k] || ''));
    }
    c.el.append(h('div', { class: 'wg', style: { gridTemplateColumns: `repeat(${L},46px)` } }, rows));
    if (s.guesses.length) c.el.append(h('p', { class: 'center muted', style: { fontSize: '12px' } }, s.guesses.map(g => c.nm(g.by)).join(' → ')));
    if (s.winners) { c.el.append(h('p', { class: 'center' }, 'The word was ', h('b', null, s.word))); return; }
    if (!c.my) return;
    const best = {};
    for (const g of s.guesses) wgScore(g.w, s.word).forEach((v, k) => { const ch = g.w[k], o = best[ch]; if (v === 'g' || (v === 'y' && o !== 'g') || (!o)) best[ch] = v; });
    const key = ch => { if (ui.cur.length < L) { ui.cur += ch; render(); } };
    const submit = () => {
      if (ui.cur.length !== L) return toast(`Needs ${L} letters`);
      const g = ui.cur; ui.cur = '';
      c.act(s => {
        if (s.winners || s.phase !== 'guess' || c.me === s.setter) return false;
        s.guesses.push({ w: g, by: c.me });
        if (g === s.word) { s.winners = guessers(s, c.n); s.msg = `${c.nm(c.me)} cracked it! 🎉`; }
        else if (s.guesses.length >= s.max) { s.winners = [s.setter]; s.msg = 'Out of guesses!'; }
      });
    };
    const kb = h('div', { class: 'kbd' });
    QWERTY.forEach((row, ri) => {
      if (ri === 2) kb.append(h('button', { class: 'wide', onclick: submit }, 'ENTER'));
      row.split('').forEach(ch => kb.append(h('button', { class: best[ch] || '', onclick: () => key(ch) }, ch)));
      if (ri === 2) kb.append(h('button', { class: 'wide', onclick: () => { ui.cur = ui.cur.slice(0, -1); render(); } }, '⌫'));
      kb.append(h('div', { style: { flexBasis: '100%', height: 0 } }));
    });
    c.el2.append(kb);
  }
});

// ---------- 14. Pig (dice) ----------
reg({
  id: 'pig', name: 'Pig', emoji: '🐷', min: 2, max: 3, blurb: 'Roll to build points — but a 1 wipes your turn! First to 50.',
  init: (n, p) => { const f = firstOf(n, p); return { scores: Array(n).fill(0), tt: 0, roll: null, goal: 50, turn: f, first: f, winners: null }; },
  score: (s, i) => s.scores[i],
  render(c) {
    const s = c.s, n = c.n;
    c.el.append(h('div', { class: 'panel center' },
      h('div', { class: 'dice' }, s.roll ? DICE[s.roll] : '🎲'),
      h('div', { class: 'mt' }, 'This turn: ', h('b', { style: { fontSize: '22px' } }, s.tt), ' points'),
      h('div', { class: 'muted' }, `First to ${s.goal} wins`)));
    if (!c.my) return;
    c.el2.append(h('div', { class: 'row c mt' },
      h('button', { class: 'btn', onclick: () => c.act(s => G.pig.move(s, c.me, 'roll', c.nm)) }, '🎲 Roll'),
      h('button', { class: 'btn good', disabled: !s.tt, onclick: () => c.act(s => G.pig.move(s, c.me, 'hold', c.nm)) }, '✋ Hold')));
  }
});

// Shared move rules (used by the buttons and by Robo). mv = 'roll' or 'hold'.
G.pig.move = function (s, me, mv, nm) {
  if (s.winners || s.turn !== me) return false;
  const n = s.scores.length;
  if (mv === 'roll') {
    const d = 1 + rand(6); s.roll = d;
    if (d === 1) { s.tt = 0; s.msg = `${nm(me)} rolled a 1 — turn over! 🐷`; s.turn = (s.turn + 1) % n; }
    else { s.tt += d; s.msg = null; if (s.scores[me] + s.tt >= s.goal) { s.scores[me] += s.tt; s.tt = 0; s.winners = [me]; } }
    return;
  }
  if (mv !== 'hold' || !s.tt) return false;
  s.scores[me] += s.tt; s.msg = `${nm(me)} banked ${s.tt}.`; s.tt = 0; s.roll = null; s.turn = (s.turn + 1) % n;
};

// ---------- 15. Snakes & Ladders ----------
const LAD = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
const SNK = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };
reg({
  id: 'snakes', name: 'Snakes & Ladders', emoji: '🐍', min: 2, max: 3, blurb: 'Climb ladders, dodge snakes, reach 100.',
  init: (n, p) => { const f = firstOf(n, p); return { pos: Array(n).fill(0), roll: null, turn: f, first: f, winners: null }; },
  score: (s, i) => s.pos[i] || 'start',
  render(c) {
    const s = c.s;
    c.el.append(grid(10, 10, (rr, cc) => {
      const fb = 9 - rr, num = fb * 10 + (fb % 2 === 0 ? cc + 1 : 10 - cc);
      const here = s.pos.map((p, i) => p === num ? i : -1).filter(i => i >= 0);
      return h('div', { class: 'cell', style: { background: LAD[num] ? '#2f7d4f' : SNK[num] ? '#8c2f39' : ((rr + cc) % 2 ? '#3a4080' : '#454c94') } },
        h('div', { class: 'n' }, num), h('div', { class: 'ic' }, LAD[num] ? '🪜' + LAD[num] : SNK[num] ? '🐍' + SNK[num] : (num === 100 ? '🏁' : '')),
        h('div', { class: 'tk' }, here.map(i => c.players[i].emoji)));
    }, 'snl'));
    c.el2.append(h('div', { class: 'center mt' }, h('div', { class: 'dice' }, s.roll ? DICE[s.roll] : '🎲')));
    if (c.my) c.el2.append(h('div', { class: 'row c' }, h('button', { class: 'btn', onclick: () => c.act(s => G.snakes.move(s, c.me, 'roll', c.nm)) }, '🎲 Roll')));
  }
});

// Shared move rules (used by the button and by Robo). The only move is 'roll'.
G.snakes.move = function (s, me, mv, nm) {
  if (s.winners || s.turn !== me || mv !== 'roll') return false;
  const d = 1 + rand(6); s.roll = d; let p = s.pos[me] + d, m = `${nm(me)} rolled ${d}`;
  if (p > 100) { m += ' — need exactly ' + (100 - s.pos[me]) + ' to finish!'; p = s.pos[me]; }
  else if (LAD[p]) { m += ` and climbed a ladder to ${LAD[p]}! 🪜`; p = LAD[p]; }
  else if (SNK[p]) { m += ` and slid down a snake to ${SNK[p]}. 🐍`; p = SNK[p]; }
  s.pos[me] = p;
  if (p === 100) { s.winners = [me]; s.msg = m; return; }
  if (d === 6) m += ' Rolled a 6 — roll again!'; else s.turn = (s.turn + 1) % s.pos.length;
  s.msg = m;
};

// ---------- 16. Ludo Race ----------
const RING = (() => { const a = []; for (let c = 0; c <= 10; c++) a.push([0, c]); for (let r = 1; r <= 10; r++) a.push([r, 10]); for (let c = 9; c >= 0; c--) a.push([10, c]); for (let r = 9; r >= 1; r--) a.push([r, 0]); return a; })();
const LFIN = 44;
const ldOff = n => n === 2 ? [0, 20] : [0, 13, 26];
const ldAbs = (n, i, p) => (ldOff(n)[i] + p) % 40;
const ldCan = (s, i, t, d) => { const p = s.tok[i][t]; if (p === LFIN) return false; if (p === -1) return d === 6; return true; };
reg({
  id: 'ludo', name: 'Ludo Race', emoji: '🎯', min: 2, max: 3, blurb: 'Roll a 6 to launch, race around, bump others home.',
  init: (n, p) => { const f = firstOf(n, p); return { tok: range(n).map(() => [-1, -1, -1]), die: null, phase: 'roll', turn: f, first: f, winners: null }; },
  score: (s, i) => s.tok[i].filter(x => x === LFIN).length + '/3 🏠',
  render(c) {
    const s = c.s, n = c.n;
    const board = h('div', { class: 'ludo' });
    const starts = ldOff(n);
    RING.forEach(([r, col], k) => {
      const toks = [];
      for (let i = 0; i < n; i++) s.tok[i].forEach((p, t) => { if (p >= 0 && p < 40 && ldAbs(n, i, p) === k) toks.push(h('div', { class: 'tok', style: { background: SEAT[i] } }, t + 1)); });
      const si = starts.indexOf(k);
      board.append(h('div', { class: 'rc', style: { gridRow: String(r + 1), gridColumn: String(col + 1), background: si >= 0 ? SEAT[si] + '99' : null } }, toks));
    });
    board.append(h('div', { class: 'mid' }, range(n).map(i => h('div', { class: 'row', style: { gap: '6px' } },
      h('span', { class: 'sw', style: { width: '12px', height: '12px', borderRadius: '50%', background: SEAT[i], display: 'inline-block' } }),
      h('b', null, c.players[i].emoji, ' ', c.players[i].name),
      h('span', { class: 'muted' }, 'Base: ', s.tok[i].filter(x => x === -1).length, ' · Lane: ', s.tok[i].filter(x => x >= 40 && x < LFIN).length, ' · Home: ', s.tok[i].filter(x => x === LFIN).length))),
      h('div', { class: 'dice', style: { fontSize: '54px' } }, s.die ? DICE[s.die] : '🎲')));
    c.el.append(board);
    if (!c.my) return;
    if (s.phase === 'roll') {
      c.el2.append(h('div', { class: 'row c mt' }, h('button', { class: 'btn', onclick: () => c.act(s => G.ludo.move(s, c.me, 'roll', c.nm)) }, '🎲 Roll')));
      c.el2.append(h('p', { class: 'muted center' }, 'Roll a 6 to move a token out of base. Get all 3 tokens around the board and home!'));
    } else {
      c.say(`You rolled ${s.die} — pick a token`);
      c.el2.append(h('div', { class: 'row c mt' }, [0, 1, 2].map(t => {
        const p = s.tok[c.me][t], ok = ldCan(s, c.me, t, s.die);
        const where = p === -1 ? 'in base' : p === LFIN ? 'home' : p >= 40 ? 'home lane' : 'step ' + (p + 1);
        return h('button', {
          class: 'btn ' + (ok ? '' : 'sec'), disabled: !ok, onclick: () => c.act(s => G.ludo.move(s, c.me, t, c.nm))
        }, h('span', { class: 'tok', style: { background: SEAT[c.me], width: '18px', height: '18px', fontSize: '11px' } }, t + 1), ' ', where);
      })));
    }
  }
});

// Shared move rules (used by the buttons and by Robo). mv = 'roll', or a token number 0-2 to move after rolling.
G.ludo.move = function (s, me, mv, nm) {
  if (s.winners || s.turn !== me) return false;
  const n = s.tok.length;
  if (mv === 'roll') {
    if (s.phase !== 'roll') return false;
    const d = 1 + rand(6); s.die = d;
    const mv2 = [0, 1, 2].filter(t => ldCan(s, me, t, d));
    if (!mv2.length) { s.msg = `${nm(me)} rolled ${d} — no moves.`; if (d !== 6) s.turn = (s.turn + 1) % n; }
    else { s.phase = 'move'; s.msg = null; }
    return;
  }
  const t = mv;
  if (s.phase !== 'move' || ![0, 1, 2].includes(t) || !ldCan(s, me, t, s.die)) return false;
  let q = s.tok[me][t]; q = q === -1 ? 0 : Math.min(q + s.die, LFIN); s.tok[me][t] = q;
  let m = '';
  if (q < 40) { const a = ldAbs(n, me, q); for (let j = 0; j < n; j++) if (j !== me) s.tok[j].forEach((x, u) => { if (x >= 0 && x < 40 && ldAbs(n, j, x) === a) { s.tok[j][u] = -1; m = `${nm(me)} bumped ${nm(j)} back to base! 💥`; } }); }
  if (q === LFIN) m = (m ? m + ' ' : '') + `Token ${t + 1} made it home! 🏠`;
  if (s.tok[me].every(x => x === LFIN)) { s.winners = [me]; s.msg = m; return; }
  s.phase = 'roll';
  if (s.die === 6) m = (m ? m + ' ' : '') + 'Rolled a 6 — roll again!'; else s.turn = (s.turn + 1) % n;
  s.msg = m || null;
};

// ---------- 17. Crazy Eights ----------
const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const cardEl = (cd, cls, on) => h(on ? 'button' : 'div', { class: 'card ' + (cls || '') + (cd && (cd.s === '♥' || cd.s === '♦') ? ' red' : ''), onclick: on }, cd ? [cd.r, h('br'), cd.s] : null);
reg({
  id: 'eights', name: 'Crazy Eights', emoji: '🂡', min: 2, max: 3, blurb: 'Match the suit or number. 8s are wild! Empty your hand to win.',
  init: (n, p) => {
    const f = firstOf(n, p); const deck = shuffle(SUITS.flatMap(s => RANKS.map(r => ({ r, s }))));
    const hands = range(n).map(() => deck.splice(0, 7));
    let top; do { top = deck.pop(); if (top.r === '8') { deck.unshift(top); top = null; } } while (!top);
    return { hands, draw: deck, discard: [top], suit: top.s, drew: false, turn: f, first: f, winners: null };
  },
  score: (s, i) => s.hands[i].length + ' 🂠',
  render(c) {
    const s = c.s, ui = c.ui, top = s.discard[s.discard.length - 1];
    const can = cd => cd.r === '8' || cd.r === top.r || cd.s === s.suit;
    c.el.append(h('div', { class: 'row c', style: { gap: '18px' } },
      h('div', { class: 'center' }, cardEl(null, 'big back'), h('div', { class: 'muted' }, s.draw.length, ' left')),
      h('div', { class: 'center' }, cardEl(top, 'big'), h('div', { class: 'muted' }, 'Suit: ', h('b', { style: { color: s.suit === '♥' || s.suit === '♦' ? 'var(--red)' : 'var(--text)', fontSize: '20px' } }, s.suit)))));
    if (c.me < 0) return;
    const hand = s.hands[c.me];
    const play = (idx, suit) => { ui.eight = null; c.act(s => G.eights.move(s, c.me, { play: idx, suit }, c.nm)); };
    if (ui.eight != null && c.my) {
      c.el2.append(h('div', { class: 'panel center mt' }, h('b', null, 'Crazy 8! Pick the new suit:'), h('div', { class: 'row c mt' }, SUITS.map(su => h('button', { class: 'btn sec', style: { fontSize: '28px', color: su === '♥' || su === '♦' ? 'var(--red)' : 'var(--text)' }, onclick: () => play(ui.eight, su) }, su)))));
    }
    c.el2.append(h('div', { class: 'hand' }, hand.map((cd, i) => cardEl(cd, c.my ? (can(cd) ? 'ok' : 'no') : '', () => { if (!c.my || !can(cd)) return; if (cd.r === '8') { ui.eight = i; render(); } else play(i); }))));
    if (c.my) {
      c.el2.append(h('div', { class: 'row c mt' },
        h('button', { class: 'btn sec', disabled: s.drew, onclick: () => c.act(s => G.eights.move(s, c.me, 'draw', c.nm)) }, '🂠 Draw a card'),
        h('button', { class: 'btn sec', disabled: !s.drew, onclick: () => c.act(s => G.eights.move(s, c.me, 'pass', c.nm)) }, 'Pass ➡️')));
      c.el2.append(h('p', { class: 'muted center' }, s.drew ? 'Play a glowing card or pass.' : 'Play a glowing card, or draw one.'));
    }
  }
});

// Shared move rules (used by the cards and by Robo). mv = { play: cardIndex, suit } (suit only for an 8), 'draw' or 'pass'.
G.eights.move = function (s, me, mv, nm) {
  if (s.winners || s.turn !== me) return false;
  const n = s.hands.length;
  if (mv === 'draw') {
    if (s.drew) return false;
    if (!s.draw.length) { const t = s.discard.pop(); s.draw = shuffle(s.discard); s.discard = [t]; }
    if (s.draw.length) s.hands[me].push(s.draw.pop());
    s.drew = true; return;
  }
  if (mv === 'pass') { if (!s.drew) return false; s.drew = false; s.msg = `${nm(me)} passed.`; s.turn = (s.turn + 1) % n; return; }
  if (!mv || mv.play == null) return false;
  const t = s.discard[s.discard.length - 1], cd = s.hands[me][mv.play];
  if (!cd || !(cd.r === '8' || cd.r === t.r || cd.s === s.suit)) return false;
  if (cd.r === '8' && !SUITS.includes(mv.suit)) return false;
  s.hands[me].splice(mv.play, 1); s.discard.push(cd); s.suit = cd.r === '8' ? mv.suit : cd.s; s.drew = false;
  s.msg = cd.r === '8' ? `${nm(me)} played a crazy 8 — suit is now ${mv.suit}!` : null;
  if (!s.hands[me].length) s.winners = [me]; else s.turn = (s.turn + 1) % n;
  if (s.hands[me].length === 1 && !s.winners) s.msg = (s.msg ? s.msg + ' ' : '') + `${nm(me)} has ONE card left!`;
};

// ---------- 18. Draw & Guess ----------
const DG_WORDS = 'cat,dog,fish,house,tree,sun,moon,star,car,boat,rocket,pizza,apple,banana,snake,bird,flower,cake,robot,dragon,castle,rainbow,ball,shoe,hat,glasses,balloon,train,bike,horse,frog,spider,ghost,crown,guitar,clock,phone,book,chair,bed,cloud,umbrella,turtle,penguin,elephant,giraffe,octopus,whale,dinosaur,ice cream,donut,cookie,burger,kite,tent,volcano,island,bridge,ladder,key,door,lamp,candle,snowman,pumpkin,mushroom,cactus,bee,butterfly,owl,lion,monkey,pirate,sword,bone,cheese,carrot,heart,tooth,soccer ball,basketball,airplane,bus,shark,unicorn,mermaid,alien,cupcake,popcorn,bat,hamburger,sandwich,crab,trophy,present,skateboard,helicopter,lighthouse,spaceship,igloo'.split(',');
const DG_COLORS = ['#111111', '#e53935', '#1e88e5', '#43a047', '#fdd835', '#fb8c00', '#8e24aa', '#6d4c41', '#ffffff'];
const norm = t => t.toLowerCase().replace(/[^a-z]/g, '');
const pick3 = () => shuffle(DG_WORDS.slice()).slice(0, 3);
function dgPaint(cv, strokes, cur) {
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320); x.lineCap = 'round'; x.lineJoin = 'round';
  for (const st of cur ? [...strokes, cur] : strokes) {
    x.strokeStyle = st.c; x.lineWidth = st.w; x.beginPath();
    const p = st.p; x.moveTo(p[0], p[1]); if (p.length === 2) x.lineTo(p[0] + 0.1, p[1]); for (let k = 2; k < p.length; k += 2) x.lineTo(p[k], p[k + 1]); x.stroke();
  }
}
reg({
  id: 'draw', name: 'Draw & Guess', emoji: '🎨', min: 2, max: 3, blurb: 'One draws, everyone else guesses. Super fun!',
  init: (n, p) => ({ phase: 'choose', drawer: p ? (p.drawer + 1) % n : 0, round: 0, rounds: n * 2, opts: pick3(), word: null, strokes: [], guesses: [], score: Array(n).fill(0), turn: 0, winners: null }),
  needs: (s, i) => s.phase === 'choose' ? i === s.drawer : s.phase === 'draw' ? i !== s.drawer : i === s.drawer,
  score: (s, i) => s.score[i],
  render(c) {
    const s = c.s, ui = c.ui, isD = c.me === s.drawer;
    c.el.append(h('p', { class: 'center muted', style: { margin: '0 0 8px' } }, `Round ${Math.min(s.round + 1, s.rounds)} of ${s.rounds} · ${c.players[s.drawer].emoji} ${c.nm(s.drawer)} is drawing`));
    if (s.phase === 'choose') {
      if (!isD) { c.el.append(h('div', { class: 'center', style: { fontSize: '60px' } }, '🤔')); return; }
      c.say('Pick something to draw!');
      c.el.append(h('div', { class: 'row c' }, s.opts.map(w => h('button', { class: 'btn', style: { fontSize: '20px' }, onclick: () => c.act(s => { if (s.phase !== 'choose' || s.drawer !== c.me) return false; s.word = w; s.phase = 'draw'; s.strokes = []; s.guesses = []; s.msg = null; }) }, w))));
      return;
    }
    const showWord = isD || s.phase === 'reveal' || s.winners;
    c.el.append(h('div', { class: 'center', style: { fontSize: '22px', fontWeight: 900, letterSpacing: showWord ? '.05em' : '.3em' } }, showWord ? s.word.toUpperCase() : s.word.replace(/[a-z]/gi, '_ ').trim() + `  (${s.word.replace(/ /g, '').length})`));
    if (isD && s.phase === 'draw') c.say('Draw it! No letters allowed 😉');
    // canvas lives in the persistent area so drawing is never interrupted
    c.fixedOnce('dg' + s.round + s.phase + (isD ? 'd' : 'g'), f => {
      const cv = h('canvas', { class: 'draw', width: 320, height: 320 });
      ui.cv = cv; ui.color = ui.color || '#111111'; ui.w = ui.w || 5;
      f.append(cv);
      if (isD && s.phase === 'draw') {
        const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 320), Math.round((e.clientY - r.top) / r.height * 320)]; };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); ui.cur = { c: ui.color, w: ui.w, p: pt(e) }; dgPaint(cv, ui.strokes || [], ui.cur); });
        cv.addEventListener('pointermove', e => { if (!ui.cur) return; const [x, y] = pt(e), p = ui.cur.p; if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 3 || p.length > 600) return; p.push(x, y); dgPaint(cv, ui.strokes || [], ui.cur); });
        const end = () => { if (!ui.cur) return; const st = ui.cur; ui.cur = null; ui.strokes = [...(ui.strokes || []), st]; c.act(s => { if (s.phase !== 'draw' || s.drawer !== c.me) return false; s.strokes.push(st); if (s.strokes.length > 300) s.strokes.shift(); }); };
        cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
        const tools = h('div', { class: 'row c mt' });
        const drawTools = () => { tools.replaceChildren(...DG_COLORS.map(col => h('button', { class: 'swatch' + (ui.color === col ? ' on' : ''), style: { background: col, borderColor: ui.color === col ? null : '#555' }, onclick: () => { ui.color = col; drawTools(); } })),
          h('button', { class: 'btn sec sm', onclick: () => { ui.w = ui.w === 5 ? 14 : ui.w === 14 ? 2 : 5; drawTools(); } }, ui.w === 2 ? '✏️ thin' : ui.w === 5 ? '🖍️ mid' : '🖌️ thick'),
          h('button', { class: 'btn sec sm', onclick: () => c.act(s => { if (s.drawer !== c.me || s.phase !== 'draw') return false; s.strokes.pop(); }) }, '↩️ Undo'),
          h('button', { class: 'btn sec sm', onclick: () => c.act(s => { if (s.drawer !== c.me || s.phase !== 'draw') return false; s.strokes = []; }) }, '🗑️ Clear'),
          h('button', { class: 'btn bad sm', onclick: () => c.act(s => { if (s.drawer !== c.me || s.phase !== 'draw') return false; s.phase = 'reveal'; s.msg = `Skipped — it was “${s.word}”.`; }) }, 'Skip')); };
        drawTools(); f.append(tools);
      } else if (s.phase === 'draw' && c.me >= 0) {
        const inp = h('input', { class: 'tin', placeholder: 'Type your guess…', maxlength: 30, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
        const send = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; c.act(s => { if (s.phase !== 'draw' || c.me === s.drawer) return false; const ok = norm(t) === norm(s.word); s.guesses.push({ p: c.me, t: t.slice(0, 30), ok }); if (s.guesses.length > 40) s.guesses.shift(); if (ok) { s.score[c.me] += 2; s.score[s.drawer] += 1; s.phase = 'reveal'; s.msg = `${c.nm(c.me)} guessed it: “${s.word}”! +2 (and +1 for ${c.nm(s.drawer)})`; } }); };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
        f.append(h('div', { class: 'row mt' }, inp, h('button', { class: 'btn', onclick: send }, 'Guess')));
      }
    });
    if (!ui.cur) ui.strokes = s.strokes;
    if (ui.cv) dgPaint(ui.cv, isD ? (ui.strokes || []) : s.strokes, ui.cur);
    if (s.phase === 'reveal' && !s.winners && c.me >= 0) c.el2.append(h('div', { class: 'row c mt' }, h('button', { class: 'btn good', onclick: () => c.act(s => { if (s.phase !== 'reveal') return false; s.round++; if (s.round >= s.rounds) { s.winners = topScorers(s.score); return; } s.drawer = (s.drawer + 1) % c.n; s.phase = 'choose'; s.opts = pick3(); s.word = null; s.strokes = []; s.guesses = []; s.msg = null; }) }, s.round + 1 >= s.rounds ? '🏁 See who won' : '➡️ Next round')));
    if (s.guesses.length) c.el2.append(h('div', { class: 'log' }, s.guesses.slice(-8).reverse().map(g => h('div', { style: g.ok ? { background: '#1f4a35' } : null }, c.players[g.p].emoji, ' ', h('b', null, c.nm(g.p)), ': ', g.ok ? '✅ got it!' : g.t))));
  }
});

// ---------- 19. Mystery Face (Guess Who style) ----------
const GW = [['Sam', '👨🏻‍🦰', '🧢'], ['Mia', '👩🏽‍🦱', ''], ['Leo', '👴🏾', '👓'], ['Zoe', '👧🏼', '🎀'], ['Max', '🧔🏻', ''], ['Ava', '👱🏻‍♀️', '👓'], ['Ben', '👨🏿‍🦲', '🎩'], ['Ruby', '👩🏻‍🦳', ''], ['Kai', '🧑🏽', '🧢'], ['Rosa', '👵🏻', '👓'],
['Eli', '👦🏾', ''], ['Nora', '👩🏼‍🦰', '🎀'], ['Omar', '👨🏽', '🎩'], ['Lily', '👩🏿', ''], ['Finn', '🧑🏻‍🦱', '👓'], ['Jack', '👨🏼‍🦳', ''], ['Ella', '👩🏾‍🦱', '🧢'], ['Theo', '🧒🏻', ''], ['Gus', '👨🏻', '🎩'], ['June', '👧🏿', '🎀']];
reg({
  id: 'mystery', name: 'Mystery Face', emoji: '🕵️', min: 2, max: 2, blurb: 'Guess-Who style: ask yes/no questions to find their secret person.',
  init: (n, p) => { const f = firstOf(2, p); const a = rand(GW.length); let b = rand(GW.length - 1); if (b >= a) b++; return { secret: [a, b], down: [[], []], q: null, log: [], turn: f, first: f, winners: null }; },
  needs: (s, i) => s.q ? i !== s.turn : i === s.turn,
  score: (s, i) => (GW.length - s.down[i].length) + ' left',
  render(c) {
    const s = c.s, ui = c.ui, me = c.me;
    if (me >= 0) c.el.append(h('div', { class: 'panel row', style: { marginBottom: '10px' } }, h('span', { style: { fontSize: '40px' } }, GW[s.secret[me]][1]), h('div', null, h('div', { class: 'muted' }, 'You are secretly'), h('b', { style: { fontSize: '20px' } }, GW[s.secret[me]][0], ' ', GW[s.secret[me]][2]))));
    if (s.winners) c.el.append(h('p', { class: 'center' }, `${c.nm(0)} was ${GW[s.secret[0]][0]} · ${c.nm(1)} was ${GW[s.secret[1]][0]}`));
    // ask / answer
    if (!s.winners && me >= 0) {
      if (s.q && me !== s.turn) {
        c.say('Answer the question!');
        c.el.append(h('div', { class: 'panel center' }, h('div', { class: 'muted' }, c.nm(s.turn), ' asks:'), h('h3', { style: { margin: '6px 0 10px' } }, '“', s.q, '”'), h('div', { class: 'muted', style: { marginBottom: '8px' } }, 'Your person: ', GW[s.secret[me]][1], ' ', GW[s.secret[me]][0], ' ', GW[s.secret[me]][2]),
          h('div', { class: 'row c' }, [true, false].map(y => h('button', { class: 'btn ' + (y ? 'good' : 'bad'), style: { minWidth: '100px' }, onclick: () => c.act(s => { if (!s.q || s.turn === me) return false; s.log.unshift({ p: s.turn, q: s.q, a: y }); s.log = s.log.slice(0, 30); s.q = null; s.turn = me; s.msg = null; }) }, y ? '👍 Yes' : '👎 No')))));
      } else if (s.q) c.el.append(h('p', { class: 'center' }, 'You asked: “', s.q, '” — waiting for the answer…'));
      else if (me === s.turn) {
        c.say(ui.guessing ? 'Tap the face you think it is!' : 'Ask a yes/no question — or make a guess');
        c.fixedOnce('ask' + s.log.length, f => {
          const inp = h('input', { class: 'tin', placeholder: 'e.g. Are they wearing a hat?', maxlength: 80 });
          const send = () => { const t = inp.value.trim(); if (!t) return; c.act(s => { if (s.q || s.turn !== me || s.winners) return false; s.q = t.slice(0, 80); }); };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
          f.append(h('div', { class: 'row', style: { marginBottom: '10px' } }, inp, h('button', { class: 'btn', onclick: send }, 'Ask')));
        });
      }
    }
    const guessing = ui.guessing && c.my && !s.q && me === s.turn;
    const myDown = me >= 0 ? s.down[me] : [];
    c.el2.append(h('div', { class: 'faces' }, GW.map((g, i) => h('button', {
      class: 'face' + (myDown.includes(i) ? ' down' : '') + (guessing && !myDown.includes(i) ? ' pickme' : ''), onclick: () => {
        if (me < 0 || s.winners) return;
        if (guessing) { if (!confirm(`Final guess: ${g[0]}?`)) return; ui.guessing = false; c.act(s => { if (s.turn !== me || s.q || s.winners) return false; const o = 1 - me; if (i === s.secret[o]) { s.winners = [me]; s.msg = `${c.nm(me)} guessed ${g[0]} — correct! 🎉`; } else { s.winners = [o]; s.msg = `${c.nm(me)} guessed ${g[0]}… wrong! It was ${GW[s.secret[o]][0]}.`; } }); return; }
        c.act(s => { const d = s.down[me], k = d.indexOf(i); if (k >= 0) d.splice(k, 1); else d.push(i); });
      }
    }, h('span', { class: 'f' }, g[1]), g[2] ? h('span', { class: 'acc' }, g[2]) : null, g[0]))));
    if (me >= 0 && !s.winners) {
      c.el2.append(h('p', { class: 'muted center' }, 'Tap faces to flip them down as you rule them out.'));
      if (me === s.turn && !s.q) c.el2.append(h('div', { class: 'row c' }, h('button', { class: 'btn ' + (ui.guessing ? 'sec' : 'good'), onclick: () => { ui.guessing = !ui.guessing; render(); } }, ui.guessing ? 'Cancel guess' : '🎯 Make a final guess')));
    }
    if (s.log.length) c.el2.append(h('div', { class: 'log' }, s.log.slice(0, 10).map(l => h('div', null, h('b', null, c.nm(l.p)), ': ', l.q, ' → ', l.a ? '👍 Yes' : '👎 No'))));
  }
});

// ---------- 20. Code Breaker ----------
const CB = ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣'];
function cbScore(g, code) { let b = 0, w = 0; const cg = {}, cc = {}; for (let i = 0; i < 4; i++) { if (g[i] === code[i]) b++; else { cg[g[i]] = (cg[g[i]] || 0) + 1; cc[code[i]] = (cc[code[i]] || 0) + 1; } } for (const k in cg) w += Math.min(cg[k], cc[k] || 0); return [b, w]; }
reg({
  id: 'codebreaker', name: 'Code Breaker', emoji: '🔐', min: 2, max: 2, blurb: 'Set a secret color code, then crack theirs first.',
  init: (n, p) => { const f = firstOf(2, p); return { phase: 'set', code: [null, null], guesses: [[], []], turn: f, first: f, winners: null }; },
  needs: (s, i) => s.phase === 'set' ? !s.code[i] : s.turn === i,
  score: (s, i) => s.guesses[i].length + '/10',
  render(c) {
    const s = c.s, ui = c.ui, me = c.me;
    ui.pick = ui.pick || [];
    const picker = (label, onDone) => {
      c.el2.append(h('div', { class: 'panel center mt' },
        h('div', { class: 'muted' }, label),
        h('div', { class: 'pegs', style: { fontSize: '36px', margin: '8px 0' } }, range(4).map(k => ui.pick[k] != null ? CB[ui.pick[k]] : '⚪')),
        h('div', { class: 'row c' }, CB.map((e, k) => h('button', { style: { fontSize: '34px', background: 'transparent' }, onclick: () => { if (ui.pick.length < 4) { ui.pick.push(k); render(); } } }, e))),
        h('div', { class: 'row c mt' }, h('button', { class: 'btn sec', onclick: () => { ui.pick.pop(); render(); } }, '⌫'), h('button', { class: 'btn', disabled: ui.pick.length !== 4, onclick: () => { const p = ui.pick; ui.pick = []; onDone(p); } }, 'OK'))));
    };
    if (s.phase === 'set') {
      if (me < 0) return;
      if (s.code[me]) { c.el.append(h('div', { class: 'panel center' }, h('div', { class: 'muted' }, 'Your secret code'), h('div', { class: 'pegs', style: { fontSize: '36px' } }, s.code[me].map(k => CB[k])), h('p', null, 'Waiting for the other player…'))); return; }
      c.say('Make a secret code of 4 colors');
      picker('Tap 4 colors (repeats OK)', p => c.act(s => G.codebreaker.move(s, me, { set: p }, c.nm)));
      return;
    }
    const board = pl => h('div', { class: 'panel', style: { marginBottom: '8px' } }, h('b', null, pl === me ? 'Your guesses' : `${c.nm(pl)}'s guesses`),
      s.guesses[pl].length ? s.guesses[pl].map(g => h('div', { class: 'cbrow' }, h('span', { class: 'pegs' }, g.g.map(k => CB[k])), h('span', { class: 'fb' }, '⚫'.repeat(g.b) + '⚪'.repeat(g.w) || '—'))) : h('div', { class: 'muted' }, 'none yet'));
    if (me >= 0) { c.el.append(board(me), board(1 - me)); c.el.append(h('p', { class: 'muted center', style: { fontSize: '13px' } }, '⚫ = right color, right spot · ⚪ = right color, wrong spot')); }
    else c.el.append(board(0), board(1));
    if (s.winners && me >= 0) c.el.append(h('p', { class: 'center' }, 'Their code was ', s.code[1 - me].map(k => CB[k]).join('')));
    if (c.my) picker('Your guess', p => c.act(s => G.codebreaker.move(s, me, { guess: p }, c.nm)));
  }
});

// Shared move rules (used by the color picker and by Robo). mv = { set: [4 colors] } or { guess: [4 colors] }.
G.codebreaker.move = function (s, me, mv, nm) {
  if (s.winners || !mv) return false;
  const ok = a => Array.isArray(a) && a.length === 4 && a.every(k => Number.isInteger(k) && k >= 0 && k < CB.length);
  if (mv.set) { if (s.phase !== 'set' || s.code[me] || !ok(mv.set)) return false; s.code[me] = mv.set.slice(); if (s.code.every(Boolean)) { s.phase = 'play'; s.msg = 'Codes set — start cracking! 🔐'; } return; }
  const p = mv.guess; if (s.turn !== me || s.phase !== 'play' || !ok(p)) return false;
  const [b, w] = cbScore(p, s.code[1 - me]); s.guesses[me].push({ g: p.slice(), b, w });
  const o = 1 - me;
  if (s.cracked != null) { // last chance to tie after the other player cracked it
    if (b === 4) { s.winners = []; s.msg = `${nm(me)} cracked it too — it's a tie! 🤝`; }
    else { s.winners = [s.cracked]; s.msg = `${nm(s.cracked)} wins — they cracked the code first! 🔓`; }
  }
  else if (b === 4 && s.guesses[me].length > s.guesses[o].length) { s.cracked = me; s.turn = o; s.msg = `${nm(me)} cracked the code! ${nm(o)} gets one last try to tie…`; }
  else if (b === 4) { s.winners = [me]; s.msg = `${nm(me)} cracked the code! 🔓`; }
  else if (s.guesses[0].length >= 10 && s.guesses[1].length >= 10) { s.winners = []; s.msg = 'Nobody cracked it!'; }
  else s.turn = o;
};
