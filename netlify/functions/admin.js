const crypto = require('crypto');
const { parseCookies } = require('./_lib/cookies');
const { ADMIN_COOKIE, isAdminToken } = require('./_lib/session');
const worldLib = require('./_lib/world');
const { getSupabaseAdmin } = require('./_lib/supabaseAdmin');
const { loadOwners } = require('./_lib/students');
const { newCode, hashCode, showCode } = require('./_lib/codes');
const villagerRules = require('./_lib/villager');
const { ensureSeedVillages } = require('./_lib/seedVillages');

const BUCKET = 'media';
const STATUSES = ['pending', 'approved', 'rejected', 'archived'];
const MEDIA_KINDS = ['shield', 'drawing', 'song', 'image', 'other'];
const RELATIONS = ['allied', 'rival', 'neutral'];
const STORAGE_PATH = /^\d{4}\/[0-9a-f-]{36}-[\w.-]{1,80}$/;

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function str(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function lines(v) {
  return str(v, 4000)
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function num(v) {
  const n = Number(v);
  return v === '' || v === null || v === undefined || !Number.isFinite(n) ? null : n;
}

async function loadAll(supabase) {
  let artifactRows = [];
  try {
    const { data: artifacts } = await supabase.from('artifacts').select('*').order('created_at');
    artifactRows = artifacts || [];
  } catch (e) {
    console.error('Could not load artifacts:', e.message);
  }
  let xpRows = [];
  try {
    const { data: xp } = await supabase.from('xp').select('user_id, xp, wins, losses, draws');
    xpRows = xp || [];
  } catch (e) {
    console.error('Could not load XP:', e.message);
  }
  let worldState = null;
  try {
    worldState = worldLib.summary(await worldLib.loadState(supabase));
  } catch (e) {
    console.error('Could not load the world:', e.message);
  }
  let codeRows = [];
  try {
    const { data: codes } = await supabase.from('student_codes').select('user_id, class_name, disabled');
    codeRows = codes || [];
  } catch (e) {
    console.error('Could not load student codes:', e.message);
  }
  const [villages, villagers, media, settings, memberRows, studentRows, councilRows] = await Promise.all([
    supabase.from('tribes').select('*').order('created_at'),
    supabase.from('characters').select('*').order('created_at'),
    supabase.from('media').select('*').order('sort_order').order('created_at'),
    supabase.from('settings').select('key, value'),
    supabase.from('village_members').select('tribe_id, user_id').order('joined_at'),
    supabase.from('students').select('user_id, display_name, is_admin, last_login').order('display_name'),
    supabase.from('councils').select('tribe_id, government, god, laws, allies, enemies, source_lang, original, updated_at').order('updated_at', { ascending: false }),
  ]);
  const err = villages.error || villagers.error || media.error || settings.error || memberRows.error || studentRows.error || councilRows.error;
  if (err) return json(500, { error: err.message });
  // Feide names for "sent by" in the admin lists. A failure here must not
  // hide the rest of the page, so the teacher just sees "unknown student".
  let owners = {};
  try {
    owners = await loadOwners();
  } catch (e) {
    console.error('Could not load student names:', e.message);
  }
  // tribe id -> the students in its group
  const members = {};
  for (const m of memberRows.data) (members[m.tribe_id] = members[m.tribe_id] || []).push(m.user_id);
  return json(200, {
    owners,
    members,
    code_login: process.env.ALLOW_CODE_LOGIN === 'true',
    codes: codeRows,
    students: studentRows.data,
    councils: councilRows.data,
    world: worldState,
    xp: xpRows,
    artifacts: artifactRows,
    default_words: require('./_lib/tasks').DEFAULT_WORDS_TEXT.trim(),
    villages: villages.data,
    villagers: villagers.data,
    media: media.data,
    settings: Object.fromEntries(settings.data.map((s) => [s.key, s.value])),
  });
}

async function saveVillage(supabase, { id, fields = {} }) {
  const { data: existing, error } = await supabase.from('tribes').select('territory').eq('id', id).maybeSingle();
  if (error) return json(500, { error: error.message });
  if (!existing) return json(404, { error: 'Village not found' });

  const relations = {};
  for (const [otherId, rel] of Object.entries(fields.relations || {})) {
    if (RELATIONS.includes(rel) && otherId !== id) relations[otherId] = rel;
  }
  const mapX = num(fields.map_x);
  const mapY = num(fields.map_y);

  const { error: upErr } = await supabase
    .from('tribes')
    .update({
      name: str(fields.name, 60) || 'Unnamed village',
      resource: str(fields.resource, 300),
      culture: str(fields.culture, 2000),
      population: num(fields.population),
      charter_type: fields.charter_type === 'shadow' ? 'shadow' : 'village',
      image: str(fields.image, 500) || null,
      relations,
      territory: {
        ...(existing.territory || {}),
        region_name: str(fields.region_name, 80),
        map_x: mapX,
        map_y: mapY,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (upErr) return json(500, { error: upErr.message });
  return json(200, { ok: true });
}

// A village the teacher makes, for example one for each classroom ("Rom 11").
// It is approved at once, so the students can choose it for their villager.
async function createVillage(supabase, { fields = {} }) {
  const name = str(fields.name, 60);
  if (!name) return json(400, { error: 'Write a name for the village.' });
  const mapX = num(fields.map_x);
  const mapY = num(fields.map_y);
  if (mapX === null || mapY === null || mapX < 0 || mapX > 100 || mapY < 0 || mapY > 100) {
    return json(400, { error: 'Click the map where the village is.' });
  }
  const { data: same, error: sameErr } = await supabase.from('tribes').select('id').ilike('name', name).in('status', ['pending', 'approved']);
  if (sameErr) return json(500, { error: sameErr.message });
  if (same && same.length) return json(409, { error: `There is already a village called ${name}.` });

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'x';
  const id = `tribe_${slug}-${crypto.randomBytes(3).toString('hex')}`;
  const resource = str(fields.resource, 300);
  const { error } = await supabase.from('tribes').insert({
    id,
    name,
    status: 'approved',
    charter_type: 'village',
    charter: { name, ...(resource ? { main_resource: resource } : {}) },
    resource,
    culture: str(fields.culture, 2000),
    relations: {},
    territory: { region_name: '', map_x: mapX, map_y: mapY },
    submitted_by: 'teacher',
    source_lang: 'en',
  });
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true, id });
}

async function saveVillager(supabase, { id, fields = {} }) {
  const { error } = await supabase
    .from('characters')
    .update({
      name: str(fields.name, 60) || 'Unnamed villager',
      role: str(fields.role, 120),
      tribe_id: str(fields.tribe_id, 100),
      goal: str(fields.goal, 2000),
      description: str(fields.description, 2000),
      strengths: lines(fields.strengths),
      weaknesses: lines(fields.weaknesses),
      student_name: str(fields.student_name, 80) || null,
      image: str(fields.image, 500) || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

async function setStatus(supabase, { table, id, status }) {
  if (!['tribes', 'characters'].includes(table) || !STATUSES.includes(status)) {
    return json(400, { error: 'Invalid status change' });
  }
  const { error } = await supabase.from(table).update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

// Moves a submission to another student, for example a village that was typed
// in from a paper sheet. The new owner has to be a Feide user who has logged in
// at least once, so they exist in the students table.
async function setOwner(supabase, { table, id, owner }) {
  if (!['tribes', 'characters'].includes(table)) return json(400, { error: 'Invalid table' });
  if (typeof owner !== 'string' || !owner.startsWith('feide:')) {
    return json(400, { error: 'Choose a student who has logged in with Feide.' });
  }
  const { data: student, error: studentErr } = await supabase.from('students').select('user_id').eq('user_id', owner).maybeSingle();
  if (studentErr) return json(500, { error: studentErr.message });
  if (!student) return json(404, { error: 'That student has not logged in with Feide yet.' });

  const { data, error } = await supabase
    .from(table)
    .update({ submitted_by: owner, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) return json(500, { error: error.message });
  if (!data || !data.length) return json(404, { error: 'Submission not found' });
  return json(200, { ok: true });
}

// Removes a student and what they wrote, for example when they or their
// parents ask for it: their villagers, drafts, group memberships, game
// progress and the students row. A village they started is deleted as well,
// unless villagers from other students or other group members depend on it.
// Then it stays, but is no longer linked to the student.
async function deleteStudent(supabase, { user_id: userId }) {
  if (typeof userId !== 'string' || !(userId.startsWith('feide:') || userId.startsWith('code:'))) {
    return json(400, { error: 'Choose a student from the list.' });
  }
  const { data: student, error: studentErr } = await supabase.from('students').select('user_id, is_admin').eq('user_id', userId).maybeSingle();
  if (studentErr) return json(500, { error: studentErr.message });
  if (!student) return json(404, { error: 'No such student.' });
  if (student.is_admin) {
    return json(409, { error: 'This student is an admin. Remove the admin mark in the database first, so the teacher is not locked out by mistake.' });
  }

  const fail = (error) => json(500, { error: `Stopped part of the way: ${error.message}. Run it again to finish.` });
  const mediaOf = async (column, ids) => {
    if (!ids.length) return [];
    const { data } = await supabase.from('media').select('storage_path').in(column, ids);
    return data || [];
  };

  // 1. Their villagers.
  const { data: villagers, error: villagersErr } = await supabase.from('characters').select('id').eq('submitted_by', userId);
  if (villagersErr) return fail(villagersErr);
  const villagerIds = villagers.map((v) => v.id);
  const villagerMedia = await mediaOf('character_id', villagerIds);
  if (villagerIds.length) {
    const { error } = await supabase.from('characters').delete().in('id', villagerIds);
    if (error) return fail(error);
  }

  // 2. Their villages: delete the ones nobody else depends on.
  const { data: villages, error: villagesErr } = await supabase.from('tribes').select('id').eq('submitted_by', userId);
  if (villagesErr) return fail(villagesErr);
  let deletedVillages = 0;
  let keptVillages = 0;
  const removedMedia = [...villagerMedia];
  for (const village of villages) {
    const { count: otherVillagers, error: e1 } = await supabase.from('characters').select('id', { count: 'exact', head: true }).eq('tribe_id', village.id);
    if (e1) return fail(e1);
    const { count: otherMembers, error: e2 } = await supabase
      .from('village_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('tribe_id', village.id)
      .neq('user_id', userId);
    if (e2) return fail(e2);
    if (otherVillagers > 0 || otherMembers > 0) {
      const { error } = await supabase.from('tribes').update({ submitted_by: null }).eq('id', village.id);
      if (error) return fail(error);
      keptVillages += 1;
    } else {
      removedMedia.push(...(await mediaOf('tribe_id', [village.id])));
      const { error } = await supabase.from('tribes').delete().eq('id', village.id);
      if (error) return fail(error);
      deletedVillages += 1;
    }
  }

  // 3. Everything else that belongs to them.
  for (const [table, column] of [
    ['village_members', 'user_id'],
    ['drafts', 'owner_id'],
    ['progress', 'feide_id'],
    ['student_codes', 'user_id'],
    ['students', 'user_id'],
  ]) {
    const { error } = await supabase.from(table).delete().eq(column, userId);
    if (error) return fail(error);
  }
  await removeStorage(supabase, removedMedia);

  return json(200, { ok: true, deletedVillagers: villagerIds.length, deletedVillages, keptVillages });
}

async function removeStorage(supabase, rows) {
  const paths = rows.map((r) => r.storage_path).filter(Boolean);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}

async function deleteRow(supabase, { table, id }) {
  if (!['tribes', 'characters'].includes(table)) return json(400, { error: 'Invalid table' });

  if (table === 'tribes') {
    const { count, error } = await supabase
      .from('characters')
      .select('id', { count: 'exact', head: true })
      .eq('tribe_id', id);
    if (error) return json(500, { error: error.message });
    if (count > 0) {
      return json(409, { error: `This village still has ${count} villager(s). Move or delete them first - or archive the village instead.` });
    }
  }

  const column = table === 'tribes' ? 'tribe_id' : 'character_id';
  const { data: media } = await supabase.from('media').select('storage_path').eq(column, id);
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) {
    return json(409, { error: 'Could not delete - it is still in use in the game. Archive it instead.' });
  }
  await removeStorage(supabase, media || []);
  return json(200, { ok: true });
}

async function uploadUrl(supabase, { filename }) {
  const safe = String(filename || 'file').replace(/[^\w.-]+/g, '_').slice(-80) || 'file';
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}-${safe}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) return json(500, { error: error.message });
  return json(200, { path: data.path, token: data.token });
}

async function addMedia(supabase, body) {
  const tribeId = body.tribe_id ? String(body.tribe_id) : null;
  const characterId = body.character_id ? String(body.character_id) : null;
  if (!!tribeId === !!characterId) return json(400, { error: 'Media must belong to one village or one villager' });
  if (!MEDIA_KINDS.includes(body.kind)) return json(400, { error: 'Unknown media type' });
  const storagePath = body.storage_path ? String(body.storage_path) : null;
  if (storagePath && !STORAGE_PATH.test(storagePath)) return json(400, { error: 'Invalid file path' });
  const text = str(body.body, 8000);
  if (!storagePath && !text) return json(400, { error: 'Add a file or some text' });

  const { data, error } = await supabase
    .from('media')
    .insert({
      tribe_id: tribeId,
      character_id: characterId,
      kind: body.kind,
      title: str(body.title, 120),
      body: text,
      storage_path: storagePath,
      mime_type: str(body.mime_type, 100) || null,
    })
    .select()
    .single();
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true, media: data });
}

async function deleteMedia(supabase, { id }) {
  const { data: row, error } = await supabase.from('media').select('id, storage_path').eq('id', id).maybeSingle();
  if (error) return json(500, { error: error.message });
  if (!row) return json(404, { error: 'Not found' });
  const { error: delErr } = await supabase.from('media').delete().eq('id', id);
  if (delErr) return json(500, { error: delErr.message });
  await removeStorage(supabase, [row]);
  return json(200, { ok: true });
}

// Takes away what a council says, for example if it is not suitable.
async function clearCouncil(supabase, { tribe_id: tribeId }) {
  if (typeof tribeId !== 'string' || !tribeId) return json(400, { error: 'Choose a village.' });
  const { error } = await supabase.from('councils').delete().eq('tribe_id', tribeId);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

// The poison: start and pause, how often it moves, when the evil villages win,
// whether it only moves in school hours, one step now, and a reset.
async function worldSet(supabase, body) {
  const patch = {};
  if (body.paused !== undefined) {
    if (typeof body.paused !== 'boolean') return json(400, { error: 'Invalid setting' });
    patch.paused = body.paused;
  }
  if (body.speed_minutes !== undefined) {
    if (![1, 2, 5, 10, 20, 30, 60].includes(Number(body.speed_minutes))) return json(400, { error: 'Choose 1, 2, 5, 10, 20, 30 or 60 minutes.' });
    patch.speed_minutes = Number(body.speed_minutes);
  }
  if (body.win_percent !== undefined) {
    const n = Number(body.win_percent);
    if (!Number.isInteger(n) || n < 10 || n > 100) return json(400, { error: 'The percentage must be between 10 and 100.' });
    patch.win_percent = n;
  }
  if (body.school_hours_only !== undefined) {
    if (typeof body.school_hours_only !== 'boolean') return json(400, { error: 'Invalid setting' });
    patch.school_hours_only = body.school_hours_only;
  }
  // Starting after the evil villages have won means starting over.
  const state = await worldLib.loadState(supabase);
  if (patch.paused === false && state.result) return json(409, { error: 'The poison has already won. Reset it first.' });
  await worldLib.saveState(supabase, { ...state, ...patch });
  return json(200, { ok: true, world: worldLib.summary({ ...state, ...patch }) });
}

// The tasks that clean the poison: which kinds are on, and the word list
// ("norsk = english", one a line).
async function taskSet(supabase, body) {
  const { parseWords } = require('./_lib/tasks');
  const kinds = { vocab: body.vocab !== false, math: body.math !== false };
  if (typeof body.vocab !== 'boolean' && body.vocab !== undefined) return json(400, { error: 'Invalid setting' });
  if (typeof body.math !== 'boolean' && body.math !== undefined) return json(400, { error: 'Invalid setting' });
  const words = parseWords(body.words);
  const rows = [{ key: 'task_kinds', value: kinds }, { key: 'task_words', value: words }];
  const { error } = await supabase.from('settings').upsert(rows);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true, words: words.length, kinds });
}

// An artifact: approve or turn it down, name it, and choose the rank (1-20) where
// it unlocks in the backpacks.
async function setArtifact(supabase, body) {
  const patch = {};
  if (body.status !== undefined) {
    if (!['pending', 'approved', 'rejected'].includes(body.status)) return json(400, { error: 'Invalid status' });
    patch.status = body.status;
  }
  if (body.rank_required !== undefined) {
    const n = Number(body.rank_required);
    if (!Number.isInteger(n) || n < 1 || n > 20) return json(400, { error: 'The rank must be from 1 to 20.' });
    patch.rank_required = n;
  }
  if (body.name !== undefined) patch.name = String(body.name).trim().slice(0, 40);
  if (body.description !== undefined) patch.description = String(body.description).trim().slice(0, 200);
  if (patch.name === '') return json(400, { error: 'The artifact needs a name.' });
  const { error } = await supabase.from('artifacts').update(patch).eq('id', String(body.id || ''));
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

async function deleteArtifact(supabase, { id }) {
  const { data: row, error } = await supabase.from('artifacts').select('id, storage_path').eq('id', String(id || '')).maybeSingle();
  if (error) return json(500, { error: error.message });
  if (!row) return json(404, { error: 'No such artifact.' });
  const { error: delErr } = await supabase.from('artifacts').delete().eq('id', row.id);
  if (delErr) return json(500, { error: delErr.message });
  if (row.storage_path) await supabase.storage.from('media').remove([row.storage_path]);
  return json(200, { ok: true });
}

async function worldStep(supabase) {
  const result = await worldLib.advance(supabase, new Date(), { force: true });
  return json(200, { ok: true, result });
}

async function worldReset(supabase) {
  await worldLib.reset(supabase);
  return json(200, { ok: true });
}

// ---- changes to approved villagers ----

// The text a student changed in an approved villager goes into the game.
async function pendingApprove(supabase, { id }) {
  const { data: row, error } = await supabase.from('characters').select('id, name, charter, charter_original, pending').eq('id', String(id || '')).maybeSingle();
  if (error) return json(500, { error: error.message });
  if (!row || !row.pending) return json(404, { error: 'Nothing is waiting for this villager.' });
  const { error: upErr } = await supabase.from('characters').update(villagerRules.approvePending(row)).eq('id', row.id);
  if (upErr) return json(500, { error: upErr.message });
  return json(200, { ok: true });
}

// The changed text is thrown away; the approved text stays.
async function pendingReject(supabase, { id }) {
  const { error } = await supabase.from('characters').update({ pending: null }).eq('id', String(id || ''));
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

// ---- class list: student codes ----

const MAX_CLASS = 60;
const cleanName = (v) => (typeof v === 'string' ? v.replace(/s+/g, ' ').trim().slice(0, 60) : '');

// A class list: one student for each name, each with a code that is shown now and never again.
async function codesCreate(supabase, { class_name: className, names }) {
  if (process.env.ALLOW_CODE_LOGIN !== 'true') return json(409, { error: 'Code login is not switched on (ALLOW_CODE_LOGIN).' });
  if (!Array.isArray(names)) return json(400, { error: 'Send a list of names.' });
  const list = [...new Set(names.map(cleanName).filter(Boolean))];
  if (!list.length) return json(400, { error: 'Write at least one name.' });
  if (list.length > MAX_CLASS) return json(400, { error: `At most ${MAX_CLASS} names at a time.` });
  const created = [];
  for (const name of list) {
    const userId = 'code:' + crypto.randomBytes(6).toString('hex');
    const code = newCode();
    const { error: studentErr } = await supabase.from('students').insert({ user_id: userId, display_name: name });
    if (studentErr) return json(500, { error: studentErr.message });
    const { error } = await supabase.from('student_codes').insert({ user_id: userId, code_hash: hashCode(code), class_name: cleanName(className) });
    if (error) {
      await supabase.from('students').delete().eq('user_id', userId);
      return json(500, { error: error.message });
    }
    created.push({ user_id: userId, name, code: showCode(code) });
  }
  return json(200, { ok: true, created });
}

// A new code for a student who has lost theirs. The old one stops working.
async function codesReset(supabase, { user_id: userId }) {
  if (typeof userId !== 'string' || !userId.startsWith('code:')) return json(400, { error: 'Choose a student from the class list.' });
  const code = newCode();
  const { data, error } = await supabase.from('student_codes').update({ code_hash: hashCode(code), disabled: false }).eq('user_id', userId).select('user_id');
  if (error) return json(500, { error: error.message });
  if (!data || !data.length) return json(404, { error: 'No such student.' });
  return json(200, { ok: true, code: showCode(code) });
}

async function codesDisable(supabase, { user_id: userId, disabled }) {
  if (typeof userId !== 'string' || !userId.startsWith('code:') || typeof disabled !== 'boolean') return json(400, { error: 'Invalid request.' });
  const { error } = await supabase.from('student_codes').update({ disabled }).eq('user_id', userId);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

// Every village gets only its home region back; open land claims are closed.
async function landReset(supabase) {
  await worldLib.saveState(supabase, { owners: '', owner_ids: [], anchors: {} });
  const { error } = await supabase.from('land_claims').update({ status: 'kept', note: 'The teacher reset the land.', resolved_at: new Date().toISOString() }).in('status', ['awaiting', 'battle']);
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

async function setSetting(supabase, { key, value }) {
  if (key !== 'submissions_open' || typeof value !== 'boolean') return json(400, { error: 'Invalid setting' });
  const { error } = await supabase.from('settings').upsert({ key, value });
  if (error) return json(500, { error: error.message });
  return json(200, { ok: true });
}

const ACTIONS = {
  'save-village': saveVillage,
  'create-village': createVillage,
  'save-villager': saveVillager,
  'set-status': setStatus,
  'set-owner': setOwner,
  'delete-student': deleteStudent,
  'clear-council': clearCouncil,
  'world-set': worldSet,
  'world-step': worldStep,
  'task-set': taskSet,
  'set-artifact': setArtifact,
  'delete-artifact': deleteArtifact,
  'world-reset': worldReset,
  'land-reset': landReset,
  'codes-create': codesCreate,
  'pending-approve': pendingApprove,
  'pending-reject': pendingReject,
  'codes-reset': codesReset,
  'codes-disable': codesDisable,
  delete: deleteRow,
  'upload-url': uploadUrl,
  'add-media': addMedia,
  'delete-media': deleteMedia,
  'set-setting': setSetting,
};

exports.handler = async (event) => {
  if (!(await isAdminToken(parseCookies(event)[ADMIN_COOKIE]))) {
    return json(401, { error: 'Not logged in as admin' });
  }

  const supabase = getSupabaseAdmin();
  if (event.httpMethod === 'GET') {
    await ensureSeedVillages(supabase);
    return loadAll(supabase);
  }
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }
  const action = ACTIONS[body.action];
  if (!action) return json(400, { error: 'Unknown action' });
  return action(supabase, body);
};
