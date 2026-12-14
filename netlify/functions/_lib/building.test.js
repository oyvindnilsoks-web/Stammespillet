// Run with: node --test netlify/functions/_lib/
const test = require('node:test');
const assert = require('node:assert');
const b = require('./building');

test('a village starts as a camp and grows with its stock', () => {
  assert.strictEqual(b.levelOf({}).level, 1);
  assert.strictEqual(b.levelOf({ wood: 15, food: 10 }).level, 2);
  assert.strictEqual(b.levelOf({ wood: 40, stone: 25, food: 29 }).level, 2);
  assert.strictEqual(b.levelOf({ wood: 999, stone: 999, food: 999, crystal: 999 }).level, 5);
  assert.strictEqual(b.levelOf({ wood: 999, stone: 999, food: 999, crystal: 999 }).next, null);
  assert.deepStrictEqual(b.levelOf({}).next.needs, { wood: 15, food: 10 });
});

test('a delivery is cleaned: no negative, odd or too many things', () => {
  assert.deepStrictEqual(b.cleanItems({ wood: -5, stone: 'x', food: 2.7, gold: 50 }), { wood: 0, stone: 0, food: 2, crystal: 0 });
  const big = b.cleanItems({ wood: 1000, stone: 1000 });
  assert.strictEqual(big.wood + big.stone, b.MAX_DELIVERY);
  assert.deepStrictEqual(b.cleanItems(null), { wood: 0, stone: 0, food: 0, crystal: 0 });
});

test('deliveries add up, wait between them, and stop for the day', () => {
  const t0 = new Date('2026-12-14T10:00:00Z');
  let r = b.deliver({}, 'v1', { wood: 10, food: 3 }, t0);
  assert.ok(r.ok);
  assert.deepStrictEqual(r.server.gifts.v1, { wood: 10, stone: 0, food: 3, crystal: 0 });
  // Too soon.
  assert.strictEqual(b.deliver(r.server, 'v1', { wood: 1 }, new Date(t0.getTime() + 5000)).ok, false);
  // Empty.
  assert.strictEqual(b.deliver(r.server, 'v1', {}, new Date(t0.getTime() + 60000)).ok, false);
  let server = r.server;
  let t = t0.getTime();
  for (let i = 0; i < 20; i++) {
    t += 60000;
    const next = b.deliver(server, 'v1', { wood: 40 }, new Date(t));
    if (!next.ok) break;
    server = next.server;
  }
  assert.strictEqual(server.day_count, b.MAX_PER_DAY);
  assert.strictEqual(b.deliver(server, 'v1', { wood: 1 }, new Date(t + 60000)).ok, false);
  // A new day.
  assert.ok(b.deliver(server, 'v1', { wood: 1 }, new Date('2026-12-15T10:00:00Z')).ok);
});

test('the stock of a village is the sum of all the gifts', () => {
  const rows = [
    { flags: { server: { gifts: { v1: { wood: 10, food: 5 }, v2: { stone: 3 } } } } },
    { flags: { server: { gifts: { v1: { wood: 6, food: 5, stone: -9 } } } } },
    { flags: {} },
    { flags: null },
  ];
  const view = b.villagesView(rows);
  assert.deepStrictEqual(view.v1.stock, { wood: 16, stone: 0, food: 10, crystal: 0 });
  assert.strictEqual(view.v1.level, 2);
  assert.strictEqual(view.v2.level, 1);
});
