// The minigames on the map (public/js/play/minigames.js): XP for a game, the best score and the
// top list. The score comes from the browser, so it is held within what the game can give, a
// student gets XP for each game at most every 15 seconds, and at most 100 XP a day for each game.

const battle = require('./battle');
const presence = require('./presence');

const GAMES = {
  fishing: { maxScore: 5, maxXp: 25 },
  runes: { maxScore: 6, maxXp: 30 },
  memory: { maxScore: 10, maxXp: 25 },
  slimes: { maxScore: 20, maxXp: 25 },
  starrun: { maxScore: 10, maxXp: 25 },
};
const DAILY_XP = 100;
const MIN_GAP_MS = 15 * 1000;

const osloDay = (now) => now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });

// The XP a score gives, before the daily limit.
function xpFor(game, score) {
  const rule = GAMES[game];
  if (!rule) return 0;
  const s = Math.max(0, Math.min(rule.maxScore, Math.floor(Number(score) || 0)));
  return Math.round((s / rule.maxScore) * rule.maxXp);
}

async function record(supabase, user, game, rawScore, now = new Date()) {
  const rule = GAMES[game];
  if (!rule) return { ok: false, error: 'Unknown game.' };
  const score = Math.max(0, Math.min(rule.maxScore, Math.floor(Number(rawScore) || 0)));
  const { data: row, error } = await supabase.from('minigame_scores').select('*').eq('user_id', user).eq('game', game).maybeSingle();
  if (error) throw new Error(error.message);
  const today = osloDay(now);
  const before = row || { best: 0, plays: 0, xp_day: null, xp_today: 0, last_at: null };
  const xpToday = before.xp_day === today ? before.xp_today : 0;
  const tooSoon = before.last_at && now - new Date(before.last_at) < MIN_GAP_MS;
  const xp = tooSoon ? 0 : Math.max(0, Math.min(xpFor(game, score), DAILY_XP - xpToday));
  const next = {
    user_id: user,
    game,
    best: Math.max(before.best, score),
    plays: before.plays + 1,
    xp_day: today,
    xp_today: xpToday + xp,
    last_at: now.toISOString(),
  };
  const { error: upErr } = await supabase.from('minigame_scores').upsert(next);
  if (upErr) throw new Error(upErr.message);
  let stats = null;
  if (xp > 0) stats = battle.withRank(await battle.addXp(supabase, user, xp, null));
  return { ok: true, score, xp, best: next.best, newBest: score > before.best, plays: next.plays, limitReached: xpToday + xp >= DAILY_XP, tooSoon: Boolean(tooSoon), stats };
}

// The five best of the class in a game, by the name of their villager (never their own name).
async function top(supabase, game, user) {
  if (!GAMES[game]) return [];
  const { data, error } = await supabase.from('minigame_scores').select('user_id, best').eq('game', game).gt('best', 0).order('best', { ascending: false }).limit(5);
  if (error) throw new Error(error.message);
  const names = await presence.villagerNames(supabase, data.map((r) => r.user_id));
  return data.map((r) => ({ name: names.get(r.user_id) || 'A student', best: r.best, me: r.user_id === user }));
}

// A student's best score in every game.
async function mine(supabase, user) {
  const { data, error } = await supabase.from('minigame_scores').select('game, best, plays').eq('user_id', user);
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((r) => [r.game, { best: r.best, plays: r.plays }]));
}

module.exports = { GAMES, DAILY_XP, MIN_GAP_MS, xpFor, record, top, mine, osloDay };
