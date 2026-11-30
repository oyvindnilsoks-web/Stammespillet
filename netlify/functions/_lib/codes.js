// Student codes: eight characters from an alphabet without look-alikes (no 0/O, 1/I/L), so
// there are about a thousand billion of them. The database keeps only an HMAC of the code,
// keyed with SESSION_SECRET.

const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

function newCode() {
  let code = '';
  for (const byte of crypto.randomBytes(CODE_LENGTH)) code += ALPHABET[byte % ALPHABET.length];
  return code;
}

// What the student typed, as a code: upper case, only letters and digits. Empty if it cannot be one.
function normaliseCode(text) {
  const code = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === CODE_LENGTH ? code : '';
}

function hashCode(code) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) throw new Error('SESSION_SECRET env var is missing or too short');
  return crypto.createHmac('sha256', secret).update('student-code:' + code).digest('hex');
}

// A code written in groups of four, easier to read from a printed sheet: ABCD-EFGH.
const showCode = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;

module.exports = { newCode, normaliseCode, hashCode, showCode, ALPHABET, CODE_LENGTH };
