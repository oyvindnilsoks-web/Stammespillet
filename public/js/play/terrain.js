import { MASK_COLS, MASK_ROWS, isBlocked } from './mask.js';
import { mulberry32, hashString } from './data.js';

// The ground of the big world. The painted map decides what kind of ground each
// cell of the walking grid is (sea, mountain, grass, forest, desert), and the
// ground is painted with real textures by a small program on the graphics card
// (a shader): soft, wavy edges between the kinds of ground, foam along the coast,
// water that moves. Trees, rocks and flowers are put out around the player as
// the player walks, the same for every player.

export const CELL = 64; // one cell of the walking grid, in pixels of the world
export const WORLD_W = MASK_COLS * CELL; // 8960: ten times the area of the old map
export const WORLD_H = MASK_ROWS * CELL; // 6720

const FIELD_W = 256; // the cells are written into textures with power-of-two sizes
const FIELD_H = 128;

// The terrain pictures (made with Fal), and where each sits in the atlas of 4 x 2.
export const TERRAIN_TEXTURES = ['grass', 'sand', 'water', 'snow', 'forest', 'dirt', 'desert', 'rock'];

export function preloadTerrain(scene) {
  for (const name of TERRAIN_TEXTURES) scene.load.image('t_' + name, `/assets/world/t_${name}.webp`);
  for (const name of [...DECOR_KEYS, 'v1', 'v2', 'v3', 'v4', 'v5', 'vshadow', 'waystone', 'chest']) scene.load.image('d_' + name, `/assets/world/${name}.webp`);
  for (const name of ['r_wood', 'r_stone', 'r_berries', 'r_fish', 'r_crystal', 'r_planks', 'r_bricks', 'r_bread', 'r_tools', 'w_sawmill', 'w_bakery', 'w_mason', 'w_smithy', 'b_bank', 'b_market', 'i_coin', 'i_basket', 'i_boots']) scene.load.image(name, `/assets/world/${name}.webp`);
  for (const name of ['bed', 'table', 'chair', 'rug', 'lamp', 'plant', 'shelf', 'fireplace', 'petbed', 'chest', 'banner', 'window', 'aquarium', 'telescope', 'piano', 'trophy']) scene.load.image('f_' + name, `/assets/world/f_${name}.webp`);
}

// ---- what kind of ground ----

export const BIOME = { grass: 0, forest: 1, desert: 2 };

// The kind of land in every cell, from the colours of the painted map:
// 0 grass, 1 forest, 2 desert. Odd single cells are smoothed away.
export function buildBiomes(image) {
  const canvas = document.createElement('canvas');
  canvas.width = MASK_COLS;
  canvas.height = MASK_ROWS;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, MASK_COLS, MASK_ROWS);
  const px = g.getImageData(0, 0, MASK_COLS, MASK_ROWS).data;
  let biome = new Uint8Array(MASK_COLS * MASK_ROWS);
  for (let i = 0; i < biome.length; i++) {
    const r = px[i * 4];
    const gr = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    const luma = 0.3 * r + 0.59 * gr + 0.11 * b;
    if (r >= 222 && r - gr >= 25) biome[i] = BIOME.desert;
    else if (luma < 135 && r - b < 62) biome[i] = BIOME.forest;
    else biome[i] = BIOME.grass;
  }
  // Majority of the 3 x 3 around each cell, twice.
  for (let pass = 0; pass < 2; pass++) {
    const next = biome.slice();
    for (let y = 1; y < MASK_ROWS - 1; y++) {
      for (let x = 1; x < MASK_COLS - 1; x++) {
        const votes = [0, 0, 0];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) votes[biome[(y + dy) * MASK_COLS + x + dx]]++;
        const best = votes.indexOf(Math.max(...votes));
        if (votes[best] >= 5) next[y * MASK_COLS + x] = best;
      }
    }
    biome = next;
  }
  return biome;
}

// ---- roads between the villages ----

