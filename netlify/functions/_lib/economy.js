// The economy of the world: coins, the World Bank and the market stalls.
//
// Students sell what they gather and make (wood, planks, bread ...) at a market
// stall for coins, and buy things there: a bigger basket, running boots, rare
// furniture and crystals. The World Bank keeps savings and gives loans.
//
// How it hangs together, as in a real economy, but kept small and safe:
// - When the class spends a lot of its money (fast), prices go up: inflation.
// - When there is inflation, the World Bank raises the interest rate. Saving
//   pays more and loans cost more, so people spend less, and prices fall again.
// - Everything has a floor and a ceiling: prices stay between 85 % and 150 % of
//   normal, interest between 1 % and 6 % a week (loans 3 % more), a loan never
//   grows past MAX_LOAN_TOTAL, and what the market pays follows the prices, so a
//   coin earned is worth about the same whatever happens.
//
// Each student's money is kept in their own progress row, under
// flags.server.econ, which only the server writes (see progress.js). The state
// of the whole world is worked out from all the rows each time: no table.

const SELL_BASE = { wood: 2, stone: 2, food: 2, crystal: 8, planks: 5, bricks: 5, bread: 5, tools: 24 };

// What the market stalls sell. kind: 'upgrade' once, 'furniture' once (for the
// own house), 'goods' as many times as wanted. needs: another thing first.
const SHOP = {
  basket1: { name: 'Bigger basket', kind: 'upgrade', base: 60, emoji: '🧺', text: 'Carry 60 things instead of 40.' },
  basket2: { name: 'Giant basket', kind: 'upgrade', base: 150, emoji: '🧺', text: 'Carry 80 things.', needs: 'basket1' },
  boots: { name: 'Running boots', kind: 'upgrade', base: 80, emoji: '👢', text: 'Walk faster out in the world.' },
  aquarium: { name: 'Fish tank', kind: 'furniture', base: 50, emoji: '🐠', text: 'For your house.' },
  telescope: { name: 'Telescope', kind: 'furniture', base: 60, emoji: '🔭', text: 'For your house.' },
  piano: { name: 'Piano', kind: 'furniture', base: 70, emoji: '🎹', text: 'For your house.' },
  trophy: { name: 'Golden trophy', kind: 'furniture', base: 120, emoji: '🏆', text: 'For your house.' },
  crystal: { name: 'Crystal', kind: 'goods', base: 12, emoji: '💎', text: 'One crystal for your basket.' },
};

const PRICE_MIN = 0.85;
const PRICE_MAX = 1.5;
const SAVE_MIN = 1;
const SAVE_MAX = 6;
const LOAN_EXTRA = 3;
const MAX_LOAN = 100; // you cannot borrow more while you owe this much
const MAX_LOAN_TOTAL = 150; // a loan stops growing here
const SAVINGS_WITH_INTEREST = 500; // interest only on this much
const MAX_SELL_PER_DAY = 60; // things
const MIN_SECONDS_BETWEEN = 2;
const START_COINS = 10;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dayOf = (now) => now.toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / 86400000);
const int = (v) => Math.max(0, Math.floor(Number(v) || 0));

// A student's money, made safe.
function wallet(econ) {
  const e = econ && typeof econ === 'object' ? econ : {};
  return {
    coins: e.coins === undefined ? START_COINS : int(e.coins),
    savings: int(e.savings),
    loan: int(e.loan),
    at: typeof e.at === 'string' ? e.at : null,
    spent: e.spent && typeof e.spent === 'object' ? { ...e.spent } : {},
    sold: e.sold && typeof e.sold === 'object' ? { day: String(e.sold.day || ''), n: int(e.sold.n) } : { day: '', n: 0 },
    items: e.items && typeof e.items === 'object' ? { ...e.items } : {},
    last: typeof e.last === 'string' ? e.last : null,
  };
}

// The state of the world economy, from all progress rows.
function worldState(rows, now = new Date()) {
  let supply = 0;
  let spent7 = 0;
  const today = dayOf(now);
  for (const row of rows || []) {
    const econ = row && row.flags && row.flags.server && row.flags.server.econ;
    if (!econ) continue;
    const w = wallet(econ);
    supply += w.coins + w.savings;
    for (const [day, n] of Object.entries(w.spent)) {
      const age = daysBetween(day, today);
      if (age >= 0 && age < 7) spent7 += int(n);
    }
  }
  // How much of the money was spent this week: from 0 (nobody buys anything,
  // prices a little low) to 1 (all of it spent at once, prices at the ceiling).
  const pace = spent7 / Math.max(200, supply + spent7);
  const price = clamp(0.95 + pace, PRICE_MIN, PRICE_MAX);
  const inflation = Math.round((price - 1) * 100);
  const saveRate = Math.round(clamp(2 + 0.2 * inflation, SAVE_MIN, SAVE_MAX) * 10) / 10;
  const loanRate = Math.round((saveRate + LOAN_EXTRA) * 10) / 10;
  return { price: Math.round(price * 100) / 100, inflation, saveRate, loanRate, supply, spent7 };
}

function sellPrice(id, state) {
  return Math.max(1, Math.round(SELL_BASE[id] * state.price));
}
function buyPrice(id, state) {
  return Math.max(1, Math.round(SHOP[id].base * state.price));
}

