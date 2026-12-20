// ---------- Toy-box look: original mascot "Bix" and small scene helpers ----------
// Bix is an original character for this app: a round, sunny critter with a leaf sprout.
// mood: 'happy' | 'cheer' | 'think' | 'sad' | 'wow'
function bixSVG(mood = 'happy', size = 96) {
  const NS = 'http://www.w3.org/2000/svg';
  const arms = {
    happy: '<path d="M22 70 q-12 4 -14 16" /><path d="M98 70 q12 4 14 16" />',
    cheer: '<path d="M24 62 q-14 -10 -12 -28" /><path d="M96 62 q14 -10 12 -28" />',
    think: '<path d="M22 70 q-12 4 -14 16" /><path d="M96 66 q4 -14 -14 -20" />',
    sad: '<path d="M22 74 q-8 10 -6 20" /><path d="M98 74 q8 10 6 20" />',
    wow: '<path d="M24 64 q-16 -2 -18 -18" /><path d="M96 64 q16 -2 18 -18" />',
  }[mood] || '';
  const mouth = {
    happy: '<path d="M48 82 q12 12 24 0" fill="#7a2e1c"/><path d="M53 86 q7 4 14 0" fill="#ff8a80"/>',
    cheer: '<path d="M44 78 q16 22 32 0 z" fill="#7a2e1c"/><path d="M50 86 q10 8 20 0" fill="#ff8a80"/>',
    think: '<path d="M52 86 q8 -4 16 1" stroke="#7a2e1c" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    sad: '<path d="M50 90 q10 -9 20 0" stroke="#7a2e1c" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    wow: '<ellipse cx="60" cy="86" rx="7" ry="9" fill="#7a2e1c"/>',
  }[mood] || '';
  const brow = mood === 'think' ? '<path d="M36 50 q8 -6 16 -2" /><path d="M70 46 q8 -2 14 4" />' : mood === 'sad' ? '<path d="M36 50 q8 -4 16 0" transform="rotate(10 44 50)"/><path d="M68 50 q8 -4 16 0" transform="rotate(-10 76 50)"/>' : '';
  const svg = `<svg xmlns="${NS}" viewBox="0 0 120 120" width="${size}" height="${size}" class="bix bix-${mood}" aria-hidden="true">
  <defs>
    <radialGradient id="bxb" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ffe680"/><stop offset=".55" stop-color="#ffb627"/><stop offset="1" stop-color="#f07b16"/></radialGradient>
    <radialGradient id="bxl" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#b9f6ca"/><stop offset="1" stop-color="#2fbf71"/></radialGradient>
  </defs>
  <ellipse cx="60" cy="112" rx="30" ry="5" fill="#0002"/>
  <g stroke="#e0701a" stroke-width="7" stroke-linecap="round" fill="none">${arms}</g>
  <path d="M60 22 q-2 -12 6 -18" stroke="#2a9d5c" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M64 8 q16 -6 22 6 q-14 8 -22 -6 z" fill="url(#bxl)"/>
  <ellipse cx="60" cy="66" rx="42" ry="44" fill="url(#bxb)"/>
  <ellipse cx="46" cy="40" rx="14" ry="8" fill="#fff8" transform="rotate(-25 46 40)"/>
  <g fill="#fff"><ellipse cx="45" cy="62" rx="11" ry="13"/><ellipse cx="75" cy="62" rx="11" ry="13"/></g>
  <g fill="#2b1a12"><circle cx="${mood === 'think' ? 48 : 46}" cy="${mood === 'think' ? 58 : 64}" r="6.5"/><circle cx="${mood === 'think' ? 78 : 76}" cy="${mood === 'think' ? 58 : 64}" r="6.5"/></g>
  <g fill="#fff"><circle cx="${mood === 'think' ? 50 : 48}" cy="${mood === 'think' ? 55 : 61}" r="2.3"/><circle cx="${mood === 'think' ? 80 : 78}" cy="${mood === 'think' ? 55 : 61}" r="2.3"/></g>
  <g stroke="#7a2e1c" stroke-width="3" stroke-linecap="round" fill="none">${brow}</g>
  <g fill="#ff6f61" opacity=".45"><ellipse cx="32" cy="80" rx="7" ry="4.5"/><ellipse cx="88" cy="80" rx="7" ry="4.5"/></g>
  ${mouth}
  <g fill="#e0701a"><ellipse cx="46" cy="108" rx="9" ry="5"/><ellipse cx="74" cy="108" rx="9" ry="5"/></g>
</svg>`;
  const wrap = document.createElement('span'); wrap.className = 'bixwrap'; wrap.innerHTML = svg; // static markup, no player text
  return wrap;
}

