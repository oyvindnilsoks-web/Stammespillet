import { RESOURCES, bagHas, itemsText } from './resources.js';

// The own house: every student has a little room in their village. They can
// paint the walls and the floor and put furniture on fixed places. A new piece
// of furniture costs things from the basket (planks from the sawmill, bricks,
// berries for colours), so the house grows with the game. Only ready-made
// choices, no text: what is in the house is kept in the student's progress.

const W = 960;
const H = 600;
const BACK = { x0: 80, x1: 880, y0: 20, y1: 240 }; // the back wall
const SPEED = 230;

export const WALL_COLOURS = [
  { id: 'cream', name: 'Cream', hex: 0xf1e4c6 },
  { id: 'sky', name: 'Sky', hex: 0xa9d3ee },
  { id: 'mint', name: 'Mint', hex: 0xb9e3c3 },
  { id: 'rose', name: 'Rose', hex: 0xf2c0c8 },
  { id: 'sun', name: 'Sun', hex: 0xf6dc7c },
  { id: 'lilac', name: 'Lilac', hex: 0xcdb8ea },
  { id: 'moss', name: 'Moss', hex: 0x8fae6e },
  { id: 'night', name: 'Night', hex: 0x4b5a86 },
];
export const FLOOR_COLOURS = [
  { id: 'oak', name: 'Oak', hex: 0xc9935a },
  { id: 'pine', name: 'Pine', hex: 0xe2bd83 },
  { id: 'dark', name: 'Dark wood', hex: 0x7d5536 },
  { id: 'stone', name: 'Stone', hex: 0xa6a29a },
  { id: 'red', name: 'Red', hex: 0xb5644c },
  { id: 'green', name: 'Green', hex: 0x6e8d5a },
];

// The places furniture can go: on the wall, against the back wall, the rug in
// the middle, and out on the floor.
const SLOTS = [
  { id: 'w1', type: 'wall', x: 330, y: 140 },
  { id: 'w2', type: 'wall', x: 630, y: 140 },
  { id: 'b1', type: 'back', x: 205, y: 262 },
  { id: 'b2', type: 'back', x: 480, y: 262 },
  { id: 'b3', type: 'back', x: 760, y: 262 },
  { id: 'r1', type: 'rug', x: 480, y: 420 },
  { id: 'f1', type: 'floor', x: 300, y: 450 },
  { id: 'f2', type: 'floor', x: 660, y: 450 },
  { id: 'f3', type: 'floor', x: 150, y: 560 },
  { id: 'f4', type: 'floor', x: 810, y: 560 },
];

export const FURNITURE = {
  bed: { name: 'Bed', slots: ['back'], cost: {}, size: 210 },
  window: { name: 'Window', slots: ['wall'], cost: {}, size: 140 },
  table: { name: 'Table', slots: ['floor'], cost: {}, size: 130 },
  chair: { name: 'Chair', slots: ['floor'], cost: { planks: 2 }, size: 115 },
  rug: { name: 'Rug', slots: ['rug'], cost: { food: 3 }, size: 250 },
  plant: { name: 'Plant', slots: ['back', 'floor'], cost: { food: 2 }, size: 115 },
  lamp: { name: 'Lamp', slots: ['back', 'floor'], cost: { planks: 1, crystal: 1 }, size: 125 },
  shelf: { name: 'Bookshelf', slots: ['back'], cost: { planks: 4 }, size: 175 },
  chest: { name: 'Chest', slots: ['back', 'floor'], cost: { planks: 3 }, size: 115 },
  petbed: { name: 'Pet basket', slots: ['floor'], cost: { planks: 2 }, size: 120 },
  banner: { name: 'Wall hanging', slots: ['wall'], cost: { food: 3 }, size: 125 },
  fireplace: { name: 'Fireplace', slots: ['back'], cost: { bricks: 4 }, size: 185 },
  // Rare things that are bought with coins at the market (shop: true).
  aquarium: { name: 'Fish tank', slots: ['back', 'floor'], shop: true, size: 150 },
  telescope: { name: 'Telescope', slots: ['floor'], shop: true, size: 150 },
  piano: { name: 'Piano', slots: ['back'], shop: true, size: 185 },
  trophy: { name: 'Golden trophy', slots: ['back', 'floor'], shop: true, size: 140 },
};