// The cheapest way from cell a to cell b: roads like land, avoid the sea and
// the mountains. A small A* on the walking grid.
function findPath(mask, from, to) {
  const cols = mask.cols;
  const rows = mask.rows;
  const cost = (x, y) => {
    if (x < 3 || y < 3 || x >= cols - 3 || y >= rows - 3) return Infinity;
    const i = y * cols + x;
    if (!mask.blocked[i]) return 1;
    return mask.wet[i] ? 7 : 5;
  };
  const size = cols * rows;
  const g = new Float32Array(size).fill(Infinity);
  const came = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const start = from.y * cols + from.x;
  const goal = to.y * cols + to.x;
  g[start] = 0;
  // A simple binary heap of [f, index].
  const heap = [[0, start]];
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const h = (i) => {
    const x = i % cols;
    const y = (i - x) / cols;
    return Math.hypot(x - to.x, y - to.y);
  };
  while (heap.length) {
    const [, i] = pop();
    if (i === goal) break;
    if (closed[i]) continue;
    closed[i] = 1;
    const x = i % cols;
    const y = (i - x) / cols;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const c = cost(nx, ny);
      if (c === Infinity) continue;
      const j = ny * cols + nx;
      const ng = g[i] + c * (dx && dy ? 1.42 : 1);
      if (ng < g[j]) {
        g[j] = ng;
        came[j] = i;
        push([ng + h(j), j]);
      }
    }
  }
  if (came[goal] < 0 && goal !== start) return [];
  const path = [];
  for (let i = goal; i >= 0 && i !== start; i = came[i]) path.push(i);
  path.push(start);
  return path.reverse();
}

