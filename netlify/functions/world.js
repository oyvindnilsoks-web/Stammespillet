const { parseCookies } = require('./_lib/cookies');
const { verifySessionToken, SESSION_COOKIE, withSessionRenewal } = require('./_lib/session');
const { getSupabaseAdmin } = require('./_lib/supabaseAdmin');
const world = require('./_lib/world');
const { residentVillageIds } = require('./_lib/residents');
const landclaims = require('./_lib/landclaims');
const building = require('./_lib/building');
const economy = require('./_lib/economy');

// The shared world for the game: where the poison is (to draw on the map), and
// cleaning around a village when a student solves a problem. It needs a login.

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
      const state = await world.loadState(supabase);
      await landclaims.settleAll(supabase);
      const land = await world.loadTerritory(supabase, state);
      const { data: rows, error: rowsError } = await supabase.from('progress').select('feide_id, flags');
      if (rowsError) throw new Error(rowsError.message);
      // The economy: prices and interest for everyone, and the student's own money.
      const econState = economy.worldState(rows);
      const mine = rows.find((r) => r.feide_id === user);
      const econ = { market: economy.marketView(econState), wallet: economy.walletView(mine && mine.flags && mine.flags.server && mine.flags.server.econ, econState) };
      return json(200, { poison: state.poison, territory: world.territoryView(land), villages: building.villagesView(rows), economy: econ, ...world.summary(state) });
    }
    if (event.httpMethod === 'POST') {
      let body;
      try {
        body = JSON.parse(event.body || '{}');
      } catch {
        return json(400, { error: 'Invalid JSON' });
      }
      if (body.action === 'task-start') {
        const quiz = await world.startTask(supabase, user);
        return json(200, quiz ? { ok: true, ...quiz } : { ok: false, reason: 'The teacher has switched the tasks off.' });
      }
      if (body.action === 'task-submit') {
        return json(200, await world.submitTask(supabase, user, body));
      }
      // A student gives what they gathered to a village they live in.
      if (body.action === 'deliver') {
        const tribeId = String(body.tribe_id || '');
        const { data: approved, error } = await supabase.from('tribes').select('id').eq('status', 'approved');
        if (error) throw new Error(error.message);
        const mine = await residentVillageIds(supabase, user, new Set(approved.map((t) => t.id)));
        if (!mine.includes(tribeId)) return json(404, { ok: false, error: 'You can only give things to a village you live in.' });
        const { data: row, error: readError } = await supabase.from('progress').select('flags').eq('feide_id', user).maybeSingle();
        if (readError) throw new Error(readError.message);
        const flags = (row && row.flags) || {};
        const result = building.deliver(flags.server, tribeId, body.items, new Date());
        if (!result.ok) return json(200, result);
        const next = { ...flags, server: result.server };
        const write = row
          ? await supabase.from('progress').update({ flags: next }).eq('feide_id', user)
          : await supabase.from('progress').insert({ feide_id: user, flags: next, visited_tribes: [] });
        if (write.error) throw new Error(write.error.message);
        const { data: rows, error: rowsError } = await supabase.from('progress').select('flags');
        if (rowsError) throw new Error(rowsError.message);
        const village = building.villagesView(rows)[tribeId] || { stock: {}, ...building.levelOf({}) };
        return json(200, { ok: true, given: result.given, village });
      }
      // The World Bank and the market stalls: sell, buy, save, borrow, pay back.
      if (body.action === 'econ') {
        const { data: rows, error: rowsError } = await supabase.from('progress').select('feide_id, flags');
        if (rowsError) throw new Error(rowsError.message);
        const econState = economy.worldState(rows);
        const row = rows.find((r) => r.feide_id === user);
        const flags = (row && row.flags) || {};
        const result = economy.act(flags.server, body, econState, new Date());
        if (!result.ok) return json(200, result);
        const next = { ...flags, server: result.server };
        const write = row
          ? await supabase.from('progress').update({ flags: next }).eq('feide_id', user)
          : await supabase.from('progress').insert({ feide_id: user, flags: next, visited_tribes: [] });
        if (write.error) throw new Error(write.error.message);
        const { server, ...done } = result;
        return json(200, { ...done, wallet: economy.walletView(server.econ, econState), market: economy.marketView(econState) });
      }
      if (body.action === 'claim-preview' || body.action === 'claim') {
        const tribeId = String(body.tribe_id || '');
        const { data: approved, error } = await supabase.from('tribes').select('id').eq('status', 'approved');
        if (error) throw new Error(error.message);
        const mine = await residentVillageIds(supabase, user, new Set(approved.map((t) => t.id)));
        if (!mine.includes(tribeId)) return json(404, { error: 'You can only take land for a village you live in.' });
        if (body.action === 'claim-preview') return json(200, await world.claimPreview(supabase, user, tribeId));
        const result = await world.proposeLand(supabase, user, tribeId, String(body.direction || ''), body.mode === 'contest' ? 'contest' : 'free');
        return json(result.ok ? 200 : 409, result);
      }
      // Land another village has taken: its leader answers, and the culture battle.
      if (['claim-respond', 'battle-start', 'battle-submit'].includes(body.action)) {
        if (body.action === 'claim-respond') return json(200, await landclaims.respond(supabase, user, body.claim_id, Boolean(body.accept)));
        if (body.action === 'battle-start') return json(200, await landclaims.startBattle(supabase, user, body.claim_id));
        return json(200, await landclaims.submitBattle(supabase, user, body.claim_id, body.token, body.answers));
      }
      if (body.action !== 'cleanse') return json(400, { error: 'Unknown action' });
      const result = await world.cleanse(supabase, String(body.tribe_id || ''));
      return json(200, result);
    }
    return json(405, { error: 'Method not allowed' });
  } catch (e) {
    console.error('World failed:', e.message);
    return json(500, { error: 'Something went wrong.' });
  }
});
