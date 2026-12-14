import { escapeHtml } from '../translate.js';
import { createUi } from './ui.js';
import { createTouchControls, isTouchDevice } from './touch.js';
import { loadWorld, cleanseWorld, deliverToVillage, presenceBeat, presenceState, startCouncilSession, startTask, submitTask, battleList, battleDo, presenceWorld, presenceVillage, artifactList, loadCouncils, startCultureBattle, submitCultureBattle, chatGet, chatSay, minigameScore, minigameInfo } from '../api.js';
import { GAMES, FISH, mountGame, resultHtml } from './minigames.js';
import { figurePortrait } from './figures.js';
import { renderCouncil } from '../council.js';
import { ensureFigures, figureSheetUrl } from './figures.js';
import { mappedVillages, villagersOf, ownVillagers, playerLook, allQuests, noticesFor } from './data.js';
import { createWorldScene } from './world.js';
import { createVillageScene } from './village.js';
import { createHouseScene } from './house.js';
import { openMarket, openBank } from './market.js';
import { preloadTerrain } from './terrain.js';
import { RESOURCES, RESOURCE_IDS, bagTotal, bagText, bagCapacity, setBagCapacity, REGROW_MS } from './resources.js';
import { homeVillage, currentGoal } from './guide.js';

// The 2D game: walk around the world map, go into the villages the students
// wrote, and talk to the villagers. The game engine (Phaser) is a big file, so
// it is only fetched when a student opens this page.

let phaserPromise = null;
function loadPhaser() {
  if (window.Phaser) return Promise.resolve(window.Phaser);
  if (!phaserPromise) {
    phaserPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/phaser.min.js';
      script.onload = () => resolve(window.Phaser);
      script.onerror = () => {
        phaserPromise = null;
        reject(new Error('Could not load the game. Check the connection and try again.'));
      };
      document.head.appendChild(script);
    });
  }
  return phaserPromise;
}

// Which villages the student has been to and which villagers they have talked
// to. It lives in the saved progress, next to where the figure stood last.
function createProgress(state, save) {
  state.flags = state.flags || {};
  const play = (state.flags.play = state.flags.play || {});
  const visited = new Set(state.visited_tribes || []);
  const talked = new Set(play.talked || []);
  let timer = null;
  const progress = {
    visited,
    talked,
    visit(id) {
      if (visited.has(id)) return;
      visited.add(id);
      state.visited_tribes = [...visited];
      progress.save();
    },
    talk(id) {
      if (talked.has(id)) return;
      talked.add(id);
      play.talked = [...talked];
      progress.save();
    },
    // Where the figure stood, as fractions 0 to 1 of the map (the world grew, the fractions did not).
    setPosition(fx, fy) {
      play.fx = Math.round(fx * 100000) / 100000;
      play.fy = Math.round(fy * 100000) / 100000;
      delete play.x;
      delete play.y;
    },
    position() {
      if (Number.isFinite(play.fx) && Number.isFinite(play.fy)) return { fx: play.fx, fy: play.fy };
      // Saved before the world grew: pixels of a map 2800 x 2118.
      return Number.isFinite(play.x) && Number.isFinite(play.y) ? { fx: play.x / 2800, fy: play.y / 2118 } : null;
    },
    // The basket of gathered things: { wood, stone, food, crystal }.
    bag() {
      return { ...(play.bag || {}) };
    },
    setBag(bag) {
      play.bag = bag;
      progress.save();
    },
    // When each place to gather was last emptied (ms), so it grows back after a while.
    gathered() {
      return { ...(play.gathered || {}) };
    },
    markGathered(id) {
      const now = Date.now();
      const kept = Object.entries(play.gathered || {}).filter(([, t]) => now - t < REGROW_MS);
      play.gathered = Object.fromEntries([...kept, [id, now]]);
      progress.save();
    },
    // The own house: colours and furniture (see house.js).
    house() {
      return play.house ? JSON.parse(JSON.stringify(play.house)) : null;
    },
    setHouse(house) {
      play.house = house;
      progress.save();
    },
    welcomed() {
      return Boolean(play.welcomed);
    },
    setWelcomed() {
      play.welcomed = 2;
      progress.save();
    },
    // 'open' (heard about it), 'found' (found the answer), 'done' (told the villager).
    quest(id) {
      return (play.quests || {})[id] || null;
    },
    setQuest(id, state) {
      play.quests = { ...(play.quests || {}), [id]: state };
      progress.save();
    },
    noticeSeen(key) {
      return (play.notices || []).includes(key);
    },
    markNotices(keys) {
      play.notices = [...new Set([...(play.notices || []), ...keys])].slice(-200);
      progress.save();
    },
    // The rank the student had last time they were told, so a rank-up is told once.
    lastRank() {
      return play.rank || null;
    },
    setLastRank(rank) {
      play.rank = rank;
      progress.save();
    },
    playingAs() {
      return play.as || null;
    },
    // The fish the player has caught: { id: how many }.
    fish() {
      return { ...(play.fish || {}) };
    },
    addFish(id) {
      play.fish = { ...(play.fish || {}), [id]: ((play.fish || {})[id] || 0) + 1 };
      progress.save();
    },
    playAs(id) {
      play.as = id;
      progress.save();
    },
    save() {
      clearTimeout(timer);
      timer = setTimeout(() => save().catch(() => {}), 800);
    },
    flush() {
      clearTimeout(timer);
      return save().catch(() => {});
    },
  };
  return progress;
}

