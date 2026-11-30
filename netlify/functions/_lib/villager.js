// A villager can be changed at any time. While it waits for the teacher, everything is saved
// at once. When the teacher has approved it, the villager is in the game, and then:
//   - choices without free text (pronoun, traits, likes, fear, pet, figure) count at once;
//   - changed text (name, age, job, looks, conversations ...) waits in `pending` until the
//     teacher approves it, and the approved text stays in the game until then.
// Pure functions, so the rules can be tested.

const OPTIONS = require('../../../public/data/villager-options.json');

// The words to tap: what each field may hold, and how many.
const CHOICES = {
  traits: { list: OPTIONS.traits, max: 3 },
  likes: { list: OPTIONS.likes, max: 3 },
  fear: { list: OPTIONS.fears, max: 1 },
  pet: { list: OPTIONS.pets, max: 1 },
};
const IMMEDIATE = new Set(['pronoun', ...Object.keys(CHOICES)]);
// Conversations older villagers may have, which the shorter form does not show: kept as they are.
const KEPT = ['talk_d_q', 'talk_d_a', 'talk_e_q', 'talk_e_a', 'talk_f_q', 'talk_f_a'];

// Only words from the lists, at most `max`, in the order of the list. Anything else is dropped.
function cleanChoice(key, value) {
  const rule = CHOICES[key];
  if (!rule || typeof value !== 'string') return '';
  const wanted = value.split(',').map((x) => x.trim()).filter(Boolean);
  return rule.list
    .map((o) => o.v)
    .filter((v) => wanted.includes(v) && v !== 'none')
    .slice(0, rule.max)
    .join(', ');
}

// Cleans the choices in a charter (and in the Norwegian original, which must hold the same).
function cleanChoices(charter, original) {
  for (const key of Object.keys(CHOICES)) {
    const v = cleanChoice(key, charter[key]);
    if (v) charter[key] = v;
    else delete charter[key];
    if (original && typeof original === 'object') {
      if (v) original[key] = v;
      else delete original[key];
    }
  }
  return charter;
}

const same = (a, b) => String(a || '').trim() === String(b || '').trim();

// What happens to an edit of an approved villager. existing: the row in the database. charter
// and original: what the student sent (English, and the Norwegian original or null). lang: 'en'
// or 'no'. Returns the new charter and original for the game (with the choices, and the approved
// text kept), and the pending text changes (null if there are none).
function planEdit(existing, charter, original, lang) {
  const live = { ...(existing.charter || {}) };
  const liveOriginal = existing.charter_original ? { ...existing.charter_original } : null;
  const compareWith = lang === 'no' && liveOriginal ? liveOriginal : live;
  const incoming = lang === 'no' && original ? original : charter;

  const nextCharter = { ...live };
  const nextOriginal = liveOriginal ? { ...liveOriginal } : null;
  for (const key of IMMEDIATE) {
    if (charter[key]) nextCharter[key] = charter[key];
    else delete nextCharter[key];
    if (nextOriginal) {
      if (charter[key]) nextOriginal[key] = charter[key];
      else delete nextOriginal[key];
    }
  }

  const changed = {};
  const changedOriginal = {};
  const keys = new Set([...Object.keys(incoming), ...Object.keys(compareWith)]);
  for (const key of keys) {
    if (IMMEDIATE.has(key) || KEPT.includes(key) || key.startsWith('quest_')) continue;
    if (!same(incoming[key], compareWith[key])) {
      changed[key] = charter[key] || '';
      if (lang === 'no' && original) changedOriginal[key] = original[key] || '';
    }
  }
  const pending = Object.keys(changed).length ? { charter: changed, original: lang === 'no' && original ? changedOriginal : null, lang } : null;
  return { charter: nextCharter, original: nextOriginal, pending };
}

// The teacher approves the waiting text: it goes into the game. Returns the fields to update.
function approvePending(row, now = new Date()) {
  const pending = row.pending || {};
  const charter = { ...(row.charter || {}) };
  for (const [key, value] of Object.entries(pending.charter || {})) {
    if (value) charter[key] = value;
    else delete charter[key];
  }
  let original = row.charter_original ? { ...row.charter_original } : null;
  if (pending.original) {
    original = original || {};
    for (const [key, value] of Object.entries(pending.original)) {
      if (value) original[key] = value;
      else delete original[key];
    }
  }
  return {
    charter,
    charter_original: original,
    name: (charter.name || row.name || '').slice(0, 60),
    role: (charter.role || '').slice(0, 120),
    description: [charter.appearance, charter.personality].filter(Boolean).join('\n\n'),
    pending: null,
    updated_at: now.toISOString(),
  };
}

module.exports = { OPTIONS, CHOICES, IMMEDIATE, KEPT, cleanChoice, cleanChoices, planEdit, approvePending };