// The rare furniture the student has bought at the market, from the server.
export function boughtFurniture(items) {
  return Object.keys(FURNITURE).filter((id) => FURNITURE[id].shop && items && items[id]);
}

// What a new house has: a bed, a window and a table.
export function defaultHouse() {
  return { wall: 'cream', floor: 'oak', owned: ['bed', 'window', 'table'], place: { b1: 'bed', w1: 'window', f1: 'table' } };
}

// A saved house, made safe: only known colours, furniture and places.
export function cleanHouse(h, bought = []) {
  const base = defaultHouse();
  if (!h || typeof h !== 'object') return { ...base, owned: [...base.owned, ...bought] };
  const owned = [...new Set([...base.owned, ...(Array.isArray(h.owned) ? h.owned : []).filter((id) => FURNITURE[id] && !FURNITURE[id].shop), ...bought])];
  const place = {};
  const used = new Set();
  for (const slot of SLOTS) {
    const id = h.place && h.place[slot.id];
    if (id && owned.includes(id) && FURNITURE[id].slots.includes(slot.type) && !used.has(id)) {
      place[slot.id] = id;
      used.add(id);
    }
  }
  return {
    wall: WALL_COLOURS.some((c) => c.id === h.wall) ? h.wall : base.wall,
    floor: FLOOR_COLOURS.some((c) => c.id === h.floor) ? h.floor : base.floor,
    owned,
    place: h.place ? place : base.place,
  };
}

// Puts a piece in a place: buys it first if it is new. Returns a message when
// it cannot be done, or null.
export function placeFurniture(house, bag, slotId, id) {
  const slot = SLOTS.find((s) => s.id === slotId);
  if (!slot) return 'That place is not here.';
  if (id === 'none') {
    delete house.place[slotId];
    return null;
  }
  const piece = FURNITURE[id];
  if (!piece || !piece.slots.includes(slot.type)) return 'That does not fit here.';
  if (!house.owned.includes(id)) {
    if (piece.shop) return `The ${piece.name.toLowerCase()} is sold at the market, for coins.`;
    if (!bagHas(bag, piece.cost)) return `You need ${itemsText(piece.cost)} for the ${piece.name.toLowerCase()}. Find it in the world and at the workshops.`;
    for (const [k, n] of Object.entries(piece.cost)) bag[k] -= n;
    house.owned.push(id);
  }
  for (const [k, v] of Object.entries(house.place)) if (v === id) delete house.place[k];
  house.place[slotId] = id;
  return null;
}

const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * f));
  const b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};

// The left and right edge of the floor at a height y.
function floorEdges(y) {
  const t = (y - BACK.y1) / (H - BACK.y1);
  return { left: BACK.x0 * (1 - t) + 10, right: BACK.x1 + (W - BACK.x1) * t - 10 };
}

