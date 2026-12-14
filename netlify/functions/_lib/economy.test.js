// Run with: node --test netlify/functions/_lib/economy.test.js
const test = require('node:test');
const assert = require('node:assert');
const e = require('./economy');

const calm = e.worldState([]);
const t0 = new Date('2026-12-14T10:00:00Z');
const later = (s) => new Date(t0.getTime() + s * 1000);

test('a calm world has normal prices and low interest', () => {
  assert.strictEqual(calm.price, 0.95);
  assert.ok(calm.saveRate >= 1 && calm.loanRate === Math.round((calm.saveRate + 3) * 10) / 10);
});

test('a lot of spending gives inflation and higher interest, but within limits', () => {
  const rows = Array.from({ length: 20 }, () => ({ flags: { server: { econ: { coins: 5, savings: 0, spent: { '2026-12-13': 500 } } } } }));
  const hot = e.worldState(rows, t0);
  assert.ok(hot.price > calm.price);
  assert.ok(hot.price <= e.PRICE_MAX);
  assert.ok(hot.saveRate > calm.saveRate);
  assert.ok(hot.saveRate <= 6);
  // Old spending does not count.
  const old = Array.from({ length: 20 }, () => ({ flags: { server: { econ: { coins: 5, spent: { '2026-11-01': 500 } } } } }));
  assert.strictEqual(e.worldState(old, t0).price, calm.price);
});

test('selling, buying and the market limits', () => {
  let r = e.act({}, { op: 'sell', items: { wood: 20, planks: 6, gold: 9 } }, calm, t0);
  assert.ok(r.ok);
  assert.deepStrictEqual(r.sold, { wood: 20, planks: 6 });
  const coins = r.server.econ.coins;
  assert.ok(coins > 10);
  assert.strictEqual(e.act(r.server, { op: 'sell', items: { wood: 1 } }, calm, later(1)).ok, false); // too soon
  // Cannot buy what costs too much, can buy what is affordable once.
  assert.strictEqual(e.act(r.server, { op: 'buy', item: 'trophy' }, calm, later(5)).ok, false);
  r = e.act(r.server, { op: 'buy', item: 'aquarium' }, calm, later(5));
  assert.ok(r.ok);
  assert.strictEqual(r.server.econ.items.aquarium, 1);
  assert.strictEqual(e.act(r.server, { op: 'buy', item: 'aquarium' }, calm, later(10)).ok, false);
  assert.strictEqual(e.act(r.server, { op: 'buy', item: 'basket2' }, calm, later(15)).ok, false); // needs basket1
  // The daily limit.
  let s = {};
  let t = 100;
  for (let i = 0; i < 5; i++) {
    const x = e.act(s, { op: 'sell', items: { wood: 40 } }, calm, later((t += 10)));
    if (x.ok) s = x.server;
  }
  assert.strictEqual(s.econ.sold.n, e.MAX_SELL_PER_DAY);
});

test('the bank: saving, loans, interest and the loan ceiling', () => {
  let r = e.act({}, { op: 'deposit', amount: 8 }, calm, t0);
  assert.strictEqual(r.server.econ.savings, 8);
  r = e.act(r.server, { op: 'borrow', amount: 500 }, calm, later(5));
  assert.strictEqual(r.server.econ.loan, e.MAX_LOAN);
  assert.strictEqual(e.act(r.server, { op: 'borrow', amount: 5 }, calm, later(10)).ok, false);
  // A year later the loan has stopped at the ceiling.
  const view = e.walletView(r.server.econ, { ...calm, loanRate: 9, saveRate: 6 }, new Date('2027-12-14T10:00:00Z'));
  assert.strictEqual(view.loan, e.MAX_LOAN_TOTAL);
  r = e.act(r.server, { op: 'repay', amount: 30 }, calm, later(20));
  assert.strictEqual(r.server.econ.loan, e.MAX_LOAN - 30);
  r = e.act(r.server, { op: 'withdraw', amount: 99 }, calm, later(30));
  assert.strictEqual(r.server.econ.savings, 0);
  // Savings grow with interest.
  const saver = e.walletView({ coins: 0, savings: 300, at: '2026-12-01' }, { ...calm, saveRate: 5 }, t0);
  assert.ok(saver.savings > 300);
});
