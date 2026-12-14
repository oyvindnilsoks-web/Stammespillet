import { escapeHtml } from '../translate.js';
import { economyAction } from '../api.js';
import { RESOURCES, RESOURCE_IDS, setBagCapacity } from './resources.js';

// The market stalls and the World Bank, as windows. The server decides all
// prices, interest and what the student has (see netlify/functions/_lib/economy.js);
// the game only shows it and sends what the student pressed.

const coin = '🪙';

// The line about prices and interest: what inflation means, in a few words.
function newsLine(m) {
  const trend = m.inflation > 2 ? `📈 Prices are <strong>${m.inflation} %</strong> above normal` : m.inflation < -2 ? `📉 Prices are <strong>${-m.inflation} %</strong> below normal` : '➖ Prices are normal';
  return `${trend}. The World Bank pays <strong>${m.saveRate} %</strong> a week on savings, and loans cost <strong>${m.loanRate} %</strong> a week.`;
}

// After an answer from the server: keep the new money and prices.
function remember(ctx, r) {
  if (!r || !r.wallet) return;
  ctx.economy = { wallet: r.wallet, market: r.market || (ctx.economy && ctx.economy.market) };
  if (ctx.world) ctx.world.economy = ctx.economy;
  setBagCapacity(r.wallet.items);
  ctx.refreshHud?.();
}

export function openMarket(ctx) {
  if (!ctx.economy) {
    ctx.ui.openNote('The market', 'Closed', 'The market is not open yet. Try again in a moment.');
    return;
  }
  let tab = 'sell';
  let message = '';
  let busy = false;
  const win = ctx.ui.openCustom('<div class="econ"></div>');
  const draw = () => {
    const { wallet: w, market: m } = ctx.economy;
    const bag = ctx.progress.bag();
    const sellRows = RESOURCE_IDS.filter((id) => bag[id] > 0)
      .map(
        (id) =>
          `<li><span>${RESOURCES[id].emoji} ${RESOURCES[id].name} <small>× ${bag[id]}</small></span><span class="econ-price">${m.sell[id]} ${coin} each</span>
             <span class="econ-btns"><button class="small-btn" data-sell="${id}" data-n="1">Sell 1</button><button class="small-btn" data-sell="${id}" data-n="${bag[id]}">Sell all</button></span></li>`
      )
      .join('');
    const shop = Object.entries(m.shop)
      .map(([id, s]) => {
        const has = s.kind !== 'goods' && w.items[id];
        const locked = s.needs && !w.items[s.needs];
        return `<li><span>${s.emoji} <strong>${escapeHtml(s.name)}</strong><small>${escapeHtml(s.text)}</small></span><span class="econ-price">${s.price} ${coin}</span>
          <span class="econ-btns">${has ? '<em>Yours ✓</em>' : locked ? '<em>Later</em>' : `<button class="small-btn" data-buy="${id}"${w.coins < s.price ? ' aria-disabled="true"' : ''}>Buy</button>`}</span></li>`;
      })
      .join('');
    win.el.querySelector('.econ').innerHTML = `
      <div class="play-window-head">
        <div><h2>🛒 The market</h2><p class="muted">Sell what you gather and make. Buy useful things.</p></div>
        <button class="small-btn" data-close>Close</button>
      </div>
      <p class="econ-wallet">${coin} <strong>${w.coins}</strong> coins <span class="muted">· sold today ${w.soldToday}/${w.maxSell}</span></p>
      <p class="econ-news">${newsLine(m)}</p>
      <div class="econ-tabs"><button class="small-btn${tab === 'sell' ? ' on' : ''}" data-tab="sell">Sell</button><button class="small-btn${tab === 'buy' ? ' on' : ''}" data-tab="buy">Buy</button></div>
      <p class="picker-message" aria-live="polite">${escapeHtml(message)}</p>
      ${tab === 'sell' ? (sellRows ? `<ul class="econ-list">${sellRows}</ul>` : '<p class="muted">Your basket is empty. Gather things out in the world, or make them at the workshops: made things sell for more!</p>') : `<ul class="econ-list">${shop}</ul>`}`;
    win.el.querySelector('[data-close]').addEventListener('click', win.close);
    win.el.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.dataset.tab;
        message = '';
        draw();
      })
    );
    win.el.querySelectorAll('[data-sell]').forEach((b) =>
      b.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        const id = b.dataset.sell;
        const n = Math.min(Number(b.dataset.n) || 1, ctx.progress.bag()[id] || 0);
        try {
          const r = await economyAction({ op: 'sell', items: { [id]: n } });
          if (r.ok) {
            const left = ctx.progress.bag();
            for (const [k, v] of Object.entries(r.sold || {})) left[k] = Math.max(0, (left[k] || 0) - v);
            ctx.progress.setBag(left);
            remember(ctx, r);
            message = `You got ${r.earned} ${coin}!`;
          } else message = r.error || 'That did not work.';
        } catch (e) {
          message = e.message;
        }
        busy = false;
        draw();
      })
    );
    win.el.querySelectorAll('[data-buy]').forEach((b) =>
      b.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        const id = b.dataset.buy;
        try {
          const r = await economyAction({ op: 'buy', item: id });
          if (r.ok) {
            remember(ctx, r);
            if (id === 'crystal') {
              const bag = ctx.progress.bag();
              bag.crystal = (bag.crystal || 0) + 1;
              ctx.progress.setBag(bag);
            }
            const s = ctx.economy.market.shop[id];
            message = s.kind === 'furniture' ? `You bought the ${s.name.toLowerCase()}! Put it in your house.` : `You bought: ${s.name}!`;
          } else message = r.error || 'That did not work.';
        } catch (e) {
          message = e.message;
        }
        busy = false;
        draw();
      })
    );
  };
  draw();
}