export function createHouseScene(Phaser, ctx) {
  return class HouseScene extends Phaser.Scene {
    constructor() {
      super('House');
    }

    init(data) {
      this.tribe = ctx.content.tribes.get(data.tribeId);
      this.door = data.door || null;
    }

    create() {
      this.house = cleanHouse(ctx.progress.house(), boughtFurniture(ctx.economy && ctx.economy.wallet && ctx.economy.wallet.items));
      this.room = this.add.graphics().setDepth(0);
      this.pieces = [];
      this.markers = [];
      this.drawRoom();
      this.drawFurniture();

      // A doormat: walk down onto it to go outside.
      this.add.rectangle(W / 2, H - 14, 150, 26, 0x6b4a2e).setStrokeStyle(3, 0x3b2a1c).setDepth(2);
      this.add.text(W / 2, H - 14, '⬇ Outside', { fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#f2e9da' }).setOrigin(0.5).setDepth(3);
      // The paint pot: walls and floor.
      this.paint = this.add.text(70, 470, '🎨', { fontSize: '46px' }).setOrigin(0.5, 1).setDepth(470);
      this.paint.setInteractive({ useHandCursor: true }).on('pointerdown', (p, x, y, e) => {
        e.stopPropagation();
        this.openColours();
      });
      this.add
        .text(W / 2, 6, `${this.tribe ? this.tribe.name + ': ' : ''}your house`, { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#f2e9da', stroke: '#1b1712', strokeThickness: 6 })
        .setOrigin(0.5, 0)
        .setDepth(10000);

      // The figure and the pet.
      this.player = this.add.sprite(W / 2, H - 70, ctx.look.texture, ctx.look.frame).setOrigin(0.5, 1).setScale(5);
      this.pet = this.add.text(W / 2 - 50, H - 70, ctx.petOf(ctx.look.villager), { fontSize: '40px' }).setOrigin(0.5, 1);
      this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
      this.input.keyboard.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
      this.target = null;
      this.leaving = false;
      this.input.on('pointerdown', (p) => {
        if (!ctx.ui.isOpen()) this.target = { x: p.worldX, y: Math.max(BACK.y1 + 30, p.worldY) };
      });
      this.onKey = (e) => {
        if (ctx.ui.isOpen() || e.repeat || !['e', 'E', ' ', 'Enter'].includes(e.key)) return;
        this.action?.();
      };
      document.addEventListener('keydown', this.onKey);
      const stop = ctx.ui.onToggle((open) => {
        if (this.input.keyboard) this.input.keyboard.enabled = !open;
        if (open) this.input.keyboard?.resetKeys();
      });
      this.events.once('shutdown', () => {
        document.removeEventListener('keydown', this.onKey);
        stop();
        ctx.ui.setPrompt(null);
      });
      this.cameras.main.fadeIn(300, 0, 0, 0);
      // The others in the village see the student standing at the house door while
      // they are inside, instead of losing them.
      if (this.door && this.tribe && ctx.presence?.village) {
        const beat = () => {
          const look = ctx.look.texture === 'figures' ? ctx.look.frame : null;
          ctx.presence.village(this.tribe.id, this.door.fx, this.door.fy, look).catch(() => {});
        };
        beat();
        const timer = setInterval(beat, 3000);
        this.events.once('shutdown', () => clearInterval(timer));
      }
      // No goal box in the house: it would cover the room.
      ctx.inHouse = true;
      ctx.setGoal?.(null);
      this.events.once('shutdown', () => {
        ctx.inHouse = false;
      });
    }

    colour(list, id) {
      return (list.find((c) => c.id === id) || list[0]).hex;
    }

    drawRoom() {
      const g = this.room;
      const wall = this.colour(WALL_COLOURS, this.house.wall);
      const floor = this.colour(FLOOR_COLOURS, this.house.floor);
      g.clear();
      // Ceiling beam, side walls, back wall, floor.
      g.fillStyle(0x4a3424).fillRect(0, 0, W, H);
      g.fillStyle(shade(wall, 0.8)).fillPoints([{ x: 0, y: 0 }, { x: BACK.x0, y: BACK.y0 }, { x: BACK.x0, y: BACK.y1 }, { x: 0, y: H }], true);
      g.fillStyle(shade(wall, 0.8)).fillPoints([{ x: W, y: 0 }, { x: BACK.x1, y: BACK.y0 }, { x: BACK.x1, y: BACK.y1 }, { x: W, y: H }], true);
      g.fillStyle(wall).fillRect(BACK.x0, BACK.y0, BACK.x1 - BACK.x0, BACK.y1 - BACK.y0);
      // Wallpaper stripes.
      g.fillStyle(shade(wall, 0.94));
      for (let x = BACK.x0 + 20; x < BACK.x1; x += 56) g.fillRect(x, BACK.y0, 18, BACK.y1 - BACK.y0);
      g.fillStyle(floor).fillPoints([{ x: BACK.x0, y: BACK.y1 }, { x: BACK.x1, y: BACK.y1 }, { x: W, y: H }, { x: 0, y: H }], true);
      // Planks on the floor.
      g.lineStyle(2, shade(floor, 0.78), 1);
      for (let y = BACK.y1 + 30; y < H; y += 34 + (y - BACK.y1) * 0.08) {
        const e = floorEdges(y);
        g.lineBetween(e.left - 10, y, e.right + 10, y);
      }
      for (let k = -6; k <= 6; k++) {
        const x0 = W / 2 + k * 72;
        const x1 = W / 2 + k * 72 * (W / (BACK.x1 - BACK.x0));
        g.lineStyle(1, shade(floor, 0.85), 0.8).lineBetween(x0, BACK.y1, x1, H);
      }
      // Skirting board and the edges of the room.
      g.fillStyle(shade(floor, 0.6)).fillRect(BACK.x0, BACK.y1 - 10, BACK.x1 - BACK.x0, 10);
      g.lineStyle(4, 0x3b2a1c, 1).strokeRect(BACK.x0, BACK.y0, BACK.x1 - BACK.x0, BACK.y1 - BACK.y0);
      g.lineBetween(0, 0, BACK.x0, BACK.y0).lineBetween(W, 0, BACK.x1, BACK.y0).lineBetween(0, H, BACK.x0, BACK.y1).lineBetween(W, H, BACK.x1, BACK.y1);
    }

    drawFurniture() {
      for (const p of this.pieces) p.destroy();
      for (const m of this.markers) m.destroy();
      this.pieces = [];
      this.markers = [];
      for (const slot of SLOTS) {
        const id = this.house.place[slot.id];
        if (id) {
          const piece = FURNITURE[id];
          const image = this.add.image(slot.x, slot.y, 'f_' + id);
          image.setScale(piece.size / Math.max(image.width, image.height));
          if (slot.type === 'wall' || slot.type === 'rug') image.setOrigin(0.5, 0.5);
          else image.setOrigin(0.5, 0.95);
          if (slot.type === 'rug') image.setScale(image.scaleX, image.scaleY * 0.45);
          image.setDepth(slot.type === 'rug' ? 1 : slot.type === 'wall' ? 2 : slot.y);
          image.setInteractive({ useHandCursor: true }).on('pointerdown', (p, x, y, e) => {
            e.stopPropagation();
            this.openSlot(slot);
          });
          this.pieces.push(image);
        } else {
          // An empty place: a + to tap.
          const y = slot.type === 'back' ? slot.y - 50 : slot.y;
          const ring = this.add.circle(slot.x, y, 26, 0xffffff, 0.18).setStrokeStyle(3, 0xffffff, 0.7).setDepth(3);
          const plus = this.add.text(slot.x, y, '+', { fontFamily: 'system-ui, sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(4);
          ring.setInteractive({ useHandCursor: true }).on('pointerdown', (p, x, yy, e) => {
            e.stopPropagation();
            this.openSlot(slot);
          });
          this.tweens.add({ targets: ring, alpha: { from: 0.5, to: 1 }, duration: 900, yoyo: true, repeat: -1 });
          this.markers.push(ring, plus);
        }
      }
    }

    save() {
      ctx.progress.setHouse(this.house);
      ctx.refreshHud();
    }

    openSlot(slot) {
      this.target = null;
      const bag = ctx.progress.bag();
      const fits = Object.entries(FURNITURE).filter(([, f]) => f.slots.includes(slot.type));
      const here = this.house.place[slot.id];
      const cards = fits.map(([id, f]) => {
        const owned = this.house.owned.includes(id);
        const elsewhere = owned && Object.entries(this.house.place).some(([k, v]) => v === id && k !== slot.id);
        return {
          id,
          art: `<img src="/assets/world/f_${id}.webp" alt="">`,
          label: f.name,
          sub: id === here ? 'Here now' : owned ? (elsewhere ? 'Yours: move it here' : 'Yours') : f.shop ? '🪙 At the market' : `Costs ${itemsText(f.cost)}`,
          on: id === here,
          disabled: !owned && (f.shop || !bagHas(bag, f.cost)),
        };
      });
      cards.push({ id: 'none', art: '<span style="font-size:2.4rem">∅</span>', label: 'Nothing', sub: 'An empty place' });
      ctx.ui.openPicker('Furniture', `What should stand here? Your basket: ${bagLine(bag)}`, cards, (id) => {
        const b = ctx.progress.bag();
        const problem = placeFurniture(this.house, b, slot.id, id);
        if (problem) return problem;
        ctx.progress.setBag(b);
        this.save();
        this.drawFurniture();
        return null;
      });
    }

    openColours() {
      this.target = null;
      const card = (kind, c, on) => ({ id: `${kind}:${c.id}`, art: `<span class="picker-swatch" style="background:#${c.hex.toString(16).padStart(6, '0')}"></span>`, label: c.name, sub: kind === 'wall' ? 'Walls' : 'Floor', on });
      const cards = [...WALL_COLOURS.map((c) => card('wall', c, c.id === this.house.wall)), ...FLOOR_COLOURS.map((c) => card('floor', c, c.id === this.house.floor))];
      ctx.ui.openPicker('Paint', 'Pick a colour for the walls or the floor. Painting is free!', cards, (pick) => {
        const [kind, id] = pick.split(':');
        this.house[kind] = id;
        this.save();
        this.drawRoom();
        return kind === 'wall' ? 'The walls are painted!' : 'The floor is painted!';
      });
    }

    // The nearest place to change, for the E key.
    nearestThing() {
      const p = this.player;
      if (Math.hypot(p.x - this.paint.x, p.y - this.paint.y) < 90) return { kind: 'paint' };
      let best = null;
      let bestD = 110;
      for (const slot of SLOTS) {
        const sy = slot.type === 'wall' ? BACK.y1 + 20 : slot.y;
        const d = Math.hypot(p.x - slot.x, (p.y - sy) * 0.8);
        if (d < bestD) {
          bestD = d;
          best = slot;
        }
      }
      return best ? { kind: 'slot', slot: best } : null;
    }

    update(time, delta) {
      if (this.leaving) return;
      const dt = Math.min(delta, 50) / 1000;
      const p = this.player;
      const k = this.keys;
      let vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      let vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
      // The joystick on a touch screen, when no key is held.
      if (!vx && !vy && ctx.stick && (ctx.stick.x || ctx.stick.y)) {
        vx = ctx.stick.x;
        vy = ctx.stick.y;
      }
      if (vx || vy) this.target = null;
      else if (this.target) {
        const dx = this.target.x - p.x;
        const dy = this.target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 8) this.target = null;
        else {
          vx = dx / d;
          vy = dy / d;
        }
      }
      if (vx || vy) {
        const len = Math.hypot(vx, vy) || 1;
        p.y = Math.min(H + 10, Math.max(BACK.y1 + 30, p.y + (vy / len) * SPEED * dt));
        const e = floorEdges(p.y);
        p.x = Math.min(e.right - 20, Math.max(e.left + 20, p.x + (vx / len) * SPEED * dt));
        if (vx) p.setFlipX(vx < 0);
        p.setAngle(Math.sin(time / 70) * 4);
      } else p.setAngle(0);
      p.setDepth(p.y + 1);
      const behind = p.flipX ? 50 : -50;
      this.pet.x += (p.x + behind - this.pet.x) * 0.1;
      this.pet.y += (p.y - this.pet.y) * 0.1;
      this.pet.setDepth(this.pet.y);

      // Out through the door at the bottom.
      if (p.y >= H - 4) {
        this.leaving = true;
        this.cameras.main.fadeOut(250, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Village', { tribeId: this.tribe.id, fromHouse: true }));
        return;
      }

      const thing = ctx.ui.isOpen() ? null : this.nearestThing();
      if (thing && thing.kind === 'paint') {
        this.action = () => this.openColours();
        ctx.ui.setPrompt('🎨 Paint the walls and the floor (E or click here)', this.action);
      } else if (thing) {
        const id = this.house.place[thing.slot.id];
        this.action = () => this.openSlot(thing.slot);
        ctx.ui.setPrompt(id ? `🪑 Change the ${FURNITURE[id].name.toLowerCase()} (E or click here)` : '➕ Put something here (E or click here)', this.action);
      } else {
        this.action = null;
        ctx.ui.setPrompt(ctx.ui.isOpen() ? null : 'Walk down onto the mat to go outside.', null);
      }
    }
  };
}

function bagLine(bag) {
  const parts = Object.keys(RESOURCES).filter((id) => bag[id] > 0).map((id) => `${bag[id]} ${RESOURCES[id].emoji}`);
  return parts.length ? parts.join('  ') : 'empty';
}