// Hangman scene: Bix holding a bunch of balloons; each wrong guess pops one.
function balloonScene(left, max, lost) {
  const NS = 'http://www.w3.org/2000/svg', cols = ['#ff5d73', '#ffb627', '#4cc9f0', '#7ae582', '#b388ff', '#ff8fab', '#ffd166', '#5eead4'];
  const W = 300, Hh = 230, hx = 150, hy = 170;
  let s = `<svg xmlns="${NS}" viewBox="0 0 ${W} ${Hh}" class="bscene" aria-hidden="true"><defs>`;
  cols.forEach((c, i) => { s += `<radialGradient id="bl${i}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".85"/></radialGradient>`; });
  s += '</defs>';
  const spots = [];
  for (let i = 0; i < max; i++) { const a = -Math.PI / 2 + (i - (max - 1) / 2) * 0.42, r = 118 + (i % 2) * 14; spots.push([hx + Math.cos(a) * r * 0.95, hy + Math.sin(a) * r * 0.95 + 6]); }
  spots.forEach(([x, y], i) => {
    const lo = Math.floor((max - left) / 2), alive = i >= lo && i < lo + left;
    if (alive) {
      s += `<path d="M${hx} ${hy - 6} Q ${(hx + x) / 2 + (i % 2 ? 10 : -10)} ${(hy + y) / 2} ${x} ${y + 26}" stroke="#8d99ae" stroke-width="1.6" fill="none"/>`;
      s += `<g class="bal" style="animation-delay:${(i * 0.37).toFixed(2)}s"><ellipse cx="${x}" cy="${y}" rx="22" ry="26" fill="url(#bl${i % cols.length})"/><path d="M${x - 4} ${y + 26} l4 6 l4 -6 z" fill="${cols[i % cols.length]}"/></g>`;
    } else {
      s += `<g class="popd" transform="translate(${x} ${y})"><path d="M-10 -6 l-6 -4 M10 -6 l6 -4 M-10 6 l-7 3 M10 6 l7 3 M0 -12 v-7 M0 12 v6" stroke="${cols[i % cols.length]}" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="${cols[i % cols.length]}"/></g>`;
    }
  });
  s += '</svg>';
  const box = document.createElement('div'); box.className = 'balloonbox' + (lost ? ' lost' : ''); box.innerHTML = s;
  const bx = bixSVG(lost ? 'sad' : left <= 2 ? 'wow' : 'happy', 78); bx.classList.add('bscene-bix'); box.append(bx);
  return box;
}

// Mancala stones: shiny marbles in a few colors.
const STONE_COLS = ['#ff5d73', '#4cc9f0', '#ffd166', '#7ae582', '#b388ff', '#ff9f1c'];
function stones(n, seed) {
  const box = document.createElement('div'); box.className = 'stones';
  const show = Math.min(n, 12);
  for (let i = 0; i < show; i++) { const st = document.createElement('i'); st.style.background = STONE_COLS[(i * 7 + seed * 3) % STONE_COLS.length]; box.append(st); }
  return box;
}

