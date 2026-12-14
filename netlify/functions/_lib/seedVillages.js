// Villages the teacher has asked for, made by the server the first time somebody opens the
// game after they are added here. Today: one village for each classroom where 5th grade
// moves in (Rom 11 and Rom 12). A village is made only if no village with that name exists
// in any state, so one the teacher has archived or deleted-and-remade is never brought back
// by this list. The teacher can move it on the map, rename it or archive it in admin.
const SEED_VILLAGES = ['Rom 11', 'Rom 12'];

// Spots on the world map (per cent of width and height) that are open land, found by
// sampling the map picture the same way the game does (public/js/play/mask.js).
const LAND_SPOTS = [
  [36, 30], [48, 30], [48, 34], [48, 38], [20, 42], [36, 42], [40, 42], [56, 42], [28, 46], [44, 46],
  [44, 50], [48, 50], [64, 50], [68, 50], [72, 50], [52, 54], [60, 54], [64, 54], [68, 54], [60, 58],
  [16, 74], [16, 78], [20, 78], [24, 78], [16, 82], [20, 82], [24, 82], [40, 86], [44, 86],
];

// The spot that is farthest from every village there is (and a little closer to the middle
// of the map when two are about as good).
function pickSpot(taken) {
  let best = null;
  let bestScore = -Infinity;
  for (const [x, y] of LAND_SPOTS) {
    const nearest = taken.length ? Math.min(...taken.map(([tx, ty]) => Math.hypot(tx - x, ty - y))) : 100;
    const score = Math.min(nearest, 30) - 0.1 * Math.hypot(x - 50, y - 50);
    if (score > bestScore) {
      bestScore = score;
      best = [x, y];
    }
  }
  return best;
}

let done = false;

async function ensureSeedVillages(supabase) {
  if (done || !SEED_VILLAGES.length) return;
  const { data, error } = await supabase.from('tribes').select('name, status, territory');
  if (error) {
    console.error('Could not check the seed villages:', error.message);
    return;
  }
  const names = new Set(data.map((t) => String(t.name || '').trim().toLowerCase()));
  const taken = data
    .filter((t) => ['pending', 'approved'].includes(t.status))
    .map((t) => t.territory || {})
    .filter((t) => Number.isFinite(t.map_x) && Number.isFinite(t.map_y))
    .map((t) => [t.map_x, t.map_y]);
  for (const name of SEED_VILLAGES) {
    if (names.has(name.toLowerCase())) continue;
    const [x, y] = pickSpot(taken);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const { error: insErr } = await supabase.from('tribes').insert({
      // A fixed id, so two servers starting at the same time cannot make the village twice.
      id: `tribe_${slug}-seed`,
      name,
      status: 'approved',
      charter_type: 'village',
      charter: { name },
      resource: '',
      culture: '',
      relations: {},
      territory: { region_name: '', map_x: x, map_y: y },
      submitted_by: 'teacher',
      source_lang: 'en',
    });
    if (insErr && insErr.code !== '23505') {
      console.error(`Could not make ${name}:`, insErr.message);
      return;
    }
    names.add(name.toLowerCase());
    taken.push([x, y]);
  }
  done = true;
}

module.exports = { ensureSeedVillages, pickSpot, SEED_VILLAGES, LAND_SPOTS };