// Starts the game inside container and returns { stop }. Call stop when the
// student goes to another page, so the game does not keep running unseen.
export function startPlay(container, content, { state, save }) {
  let stopped = false;
  let game = null;
  let ui = null;
  let stopTouch = null;
  let progress = null;
  let claimTimer = null;
  const windowListeners = []; // [event name, function]: taken away again when the game stops
  const listen = (name, fn) => {
    window.addEventListener(name, fn);
    windowListeners.push([name, fn]);
  };

  const villages = mappedVillages(content);
  if (!villages.length) {
    container.innerHTML = `
      <div class="play-empty">
        <h2>Play</h2>
        <p>There are no villages on the map yet. When the teacher has approved the first villages, they appear here, and you can walk around and visit them.</p>
      </div>`;
    return { stop() {} };
  }

  // The page is narrow for forms; the game gets more room.
  const main = container.closest('main');
  main?.classList.add('wide');

  container.innerHTML = `
    <div class="play">
      <div class="play-wrap" id="play-wrap"><div id="play-canvas"><p class="muted play-loading">Loading the world…</p></div><button type="button" class="play-fs" id="play-fs" title="Fullscreen (F)" aria-label="Fullscreen" hidden>⛶</button></div>
      <p class="muted play-help">${isTouchDevice() ? 'On an iPad or phone: pull the joystick in the bottom left corner to walk, and press the round E button in the bottom right corner to talk, read or use things. You can also tap where you want to go. Press ⛶ to fill the screen. Tip: in Safari, choose Share and then Add to Home Screen, and the game opens like an app. ' : ''}Walk with the arrow keys or WASD, or tap where you want to go. You can swim across the sea and climb the mountains, but slowly. Walk onto a village to go inside. Press E to talk to a villager or read a sign. Walk down and out of a village to go back to the world.<br>Walk to trees, rocks, berries, fish and crystals to fill your basket, and give it to your village so it grows: walk onto your village out in the world and press «Give everything in my basket», or go to the storehouse (🧺) inside your village. Use the workshops by the villages to make planks, bread, bricks and tools. Follow the arrow to your goal. Press M for the map, and E at a waystone to travel. In your own village, go into your house (🏠) and make it nice. Sell things at a market (🛒) for coins, and save or borrow at the World Bank (🏦).</p>
    </div>`;

  // Fullscreen for the game (the whole play area, with the windows on top of it): the
  // button in the corner, or the F key. Not offered where the browser has no fullscreen.
  const playWrap = container.querySelector('#play-wrap');
  const fsButton = container.querySelector('#play-fs');
  const canFullscreen = Boolean(playWrap.requestFullscreen);
  // On iPad and phone the game fills the screen itself instead of the browser's
  // fullscreen: the iPhone has none, and the iPad leaves it when a finger swipes
  // down to the bottom edge (as it does on the joystick).
  const pseudoFullscreen = isTouchDevice();
  const setPseudoFullscreen = (on) => {
    playWrap.classList.toggle('pseudo-fs', on);
    document.body.classList.toggle('play-pseudo-fs', on);
    setTimeout(() => game?.scale.refresh(), 60);
  };
  const toggleFullscreen = () => {
    if (pseudoFullscreen) return setPseudoFullscreen(!playWrap.classList.contains('pseudo-fs'));
    if (document.fullscreenElement) document.exitFullscreen?.();
    else playWrap.requestFullscreen().catch(() => {});
  };
  const onFullscreenKey = (e) => {
    if ((e.key !== 'f' && e.key !== 'F') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
    if (container.querySelector('#play-overlay') && !container.querySelector('#play-overlay').hidden) return;
    toggleFullscreen();
  };
  // Opened as an app from the home screen: the game fills the screen at once.
  const asApp = Boolean(navigator.standalone || window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches);
  if (pseudoFullscreen && asApp) setPseudoFullscreen(true);
  if (canFullscreen || pseudoFullscreen) {
    fsButton.hidden = false;
    fsButton.addEventListener('click', toggleFullscreen);
    document.addEventListener('keydown', onFullscreenKey);
  }

  Promise.all([loadPhaser(), ensureFigures(), fetch('/data/villager-options.json').then((r) => r.json()).catch(() => null)])
    .then(([Phaser, , options]) => {
      if (stopped) return;
      const wrap = container.querySelector('#play-wrap');
      ui = createUi(wrap);
      progress = createProgress(state, save);

      const ctx = { content, villages, ui, progress, mask: null, start: null };
      // The pet of a villager, as an emoji (empty if none).
      const pets = new Map(((options && options.pets) || []).map((o) => [o.v, o.emoji]));
      // A joystick and an action button on iPad and phone.
      stopTouch = createTouchControls(wrap, ctx);
      ctx.petOf = (villager) => (villager && villager.charter && pets.get(String(villager.charter.pet || '').trim())) || '';
      ctx.look = playerLook(content, progress.playingAs());
      // The poison of the evil villages: fetched when the world is shown and now and then.
      ctx.world = null;
      // The council leader took land: show the new borders at once.
      listen('land-changed', () => ctx.reloadWorld?.());
      ctx.economy = null;
      ctx.openMarket = () => openMarket(ctx);
      ctx.openBank = () => openBank(ctx);
      ctx.reloadWorld = async () => {
        try {
          ctx.world = await loadWorld();
        } catch {
          return;
        }
        // Money, prices and what the student has bought (the bigger basket).
        if (ctx.world.economy) {
          ctx.economy = ctx.world.economy;
          setBagCapacity(ctx.economy.wallet && ctx.economy.wallet.items);
        }
        ctx.onWorld?.();
        ctx.refreshHud();
        if (ctx.world.result === 'evil' && !ctx.warned) {
          ctx.warned = true;
          ui.openNote('The poison has won', 'The evil villages', 'The poison has covered the map. Your teacher will clean the world so you can try again.');
        }
      };
      // The villagers of a village meet in the village: where we stand, who is
      // there, and the village council.
      ctx.presence = {
        beat: (tribeId) => presenceBeat(tribeId).catch(() => {}),
        state: (tribeId) => presenceState(tribeId),
        start: (tribeId) => startCouncilSession(tribeId),
        world: (fx, fy, look) => presenceWorld(fx, fy, look),
        village: (tribeId, fx, fy, look) => presenceVillage(tribeId, fx, fy, look),
      };
      ctx.openCouncil = (tribe, closed) =>
        ui.openCouncil(tribe.name, (host) => renderCouncil(host, { lang: 'en', translation: false, tribeId: tribe.id, live: true }), closed);

      // Glossary battles between students, and the XP they give.
      ctx.xp = null;
      ctx.refreshXp = async () => {
        try {
          const d = await battleList();
          ctx.xp = d.stats;
          ctx.refreshHud();
          // A rank-up is told once, when no window is open.
          const now = d.stats.rank.rank;
          const before = progress.lastRank();
          if (before === null) progress.setLastRank(now);
          else if (now > before && !ui.isOpen()) {
            progress.setLastRank(now);
            ui.openNote('Rank up!', 'The XP ladder', `You are now rank ${now}: ${d.stats.rank.name}. Open the backpack to see what has unlocked.`);
          } else if (now < before) progress.setLastRank(now);
          // The result of a battle you started, told once.
          if (d.unseen.length && !ui.isOpen()) {
            await battleDo({ action: 'seen' });
            ui.openNote(
              'Battle result',
              'Your word battle',
              d.unseen.map((r) => `${r.result === 'win' ? 'You won' : r.result === 'draw' ? 'A draw' : 'You lost'} against ${r.vs}: ${r.score}–${r.vs_score}.`).join('\n')
            );
          }
        } catch {
          // The battle is only an extra; the game goes on.
        }
      };
      ctx.openBattle = () => {
        if (ui.isOpen()) return;
        ui.openBattle(
          {
            list: battleList,
            start: () => battleDo({ action: 'challenge' }),
            accept: (id) => battleDo({ action: 'accept', id }),
            submit: (id, answers) => battleDo({ action: 'submit', id, answers }),
            cancel: (id) => battleDo({ action: 'cancel', id }),
            seen: () => battleDo({ action: 'seen' }),
          },
          () => ctx.refreshXp(),
          () => ctx.refreshXp()
        );
      };
      ctx.refreshXp();

      // The backpack: the rank on the XP ladder, and the artifacts the students drew.
      ctx.openBackpack = async () => {
        if (ui.isOpen()) return;
        try {
          ui.openBackpack(await artifactList());
        } catch {
          ui.openNote('Backpack', 'Something went wrong', 'Could not open the backpack. Try again.');
        }
      };

      // Students on the map challenge each other: both get the same words at once.
      const battleApi = {
        list: battleList,
        start: () => battleDo({ action: 'challenge' }),
        accept: (id) => battleDo({ action: 'accept', id }),
        submit: (id, answers) => battleDo({ action: 'submit', id, answers }),
        cancel: (id) => battleDo({ action: 'cancel', id }),
        seen: () => battleDo({ action: 'seen' }),
      };
      // Talk to a student on the map with ready-made sentences. Opening it also answers
      // a sentence somebody said to this student.
      ctx.talkTo = (other) => {
        if (ui.isOpen()) return;
        ui.openChat(
          other,
          { get: () => chatGet(other.pid), say: (phrase) => chatSay(other.pid, phrase) },
          () => {
            ui.close();
            ctx.challengePlayer(other.pid);
          }
        );
      };
      // Solving a problem gives XP, once for each problem (the server keeps count).
      ctx.questSolved = (id) => {
        battleDo({ action: 'quest-done', id })
          .then(() => ctx.refreshXp())
          .catch(() => {});
      };
      // A minigame in a window: the game, then the score is saved and the result shown.
      ctx.playMinigame = (id) => {
        const game = GAMES[id];
        if (!game || ui.isOpen()) return;
        ui.openMinigame(
          {
            emoji: game.emoji,
            title: game.name,
            subtitle: `${game.no} · a minigame`,
            intro: game.intro,
            start: (box, again) =>
              mountGame(id, box, async (score, info) => {
                if (info && info.fish) progress.addFish(info.fish.id);
                box.innerHTML = '<p class="muted">Counting the points…</p>';
                const r = await minigameScore(id, score).catch(() => null);
                ctx.showGameResult(box, id, score, info, r, again);
              }),
          },
          null
        );
      };
      ctx.showGameResult = (box, id, score, info, r, again) => {
        box.innerHTML = resultHtml(id, score, info, r);
        box.querySelector('[data-again]')?.addEventListener('click', again);
        box.querySelector('[data-close]')?.addEventListener('click', () => ui.close());
        if (r && r.xp > 0) ctx.refreshXp();
      };
      // The star run is played on the map; its result is shown in a window.
      ctx.starRunDone = async (n, total, playAgain) => {
        const r = await minigameScore('starrun', n).catch(() => null);
        const game = GAMES.starrun;
        ui.openMinigame({ emoji: game.emoji, title: game.name, subtitle: `${game.no} · a minigame`, intro: '', start: () => null }, null);
        const box = document.querySelector('#mg-box');
        if (box) ctx.showGameResult(box, 'starrun', n, { n, total }, r, () => {
          ui.close();
          playAgain();
        });
      };

      // The own village, in the window at its gate: its level, what it needs, and a
      // button to give everything in the basket.
      ctx.homePanel = (tribeId) => {
        const home = homeVillage(ctx);
        const mine = (content.mine || []).includes(tribeId) || (home && home.tribe.id === tribeId);
        if (!mine) return null;
        return {
          html: (message = '') => {
            const v = (ctx.world && ctx.world.villages && ctx.world.villages[tribeId]) || { stock: {}, level: 1, name: 'Camp', next: { level: 2, name: 'Hamlet', needs: { wood: 15, food: 10 } } };
            const stock = v.stock || {};
            const bars = v.next
              ? RESOURCE_IDS.filter((id) => v.next.needs[id])
                  .map((id) => {
                    const have = Math.min(stock[id] || 0, v.next.needs[id]);
                    const pct = Math.round((have / v.next.needs[id]) * 100);
                    return `<li><span>${RESOURCES[id].emoji} ${RESOURCES[id].name}</span><span class="home-bar"><i style="width:${pct}%"></i></span><strong>${have}/${v.next.needs[id]}</strong></li>`;
                  })
                  .join('')
              : '';
            const bag = progress.bag();
            const stars = '★'.repeat(v.level) + '☆'.repeat(5 - v.level);
            return `<h3>🏠 Your village · ${stars} ${escapeHtml(v.name || '')}</h3>
              ${bagTotal(bag) ? '<p class="give-hint">👇 Press the big button to give your basket. Then your village grows!</p>' : ''}
              ${v.next ? `<p class="muted">To become a ${escapeHtml(v.next.name)}, the village needs:</p><ul class="home-needs">${bars}</ul>` : '<p>Your village is as big as it can be. Well done, all of you!</p>'}
              ${message ? `<p class="home-message">${escapeHtml(message)}</p>` : ''}
              <div class="play-actions">${bagTotal(bag) ? `<button class="choice-btn give-btn" data-give>🧺 Give everything in my basket: ${escapeHtml(bagText(bag))}</button>` : '<span class="muted">Your basket is empty. Gather 🪵 🪨 🍓 💎 out in the world and bring it here.</span>'}</div>`;
          },
          give: async () => {
            const bag = progress.bag();
            let r;
            try {
              r = await deliverToVillage(tribeId, bag);
            } catch (err) {
              return err.message;
            }
            if (!r.ok) return r.error || 'Could not give the things now.';
            const left = { ...bag };
            for (const id of RESOURCE_IDS) left[id] = Math.max(0, (left[id] || 0) - ((r.given && r.given[id]) || 0));
            progress.setBag(left);
            const before = ctx.world && ctx.world.villages && ctx.world.villages[tribeId] ? ctx.world.villages[tribeId].level : 1;
            if (ctx.world) ctx.world.villages = { ...(ctx.world.villages || {}), [tribeId]: r.village };
            ctx.onWorld?.();
            ctx.refreshHud();
            const gave = bagText(r.given || {}, 'nothing');
            return r.village.level > before ? `🎉 Thank you! You gave ${gave}. The village grew to level ${r.village.level}: ${r.village.name}!` : `Thank you! You gave ${gave}.`;
          },
        };
      };

      // The big map. From a waystone it can take the player to a village they have been to.
      ctx.openMap = (atWaystone = false) => {
        if (ui.isOpen()) return;
        const home = homeVillage(ctx);
        const you = ctx.playerSpot ? ctx.playerSpot() : null;
        const goal = ctx.goal && Number.isFinite(ctx.goal.x) && ctx.playerSpot ? { fx: ctx.goal.x / 8960, fy: ctx.goal.y / 6720 } : null;
        const here = you ? villages.find((v) => Math.hypot(v.fx - you.fx, v.fy - you.fy) < 0.03) : null;
        ui.openWorldMap({
          mapUrl: '/assets/images/lore/overview-map.jpg',
          villages: villages.map((v) => ({
            id: v.tribe.id,
            name: v.tribe.name,
            fx: v.fx,
            fy: v.fy,
            level: (ctx.world && ctx.world.villages && ctx.world.villages[v.tribe.id] && ctx.world.villages[v.tribe.id].level) || 1,
            visited: progress.visited.has(v.tribe.id) || (home && home.tribe.id === v.tribe.id),
            home: home && home.tribe.id === v.tribe.id,
            shadow: v.tribe.charter_type === 'shadow',
            here: here && here.tribe.id === v.tribe.id,
          })),
          you,
          goal,
          travel: atWaystone && ctx.travelTo ? (id) => ctx.travelTo(id) : null,
        });
      };
      ctx.goal = null;
      ctx.setGoal = (goal) => {
        ctx.goal = goal;
        ui.setGoal(goal);
      };
      const refreshMinimap = () => {
        const home = homeVillage(ctx);
        ui.setMinimap(
          '/assets/images/lore/overview-map.jpg',
          villages.map((v) => ({ fx: v.fx, fy: v.fy, home: home && home.tribe.id === v.tribe.id, shadow: v.tribe.charter_type === 'shadow', visited: progress.visited.has(v.tribe.id) })),
          () => ctx.openMap(false)
        );
      };
      refreshMinimap();

      // The card about the player.
      ctx.openProfile = async () => {
        if (ui.isOpen()) return;
        const look = playerLook(content, progress.playingAs());
        const v = look.villager;
        const c = (v && v.charter) || {};
        const words = (x) => String(x || '').split(',').map((w) => w.trim()).filter(Boolean);
        const chips = (list) => list.map((w) => `<span class="chip on"><span>${escapeHtml(w)}</span></span>`).join(' ');
        const tribe = v ? content.tribes.get(v.tribe_id) : null;
        const fish = progress.fish();
        const caught = FISH.filter((f) => fish[f.id]);
        let info = null;
        try {
          info = await minigameInfo();
        } catch {
          // The card works without the scores.
        }
        const bests = Object.entries(GAMES)
          .map(([id, g]) => `<li>${g.emoji} ${escapeHtml(g.name)}: <strong>${info && info.mine[id] ? info.mine[id].best : '–'}</strong>${info && info.mine[id] ? ` <span class="muted">(${info.mine[id].plays} games)</span>` : ''}</li>`)
          .join('');
        const rank = ctx.xp ? `Rank ${ctx.xp.rank.rank} · ${escapeHtml(ctx.xp.rank.name)} · ${ctx.xp.xp} XP` : '';
        ui.openProfile(
          `<div class="profile">
            <div class="profile-head">
              <div class="profile-figure">${v ? figurePortrait(look.frame) : ''}${ctx.petOf(v) ? `<span class="profile-pet">${ctx.petOf(v)}</span>` : ''}</div>
              <div><h3>${v ? escapeHtml(v.name) : 'No villager yet'}</h3><p class="muted">${tribe ? escapeHtml(tribe.name) : ''}${c.role ? ` · ${escapeHtml(c.role)}` : ''}</p><p>${rank}</p></div>
            </div>
            ${words(c.traits).length ? `<p><strong>I am</strong> ${chips(words(c.traits))}</p>` : ''}
            ${words(c.likes).length ? `<p><strong>I love</strong> ${chips(words(c.likes))}</p>` : ''}
            ${words(c.fear).length ? `<p><strong>I am afraid of</strong> ${chips(words(c.fear))}</p>` : ''}
            ${v ? '' : '<p class="muted">Make a villager on the Contribute page. Then you play as them.</p>'}
            <p class="muted">Change your villager at any time on the Contribute page.</p>
            <h3>Minigames</h3><ul class="profile-bests">${bests}</ul>
            <h3>Fish book <span class="muted">${caught.length} of ${FISH.length}</span></h3>
            <div class="fish-book">${FISH.map((f) => `<span class="fish ${fish[f.id] ? 'got' : ''}" title="${fish[f.id] ? escapeHtml(f.en + ' (' + f.no + ')') : '???'}">${f.emoji}<small>${fish[f.id] ? escapeHtml(f.en) : '???'}${fish[f.id] > 1 ? ` ×${fish[f.id]}` : ''}</small></span>`).join('')}</div>
          </div>`
        );
      };

      ctx.challengePlayer = (pid) => {
        if (ui.isOpen()) return;
        ui.openBattle(battleApi, () => ctx.refreshXp(), () => ctx.refreshXp(), battleDo({ action: 'challenge-player', pid }));
      };
      const shownInvites = new Set();
      ctx.showInvite = (invite) => {
        if (ui.isOpen() || shownInvites.has(invite.id)) return;
        shownInvites.add(invite.id);
        ui.openInvite(
          invite,
          () => {
            ui.close();
            ui.openBattle(battleApi, () => ctx.refreshXp(), () => ctx.refreshXp(), battleDo({ action: 'accept', id: invite.id }));
          },
          async () => {
            await battleDo({ action: 'decline', id: invite.id }).catch(() => {});
            ui.close();
          }
        );
      };

      // The culture battle between two villages over land: the same kind of tasks, kept as
      // a score for the student's village.
      listen('culture-battle', async (e) => {
        const claimId = e.detail && e.detail.claimId;
        if (!claimId) return;
        ui.close();
        let quiz;
        try {
          quiz = await startCultureBattle(claimId);
        } catch (err) {
          ui.openNote('Culture battle', 'Not now', err.message || 'Could not start.');
          return;
        }
        if (!quiz.ok) {
          ui.openNote('Culture battle', 'Not now', quiz.error || 'Could not start.');
          return;
        }
        ui.openTask(quiz, (answers) => submitCultureBattle(claimId, quiz.token, answers), null, {
          title: 'Culture battle',
          intro: 'Answer the questions. You can only do this once, and your score counts for your village.',
          result: (r) => (r.ok ? `${r.correct} of ${r.total} right. Your score is kept for your village.` : r.error || 'Something went wrong.'),
        });
      });

      // News about land claims, told once: somebody asks for the land of the village, the
      // culture battle begins, and how it ended. Looked for every minute.
      const claimNews = async () => {
        if (stopped || ui.isOpen()) return;
        try {
          const d = await loadCouncils();
          for (const c of d.land_claims || []) {
            const key = `land:${c.id}:${c.status}`;
            if (progress.noticeSeen(key) || !c.my_side) continue;
            let text = '';
            if (c.status === 'awaiting' && c.my_side === 'target') text = `${c.claimant_name} asks for ${c.squares} squares of the land of ${c.target_name}. The council leader can answer in the council.`;
            else if (c.status === 'battle') text = `Culture battle: ${c.claimant_name} against ${c.target_name} for ${c.squares} squares of land. Open the village council and take part.`;
            else if (c.status === 'transferred') text = `${c.claimant_name} got ${c.squares} squares of land from ${c.target_name}.`;
            else if (c.status === 'kept') text = `${c.target_name} kept its land. ${c.claimant_name} got nothing.`;
            if (!text) continue;
            progress.markNotices([key]);
            ui.openNote('Land', 'News about land', text);
            return;
          }
        } catch {
          // The news is only an extra.
        }
      };
      claimTimer = setInterval(claimNews, 60000);
      setTimeout(claimNews, 4000);

      // The tasks that clean the poison where the figure stands.
      ctx.openTask = async (fx, fy) => {
        if (ui.isOpen()) return false;
        let quiz;
        try {
          quiz = await startTask();
        } catch {
          return false;
        }
        if (!quiz.ok) {
          ui.openNote('No tasks right now', 'The poison', quiz.reason || 'The teacher has switched the tasks off.');
          return false;
        }
        ui.openTask(quiz, (answers) => submitTask(quiz.token, answers, fx, fy), () => ctx.reloadWorld());
        return true;
      };

      // A solved problem cleans the ground around the villager's village.
      ctx.cleanse = async (tribeId) => {
        try {
          const r = await cleanseWorld(tribeId);
          await ctx.reloadWorld();
          return r.ok;
        } catch {
          return false;
        }
      };
      ctx.refreshHud = () => {
        ctx.look = playerLook(content, progress.playingAs());
        const own = ownVillagers(content);
        const picker =
          own.length > 1
            ? `<label class="play-as">Playing as <select id="play-as">${own
                .map((v) => `<option value="${escapeHtml(v.id)}" ${v.id === ctx.look.key ? 'selected' : ''}>${escapeHtml(v.name)}</option>`)
                .join('')}</select></label>`
            : own.length
              ? `<span>Playing as <strong>${escapeHtml(own[0].name)}</strong></span>`
              : '<span>Make a villager to play as them</span>';
        const villageIds = new Set(villages.map((v) => v.tribe.id));
        const visited = [...progress.visited].filter((id) => villageIds.has(id)).length;
        const people = villages.flatMap((v) => villagersOf(content, v.tribe.id));
        const met = people.filter((c) => progress.talked.has(c.id)).length;
        const openQuests = ctx.questLog().length;
        const shieldOf = (ctx.world && ctx.world.shields) || {};
        const ownShield = (content.mine || []).length ? Math.max(...content.mine.map((id) => shieldOf[id] || 0)) : null;
        const poison = ctx.world && !ctx.world.paused ? `<span class="play-poison" title="How much of the world the poison covers">☠ <strong>${ctx.world.percent}%</strong></span>${ownShield === null ? '' : `<span class="play-poison" title="The shield of your village">🛡 <strong>${ownShield}</strong></span>`}` : '';
        const xpPart = ctx.xp ? `<span title="XP and rank">⭐ <strong>${ctx.xp.xp}</strong> XP · Rank <strong>${ctx.xp.rank.rank}</strong></span>` : '';
        const bag = progress.bag();
        const basket = `<span class="play-basket${bagTotal(bag) >= bagCapacity() ? ' full' : ''}" title="Your basket: ${bagTotal(bag)} of ${bagCapacity()}">🧺 ${RESOURCE_IDS.filter((id) => !RESOURCES[id].made || bag[id] > 0).map((id) => `<span title="${RESOURCES[id].name}">${RESOURCES[id].emoji}<strong>${bag[id] || 0}</strong></span>`).join(' ')}</span>`;
        ui.setHud(
          `<div class="hud-row">${picker}${xpPart}${poison}</div>
           <div class="hud-row">${ctx.economy ? `<span class="play-coins" title="Your coins">🪙 <strong>${ctx.economy.wallet.coins}</strong></span>` : ''}${basket}<span class="hud-small" title="Villages visited and villagers met">🏘 <strong>${visited}/${villages.length}</strong> · 🧑 <strong>${met}/${people.length}</strong></span></div>
           <div class="hud-row hud-buttons"><button type="button" class="play-quests-btn" id="play-map" title="The map (M)">🗺<span class="btn-label"> Map</span></button><button type="button" class="play-quests-btn" id="play-me" title="Me">🧍<span class="btn-label"> Me</span></button><button type="button" class="play-quests-btn" id="play-quests" title="Problems">📜<span class="btn-label"> Problems</span> <strong>${openQuests}</strong></button><button type="button" class="play-quests-btn" id="play-battle" title="Battle">⚔<span class="btn-label"> Battle</span></button><button type="button" class="play-quests-btn" id="play-backpack" title="Treasures">🎒<span class="btn-label"> Treasures</span></button></div>`
        );
        refreshMinimap();
        if (!ctx.playerSpot && !ctx.inHouse) ctx.setGoal(currentGoal(ctx, null));
      };

      wrap.querySelector('#play-hud').addEventListener('change', (e) => {
        if (e.target.id !== 'play-as') return;
        progress.playAs(e.target.value);
        ctx.refreshHud();
      });

      // The list of problems the player has heard about.
      ctx.questLog = () =>
        allQuests(content)
          .filter(({ villager }) => progress.quest(villager.id) === 'open' || progress.quest(villager.id) === 'found')
          .map(({ villager, quest, tribe }) => ({
            who: villager.name,
            where: tribe ? tribe.name : '',
            problem: quest.problem,
            hint: [quest.hint, quest.kind === 'find' ? ((ctx.questSpots && ctx.questSpots[villager.id]) || {}).hint : ''].filter(Boolean).join(' '),
            status:
              progress.quest(villager.id) === 'found'
                ? `You have what you need. Go back to ${villager.name}.`
                : quest.kind === 'talk'
                  ? `Go and talk to ${quest.target.villagerName} in ${quest.target.villageName}.`
                  : quest.kind === 'find'
                    ? 'Look for it out on the map.'
                    : 'Not solved yet. Search other villages.',
          }));
      wrap.querySelector('#play-hud').addEventListener('click', (e) => {
        if (e.target.closest('#play-quests') && !ui.isOpen()) ui.openQuestLog(ctx.questLog());
        if (e.target.closest('#play-battle')) ctx.openBattle();
        if (e.target.closest('#play-backpack')) ctx.openBackpack();
        if (e.target.closest('#play-me')) ctx.openProfile();
        if (e.target.closest('#play-map')) ctx.openMap(false);
      });

      const Boot = class extends Phaser.Scene {
        constructor() {
          super('Boot');
        }
        preload() {
          this.load.image('map', '/assets/images/lore/overview-map.jpg');
          preloadTerrain(this);
          // A bar while the pictures load.
          const bar = this.add.rectangle(480, 300, 4, 14, 0xffe28a).setOrigin(0, 0.5);
          bar.x = 280;
          this.add.text(480, 270, 'Loading the world…', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#f2e9da' }).setOrigin(0.5);
          this.load.on('progress', (v) => (bar.width = 400 * v));
          this.load.spritesheet('town', '/assets/game/town.png', { frameWidth: 16, frameHeight: 16 });
          this.load.spritesheet('heroes', '/assets/game/heroes.png', { frameWidth: 16, frameHeight: 16 });
          this.load.spritesheet('figures', figureSheetUrl(), { frameWidth: 16, frameHeight: 16 });
        }
        create() {
          // The game starts inside the student's own village, where the others of the
          // village can be met. Everybody else starts on the map.
          const own = playerLook(content, progress.playingAs()).villager;
          const homeId = (own && own.tribe_id) || (content.mine || [])[0];
          if (homeId && villages.some((v) => v.tribe.id === homeId)) {
            ctx.mapImage = this.textures.get('map').getSourceImage();
            this.scene.start('Village', { tribeId: homeId });
          } else {
            this.scene.start('World');
          }
        }
      };

      // The first time: three short steps about the game.
      if (!progress.welcomed()) {
        setTimeout(() => {
          if (stopped || ui.isOpen()) return;
          const pic = (name, size = 120) => `<img src="/assets/world/${name}.webp" alt="" style="height:${size}px">`;
          ui.openWelcome(
            [
              { art: pic('v3', 150), title: 'Welcome to the world of the tribes!', text: 'Every village in this world was made by a student in your class. Walk with the arrow keys or W A S D, or tap where you want to go.' },
              { art: `${pic('r_wood', 70)}${pic('r_stone', 70)}${pic('r_berries', 70)}${pic('r_crystal', 70)}`, title: 'Build your village', text: 'Walk over wood 🪵, stone 🪨, food 🍓 and crystals 💎 to put them in your basket. Take the basket home and give it to your village. Then your village grows: from a camp to a great town!' },
              { art: `${pic('waystone', 110)}${pic('chest', 80)}`, title: 'Explore and play', text: 'Follow the yellow arrow to your goal. Press M for the map, and use the waystones to travel fast. Visit the villages, talk to the villagers, help them with their problems and play the minigames.' },
            ],
            () => progress.setWelcomed()
          );
        }, 700);
      }

      // News from other villages: told once, the first time the player comes in after it.
      setTimeout(() => {
        if (stopped || ui.isOpen()) return;
        const fresh = noticesFor(content).filter((n) => !progress.noticeSeen(n.key));
        if (!fresh.length) return;
        progress.markNotices(fresh.map((n) => n.key));
        ui.openNote('News from other villages', 'The councils have decided', fresh.map((n) => n.text).join('\n'));
      }, 1800);

      container.querySelector('.play-loading')?.remove();
      // Fetch the world at once, so the village level and its needs are right even
      // before the student walks out of the first village.
      ctx.reloadWorld();
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: 'play-canvas',
        width: 960,
        height: 600,
        backgroundColor: '#1b1712',
        pixelArt: true,
        roundPixels: true,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene: [Boot, createWorldScene(Phaser, ctx), createVillageScene(Phaser, ctx), createHouseScene(Phaser, ctx)],
      });
      // A handle for testing in a browser (the game is not reachable from outside otherwise).
      container.querySelector('#play-canvas').__game = game;
    })
    .catch((err) => {
      if (stopped) return;
      container.innerHTML = `<p class="error">${err.message}</p>`;
    });

  return {
    stop() {
      stopped = true;
      clearInterval(claimTimer);
      for (const [name, fn] of windowListeners) window.removeEventListener(name, fn);
      document.removeEventListener('keydown', onFullscreenKey);
      if (document.fullscreenElement) document.exitFullscreen?.();
      document.body.classList.remove('play-pseudo-fs');
      main?.classList.remove('wide');
      progress?.flush();
      stopTouch?.();
      // The student left the game: the others stop seeing them at once.
      presenceBeat(null).catch(() => {});
      ui?.destroy();
      game?.destroy(true);
      game = null;
    },
  };
}
