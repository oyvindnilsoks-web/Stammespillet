import { mulberry32, hashString } from './data.js';
import { escapeHtml } from '../translate.js';

// The minigames on the map. Each has its own places (a fishing spot by the sea, rune stones,
// memory temples, slime swamps and star circles); walking up to one and pressing E starts it.
// Four of them are played in a window, the star run is played on the map itself. The score is
// sent to the server, which gives XP (with a daily limit for each game) and keeps the best
// score. Nothing a student types is shown to anyone else.

export const GAMES = {
  fishing: {
    emoji: '🎣',
    name: 'Fishing spot',
    no: 'Fiskeplass',
    place: 'coast',
    count: 16,
    intro: 'Hold SPACE or the mouse button to lift the net. Keep the fish inside the green net until the bar is full. Rare fish fight harder!',
  },
  runes: {
    emoji: '🗿',
    name: 'Rune stone',
    no: 'Runestein',
    place: 'land',
    count: 12,
    intro: 'The rune stone has mixed up the letters of five English words. Click the letters (or type them) in the right order. The Norwegian word is your clue.',
  },
  memory: {
    emoji: '🃏',
    name: 'Memory temple',
    no: 'Minnetempel',
    place: 'land',
    count: 10,
    intro: 'Find the pairs: an English word and the Norwegian word that means the same. Fewer tries give more points.',
  },
  slimes: {
    emoji: '🟢',
    name: 'Slime swamp',
    no: 'Slimsump',
    place: 'land',
    count: 10,
    intro: 'Poison slimes pop up! Squash only the slimes with the right kind of word. A wrong slime costs a point.',
  },
  starrun: {
    emoji: '⭐',
    name: 'Star circle',
    no: 'Stjernesirkel',
    place: 'land',
    count: 8,
    intro: 'Stars fall around the circle. Run and catch as many as you can in 30 seconds!',
  },
};

// ---- words ----

export const PAIRS = [
  ['apple', 'eple'], ['bread', 'brød'], ['house', 'hus'], ['horse', 'hest'], ['school', 'skole'], ['water', 'vann'],
  ['sun', 'sol'], ['moon', 'måne'], ['star', 'stjerne'], ['tree', 'tre'], ['flower', 'blomst'], ['river', 'elv'],
  ['mountain', 'fjell'], ['island', 'øy'], ['bridge', 'bro'], ['castle', 'slott'], ['sword', 'sverd'], ['shield', 'skjold'],
  ['dragon', 'drage'], ['king', 'konge'], ['queen', 'dronning'], ['friend', 'venn'], ['window', 'vindu'], ['door', 'dør'],
  ['cheese', 'ost'], ['milk', 'melk'], ['book', 'bok'], ['chair', 'stol'], ['table', 'bord'], ['kitchen', 'kjøkken'],
  ['cloud', 'sky'], ['rain', 'regn'], ['snow', 'snø'], ['wind', 'vind'], ['forest', 'skog'], ['fish', 'fisk'],
  ['bird', 'fugl'], ['boat', 'båt'], ['gold', 'gull'], ['silver', 'sølv'], ['key', 'nøkkel'], ['map', 'kart'],
  ['treasure', 'skatt'], ['village', 'landsby'], ['poison', 'gift'], ['brave', 'modig'], ['happy', 'glad'], ['angry', 'sint'],
  ['tired', 'trøtt'], ['hungry', 'sulten'], ['strong', 'sterk'], ['night', 'natt'], ['morning', 'morgen'], ['winter', 'vinter'],
  ['summer', 'sommer'], ['ghost', 'spøkelse'], ['secret', 'hemmelighet'], ['shoe', 'sko'], ['hat', 'hatt'], ['ring', 'ring'],
];

