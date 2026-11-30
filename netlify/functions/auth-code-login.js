// Login with a student code (see 20261028_student_codes.sql). Switched on with
// ALLOW_CODE_LOGIN=true. The session id is "code:<id>", which cannot collide with a Feide
// id or a typed name.
const { serializeCookie } = require('./_lib/cookies');
const { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } = require('./_lib/session');
const { getSupabaseAdmin } = require('./_lib/supabaseAdmin');
const { hashCode, normaliseCode } = require('./_lib/codes');
const { upsertStudent } = require('./_lib/students');

function json(statusCode, body, headers = {}) {
  return { statusCode, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  if (process.env.ALLOW_CODE_LOGIN !== 'true') return json(403, { error: 'Code login is turned off' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const code = normaliseCode(body.code);
  const wrong = async () => {
    // Slows down anyone guessing codes.
    await new Promise((r) => setTimeout(r, 800));
    return json(401, { error: 'That code is not right. Check it and try again.' });
  };
  if (!code) return wrong();

  try {
    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase.from('student_codes').select('user_id, disabled').eq('code_hash', hashCode(code)).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row || row.disabled) return wrong();
    const { data: student } = await supabase.from('students').select('display_name').eq('user_id', row.user_id).maybeSingle();
    await upsertStudent(row.user_id, student && student.display_name);
    const token = await createSessionToken(row.user_id);
    return json(200, { ok: true }, { 'Set-Cookie': serializeCookie(SESSION_COOKIE, token, { maxAge: SESSION_TTL_SECONDS }) });
  } catch (e) {
    console.error('Code login failed:', e.message);
    return json(500, { error: 'Something went wrong. Try again.' });
  }
};
