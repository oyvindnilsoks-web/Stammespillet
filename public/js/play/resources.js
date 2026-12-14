import { mulberry32, hashString } from './data.js';
import { CELL } from './terrain.js';

// Things to gather out in the world: wood, stone, food and crystals. The player
// walks over a place to pick up what is there, carries it in the basket, and
// gives it to their own village. A village grows with what its villagers bring
// (see netlify/functions/_lib/building.js): from a camp to a big town.

export const RESOURCES = {
  wood: { emoji: '🪵', name: 'Wood', no: 'ved' },
  stone: { emoji: '🪨', name: 'Stone', no: 'stein' },
  food: { emoji: '🍓', name: 'Food', no: 'mat' },
  crystal: { emoji: '💎', name: 'Crystal', no: 'krystall' },
  // Made in the workshops from the things above.
  planks: { emoji: '🪚', name: 'Planks', no: 'planker', made: true },
  bricks: { emoji: '🧱', name: 'Bricks', no: 'murstein', made: true },
  bread: { emoji: '🍞', name: 'Bread', no: 'brød', made: true },
  tools: { emoji: '🔨', name: 'Tools', no: 'verktøy', made: true },
};
export const RESOURCE_IDS = Object.keys(RESOURCES);
export const RAW_IDS = RESOURCE_IDS.filter((id) => !RESOURCES[id].made);

// The workshops by each village: one thing in, a better thing out. A workshop
// opens when the village has reached its level. Tools need planks, so the
// sawmill comes first, as in a real village.
export const WORKSHOPS = [
  { id: 'sawmill', key: 'w_sawmill', name: 'Sawmill', level: 2, takes: { wood: 3 }, makes: { planks: 2 } },
  { id: 'bakery', key: 'w_bakery', name: 'Bakery', level: 2, takes: { food: 3 }, makes: { bread: 2 } },
  { id: 'mason', key: 'w_mason', name: 'Stonemason', level: 3, takes: { stone: 3 }, makes: { bricks: 2 } },
  { id: 'smithy', key: 'w_smithy', name: 'Smithy', level: 4, takes: { planks: 2, crystal: 1 }, makes: { tools: 1 } },
];

// The workshop that makes a thing.
export function workshopFor(id) {
  return WORKSHOPS.find((w) => w.makes[id]) || null;
}

// "3 🪵" for a set of things.
export function itemsText(items) {
  return Object.entries(items).map(([id, n]) => `${n} ${RESOURCES[id].emoji}`).join(' + ');
}

// True if the bag has all of these.
export function bagHas(bag, items) {
  return Object.entries(items).every(([id, n]) => (bag[id] || 0) >= n);
}

// Makes a thing once: takes from the bag and adds what is made. The bag gets
// smaller or stays the same size, so it is never too full. Returns false if
// something is missing.
export function craft(bag, workshop) {
  if (!bagHas(bag, workshop.takes)) return false;
  for (const [id, n] of Object.entries(workshop.takes)) bag[id] -= n;
  for (const [id, n] of Object.entries(workshop.makes)) bag[id] = (bag[id] || 0) + n;
  return true;
}

// The places to gather from: what they give, where they are, how many.
const NODES = [
  { kind: 'wood', key: 'r_wood', ground: ['forest', 'grass'], count: 80, gives: 2 },
  { kind: 'stone', key: 'r_stone', ground: ['mountain-edge', 'desert'], count: 60, gives: 2 },
  { kind: 'food', key: 'r_berries', ground: ['grass', 'forest'], count: 60, gives: 2 },
  { kind: 'food', key: 'r_fish', ground: ['coast'], count: 36, gives: 2 },
  { kind: 'crystal', key: 'r_crystal', ground: ['mountain'], count: 26, gives: 1 },
];

export const BAG_SIZE = 40; // the basket holds this many things, more with a bigger one from the market
let capacity = BAG_SIZE;
export function bagCapacity() {
  return capacity;
}
// From what the student has bought: { basket1: 1, basket2: 1 }.
export function setBagCapacity(items) {
  capacity = items && items.basket2 ? 80 : items && items.basket1 ? 60 : BAG_SIZE;
}
export const REGROW_MS = 4 * 60 * 1000; // a place gives again after four minutes

// Where the gathering places are: the same for every player, decided from the map.
// groundAt(x, y) says what kind of ground a spot is (see terrain.js);
// isClear(x, y) says if a spot is free of villages and game places.
export function placeResources(groundAt, isClear, worldW, worldH) {
  const spots = [];
  const near = (x, y, d) => spots.some((s) => Math.hypot(s.x - x, s.y - y) < d);
  const isMountainEdge = (x, y) =>
    groundAt(x, y) !== 'mountain' && groundAt(x, y) !== 'sea' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => groundAt(x + dx * CELL * 1.5, y + dy * CELL * 1.5) === 'mountain');
  for (const node of NODES) {
    const rand = mulberry32(hashString('resource:' + node.key));
    let made = 0;
    for (let n = 0; n < 20000 && made < node.count; n++) {
      const x = (0.04 + 0.92 * rand()) * worldW;
      const y = (0.05 + 0.9 * rand()) * worldH;
      const g = groundAt(x, y);
      const ok = node.ground.some((want) => (want === 'mountain-edge' ? isMountainEdge(x, y) : want === g));
      if (!ok || !isClear(x, y) || near(x, y, 150)) continue;
      spots.push({ id: `${node.key}-${made}`, kind: node.kind, key: node.key, gives: node.gives, x, y });
      made++;
    }
  }
  return spots;
}

// The basket: { wood, stone, food, crystal }, kept in the saved progress.
export function bagTotal(bag) {
  return RESOURCE_IDS.reduce((s, id) => s + (bag[id] || 0), 0);
}

// Adds what a place gives, as much as there is room for. Returns how many were taken.
export function addToBag(bag, kind, amount) {
  const room = Math.max(0, capacity - bagTotal(bag));
  const n = Math.min(room, amount);
  if (n > 0) bag[kind] = (bag[kind] || 0) + n;
  return n;
}

// "3 🪵  1 🪨" for the things in a bag (empty ones left out).
export function bagText(bag, empty = 'nothing') {
  const parts = RESOURCE_IDS.filter((id) => bag[id] > 0).map((id) => `${bag[id]} ${RESOURCES[id].emoji}`);
  return parts.length ? parts.join('  ') : empty;
}
