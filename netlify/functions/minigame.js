const { parseCookies } = require('./_lib/cookies');
const { verifySessionToken, SESSION_COOKIE, withSessionRenewal } = require('./_lib/session');
const { getSupabaseAdmin } = require('./_lib/supabaseAdmin');
const minigames = require('./_lib/minigames');

// The minigames on the map: GET ?game=fishing gives the top list and the student's own best
// scores; POST { game, score } saves a played game and gives XP (see _lib/minigames.js).

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' }, body: JSON.stringify(body) };
}

async function requireUser(event) {
  const token = parseCookies(event)[SESSION_COOKIE];
  if (!token) return null;
  try {
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

exports.handler = withSessionRenewal(async (event) => {
  const user = await requireUser(event);
  if (!user) return json(401, { error: 'Not logged in' });
  try {
    const supabase = getSupabaseAdmin();
    if (event.httpMethod === 'GET') {
      const game = String((event.queryStringParameters || {}).game || '');
      return json(200, { mine: await minigames.mine(supabase, user), top: game ? await minigames.top(supabase, game, user) : [] });
    }
    if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
    const result = await minigames.record(supabase, user, String(body.game || ''), body.score);
    if (!result.ok) return json(400, result);
    return json(200, { ...result, top: await minigames.top(supabase, String(body.game), user) });
  } catch (e) {
    console.error('Minigame failed:', e.message);
    return json(500, { error: 'Something went wrong.' });
  }
});