// Rounds the corners of a line of points (Chaikin), so a road curves softly.
function smoothLine(points, passes = 3) {
  let pts = points;
  for (let p = 0; p < passes; p++) {
    if (pts.length < 3) return pts;
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

// Roads: every village is joined to its nearest neighbours, so the villages make
// one net of roads. Returns { cells: Uint8Array with 1 on the road cells (quicker
// to walk), lines: the roads as soft lines of points in pixels of the world }.
export function buildRoads(mask, villageCells) {
  const road = new Uint8Array(mask.cols * mask.rows);
  const lines = [];
  const n = villageCells.length;
  if (n < 2) return { cells: road, lines };
  // A minimum spanning tree by distance, plus each village to its nearest
  // neighbour, so there are a few rings and no long detours.
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const inTree = new Set([0]);
  const edges = [];
  while (inTree.size < n) {
    let best = null;
    for (const i of inTree) {
      for (let j = 0; j < n; j++) {
        if (inTree.has(j)) continue;
        const dist = d(villageCells[i], villageCells[j]);
        if (!best || dist < best.dist) best = { i, j, dist };
      }
    }
    inTree.add(best.j);
    edges.push([best.i, best.j]);
  }
  for (let i = 0; i < n; i++) {
    let nearest = -1;
    for (let j = 0; j < n; j++) if (j !== i && (nearest < 0 || d(villageCells[i], villageCells[j]) < d(villageCells[i], villageCells[nearest]))) nearest = j;
    if (nearest >= 0 && !edges.some(([a, b]) => (a === i && b === nearest) || (a === nearest && b === i))) edges.push([i, nearest]);
  }
  for (const [a, b] of edges) {
    const path = findPath(mask, villageCells[a], villageCells[b]);
    for (const i of path) road[i] = 1;
    // Every second cell, then smoothed: the line the road is painted along.
    const pts = path.filter((_, k) => k % 2 === 0 || k === path.length - 1).map((i) => ({ x: ((i % mask.cols) + 0.5) * CELL, y: (Math.floor(i / mask.cols) + 0.5) * CELL }));
    if (pts.length > 1) lines.push(smoothLine(pts));
  }
  return { cells: road, lines };
}

// ---- the textures the shader reads ----

// Field A: sand (all land), grass, forest. Field B: desert, unused, deep water.
// One texel for each cell, 0 to 255. Field C is finer, 1024 x 1024 texels over
// 8960 x 8960 pixels: mountain (red) and the roads drawn as lines (green).
// The alpha is always full: a canvas loses the colour of a pixel that is see-through.
const C_SIZE = 1024;
const C_SCALE = WORLD_W / C_SIZE; // pixels of the world for each texel
function buildFields(mask, biome, roads) {
  const road = roads.cells;
  const cols = mask.cols;
  const rows = mask.rows;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = FIELD_W;
    c.height = FIELD_H;
    return c;
  };
  const a = make();
  const b = make();
  const m = make();
  const ga = a.getContext('2d');
  const gb = b.getContext('2d');
  const gm = m.getContext('2d');
  const ia = ga.createImageData(FIELD_W, FIELD_H);
  const ib = gb.createImageData(FIELD_W, FIELD_H);
  const im = gm.createImageData(FIELD_W, FIELD_H);
  const kind = (x, y) => {
    x = Math.max(0, Math.min(cols - 1, x));
    y = Math.max(0, Math.min(rows - 1, y));
    if (x < 3 || y < 3 || x >= cols - 3 || y >= rows - 3) return 'sea'; // the frame is deep sea
    const i = y * cols + x;
    if (!mask.blocked[i]) return 'land';
    return mask.wet[i] ? 'sea' : 'mountain';
  };
  // How far each sea cell is from land (for deep water), up to 6 cells.
  const far = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (kind(x, y) !== 'sea') continue;
      let dist = 6;
      for (let r = 1; r < 6 && dist === 6; r++) {
        for (let dy = -r; dy <= r && dist === 6; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) === r && kind(x + dx, y + dy) !== 'sea') {
              dist = r;
              break;
            }
          }
        }
      }
      far[y * cols + x] = dist;
    }
  }
  for (let y = 0; y < FIELD_H; y++) {
    for (let x = 0; x < FIELD_W; x++) {
      const o = (y * FIELD_W + x) * 4;
      // Outside the grid: the same as the nearest edge cell, so nothing bleeds in.
      const cx = Math.min(cols - 1, x);
      const cy = Math.min(rows - 1, y);
      const i = cy * cols + cx;
      const k = kind(cx, cy);
      const land = k !== 'sea';
      const coast = land && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => kind(cx + dx, cy + dy) === 'sea');
      const isRoad = road[i] === 1;
      ia.data[o] = land || isRoad ? 255 : 0;
      ia.data[o + 1] = k === 'land' && !coast && biome[i] !== BIOME.desert ? 255 : 0;
      ia.data[o + 2] = k === 'land' && biome[i] === BIOME.forest ? 255 : 0;
      ia.data[o + 3] = 255;
      im.data[o] = k === 'mountain' ? 255 : 0;
      im.data[o + 3] = 255;
      ib.data[o] = k === 'land' && biome[i] === BIOME.desert ? 255 : 0;
      ib.data[o + 1] = 0;
      ib.data[o + 2] = k === 'sea' ? Math.round((far[i] / 6) * 255) : 0;
      ib.data[o + 3] = 255;
    }
  }
  ga.putImageData(ia, 0, 0);
  gb.putImageData(ib, 0, 0);
  gm.putImageData(im, 0, 0);
  // Field C: the mountains, made smooth by drawing the cells bigger, and the roads on top.
  const c = document.createElement('canvas');
  c.width = C_SIZE;
  c.height = C_SIZE;
  const gc = c.getContext('2d');
  gc.fillStyle = '#000';
  gc.fillRect(0, 0, C_SIZE, C_SIZE);
  gc.imageSmoothingEnabled = true;
  gc.imageSmoothingQuality = 'high';
  gc.drawImage(m, 0, 0, FIELD_W, FIELD_H, 0, 0, (FIELD_W * CELL) / C_SCALE, (FIELD_H * CELL) / C_SCALE);
  gc.globalCompositeOperation = 'lighter';
  gc.strokeStyle = '#00ff00';
  gc.lineCap = 'round';
  gc.lineJoin = 'round';
  gc.lineWidth = 58 / C_SCALE;
  for (const line of roads.lines) {
    gc.beginPath();
    line.forEach((pt, i) => (i ? gc.lineTo(pt.x / C_SCALE, pt.y / C_SCALE) : gc.moveTo(pt.x / C_SCALE, pt.y / C_SCALE)));
    gc.stroke();
  }
  gc.globalCompositeOperation = 'source-over';
  return { a, b, c };
}

// The eight terrain pictures side by side: 4 x 2 squares of 256 pixels.
function buildAtlas(scene) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  TERRAIN_TEXTURES.forEach((name, i) => {
    const img = scene.textures.get('t_' + name).getSourceImage();
    g.drawImage(img, (i % 4) * 256, Math.floor(i / 4) * 256, 256, 256);
  });
  return c;
}

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float time;
uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform sampler2D iChannel3;
varying vec2 fragCoord;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// One of the eight terrain pictures, repeated every 'size' pixels of the world.
vec3 terrain(float idx, vec2 p, float size) {
  vec2 f = fract(p / size);
  vec2 cell = vec2(mod(idx, 4.0), floor(idx / 4.0));
  vec2 uv = (cell * 256.0 + 1.5 + f * 253.0) / vec2(1024.0, 512.0);
  return texture2D(iChannel2, uv).rgb;
}
float edge(float v, float n, float soft) { return smoothstep(0.5 - soft, 0.5 + soft, v + n); }

