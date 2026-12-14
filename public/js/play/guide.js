import { allQuests, ownVillagers } from './data.js';
import { RESOURCES, RESOURCE_IDS, bagTotal, BAG_SIZE } from './resources.js';

// The goal: one thing at a time, so the game is easy to follow. It is shown in
// the corner, and an arrow on the screen points the way. The order: take a full
// basket home, take a found thing back to its villager, visit the first
// villages, and then gather what the own village needs to grow.

const BRING_HOME_AT = 16; // with this many things in the basket, go home

// The village the player lives in (the village of the villager they play as).
export function homeVillage(ctx) {
  const own = ownVillagers(ctx.content);
  const as = own.find((v) => v.id === ctx.progress.playingAs()) || own[0];
  const id = (as && as.tribe_id) || (ctx.content.mine || [])[0];
  return id ? ctx.villages.find((v) => v.tribe.id === id) || null : null;
}

// What the home village still needs for its next level: { wood: 5, ... } or null.
export function stillNeeds(ctx, tribeId) {
  const v = ctx.world && ctx.world.villages && ctx.world.villages[tribeId];
  const next = v ? v.next : { needs: { wood: 15, food: 10 } };
  if (!next) return null;
  const stock = (v && v.stock) || {};
  const out = {};
  for (const id of RESOURCE_IDS) {
    const missing = (next.needs[id] || 0) - (stock[id] || 0);
    if (missing > 0) out[id] = missing;
  }
  return Object.keys(out).length ? out : null;
}

// The goal right now, with a place on the map when there is one (x, y in pixels
// of the world scene). scene is the world scene, or null inside a village.
export function currentGoal(ctx, scene) {
  const home = homeVillage(ctx);
  const bag = ctx.progress.bag();
  const W = scene ? scene.worldW : 1;
  const H = scene ? scene.worldH : 1;
  const at = (v) => ({ x: v.fx * W, y: v.fy * H });

  if (home && bagTotal(bag) >= Math.min(BRING_HOME_AT, BAG_SIZE)) {
    return { icon: '🏠', text: `Your basket is ${bagTotal(bag) >= BAG_SIZE ? 'full' : 'heavy'}! Take it home to ${home.tribe.name} and give it to the village.`, short: home.tribe.name, ...at(home) };
  }

  // A thing found for a villager: take it back.
  for (const { villager, quest, tribe } of allQuests(ctx.content)) {
    if (ctx.progress.quest(villager.id) !== 'found') continue;
    const v = ctx.villages.find((x) => x.tribe.id === (tribe && tribe.id));
    return { icon: '📦', text: `Take ${quest.item ? quest.item.name : 'it'} back to ${villager.name} in ${tribe ? tribe.name : 'the village'}.`, short: villager.name, ...(v ? at(v) : {}) };
  }

  // The first two villages: go and see them.
  // Villages to explore: not the home, not an evil village.
  const isNew = (v) => !ctx.progress.visited.has(v.tribe.id) && (!home || v.tribe.id !== home.tribe.id) && v.tribe.charter_type !== 'shadow';
  const visited = ctx.villages.filter((v) => !isNew(v) && (!home || v.tribe.id !== home.tribe.id));
  if (visited.length < 2 && scene) {
    const unvisited = ctx.villages.filter(isNew);
    const nearest = nearestOf(unvisited.map((v) => ({ v, ...at(v) })), scene.player);
    if (nearest) return { icon: '🧭', text: `Explore! Walk to ${nearest.v.tribe.name}. Follow the arrow or the roads.`, short: nearest.v.tribe.name, x: nearest.x, y: nearest.y };
  }

  if (home) {
    const needs = stillNeeds(ctx, home.tribe.id);
    if (needs) {
      const list = Object.entries(needs).map(([id, n]) => `${n} ${RESOURCES[id].emoji}`).join(' ');
      // The arrow points to the nearest place that gives something the village needs.
      const node = scene ? nearestOf((scene.nodes || []).filter((n) => !n.away && needs[n.kind]), scene.player) : null;
      return {
        icon: '🏗',
        text: `Help ${home.tribe.name} grow! It needs ${list}. Walk over things to pick them up.`,
        short: node ? `${RESOURCES[node.kind].emoji}` : '',
        brief: `Gather ${list}`,
        ...(node ? { x: node.x, y: node.y } : {}),
      };
    }
  } else if (!ownVillagers(ctx.content).length) {
    return { icon: '✏', text: 'Make a villager on the Contribute page. Then you get a home village to build.', brief: 'Make a villager' };
  }

  const unvisited = ctx.villages.filter(isNew);
  if (unvisited.length && scene) {
    const nearest = nearestOf(unvisited.map((v) => ({ v, ...at(v) })), scene.player);
    return { icon: '🧭', text: `Visit ${nearest.v.tribe.name}. You have seen ${ctx.villages.length - unvisited.length} of ${ctx.villages.length} villages.`, short: nearest.v.tribe.name, x: nearest.x, y: nearest.y };
  }
  return { icon: '⭐', text: 'Play the minigames, solve problems for the villagers, and keep your village strong!', brief: 'Play minigames' };
}

function nearestOf(list, from) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - from.x, item.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}
