#!/usr/bin/env node
// Builds the starter kit for other schools from this project: node tools/make-startpakke.js [folder] [--zip]
//
// The kit is the same code, without anything that belongs to this school (the database
// address and key, the lessons of this class, Feide settings, the old text-adventure scenes),
// with the login by student codes switched on, and with the setup guide (START.md) added.
// Run it again when the game has changed, and send the new folder to the schools.
//
// It refuses to write into a folder that is not an earlier kit, and it fails if it finds
// anything that must not be in the kit (the project id, keys, the address of our site).

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const zip = args.includes('--zip');
const target = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(root, '..', 'stammespillet-startpakke'));
const MARK = '.startpakke-bygget';
const KIT = path.join(__dirname, 'startpakke');

const fail = (message) => {
  console.error('STOPPED: ' + message);
  process.exit(1);
};

// ---- the folder ----

if (fs.existsSync(target)) {
  if (!fs.existsSync(path.join(target, MARK))) fail(`${target} exists and is not a starter kit made by this script. Choose another folder.`);
  fs.rmSync(target, { recursive: true, force: true });
}
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(target, MARK), 'Made by tools/make-startpakke.js. The script may replace this folder.\n');

const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
  fs.writeFileSync(path.join(target, file), text);
};
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const copy = (file) => {
  fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
  fs.copyFileSync(path.join(root, file), path.join(target, file));
};

// What is left out of public/ and netlify/functions/.
const SKIP = new Set([
  'public/dev-login.html',
  'public/docs',
  'public/assets/audio',
  'public/assets/images/characters',
  'public/assets/images/map',
  'public/assets/images/villages',
  'public/assets/images/scenes',
  'public/assets/images/lore/world_map.jpg',
  'public/assets/images/lore/long_song_placeholder.svg',
  'netlify/functions/auth-name-login.js',
  'netlify/functions/auth-dev-login.js',
]);

function copyTree(dir) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = `${dir}/${entry.name}`;
    if (SKIP.has(file) || entry.name === 'node_modules' || entry.name.startsWith('.env')) continue;
    if (entry.isDirectory()) copyTree(file);
    else copy(file);
  }
}
copyTree('public');
copyTree('netlify/functions');
copy('supabase/schema.sql');
// Upgrades for schools that set up an earlier kit (see OPPDATERING.md).
fs.mkdirSync(path.join(target, 'supabase/upgrades'), { recursive: true });
fs.copyFileSync(path.join(root, 'supabase/migrations/20261130_villager_edits_and_minigames.sql'), path.join(target, 'supabase/upgrades/2026-11-30_villager_edits_and_minigames.sql'));
copy('package-lock.json');

// ---- the files that are different in the kit ----

// The settings of the school: filled in during the setup.
write(
  'public/js/site.js',
  `// The things that are different from one school to the next. The setup (START.md) fills in
// the school, the municipality and the class.
//
//   title        the name of the game
//   school       the school (shown under "About the project")
//   municipality the municipality, written without "kommune"
//   grade        the class that plays, for example "7. trinn"
//   login        how the students log in: 'code' (a code from the class list) or 'feide' (see FEIDE.md)
//   original     false in a copy of the game: "About" says who made the original
export const SITE = {
  title: 'The Game of Tribes',
  school: 'DIN SKOLE',
  municipality: 'DIN KOMMUNE',
  grade: '7. trinn',
  login: 'code',
  original: false,
};
`
);

// The address and the public key of the school's own Supabase project: filled in during the setup.
write(
  'public/js/config.js',
  `// The address and the public (publishable) key of the Supabase project of the school. Neither
// is secret. The browser reads nothing from the database with them: every table is closed, and
// everything goes through the server functions. The setup (START.md) fills in both.
export const SUPABASE_URL = 'https://DITT-PROSJEKT.supabase.co';
export const SUPABASE_ANON_KEY = 'DIN-OFFENTLIGE-NOKKEL';
`
);

// netlify.toml: without the two test logins, with the code login switched on.
{
  const blocks = read('netlify.toml').split(/\n\s*\n/).filter((b) => !/auth-name-login|auth-dev-login/.test(b));
  write(
    'netlify.toml',
    blocks.join('\n\n').trimEnd() +
      `

# Login with codes from the class list. The two test logins are switched off.
[build.environment]
  ALLOW_CODE_LOGIN = "true"
  ALLOW_NAME_LOGIN = "false"
  ENABLE_DEV_LOGIN = "false"
`
  );
}

// package.json
{
  const pkg = JSON.parse(read('package.json'));
  pkg.name = 'the-game-of-tribes';
  pkg.description = 'The Game of Tribes: a role-playing game for 7th grade English (Netlify + Supabase).';
  pkg.author = 'Øyvind Nilsen Oksvold';
  pkg.license = 'UNLICENSED';
  pkg.private = true;
  write('package.json', JSON.stringify(pkg, null, 2) + '\n');
}

write(
  '.gitignore',
  `node_modules/
.netlify/
.env
.env.*
!.env.example
.secrets/
*.log
`
);