// ---------- Battleship boats: original cartoon boats drawn over the grid ----------
// Horizontal art is drawn in a (len*100) x 100 box; vertical boats rotate it.
function bsBoatSVG(len, vertical, color, state) {
  const L = len * 100, puffs = state === 'sunk' ? '' : (len >= 3 ? `<g class="puffs"><circle class="puff p1" cx="${L * 0.52}" cy="14" r="9"/><circle class="puff p2" cx="${L * 0.52}" cy="14" r="7"/><circle class="puff p3" cx="${L * 0.52}" cy="14" r="5"/></g>` : '');
  const cabinW = Math.min(150, L * 0.34), cabinX = L * 0.30;
  let art = '';
  // wake foam behind the stern
  art += state === 'sunk' ? '' : `<g class="wake"><ellipse cx="6" cy="78" rx="10" ry="4"/><ellipse cx="-4" cy="70" rx="7" ry="3"/></g>`;
  // hull with pointed bow (right) and red waterline
  art += `<path d="M8 50 H${L - 40} Q${L - 4} 50 ${L - 6} 58 L${L - 30} 88 H22 Q10 88 8 76 Z" fill="#2f4858"/>`;
  art += `<path d="M10 72 H${L - 18} L${L - 24} 80 H14 Z" fill="#e63946"/>`;
  art += `<path d="M8 50 H${L - 40} Q${L - 4} 50 ${L - 6} 58 L${L - 9} 62 H8 Z" fill="#4a6b80"/>`;
  // portholes
  for (let x = 40; x < L - 50; x += 46) art += `<circle cx="${x}" cy="64" r="5" fill="#ffe8a3" stroke="#1d2d3a" stroke-width="2"/>`;
  // deck house / cabin
  art += `<rect x="${cabinX}" y="26" width="${cabinW}" height="26" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>`;
  for (let x = cabinX + 12; x < cabinX + cabinW - 10; x += 24) art += `<rect x="${x}" y="32" width="14" height="10" rx="3" fill="#7dd3fc"/>`;
  // smokestack with player-color band (bigger boats), mast + flag at the stern
  if (len >= 3) art += `<rect x="${L * 0.52 - 11}" y="16" width="22" height="16" rx="3" fill="#475569"/><rect x="${L * 0.52 - 11}" y="20" width="22" height="6" fill="${color}"/>`;
  if (len >= 4) art += `<rect x="${L * 0.72}" y="34" width="${Math.min(70, L * 0.14)}" height="16" rx="4" fill="#cbd5e1"/><rect x="${L * 0.72 + 6}" y="30" width="34" height="6" rx="3" fill="#64748b"/>`;
  art += `<line x1="22" y1="50" x2="22" y2="12" stroke="#475569" stroke-width="3"/><path class="flag" d="M22 12 L46 18 L22 26 Z" fill="${color}"/>`;
  if (state === 'sunk') art += `<g class="bubbles" fill="#fff9"><circle cx="${L * 0.3}" cy="40" r="5"/><circle cx="${L * 0.55}" cy="30" r="4"/><circle cx="${L * 0.75}" cy="44" r="3"/></g>`;
  const inner = `<g class="hullg">${puffs}${art}</g>`;
  const vb = vertical ? `0 0 100 ${L}` : `-12 0 ${L + 12} 100`;
  const body = vertical ? `<g transform="translate(100,0) rotate(90)">${inner}</g>` : inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
}
// Overlay boats (and flames on hit spots) on a 10x10 sea grid.
// ships: arrays of cell indexes; shots: that player's shots array; opts: {color, only: fn(i, sunk) -> show?, sel}
function bsAddBoats(gridEl, ships, shots, opts = {}) {
  const layer = document.createElement('div'); layer.className = 'boatlayer';
  ships.forEach((sh, i) => {
    const hits = sh.filter(k => shots && shots[k] === 2).length, sunk = hits === sh.length;
    if (opts.only && !opts.only(i, sunk)) return;
    const vertical = sh.length > 1 && sh[1] - sh[0] === 10, r0 = Math.floor(Math.min(...sh) / 10), c0 = Math.min(...sh) % 10;
    const b = document.createElement('div');
    b.className = 'boat' + (vertical ? ' v' : '') + (sunk ? ' sunk' : hits ? ' hurt' : '') + (opts.sel === i ? ' sel' : '');
    b.style.gridRow = `${r0 + 1} / span ${vertical ? sh.length : 1}`; b.style.gridColumn = `${c0 + 1} / span ${vertical ? 1 : sh.length}`;
    b.style.animationDelay = (i * 0.45).toFixed(2) + 's';
    b.innerHTML = bsBoatSVG(sh.length, vertical, opts.color || '#ff3b30', sunk ? 'sunk' : 'ok'); // static art only
    layer.append(b);
    if (!sunk) sh.forEach(k => { if (shots && shots[k] === 2) { const f = document.createElement('div'); f.className = 'flame'; f.style.gridRow = String(Math.floor(k / 10) + 1); f.style.gridColumn = String(k % 10 + 1); f.textContent = '🔥'; layer.append(f); } });
  });
  gridEl.classList.add('withboats'); gridEl.append(layer);
  return gridEl;
}