export const CATEGORIES = {
  animals: { name: 'animals', no: 'dyr', words: ['cat', 'dog', 'horse', 'cow', 'pig', 'sheep', 'fox', 'owl', 'frog', 'bear', 'wolf', 'mouse', 'goat', 'duck'] },
  food: { name: 'food', no: 'mat', words: ['bread', 'cheese', 'apple', 'milk', 'egg', 'pizza', 'soup', 'cake', 'banana', 'carrot', 'rice', 'butter'] },
  colours: { name: 'colours', no: 'farger', words: ['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'orange', 'pink', 'brown', 'grey'] },
  weather: { name: 'weather', no: 'vær', words: ['rain', 'snow', 'wind', 'sun', 'storm', 'cloud', 'fog', 'thunder', 'ice', 'hail'] },
  body: { name: 'the body', no: 'kroppen', words: ['head', 'hand', 'foot', 'nose', 'ear', 'eye', 'arm', 'leg', 'knee', 'mouth', 'finger', 'toe'] },
};

export const FISH = [
  { id: 'cod', en: 'cod', no: 'torsk', emoji: '🐟', rarity: 'common', points: 1, fact: 'Cod is one of the most famous fish in Norway.' },
  { id: 'herring', en: 'herring', no: 'sild', emoji: '🐟', rarity: 'common', points: 1, fact: 'Herring swim in huge groups called shoals.' },
  { id: 'mackerel', en: 'mackerel', no: 'makrell', emoji: '🐟', rarity: 'common', points: 1, fact: 'Mackerel have stripes on their backs.' },
  { id: 'salmon', en: 'salmon', no: 'laks', emoji: '🐠', rarity: 'uncommon', points: 2, fact: 'Salmon swim up rivers to lay their eggs.' },
  { id: 'trout', en: 'trout', no: 'ørret', emoji: '🐠', rarity: 'uncommon', points: 2, fact: 'Trout like cold, clean water.' },
  { id: 'crab', en: 'crab', no: 'krabbe', emoji: '🦀', rarity: 'uncommon', points: 2, fact: 'A crab walks sideways.' },
  { id: 'octopus', en: 'octopus', no: 'blekksprut', emoji: '🐙', rarity: 'rare', points: 3, fact: 'An octopus has eight arms and three hearts.' },
  { id: 'pufferfish', en: 'pufferfish', no: 'kulefisk', emoji: '🐡', rarity: 'rare', points: 3, fact: 'A pufferfish blows itself up like a ball.' },
  { id: 'lobster', en: 'lobster', no: 'hummer', emoji: '🦞', rarity: 'rare', points: 3, fact: 'A lobster can live for more than fifty years.' },
  { id: 'shark', en: 'shark', no: 'hai', emoji: '🦈', rarity: 'legendary', points: 5, fact: 'Sharks have been in the sea longer than there have been trees on land.' },
  { id: 'seadragon', en: 'sea dragon', no: 'sjødrage', emoji: '🐉', rarity: 'legendary', points: 5, fact: 'Nobody has caught a sea dragon before. Until now!' },
];

const RARITY = { common: { weight: 60, speed: 1 }, uncommon: { weight: 25, speed: 1.35 }, rare: { weight: 12, speed: 1.75 }, legendary: { weight: 3, speed: 2.2 } };

const shuffle = (list, rand = Math.random) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// A fish for a cast: rare fish are rare.
export function drawFish(rand = Math.random) {
  const total = Object.values(RARITY).reduce((sum, r) => sum + r.weight, 0);
  let roll = rand() * total;
  let rarity = 'common';
  for (const [name, r] of Object.entries(RARITY)) {
    if (roll < r.weight) {
      rarity = name;
      break;
    }
    roll -= r.weight;
  }
  const choices = FISH.filter((f) => f.rarity === rarity);
  return choices[Math.floor(rand() * choices.length)];
}

// Mixes the letters of a word, never into the word itself.
export function scramble(word, rand = Math.random) {
  if (new Set(word).size < 2) return word.split('');
  let letters = word.split('');
  for (let n = 0; n < 20 && letters.join('') === word; n++) letters = shuffle(letters, rand);
  return letters;
}

// ---- the places on the map ----

// The places of every game, the same for every player (from the map, not at random).
export function placeMinigames(scene, ctx) {
  const spots = [];
  const near = (x, y, list, distance) => list.some((s) => Math.hypot(s.x - x, s.y - y) < distance);
  const isCoast = (x, y) => {
    if (scene.terrain(x, y) !== 'land') return false;
    return [[90, 0], [-90, 0], [0, 90], [0, -90], [64, 64], [-64, 64], [64, -64], [-64, -64]].some(([dx, dy]) => scene.terrain(x + dx, y + dy) === 'sea');
  };
  for (const [id, game] of Object.entries(GAMES)) {
    const rand = mulberry32(hashString('minigame:' + id));
    let made = 0;
    for (let n = 0; n < 4000 && made < game.count; n++) {
      const x = (0.06 + 0.88 * rand()) * scene.worldW;
      const y = (0.08 + 0.84 * rand()) * scene.worldH;
      if (game.place === 'coast' ? !isCoast(x, y) : scene.terrain(x, y) !== 'land') continue;
      if (near(x, y, scene.signs, 360) || near(x, y, spots, 520)) continue;
      spots.push({ id: `${id}-${made}`, game: id, x, y });
      made++;
    }
  }
  for (const spot of spots) {
    const game = GAMES[spot.game];
    const glow = scene.add.ellipse(spot.x, spot.y + 6, 70, 26, spot.game === 'slimes' ? 0x8fe07a : spot.game === 'starrun' ? 0xffe28a : 0x9fd8ff, 0.35).setDepth(1.8);
    const icon = scene.add.text(spot.x, spot.y, game.emoji, { fontSize: '44px' }).setOrigin(0.5, 1).setDepth(spot.y);
    const label = scene.add
      .text(spot.x, spot.y - 50, game.name, { fontFamily: 'Georgia, serif', fontSize: '16px', color: '#fff7df', stroke: '#1b1712', strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(100000)
      .setAlpha(0);
    scene.tweens.add({ targets: icon, y: spot.y - 8, duration: 900 + (hashString(spot.id) % 400), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: glow, alpha: { from: 0.2, to: 0.55 }, scaleX: { from: 0.9, to: 1.15 }, duration: 1100, yoyo: true, repeat: -1 });
    Object.assign(spot, { glow, icon, label });
  }
  return spots;
}

// The game place the figure is standing at, if any. Also shows the names of places nearby.
export function nearestGame(scene, spots) {
  let best = null;
  for (const spot of spots) {
    const d = Math.hypot(spot.x - scene.player.x, spot.y - scene.player.y);
    spot.label.setAlpha(d < 320 ? 1 : 0);
    if (d < 70 && (!best || d < best.d)) best = { spot, d };
  }
  return best ? best.spot : null;
}

// ---- the star run, on the map itself ----

export function startStarRun(scene, spot, done) {
  const stars = [];
  const rand = Math.random;
  for (let n = 0; n < 400 && stars.length < 10; n++) {
    const angle = rand() * Math.PI * 2;
    const distance = 90 + rand() * 360;
    const x = spot.x + Math.cos(angle) * distance;
    const y = spot.y + Math.sin(angle) * distance;
    if (scene.terrain(x, y) === 'frame') continue;
    if (stars.some((s) => Math.hypot(s.x - x, s.y - y) < 80)) continue;
    const star = scene.add.text(x, y - 400, '⭐', { fontSize: '34px' }).setOrigin(0.5, 1).setDepth(99999);
    scene.tweens.add({ targets: star, y, duration: 500 + rand() * 900, ease: 'Bounce.easeOut' });
    scene.tweens.add({ targets: star, angle: { from: -12, to: 12 }, duration: 600, yoyo: true, repeat: -1 });
    stars.push({ x, y, star, taken: false });
  }
  const run = { stars, collected: 0, endAt: scene.time.now + 30000, done, spot };
  scene.starRun = run;
  return run;
}

// Called every frame while a star run goes on. Returns the text for the prompt, or null at the end.
export function tickStarRun(scene) {
  const run = scene.starRun;
  if (!run) return null;
  for (const s of run.stars) {
    if (s.taken || Math.hypot(s.x - scene.player.x, s.y - scene.player.y) > 46) continue;
    s.taken = true;
    run.collected++;
    scene.tweens.add({ targets: s.star, y: s.y - 80, alpha: 0, scale: 1.8, duration: 350, onComplete: () => s.star.destroy() });
  }
  const left = Math.max(0, Math.ceil((run.endAt - scene.time.now) / 1000));
  if (left <= 0 || run.collected === run.stars.length) {
    for (const s of run.stars) if (!s.taken) s.star.destroy();
    scene.starRun = null;
    run.done(run.collected, run.stars.length);
    return null;
  }
  return `⭐ ${run.collected} of ${run.stars.length} stars · ${left} s left`;
}

// ---- the result ----

// What the player sees after a game: what happened, the XP, the best score and the top list.
// r is the answer from the server (or null if it could not be saved).
export function resultHtml(id, score, info, r) {
  const lines = [];
  if (id === 'fishing') {
    lines.push(
      info.fish
        ? `<p class="mg-catch">${info.fish.emoji}</p><p class="mg-big">You caught a <strong>${escapeHtml(info.fish.en)}</strong>! <span class="muted">(${escapeHtml(info.fish.no)}, ${escapeHtml(info.fish.rarity)})</span></p><p>${escapeHtml(info.fish.fact)}</p>`
        : '<p class="mg-catch">💨</p><p class="mg-big">It got away! Try again.</p>'
    );
  } else if (id === 'runes') lines.push(`<p class="mg-big">You put <strong>${info.solved}</strong> of 5 words back together.</p>`);
  else if (id === 'memory') lines.push(`<p class="mg-big">All pairs found in <strong>${info.tries}</strong> tries (${info.seconds} s).</p>`);
  else if (id === 'slimes') lines.push(`<p class="mg-big"><strong>${info.hits}</strong> ${escapeHtml(info.category)} squashed, <strong>${info.misses}</strong> wrong.</p>`);
  else if (id === 'starrun') lines.push(`<p class="mg-big">You caught <strong>${info.n}</strong> of ${info.total} stars!</p>`);
  if (r) {
    if (r.xp > 0) lines.push(`<p class="mg-xp">+${r.xp} XP</p>`);
    else if (r.tooSoon) lines.push('<p class="muted">No XP this time: wait a few seconds between games.</p>');
    else if (r.limitReached) lines.push('<p class="muted">You have got all the XP this game gives today. Come back tomorrow!</p>');
    lines.push(`<p>Score <strong>${r.score}</strong> · your best <strong>${r.best}</strong>${r.newBest && r.plays > 1 ? ' · <span class="mg-new">New record!</span>' : ''}</p>`);
    if (r.top && r.top.length) {
      lines.push(`<h3>Best in the class</h3><ol class="mg-top">${r.top.map((t) => `<li class="${t.me ? 'me' : ''}">${escapeHtml(t.name)} <strong>${t.best}</strong></li>`).join('')}</ol>`);
    }
  } else {
    lines.push('<p class="muted">The score could not be saved. Check the connection.</p>');
  }
  return `<div class="mg-result">${lines.join('')}<div class="play-actions"><button class="choice-btn" data-again>Play again</button> <button class="small-btn" data-close>Close</button></div></div>`;
}

// ---- the games in a window ----

// Builds a game in container. finish(score, info) is called once, when the game is over.
// Returns a function that stops the game (timers, keys) if the window is closed first.
export function mountGame(id, container, finish) {
  if (id === 'fishing') return mountFishing(container, finish);
  if (id === 'runes') return mountRunes(container, finish);
  if (id === 'memory') return mountMemory(container, finish);
  if (id === 'slimes') return mountSlimes(container, finish);
  return () => {};
}

function mountFishing(container, finish) {
  const fish = drawFish();
  const speed = RARITY[fish.rarity].speed;
  container.innerHTML = `
    <div class="mg-fishing">
      <canvas width="150" height="320" class="mg-water" aria-label="The water"></canvas>
      <div class="mg-side">
        <p class="mg-big" id="mg-status">Something is biting!</p>
        <div class="mg-bar"><div id="mg-progress"></div></div>
        <p class="muted">Hold <strong>SPACE</strong> or press and hold on the water.</p>
      </div>
    </div>`;
  const canvas = container.querySelector('canvas');
  const g = canvas.getContext('2d');
  const bar = container.querySelector('#mg-progress');
  const status = container.querySelector('#mg-status');
  const H = canvas.height;
  const NET = 78;
  let net = H - NET;
  let netV = 0;
  let fishY = H / 2;
  let fishTarget = H / 2;
  let progress = 30;
  let holding = false;
  let over = false;
  let last = performance.now();
  const startedAt = last;
  let frame = 0;
  const down = (e) => {
    if (e.type === 'keydown' && e.code !== 'Space') return;
    e.preventDefault();
    holding = true;
  };
  const up = (e) => {
    if (e.type === 'keyup' && e.code !== 'Space') return;
    holding = false;
  };
  document.addEventListener('keydown', down);
  document.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up);
  const stop = () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('keydown', down);
    document.removeEventListener('keyup', up);
    window.removeEventListener('pointerup', up);
  };
  const end = (caught) => {
    if (over) return;
    over = true;
    stop();
    finish(caught ? fish.points : 0, { fish: caught ? fish : null });
  };
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // the fish darts about; rare fish more and faster
    if (Math.random() < 0.02 * speed) fishTarget = 20 + Math.random() * (H - 40);
    fishY += (fishTarget - fishY) * Math.min(1, dt * 2.2 * speed);
    // the net falls unless held up
    netV += (holding ? -900 : 700) * dt;
    netV = Math.max(-420, Math.min(420, netV));
    net += netV * dt;
    if (net < 0) (net = 0), (netV = 0);
    if (net > H - NET) (net = H - NET), (netV = 0);
    const inside = fishY > net && fishY < net + NET;
    progress += (inside ? 22 : -14 * Math.min(1.6, speed)) * dt;
    progress = Math.max(0, Math.min(100, progress));
    bar.style.width = `${progress}%`;
    bar.classList.toggle('good', inside);
    status.textContent = inside ? 'Got it! Hold on…' : 'It is getting away!';
    g.clearRect(0, 0, canvas.width, H);
    const water = g.createLinearGradient(0, 0, 0, H);
    water.addColorStop(0, '#2b6f8c');
    water.addColorStop(1, '#0f2d3d');
    g.fillStyle = water;
    g.fillRect(0, 0, canvas.width, H);
    g.fillStyle = inside ? 'rgba(127, 214, 120, 0.55)' : 'rgba(127, 214, 120, 0.3)';
    g.fillRect(14, net, canvas.width - 28, NET);
    g.strokeStyle = '#bff0b8';
    g.lineWidth = 2;
    g.strokeRect(14, net, canvas.width - 28, NET);
    g.font = '30px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🐟', canvas.width / 2 + Math.sin(now / 120) * 6, fishY);
    if (progress >= 100) return end(true);
    if (progress <= 0 || now - startedAt > 30000) return end(false);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return stop;
}

function mountRunes(container, finish) {
  const words = shuffle(PAIRS.filter(([en]) => en.length >= 4 && en.length <= 8)).slice(0, 5);
  let index = 0;
  let solved = 0;
  let streak = 0;
  let bonus = 0;
  let typed = '';
  let left = 75;
  let over = false;
  container.innerHTML = `
    <div class="mg-runes">
      <p class="mg-row"><span>Word <strong id="mg-n">1</strong> of 5</span><span>⏳ <strong id="mg-time">75</strong> s</span><span>Streak <strong id="mg-streak">0</strong></span></p>
      <p class="muted">Clue: <strong id="mg-clue"></strong></p>
      <div class="mg-answer" id="mg-answer"></div>
      <div class="mg-tiles" id="mg-tiles"></div>
      <p class="mg-row"><button class="small-btn" id="mg-undo">⟲ Undo</button><button class="small-btn" id="mg-skip">Skip</button></p>
      <p class="task-result" id="mg-msg" role="status"></p>
    </div>`;
  const $ = (q) => container.querySelector(q);
  let letters = [];
  let used = [];
  const draw = () => {
    $('#mg-n').textContent = String(index + 1);
    $('#mg-streak').textContent = String(streak);
    $('#mg-clue').textContent = words[index][1];
    $('#mg-answer').innerHTML = words[index][0]
      .split('')
      .map((_, i) => `<span class="mg-slot">${escapeHtml(typed[i] || '')}</span>`)
      .join('');
    $('#mg-tiles').innerHTML = letters.map((l, i) => `<button class="mg-tile" data-i="${i}" ${used[i] ? 'disabled' : ''}>${escapeHtml(l)}</button>`).join('');
  };
  const next = () => {
    index++;
    if (index >= words.length) return end();
    setup();
  };
  const setup = () => {
    letters = scramble(words[index][0]);
    used = letters.map(() => false);
    typed = '';
    draw();
  };
  const check = () => {
    const word = words[index][0];
    if (typed.length < word.length) return;
    if (typed === word) {
      solved++;
      streak++;
      if (streak >= 3) bonus = 1;
      $('#mg-msg').textContent = `✓ ${word} = ${words[index][1]}`;
      container.querySelector('.mg-answer').classList.add('flash-good');
      setTimeout(() => container.querySelector('.mg-answer')?.classList.remove('flash-good'), 400);
      next();
    } else {
      streak = 0;
      $('#mg-msg').textContent = 'Not quite. Try again!';
      typed = '';
      used = used.map(() => false);
      draw();
    }
  };
  const pick = (i) => {
    if (used[i] || over) return;
    used[i] = true;
    typed += letters[i];
    draw();
    check();
  };
  container.addEventListener('click', (e) => {
    const tile = e.target.closest('.mg-tile');
    if (tile) pick(Number(tile.dataset.i));
  });
  $('#mg-undo').addEventListener('click', () => {
    if (!typed) return;
    const last = typed[typed.length - 1];
    typed = typed.slice(0, -1);
    const i = letters.findIndex((l, n) => l === last && used[n]);
    if (i >= 0) used[i] = false;
    draw();
  });
  $('#mg-skip').addEventListener('click', () => {
    streak = 0;
    $('#mg-msg').textContent = `It was: ${words[index][0]}`;
    next();
  });
  const onKey = (e) => {
    if (over) return;
    if (e.key === 'Backspace') return $('#mg-undo').click();
    const k = e.key.toLowerCase();
    if (k.length !== 1) return;
    const i = letters.findIndex((l, n) => l === k && !used[n]);
    if (i >= 0) pick(i);
  };
  document.addEventListener('keydown', onKey);
  const timer = setInterval(() => {
    left--;
    const el = $('#mg-time');
    if (el) el.textContent = String(left);
    if (left <= 0) end();
  }, 1000);
  const stop = () => {
    clearInterval(timer);
    document.removeEventListener('keydown', onKey);
  };
  const end = () => {
    if (over) return;
    over = true;
    stop();
    finish(Math.min(6, solved + bonus), { solved });
  };
  setup();
  return stop;
}

function mountMemory(container, finish) {
  const pairs = shuffle(PAIRS).slice(0, 6);
  const cards = shuffle(pairs.flatMap(([en, no], i) => [{ pair: i, text: en, lang: 'en' }, { pair: i, text: no, lang: 'no' }]));
  let open = [];
  let found = 0;
  let tries = 0;
  let busy = false;
  let over = false;
  const startedAt = Date.now();
  container.innerHTML = `
    <div class="mg-memory">
      <p class="mg-row"><span>Pairs <strong id="mg-found">0</strong> of 6</span><span>Tries <strong id="mg-tries">0</strong></span></p>
      <div class="mg-cards">${cards.map((c, i) => `<button class="mg-card" data-i="${i}"><span class="mg-back">🃏</span><span class="mg-face ${c.lang}">${escapeHtml(c.text)}</span></button>`).join('')}</div>
    </div>`;
  const buttons = [...container.querySelectorAll('.mg-card')];
  const done = () => {
    over = true;
    // 6 pairs in 6 tries is perfect; every extra try costs half a point
    const score = Math.max(1, Math.min(10, Math.round(10 - (tries - 6) * 0.5)));
    finish(score, { tries, seconds: Math.round((Date.now() - startedAt) / 1000) });
  };
  container.addEventListener('click', (e) => {
    const b = e.target.closest('.mg-card');
    if (!b || busy || over || b.classList.contains('up')) return;
    b.classList.add('up');
    open.push(Number(b.dataset.i));
    if (open.length < 2) return;
    tries++;
    container.querySelector('#mg-tries').textContent = String(tries);
    const [a, c] = open.map((i) => cards[i]);
    if (a.pair === c.pair) {
      open.forEach((i) => buttons[i].classList.add('found'));
      open = [];
      found++;
      container.querySelector('#mg-found').textContent = String(found);
      if (found === pairs.length) setTimeout(done, 500);
    } else {
      busy = true;
      setTimeout(() => {
        open.forEach((i) => buttons[i].classList.remove('up'));
        open = [];
        busy = false;
      }, 800);
    }
  });
  return () => {
    over = true;
  };
}

function mountSlimes(container, finish) {
  const keys = Object.keys(CATEGORIES);
  const target = CATEGORIES[keys[Math.floor(Math.random() * keys.length)]];
  const others = keys.map((k) => CATEGORIES[k]).filter((c) => c !== target).flatMap((c) => c.words);
  let hits = 0;
  let misses = 0;
  let left = 30;
  let over = false;
  container.innerHTML = `
    <div class="mg-slimes">
      <p class="mg-big">Squash the <strong>${escapeHtml(target.name)}</strong>! <span class="muted">(${escapeHtml(target.no)})</span></p>
      <p class="mg-row"><span>✓ <strong id="mg-hits">0</strong></span><span>✗ <strong id="mg-miss">0</strong></span><span>⏳ <strong id="mg-time">30</strong> s</span></p>
      <div class="mg-swamp">${Array.from({ length: 9 }, (_, i) => `<button class="mg-hole" data-i="${i}"></button>`).join('')}</div>
    </div>`;
  const holes = [...container.querySelectorAll('.mg-hole')];
  const pop = () => {
    if (over) return;
    const free = holes.filter((h) => !h.dataset.word);
    if (!free.length) return;
    const hole = free[Math.floor(Math.random() * free.length)];
    const good = Math.random() < 0.55;
    const pool = good ? target.words : others;
    const word = pool[Math.floor(Math.random() * pool.length)];
    hole.dataset.word = word;
    hole.dataset.good = good ? '1' : '';
    hole.innerHTML = `<span class="mg-slime">🟢<em>${escapeHtml(word)}</em></span>`;
    const life = Math.max(900, 1900 - (30 - left) * 25);
    setTimeout(() => {
      if (hole.dataset.word === word) {
        hole.dataset.word = '';
        hole.innerHTML = '';
      }
    }, life);
  };
  container.addEventListener('click', (e) => {
    const hole = e.target.closest('.mg-hole');
    if (!hole || !hole.dataset.word || over) return;
    if (hole.dataset.good) hits++;
    else misses++;
    hole.innerHTML = `<span class="mg-splat">${hole.dataset.good ? '💥' : '❌'}</span>`;
    hole.dataset.word = '';
    container.querySelector('#mg-hits').textContent = String(hits);
    container.querySelector('#mg-miss').textContent = String(misses);
    setTimeout(() => {
      if (!hole.dataset.word) hole.innerHTML = '';
    }, 300);
  });
  const popper = setInterval(pop, 650);
  const timer = setInterval(() => {
    left--;
    const el = container.querySelector('#mg-time');
    if (el) el.textContent = String(left);
    if (left <= 0) end();
  }, 1000);
  const stop = () => {
    clearInterval(popper);
    clearInterval(timer);
  };
  const end = () => {
    if (over) return;
    over = true;
    stop();
    finish(Math.max(0, Math.min(20, hits - misses)), { hits, misses, category: target.name });
  };
  pop();
  return stop;
}