void main() {
  vec2 w = vec2(fragCoord.x, resolution.y - fragCoord.y);
  vec2 uv = (w / ${CELL}.0) / vec2(${FIELD_W}.0, ${FIELD_H}.0);
  vec4 A = texture2D(iChannel0, uv);
  vec4 B = texture2D(iChannel1, uv);
  vec4 C = texture2D(iChannel3, w / ${WORLD_W}.0);
  float M = C.r;
  float n = (noise(w / 46.0) * 0.65 + noise(w / 15.0) * 0.35 - 0.5) * 0.42;

  // The sea: moving water, darker far from land, foam along the coast.
  vec2 flow = vec2(time * 9.0, time * 5.0);
  vec3 water = terrain(2.0, w + flow, 320.0) * 0.6 + terrain(2.0, w * 0.77 - flow * 0.6, 410.0) * 0.4;
  water = mix(water, water * vec3(0.55, 0.7, 0.85), B.b * 0.85);
  float shine = smoothstep(0.82, 0.97, noise(w / 30.0 + vec2(time * 0.35, 0.0)));
  water += shine * 0.08;
  vec3 col = water;

  float sandM = edge(A.r, n, 0.035);
  float foam = smoothstep(0.24, 0.44, A.r + n) * (1.0 - sandM);
  foam *= 0.55 + 0.45 * sin(time * 1.6 + (A.r + n) * 18.0);
  col = mix(col, vec3(0.93, 0.97, 0.98), clamp(foam, 0.0, 1.0) * 0.75);
  col = mix(col, terrain(1.0, w, 256.0), sandM);
  col = mix(col, mix(terrain(6.0, w, 300.0), terrain(1.0, w * 0.7, 256.0), 0.6), edge(B.r, n, 0.06) * sandM);
  col = mix(col, terrain(0.0, w, 256.0), edge(A.g, n, 0.05));
  col = mix(col, terrain(4.0, w, 256.0), edge(A.b, n * 1.2, 0.07));
  float rockM = edge(M, n, 0.05);
  col = mix(col, terrain(7.0, w, 256.0), rockM);
  col = mix(col, terrain(3.0, w, 256.0), edge(M - 0.18, n * 1.3, 0.06));
  // The road, with a darker rim along its edges.
  float roadV = C.g + (noise(w / 9.0) - 0.5) * 0.25;
  float rim = smoothstep(0.18, 0.32, roadV) * (1.0 - smoothstep(0.42, 0.5, roadV));
  col = mix(col, col * 0.72, rim * 0.6);
  col = mix(col, terrain(5.0, w, 192.0), smoothstep(0.4, 0.5, roadV));

  // Soft light and shade over large areas, so the repeats of the pictures do not show.
  col *= 0.9 + 0.2 * noise(w / 380.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

// Lays out the ground. Returns a function the scene calls every frame (time in ms).
export function createGround(scene, mask, biome, roads) {
  const { a, b, c } = buildFields(mask, biome, roads);
  if (scene.renderer.type !== Phaser.WEBGL) {
    // No graphics card program (very old computers): the painted map, as before.
    scene.add.image(0, 0, 'map').setOrigin(0, 0).setDisplaySize(WORLD_W, WORLD_H).setDepth(0);
    return () => {};
  }
  for (const [key, canvas] of [['fieldA', a], ['fieldB', b], ['fieldC', c], ['terrainAtlas', buildAtlas(scene)]]) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
  }
  const base = new Phaser.Display.BaseShader('ground', FRAG);
  const shader = scene.add.shader(base, 0, 0, WORLD_W, WORLD_H).setOrigin(0, 0).setDepth(0);
  // Clamp, not repeat: the field textures must not wrap round at the edges.
  const clamp = { repeat: false, wrapS: 'clamp_to_edge', wrapT: 'clamp_to_edge', minFilter: 'linear', magFilter: 'linear' };
  shader.setChannel0('fieldA', clamp);
  shader.setChannel1('fieldB', clamp);
  shader.setChannel2('terrainAtlas', clamp);
  shader.setChannel3('fieldC', clamp);
  return (time) => shader.setUniform('time.value', time / 1000);
}

// ---- trees, rocks and flowers ----

const DECOR_KEYS = ['pine', 'oak', 'snowpine', 'palm', 'cactus', 'bush', 'rock', 'flowers'];
const CHUNK = 512;
// How big each picture is drawn (its longest side, in pixels of the world).
const DECOR_SIZE = { pine: 118, oak: 128, snowpine: 112, palm: 112, cactus: 70, bush: 52, rock: 54, flowers: 46 };

// What grows where: [picture, how many in a chunk of 512 x 512 pixels].
const GROWTH = {
  grass: [['oak', 3], ['pine', 2], ['bush', 4], ['flowers', 6], ['rock', 1.5]],
  forest: [['pine', 22], ['oak', 5], ['bush', 4]],
  desert: [['cactus', 3], ['rock', 2.5], ['palm', 0.6]],
  coast: [['palm', 1.2], ['rock', 1]],
  mountain: [['snowpine', 4], ['rock', 3]],
};

// What kind of ground a spot of the world is, for trees and gathering: 'grass',
// 'forest', 'desert', 'coast', 'mountain', 'sea' or 'road'.
export function makeGroundAt(ground) {
  return (x, y) => {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    if (cx < 3 || cy < 3 || cx >= MASK_COLS - 3 || cy >= MASK_ROWS - 3) return 'sea';
    const i = cy * MASK_COLS + cx;
    if (ground.road.cells[i]) return 'road';
    if (ground.mask.blocked[i]) return ground.mask.wet[i] ? 'sea' : 'mountain';
    const nearSea = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isBlocked(ground.mask, cx + dx, cy + dy) && ground.mask.wet[(cy + dy) * MASK_COLS + cx + dx]);
    if (nearSea) return 'coast';
    return ['grass', 'forest', 'desert'][ground.biome[i]];
  };
}