// The guide, the rules and the documents.
for (const file of ['CLAUDE.md', 'START.md', 'README.md', 'PERSONVERN.md', 'FEIDE.md', 'KLANLEKSIKON.md', 'OPPDATERING.md', 'NOTICE.txt']) {
  fs.mkdirSync(target, { recursive: true });
  fs.copyFileSync(path.join(KIT, file), path.join(target, file));
}
fs.copyFileSync(path.join(KIT, 'env.example'), path.join(target, '.env.example'));
write('VERSION', new Date().toISOString().slice(0, 10) + '\n');
write(
  'supabase/upgrades/README.md',
  `# Oppgraderinger av databasen

Når en ny versjon av spillet trenger nye tabeller eller kolonner, følger en SQL-fil med her, navngitt med dato (for eksempel \`2026-11-02_noe.sql\`). Kjør filene i rekkefølge, bare de som er nyere enn din \`VERSION\`. Se \`OPPDATERING.md\`.

\`supabase/schema.sql\` er hele databasen i nyeste versjon, til nye prosjekter.
`
);

// The skills. Two are written for the kit; two are copied with the details of this school taken out.
for (const name of ['klar-for-timen', 'ny-funksjon-sjekk']) {
  write(`.claude/skills/${name}/SKILL.md`, fs.readFileSync(path.join(KIT, 'skills', name, 'SKILL.md'), 'utf8'));
}
{
  const swap = (text, from, to) => {
    if (!text.includes(from)) fail(`A skill did not contain the text to replace: ${from.slice(0, 60)}`);
    return text.split(from).join(to);
  };
  let playtest = read('.claude/skills/spilltest-med-klassen/SKILL.md');
  playtest = swap(playtest, '`https://test--stammespillet.netlify.app`', 'testsiden (adressen står i `CLAUDE.md`)');
  playtest = swap(playtest, 'Elevene logger inn med Feide og har en godkjent landsby og innbygger.', 'Elevene logger inn med koden sin og har en godkjent landsby og innbygger.');
  write('.claude/skills/spilltest-med-klassen/SKILL.md', playtest);
  write('.claude/skills/nytt-i-spillet/SKILL.md', read('.claude/skills/nytt-i-spillet/SKILL.md'));
}

// ---- checks: nothing of ours may be left ----

const FORBIDDEN = [
  /rdqodrcrfakgvgwkmejj/,
  /sb_publishable_/,
  /sb_secret_/,
  /stammespillet\.netlify\.app/,
  /151f419c/,
  /da995b81/,
  /f63b7c05/,
  /oyvind\.nilsoks/i,
  /oyvioksv/i,
  /eyJhbGciOi/,
];
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
const files = walk(target);
const BINARY = /\.(png|jpg|jpeg|gif|webp|ico)$/i;
const problems = [];
for (const file of files) {
  const name = path.relative(target, file).split(path.sep).join('/');
  if (name === MARK) continue;
  if (/^\.env($|\.)/.test(path.basename(file)) && path.basename(file) !== '.env.example') problems.push(`${name}: an .env file`);
  if (BINARY.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const pattern of FORBIDDEN) if (pattern.test(text)) problems.push(`${name}: matches ${pattern}`);
}

// Every ./ require must find its file, and the JavaScript must parse.
const checkSyntax = (file, module) => {
  try {
    execFileSync(process.execPath, module ? ['--check', '--input-type=module'] : ['--check', file], module ? { input: fs.readFileSync(file) , stdio: ['pipe', 'pipe', 'pipe'] } : { stdio: 'pipe' });
  } catch (e) {
    problems.push(`${path.relative(target, file)}: ${String(e.stderr || e.message).split('\n').slice(0, 3).join(' ')}`);
  }
};
for (const file of files.filter((f) => f.endsWith('.js'))) {
  const name = path.relative(target, file).split(path.sep).join('/');
  const isModule = name.startsWith('public/') && !name.startsWith('public/vendor/');
  if (name.startsWith('public/vendor/')) continue;
  checkSyntax(file, isModule);
  if (!isModule) {
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/require\('(\.[^']+)'\)/g)) {
      const base = path.resolve(path.dirname(file), m[1]);
      if (!fs.existsSync(base) && !fs.existsSync(base + '.js')) problems.push(`${name}: require('${m[1]}') has no file`);
    }
  }
}
// The redirects must point to functions that are in the kit.
for (const m of fs.readFileSync(path.join(target, 'netlify.toml'), 'utf8').matchAll(/to = "\/\.netlify\/functions\/([\w-]+)"/g)) {
  if (!fs.existsSync(path.join(target, 'netlify/functions', m[1] + '.js'))) problems.push(`netlify.toml: the function ${m[1]} is not in the kit`);
}
if (problems.length) {
  console.error('The kit was not finished:\n- ' + problems.join('\n- '));
  process.exit(1);
}

console.log(`The kit is in ${target}`);
console.log(`${files.length} files, version ${fs.readFileSync(path.join(target, 'VERSION'), 'utf8').trim()}`);

if (zip) {
  const zipFile = target + '.zip';
  if (fs.existsSync(zipFile)) fs.rmSync(zipFile);
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Compress-Archive -Path '${target}\\*' -DestinationPath '${zipFile}' -Force`], { stdio: 'inherit' });
  console.log(`Zip: ${zipFile}`);
}