export function openBank(ctx) {
  if (!ctx.economy) {
    ctx.ui.openNote('The World Bank', 'Closed', 'The bank is not open yet. Try again in a moment.');
    return;
  }
  let message = '';
  let busy = false;
  const win = ctx.ui.openCustom('<div class="econ"></div>');
  const draw = () => {
    const { wallet: w, market: m } = ctx.economy;
    const row = (op, label, amounts) =>
      `<div class="econ-row"><span>${label}</span><span class="econ-btns">${amounts.map((a) => `<button class="small-btn" data-op="${op}" data-amount="${a === 'all' ? 999999 : a}">${a === 'all' ? 'All' : a}</button>`).join('')}</span></div>`;
    win.el.querySelector('.econ').innerHTML = `
      <div class="play-window-head">
        <div><h2>🏦 The World Bank</h2><p class="muted">Save your coins and get interest, or borrow and pay back later.</p></div>
        <button class="small-btn" data-close>Close</button>
      </div>
      <div class="econ-cards">
        <div><small>In your pocket</small><strong>${w.coins} ${coin}</strong></div>
        <div><small>Savings (+${m.saveRate} % a week)</small><strong>${w.savings} ${coin}</strong></div>
        <div class="${w.loan ? 'owe' : ''}"><small>You owe (+${m.loanRate} % a week)</small><strong>${w.loan} ${coin}</strong></div>
      </div>
      <p class="econ-news">${newsLine(m)}</p>
      <p class="picker-message" aria-live="polite">${escapeHtml(message)}</p>
      ${row('deposit', '💰 Save', [10, 50, 'all'])}
      ${row('withdraw', '👛 Take out', [10, 50, 'all'])}
      ${row('borrow', `📝 Borrow <small>(at most ${w.maxLoan})</small>`, [10, 25, 50])}
      ${row('repay', '✅ Pay back', [10, 50, 'all'])}
      <details class="econ-how"><summary>How does the World Bank work?</summary>
        <p>When everyone buys a lot, there is more demand and the market raises its prices. That is called <strong>inflation</strong>.</p>
        <p>Then the World Bank raises the <strong>interest rate</strong>. Saving gives more, and borrowing costs more. People save more and buy less, and the prices go down again.</p>
        <p>A loan grows with interest every day, but never past ${w.maxLoanTotal} ${coin}. Prices never go above one and a half times normal.</p>
      </details>`;
    win.el.querySelector('[data-close]').addEventListener('click', win.close);
    win.el.querySelectorAll('[data-op]').forEach((b) =>
      b.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        try {
          const r = await economyAction({ op: b.dataset.op, amount: Number(b.dataset.amount) });
          if (r.ok) {
            remember(ctx, r);
            const words = { deposit: 'You saved', withdraw: 'You took out', borrow: 'You borrowed', repay: 'You paid back' };
            message = `${words[b.dataset.op]} ${r.moved} ${coin}.`;
          } else message = r.error || 'That did not work.';
        } catch (e) {
          message = e.message;
        }
        busy = false;
        draw();
      })
    );
  };
  draw();
}