// Puts out the decorations near the camera and takes away those far away.
// keepClear(x, y) says if a spot must stay open (villages, roads, game places).
export function createDecor(scene, ground, keepClear) {
  const live = new Map(); // chunk key -> list of images
  const cols = Math.ceil(WORLD_W / CHUNK);
  const rows = Math.ceil(WORLD_H / CHUNK);
  const groundAt = makeGroundAt(ground);
  const fill = (chunkX, chunkY) => {
    const rand = mulberry32(hashString(`decor:${chunkX}:${chunkY}`));
    const items = [];
    // Try spots at random; what grows there depends on the ground under the spot.
    for (let n = 0; n < 34; n++) {
      const x = chunkX * CHUNK + rand() * CHUNK;
      const y = chunkY * CHUNK + rand() * CHUNK;
      const kind = groundAt(x, y);
      const table = GROWTH[kind];
      if (!table) {
        rand();
        continue;
      }
      const total = table.reduce((s, [, k]) => s + k, 0);
      // The chance a spot has anything: more in a forest.
      if (rand() > total / 34) continue;
      let pick = rand() * total;
      let name = table[0][0];
      for (const [nm, k] of table) {
        pick -= k;
        if (pick <= 0) {
          name = nm;
          break;
        }
      }
      if (keepClear(x, y, name)) continue;
      const img = scene.add.image(x, y, 'd_' + name).setOrigin(0.5, 0.92);
      const scale = (DECOR_SIZE[name] / Math.max(img.width, img.height)) * (0.8 + rand() * 0.4);
      img.setScale(rand() < 0.5 ? -scale : scale, scale).setDepth(y);
      items.push(img);
    }
    return items;
  };
  return {
    // Called every frame: the chunks within reach of the camera are filled.
    update(view) {
      const x0 = Math.max(0, Math.floor((view.x - 300) / CHUNK));
      const y0 = Math.max(0, Math.floor((view.y - 300) / CHUNK));
      const x1 = Math.min(cols - 1, Math.floor((view.right + 300) / CHUNK));
      const y1 = Math.min(rows - 1, Math.floor((view.bottom + 300) / CHUNK));
      const wanted = new Set();
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) wanted.add(`${x}:${y}`);
      for (const [key, items] of live) {
        if (wanted.has(key)) continue;
        items.forEach((img) => img.destroy());
        live.delete(key);
      }
      for (const key of wanted) {
        if (live.has(key)) continue;
        const [x, y] = key.split(':').map(Number);
        live.set(key, fill(x, y));
      }
    },
    groundAt,
  };
}
