// Villages grow with what their villagers gather in the game: wood, stone, food
// and crystals. A student gives their backpack to a village they live in; what
// every student has given is kept in their own progress row, under flags.server,
// which only the server writes (see progress.js). The level of a village comes
// from the sum of everything given to it. Nothing is spent: a village never
// goes down a level.

// The last four are made in the workshops by the villages (see the game's resources.js).
const RESOURCE_IDS = ['wood', 'stone', 'food', 'crystal', 'planks', 'bricks', 'bread', 'tools'];

// What a village needs in all to reach each level. Level 1 is a camp.
const LEVELS = [
  { level: 1, name: 'Camp', needs: {} },
  { level: 2, name: 'Hamlet', needs: { wood: 15, food: 10 } },
  { level: 3, name: 'Village', needs: { wood: 30, stone: 20, food: 20, planks: 10, bread: 6 } },
  { level: 4, name: 'Town', needs: { wood: 50, stone: 40, food: 30, crystal: 8, planks: 30, bricks: 20, bread: 20 } },
  { level: 5, name: 'Great town', needs: { wood: 80, stone: 60, food: 50, crystal: 20, planks: 60, bricks: 50, bread: 40, tools: 10 } },
];

// One delivery holds at most a full backpack, and a student can give at most
// this much in a day, so a changed page cannot fill a village at once.
const MAX_DELIVERY = 40;
const MAX_PER_DAY = 400;
const MIN_SECONDS_BETWEEN = 20;

function emptyStock() {
  return Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0]));
}

function meets(stock, needs) {
  return Object.entries(needs).every(([id, n]) => (stock[id] || 0) >= n);
}

// The level a village has with this stock, and what it needs for the next one.
function levelOf(stock) {
  let current = LEVELS[0];
  for (const l of LEVELS) if (meets(stock, l.needs)) current = l;
  const next = LEVELS.find((l) => l.level === current.level + 1) || null;
  return {
    level: current.level,
    name: current.name,
    next: next ? { level: next.level, name: next.name, needs: next.needs } : null,
  };
}

// What the browser sent, made safe: whole numbers 0 or more, only known things,
// at most a full backpack in all.
function cleanItems(items) {
  const out = emptyStock();
  if (!items || typeof items !== 'object') return out;
  let room = MAX_DELIVERY;
  for (const id of RESOURCE_IDS) {
    const n = Math.floor(Number(items[id]));
    if (!Number.isFinite(n) || n <= 0) continue;
    out[id] = Math.min(n, room);
    room -= out[id];
  }
  return out;
}

function total(stock) {
  return RESOURCE_IDS.reduce((s, id) => s + (stock[id] || 0), 0);
}

// Takes a delivery for the server part of a student's flags. Returns
// { ok, server (the new flags.server), given } or { ok: false, error }.
// now is a Date; a day is counted in UTC.
function deliver(server, tribeId, items, now) {
  const s = server && typeof server === 'object' ? JSON.parse(JSON.stringify(server)) : {};
  const gifts = (s.gifts = s.gifts && typeof s.gifts === 'object' ? s.gifts : {});
  const day = now.toISOString().slice(0, 10);
  if (s.last_deliver && now.getTime() - Date.parse(s.last_deliver) < MIN_SECONDS_BETWEEN * 1000) {
    return { ok: false, error: 'Wait a little before you give again.' };
  }
  const wanted = cleanItems(items);
  if (!total(wanted)) return { ok: false, error: 'Your basket is empty.' };
  const usedToday = s.day === day ? Number(s.day_count) || 0 : 0;
  let room = Math.max(0, MAX_PER_DAY - usedToday);
  if (!room) return { ok: false, error: 'You have given a lot today. Come back tomorrow!' };
  const given = emptyStock();
  for (const id of RESOURCE_IDS) {
    given[id] = Math.min(wanted[id], room);
    room -= given[id];
  }
  const g = (gifts[tribeId] = { ...emptyStock(), ...(gifts[tribeId] || {}) });
  for (const id of RESOURCE_IDS) g[id] = (Number(g[id]) || 0) + given[id];
  s.day = day;
  s.day_count = usedToday + total(given);
  s.last_deliver = now.toISOString();
  return { ok: true, server: s, given };
}

// The stock of every village: the sum of the gifts in all progress rows.
// rows are { flags } from the progress table.
function villageStocks(rows) {
  const stocks = {};
  for (const row of rows || []) {
    const gifts = row && row.flags && row.flags.server && row.flags.server.gifts;
    if (!gifts || typeof gifts !== 'object') continue;
    for (const [tribeId, g] of Object.entries(gifts)) {
      const s = (stocks[tribeId] = stocks[tribeId] || emptyStock());
      for (const id of RESOURCE_IDS) s[id] += Math.max(0, Math.floor(Number(g && g[id]) || 0));
    }
  }
  return stocks;
}

// What the game is told: { tribeId: { stock, level, name, next } }.
function villagesView(rows) {
  const out = {};
  for (const [tribeId, stock] of Object.entries(villageStocks(rows))) out[tribeId] = { stock, ...levelOf(stock) };
  return out;
}

module.exports = { RESOURCE_IDS, LEVELS, levelOf, cleanItems, deliver, villageStocks, villagesView, MAX_DELIVERY, MAX_PER_DAY };