// What the game is told about prices and rates.
function marketView(state) {
  return {
    price: state.price,
    inflation: state.inflation,
    saveRate: state.saveRate,
    loanRate: state.loanRate,
    sell: Object.fromEntries(Object.keys(SELL_BASE).map((id) => [id, sellPrice(id, state)])),
    shop: Object.fromEntries(Object.entries(SHOP).map(([id, s]) => [id, { ...s, price: buyPrice(id, state) }])),
  };
}

// Interest for the days since it was last added: on savings (up to a limit) and
// on a loan (until it reaches its limit). A week's rate is spread over 7 days.
function addInterest(w, state, now) {
  const today = dayOf(now);
  if (!w.at) {
    w.at = today;
    return w;
  }
  const days = Math.min(60, Math.max(0, daysBetween(w.at, today)));
  for (let d = 0; d < days; d++) {
    w.savings += Math.floor((Math.min(w.savings, SAVINGS_WITH_INTEREST) * state.saveRate) / 700);
    if (w.loan > 0 && w.loan < MAX_LOAN_TOTAL) w.loan = Math.min(MAX_LOAN_TOTAL, w.loan + Math.max(1, Math.ceil((w.loan * state.loanRate) / 700)));
  }
  w.at = today;
  return w;
}

// The student's money as the game shows it, with interest added.
function walletView(econ, state, now = new Date()) {
  const w = addInterest(wallet(econ), state, now);
  return { coins: w.coins, savings: w.savings, loan: w.loan, items: w.items, maxLoan: MAX_LOAN, maxLoanTotal: MAX_LOAN_TOTAL, soldToday: w.sold.day === dayOf(now) ? w.sold.n : 0, maxSell: MAX_SELL_PER_DAY };
}

// One thing done at the bank or the market. server is flags.server of the
// student; returns { ok, server, ...what happened } or { ok: false, error }.
function act(server, body, state, now = new Date()) {
  const s = server && typeof server === 'object' ? JSON.parse(JSON.stringify(server)) : {};
  const w = addInterest(wallet(s.econ), state, now);
  if (w.last && now.getTime() - Date.parse(w.last) < MIN_SECONDS_BETWEEN * 1000) return { ok: false, error: 'One thing at a time!' };
  const today = dayOf(now);
  const op = String((body && body.op) || '');
  const amount = int(body && body.amount);
  const spend = (n) => {
    w.coins -= n;
    w.spent[today] = int(w.spent[today]) + n;
  };
  let result = {};

  if (op === 'sell') {
    const items = (body && body.items) || {};
    const soldToday = w.sold.day === today ? w.sold.n : 0;
    let room = MAX_SELL_PER_DAY - soldToday;
    if (room <= 0) return { ok: false, error: 'The market has bought enough from you today. Come back tomorrow!' };
    const sold = {};
    let earned = 0;
    for (const id of Object.keys(SELL_BASE)) {
      const n = Math.min(int(items[id]), room, 40);
      if (!n) continue;
      sold[id] = n;
      room -= n;
      earned += n * sellPrice(id, state);
    }
    if (!earned) return { ok: false, error: 'You have nothing to sell.' };
    w.coins += earned;
    w.sold = { day: today, n: MAX_SELL_PER_DAY - room };
    result = { sold, earned };
  } else if (op === 'buy') {
    const id = String((body && body.item) || '');
    const item = SHOP[id];
    if (!item) return { ok: false, error: 'The market does not sell that.' };
    if (item.kind !== 'goods' && w.items[id]) return { ok: false, error: 'You have that already.' };
    if (item.needs && !w.items[item.needs]) return { ok: false, error: `Buy the ${SHOP[item.needs].name.toLowerCase()} first.` };
    const price = buyPrice(id, state);
    if (w.coins < price) return { ok: false, error: `You need ${price} coins. You have ${w.coins}.` };
    spend(price);
    if (item.kind !== 'goods') w.items[id] = 1;
    result = { bought: id, price };
  } else if (op === 'deposit') {
    const n = Math.min(amount, w.coins);
    if (!n) return { ok: false, error: 'You have no coins to save.' };
    w.coins -= n;
    w.savings += n;
    result = { moved: n };
  } else if (op === 'withdraw') {
    const n = Math.min(amount, w.savings);
    if (!n) return { ok: false, error: 'You have no savings.' };
    w.savings -= n;
    w.coins += n;
    result = { moved: n };
  } else if (op === 'borrow') {
    const n = Math.min(amount, MAX_LOAN - w.loan);
    if (n <= 0) return { ok: false, error: `You already owe ${w.loan} coins. Pay some back first.` };
    w.loan += n;
    w.coins += n;
    result = { moved: n };
  } else if (op === 'repay') {
    const n = Math.min(amount, w.loan, w.coins);
    if (!n) return { ok: false, error: w.loan ? 'You have no coins to pay with.' : 'You do not owe anything.' };
    w.loan -= n;
    w.coins -= n;
    result = { moved: n };
  } else {
    return { ok: false, error: 'Unknown action.' };
  }

  // Keep only the last two weeks of spending.
  for (const day of Object.keys(w.spent)) if (daysBetween(day, today) > 14) delete w.spent[day];
  w.last = now.toISOString();
  s.econ = w;
  return { ok: true, server: s, ...result };
}

module.exports = { SELL_BASE, SHOP, worldState, marketView, walletView, act, wallet, MAX_LOAN, MAX_LOAN_TOTAL, MAX_SELL_PER_DAY, PRICE_MIN, PRICE_MAX };
