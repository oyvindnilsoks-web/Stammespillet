import { buildMask, connectVillages, terrainAt, MASK_COLS, MASK_ROWS } from './mask.js';
import { shieldOf, isEnemy, villagersOf, PLAYER_FRAME, allQuests, mulberry32, hashString } from './data.js';
import { mediaUrl } from '../content.js';
import { GAMES, placeMinigames, nearestGame, startStarRun, tickStarRun } from './minigames.js';
import { WORLD_W, WORLD_H, CELL, buildBiomes, buildRoads, createGround, createDecor, makeGroundAt } from './terrain.js';
import { RESOURCES, placeResources, addToBag, bagTotal, bagCapacity, REGROW_MS , WORKSHOPS, craft, bagHas, itemsText } from './resources.js';
import { currentGoal } from './guide.js';

// The world: a big landscape made from the painted map (ten times the area it
// had), with roads between the villages, forests, beaches, mountains and the sea.
// Every village the students placed on the map stands where they put it, and
// grows with what its villagers gather. Walking into a village goes inside it
// (see village.js).

const SPEED = 270; // pixels per second on land
const ROAD_SPEED = 370; // roads are quicker
const SWIM_SPEED = 150;
const CLIMB_SPEED = 120;
const LABEL_DEPTH = 100000; // names and signs are drawn above everything
const GATHER_DISTANCE = 58;
const WAYSTONE_DISTANCE = 80;

// How big a village is drawn at each level (its width in pixels of the world).
const VILLAGE_SIZE = [0, 190, 220, 260, 300, 340];

export function createWorldScene(Phaser, ctx) {
  return class WorldScene extends Phaser.Scene {
    constructor() {
      super('World');
    }

    init(data) {
      this.arrival = data || {};
    }

    create() {
      const W = WORLD_W;
      const H = WORLD_H;
      this.worldW = W;
      this.worldH = H;
      const mapImage = this.textures.get('map').getSourceImage();
      ctx.mapImage = mapImage;

      // The ground, worked out once: where the figure can walk, the kind of land,
      // and the roads between the villages.
      if (!ctx.ground) {
        const mask = buildMask(mapImage);
        ctx.start = connectVillages(mask, { x: 0.56, y: 0.49 }, ctx.villages.map((v) => ({ x: v.fx, y: v.fy })));
        const biome = buildBiomes(mapImage);
        const cells = ctx.villages.map((v) => ({ x: Math.min(MASK_COLS - 4, Math.max(3, Math.floor(v.fx * MASK_COLS))), y: Math.min(MASK_ROWS - 4, Math.max(3, Math.floor(v.fy * MASK_ROWS))) }));
        const road = buildRoads(mask, cells);
        ctx.ground = { mask, biome, road };
        ctx.mask = mask;
      }
      this.mask = ctx.ground.mask;
      this.road = ctx.ground.road.cells;
      this.tickGround = createGround(this, this.mask, ctx.ground.biome, ctx.ground.road);
      this.groundAt = makeGroundAt(ctx.ground);

      this.initVillages();
      this.initWorkshops();
      this.initEconomy();
      this.initPoison(W, H);
      this.initQuestItems();
      this.gameSpots = placeMinigames(this, ctx);
      this.initResources();
      // Trees, rocks and flowers: not on the roads, in the villages or on the places to play.
      const clear = (x, y, size = 60) =>
        this.signs.some((s) => Math.hypot(x - s.x, y - (s.y - 20)) < s.size * 0.62) ||
        this.signs.some((s) => Math.hypot(x - s.stoneX, y - s.stoneY) < 70) ||
        this.workshops.some((w) => Math.hypot(x - w.x, y - (w.y - 30)) < 105) ||
        this.markets.some((m) => Math.hypot(x - m.x, y - (m.y - 30)) < 115) ||
        (this.bank && Math.hypot(x - this.bank.x, y - (this.bank.y - 60)) < 190) ||
        (this.gameSpots || []).some((g) => Math.hypot(x - g.x, y - g.y) < 90) ||
        (this.nodes || []).some((n) => Math.hypot(x - n.x, y - n.y) < size);
      this.decor = createDecor(this, ctx.ground, (x, y) => clear(x, y, 70));
      this.startPeople();

      // The figure: starts where it stopped last time, or in the middle of the map.
      let sx = (ctx.start.x + 0.5) * CELL;
      let sy = (ctx.start.y + 0.5) * CELL;
      const saved = ctx.progress.position();
      if (saved && this.walkable(saved.fx * W, saved.fy * H)) {
        sx = saved.fx * W;
        sy = saved.fy * H;
      }
      // Never go straight into a village on arrival: a short pause first, and a
      // start that is on top of a village is moved a little south of it.
      this.cooldownUntil = this.time.now + 1200;
      const onASign = this.signs.find((s) => Phaser.Math.Distance.Between(sx, sy, s.x, s.y) < s.enter + 40);
      if (onASign) ({ x: sx, y: sy } = this.outside(onASign));
      if (this.arrival.from) {
        const sign = this.signs.find((s) => s.village.tribe.id === this.arrival.from);
        if (sign) {
          ({ x: sx, y: sy } = this.outside(sign));
          this.cooldownUntil = this.time.now + 1500;
        }
      }
      this.shadow = this.add.ellipse(sx, sy, 30, 11, 0x000000, 0.3).setDepth(1.9);
      this.player = this.add.sprite(sx, sy, ctx.look.texture, ctx.look.frame).setOrigin(0.5, 1).setScale(3).setDepth(sy);
      this.lookKey = ctx.look.key;
      this.pet = this.add.text(sx - 30, sy, ctx.petOf(ctx.look.villager), { fontSize: '30px' }).setOrigin(0.5, 1).setDepth(sy - 1);
      // A ring under the figure, so it is easy to find among the trees.
      this.marker = this.add.ellipse(sx, sy, 46, 18).setStrokeStyle(3, 0xffe28a, 0.85).setDepth(1.95);
      // Rings on the water around the swimming figure.
      this.rings = [0, 1].map(() => this.add.ellipse(sx, sy, 40, 40, 0xdff2f5, 0).setStrokeStyle(3, 0xe8f6f8).setDepth(LABEL_DEPTH - 2).setVisible(false));
      this.wasSwimming = false;

      // The arrow at the edge of the screen that points to the goal.
      this.goalArrow = this.add.container(0, 0).setScrollFactor(0).setDepth(LABEL_DEPTH + 5).setVisible(false);
      const arrowShape = this.add.triangle(0, 0, -14, -12, -14, 12, 16, 0, 0xffe28a).setStrokeStyle(3, 0x1b1712);
      this.goalArrowText = this.add.text(0, 24, '', { fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#fff7df', stroke: '#1b1712', strokeThickness: 4 }).setOrigin(0.5, 0);
      this.goalArrow.add([arrowShape, this.goalArrowText]);
      this.goalArrowShape = arrowShape;

      this.cameras.main.setBounds(0, 0, W, H);
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
      this.cameras.main.setRoundPixels(true);
      this.cameras.main.fadeIn(400, 0, 0, 0);
      this.decor.update(this.cameras.main.worldView);

      this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
      // While a window is open the keys are for the window: no walking, no
      // blocked space bar, while someone types an answer.
      const lockKeys = (open) => {
        const kb = this.input.keyboard;
        if (!kb) return;
        kb.enabled = !open;
        if (open) {
          kb.resetKeys();
          kb.disableGlobalCapture?.();
        } else {
          kb.enableGlobalCapture?.();
        }
      };
      lockKeys(ctx.ui.isOpen());
      const stopLocking = ctx.ui.onToggle(lockKeys);
      this.events.once('shutdown', () => {
        stopLocking();
        const kb = this.input.keyboard;
        if (kb) {
          kb.enabled = true;
          kb.enableGlobalCapture?.();
        }
      });
      this.onTaskKey = (e) => {
        if (e.repeat || ctx.ui.isOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
        const key = e.key.toLowerCase();
        if (key === 'e') this.action?.();
        if (key === 'b') this.challenge(this.nearestOther());
        if (key === 't') this.talk(this.nearestOther());
        if (key === 'm') ctx.openMap?.();
      };
      document.addEventListener('keydown', this.onTaskKey);
      this.events.once('shutdown', () => document.removeEventListener('keydown', this.onTaskKey));
      this.input.keyboard.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
      this.target = null;
      this.input.on('pointerdown', (pointer) => {
        if (ctx.ui.isOpen()) return;
        this.target = { x: pointer.worldX, y: pointer.worldY };
      });

      // Travel from the map window: to a village the player has been to.
      ctx.travelTo = (tribeId) => this.travelTo(tribeId);
      ctx.playerSpot = () => ({ fx: this.player.x / W, fy: this.player.y / H });
      this.events.once('shutdown', () => {
        ctx.travelTo = null;
        ctx.playerSpot = null;
      });

      this.saveTimer = this.time.addEvent({
        delay: 4000,
        loop: true,
        callback: () => {
          ctx.progress.setPosition(this.player.x / W, this.player.y / H);
          ctx.progress.save();
        },
      });
      this.slowTimer = 0;
      ctx.refreshHud();
    }

    // ---- villages ----

    initVillages() {
      const W = this.worldW;
      const H = this.worldH;
      this.signs = ctx.villages.map((v) => {
        const x = v.fx * W;
        const y = v.fy * H;
        const shadow = v.tribe.charter_type === 'shadow';
        const image = this.add.image(x, y, 'd_v1').setOrigin(0.5, 0.72).setDepth(y);
        const label = this.add
          .text(x, y + 26, '', { fontFamily: 'Georgia, serif', fontSize: '20px', color: shadow ? '#f0b0c0' : '#fff7df', stroke: '#1b1712', strokeThickness: 6, align: 'center' })
          .setOrigin(0.5, 0)
          .setDepth(LABEL_DEPTH);
        // The waystone next to the village: travel from here to any village the player has been to.
        const stoneX = x + 150;
        const stoneY = y + 50;
        const stone = this.add.image(stoneX, stoneY, 'd_waystone').setOrigin(0.5, 0.9).setDepth(stoneY);
        stone.setScale(78 / Math.max(stone.width, stone.height));
        const stoneGlow = this.add.ellipse(stoneX, stoneY, 60, 20, 0x7fd8ff, 0.35).setDepth(1.8);
        this.tweens.add({ targets: stoneGlow, alpha: { from: 0.15, to: 0.55 }, duration: 1400, yoyo: true, repeat: -1 });
        const sign = { village: v, x, y, image, label, stoneX, stoneY, shadow, size: VILLAGE_SIZE[1], enter: 60, level: 0 };
        return sign;
      });
      this.updateVillageLooks();

      // The shield of a village, when the teacher has added one, above it.
      const shields = this.signs.map((sign) => ({ sign, media: shieldOf(ctx.content, sign.village.tribe.id) })).filter((s) => s.media);
      if (shields.length) {
        this.load.crossOrigin = 'anonymous';
        for (const { sign, media } of shields) {
          const key = 'shield_' + sign.village.tribe.id;
          if (!this.textures.exists(key)) this.load.image(key, mediaUrl(media.storage_path));
        }
        this.load.once('complete', () => {
          for (const { sign } of shields) {
            const key = 'shield_' + sign.village.tribe.id;
            if (!this.textures.exists(key)) continue;
            sign.shieldImage = this.add.image(sign.x, sign.y - sign.size * 0.55, key).setDepth(LABEL_DEPTH - 1);
            sign.shieldImage.setScale(64 / Math.max(sign.shieldImage.width, sign.shieldImage.height));
          }
        });
        this.load.start();
      }
    }

    // The picture of each village follows its level; the name shows the level and a tick when visited.
    updateVillageLooks() {
      const villages = (ctx.world && ctx.world.villages) || {};
      for (const sign of this.signs) {
        const id = sign.village.tribe.id;
        const level = Math.min(5, Math.max(1, (villages[id] && villages[id].level) || 1));
        const visited = ctx.progress.visited.has(id);
        sign.label.setText(`${visited ? '✓ ' : ''}${sign.village.tribe.name}\n${'★'.repeat(level)}${'☆'.repeat(5 - level)}`);
        if (sign.level === level) continue;
        sign.level = level;
        sign.size = VILLAGE_SIZE[level];
        sign.enter = sign.size * 0.3;
        sign.image.setTexture(sign.shadow ? 'd_vshadow' : 'd_v' + level);
        sign.image.setScale(sign.size / sign.image.width);
        sign.label.setY(sign.y + sign.size * 0.18);
        sign.shieldImage?.setY(sign.y - sign.size * 0.55);
      }
      this.updateWorkshops?.();
    }

    // A spot just south of a village, outside it.
    outside(sign) {
      for (const dy of [sign.size * 0.42, sign.size * 0.6, sign.size * 0.8]) {
        if (this.walkable(sign.x, sign.y + dy)) return { x: sign.x, y: sign.y + dy };
      }
      return { x: sign.x, y: sign.y + sign.size * 0.42 };
    }

    travelTo(tribeId) {
      const sign = this.signs.find((s) => s.village.tribe.id === tribeId);
      if (!sign) return;
      this.target = null;
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        const spot = this.outside(sign);
        this.player.setPosition(spot.x, spot.y);
        this.pet?.setPosition(spot.x - 30, spot.y);
        this.cooldownUntil = this.time.now + 1500;
        this.decor.update(this.cameras.main.worldView);
        this.cameras.main.fadeIn(400, 0, 0, 0);
        ctx.progress.setPosition(spot.x / this.worldW, spot.y / this.worldH);
        ctx.progress.save();
      });
    }

    // ---- workshops ----

    // Four workshops around every village (not the evil ones). They are always
    // there, so the students can see what comes next, but open only when the
    // village reaches their level.
    initWorkshops() {
      this.workshops = [];
      for (const sign of this.signs) {
        if (sign.shadow) continue;
        const rand = mulberry32(hashString('workshops:' + sign.village.tribe.id));
        let angle = rand() * Math.PI * 2;
        for (const w of WORKSHOPS) {
          let spot = null;
          for (let tries = 0; tries < 24 && !spot; tries++) {
            const r = 255 + (tries % 3) * 45;
            const x = sign.x + Math.cos(angle) * r;
            const y = sign.y + Math.sin(angle) * r * 0.8 + 30;
            angle += 0.55;
            const free =
              this.walkable(x, y) &&
              this.walkable(x, y - 60) &&
              this.groundAtCell(x, y) !== 'road' &&
              Math.hypot(x - sign.stoneX, y - sign.stoneY) > 130 &&
              !this.signs.some((o) => o !== sign && Math.hypot(x - o.x, y - o.y) < 330) &&
              !this.workshops.some((o) => Math.hypot(x - o.x, y - o.y) < 170);
            if (free) spot = { x, y };
          }
          if (!spot) continue;
          angle += 0.9;
          const image = this.add.image(spot.x, spot.y, w.key).setOrigin(0.5, 0.85).setDepth(spot.y);
          image.setScale(150 / Math.max(image.width, image.height));
          const label = this.add
            .text(spot.x, spot.y + 8, '', { fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#fff7df', stroke: '#1b1712', strokeThickness: 5, align: 'center' })
            .setOrigin(0.5, 0)
            .setDepth(LABEL_DEPTH - 2);
          this.workshops.push({ ...w, workshop: w, sign, x: spot.x, y: spot.y, image, label, open: null });
        }
      }
      this.updateWorkshops();
    }

    // Open or closed, from the level of the village.
    updateWorkshops() {
      const villages = (ctx.world && ctx.world.villages) || {};
      for (const ws of this.workshops || []) {
        const level = (villages[ws.sign.village.tribe.id] && villages[ws.sign.village.tribe.id].level) || 1;
        const open = level >= ws.level;
        if (ws.open === open) continue;
        ws.open = open;
        ws.image.setAlpha(open ? 1 : 0.45);
        if (open) ws.image.clearTint();
        else ws.image.setTint(0x8a8a8a);
        ws.label.setText(open ? `${ws.name}\n${itemsText(ws.takes)} ➜ ${itemsText(ws.makes)}` : `🔒 ${ws.name}\nat ${'★'.repeat(ws.level)}`);
      }
    }

    // A market stall by every village (not the evil ones), and one World Bank
    // in the middle of the world.
    initEconomy() {
      this.markets = [];
      const label = (x, y, text) =>
        this.add
          .text(x, y, text, { fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#fff3b0', stroke: '#1b1712', strokeThickness: 5, align: 'center' })
          .setOrigin(0.5, 0)
          .setDepth(LABEL_DEPTH - 2);
      for (const sign of this.signs) {
        if (sign.shadow) continue;
        const rand = mulberry32(hashString('market:' + sign.village.tribe.id));
        let angle = rand() * Math.PI * 2;
        let spot = null;
        for (let tries = 0; tries < 30 && !spot; tries++) {
          const r = 230 + (tries % 4) * 40;
          const x = sign.x + Math.cos(angle) * r;
          const y = sign.y + Math.sin(angle) * r * 0.8 + 40;
          angle += 0.47;
          if (
            this.walkable(x, y) &&
            this.walkable(x, y - 50) &&
            this.groundAtCell(x, y) !== 'road' &&
            Math.hypot(x - sign.stoneX, y - sign.stoneY) > 120 &&
            !this.signs.some((o) => o !== sign && Math.hypot(x - o.x, y - o.y) < 330) &&
            !this.workshops.some((o) => Math.hypot(x - o.x, y - o.y) < 160)
          )
            spot = { x, y };
        }
        if (!spot) continue;
        const image = this.add.image(spot.x, spot.y, 'b_market').setOrigin(0.5, 0.88).setDepth(spot.y);
        image.setScale(150 / Math.max(image.width, image.height));
        label(spot.x, spot.y + 8, 'Market');
        this.markets.push({ ...spot, sign, image });
      }
      // The World Bank: the walkable spot nearest the middle, away from villages.
      const W = this.worldW;
      const H = this.worldH;
      for (let r = 0; r < 2600 && !this.bank; r += 60) {
        for (let a = 0; a < Math.PI * 2 && !this.bank; a += 0.35) {
          const x = W / 2 + Math.cos(a) * r;
          const y = H / 2 + Math.sin(a) * r * 0.8;
          if (!this.walkable(x, y) || !this.walkable(x, y - 120) || !this.walkable(x - 90, y) || !this.walkable(x + 90, y)) continue;
          if (this.signs.some((o) => Math.hypot(x - o.x, y - o.y) < 450) || this.workshops.some((o) => Math.hypot(x - o.x, y - o.y) < 220)) continue;
          this.bank = { x, y };
        }
      }
      if (this.bank) {
        const { x, y } = this.bank;
        const glow = this.add.ellipse(x, y + 4, 300, 90, 0xffe08a, 0.25).setDepth(1.8);
        this.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.35 }, duration: 1600, yoyo: true, repeat: -1 });
        const image = this.add.image(x, y, 'b_bank').setOrigin(0.5, 0.9).setDepth(y);
        image.setScale(260 / Math.max(image.width, image.height));
        this.add
          .text(x, y + 10, 'The World Bank', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#ffe9a8', stroke: '#1b1712', strokeThickness: 6 })
          .setOrigin(0.5, 0)
          .setDepth(LABEL_DEPTH - 2);
      }
    }

    nearestMarket() {
      const p = this.player;
      return (this.markets || []).find((m) => Math.hypot(p.x - m.x, p.y - (m.y + 10)) < 95) || null;
    }

    nearBank() {
      return this.bank && Math.hypot(this.player.x - this.bank.x, this.player.y - (this.bank.y + 15)) < 140;
    }

    nearestWorkshop() {
      const p = this.player;
      return (this.workshops || []).find((w) => Math.hypot(p.x - w.x, p.y - (w.y + 10)) < 95) || null;
    }

    useWorkshop(ws) {
      if (!ws.open) {
        this.floatText(ws.x, ws.y - 120, `Opens when ${ws.sign.village.tribe.name} has ${'★'.repeat(ws.level)}`, '#ffd0a0');
        return;
      }
      const bag = ctx.progress.bag();
      if (!craft(bag, ws.workshop)) {
        this.floatText(ws.x, ws.y - 120, `You need ${itemsText(ws.takes)}`, '#ffb0a0');
        return;
      }
      ctx.progress.setBag(bag);
      this.tweens.add({ targets: ws.image, scaleY: ws.image.scaleY * 0.92, scaleX: ws.image.scaleX * 1.05, duration: 120, yoyo: true, repeat: 1 });
      for (let i = 0; i < 4; i++) {
        const puff = this.add.ellipse(ws.x + (i - 1.5) * 14, ws.y - 110, 22, 22, 0xffffff, 0.7).setDepth(ws.y + 1);
        this.tweens.add({ targets: puff, y: puff.y - 50 - i * 8, alpha: 0, scale: 1.8, duration: 700 + i * 80, onComplete: () => puff.destroy() });
      }
      this.floatText(ws.x, ws.y - 120, `+${itemsText(ws.makes)} ${Object.keys(ws.makes).map((id) => RESOURCES[id].name).join(' ')}`, '#fff3b0');
      ctx.refreshHud();
    }

    // ---- gathering ----

    initResources() {
      const isClear = (x, y) =>
        !this.signs.some((s) => Math.hypot(x - s.x, y - s.y) < 300) &&
        !this.workshops.some((w) => Math.hypot(x - w.x, y - w.y) < 140) &&
        !this.markets.some((m) => Math.hypot(x - m.x, y - m.y) < 140) &&
        !(this.bank && Math.hypot(x - this.bank.x, y - this.bank.y) < 260) &&
        !(this.gameSpots || []).some((g) => Math.hypot(x - g.x, y - g.y) < 120) &&
        this.groundAtCell(x, y) !== 'road';
      const ground = (x, y) => this.groundAtCell(x, y);
      this.nodes = placeResources(ground, isClear, this.worldW, this.worldH);
      for (const node of this.nodes) {
        node.glow = this.add.ellipse(node.x, node.y + 2, 74, 26, node.kind === 'crystal' ? 0xd6a8ff : 0xfff1b0, 0.3).setDepth(1.8);
        node.image = this.add.image(node.x, node.y, node.key).setOrigin(0.5, 0.85).setDepth(node.y);
        node.image.setScale(64 / Math.max(node.image.width, node.image.height));
        this.tweens.add({ targets: node.glow, alpha: { from: 0.15, to: 0.45 }, duration: 1000 + (hashString(node.id) % 600), yoyo: true, repeat: -1 });
      }
      this.syncResources();
    }

    // A place that was emptied a little while ago is not there; it grows back.
    syncResources() {
      const now = Date.now();
      const gathered = ctx.progress.gathered();
      for (const node of this.nodes) {
        const away = gathered[node.id] && now - gathered[node.id] < REGROW_MS;
        node.away = away;
        node.image.setVisible(!away);
        node.glow.setVisible(!away);
      }
    }

    gather(node) {
      const bag = ctx.progress.bag();
      if (bagTotal(bag) >= bagCapacity()) {
        if (!this.fullToldAt || this.time.now - this.fullToldAt > 6000) {
          this.fullToldAt = this.time.now;
          this.floatText(node.x, node.y - 70, 'Basket full! Give it to your village.', '#ffb0a0');
        }
        return;
      }
      const got = addToBag(bag, node.kind, node.gives);
      ctx.progress.setBag(bag);
      ctx.progress.markGathered(node.id);
      node.away = true;
      this.tweens.add({
        targets: node.image,
        y: node.y - 50,
        alpha: 0,
        scale: node.image.scale * 1.3,
        duration: 350,
        onComplete: () => {
          node.image.setVisible(false).setAlpha(1).setY(node.y).setScale(64 / Math.max(node.image.width, node.image.height));
        },
      });
      node.glow.setVisible(false);
      this.floatText(node.x, node.y - 60, `+${got} ${RESOURCES[node.kind].emoji} ${RESOURCES[node.kind].name}`, '#fff3b0');
      ctx.refreshHud();
    }

    floatText(x, y, message, color) {
      const t = this.add.text(x, y, message, { fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color, stroke: '#1b1712', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(LABEL_DEPTH + 1);
      this.tweens.add({ targets: t, y: y - 50, alpha: { from: 1, to: 0 }, duration: 1300, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    }

    // ---- poison and land ----

    // The poison of the evil villages, drawn over the map. It is fetched from the
    // server now and then; the figure is slowed down and turns green in it.
    initPoison(W, H) {
      this.poison = null; // Uint8Array, one byte per cell
      const texture = this.textures.exists('poison') ? this.textures.get('poison') : this.textures.createCanvas('poison', MASK_COLS, MASK_ROWS);
      texture.setFilter(Phaser.Textures.FilterMode.LINEAR); // soft edges, not blocks
      this.poisonImage = this.add.image(0, 0, 'poison').setOrigin(0, 0).setDisplaySize(W, H).setDepth(1.5).setVisible(false);
      this.tweens.add({ targets: this.poisonImage, alpha: { from: 0.55, to: 0.8 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const draw = () => {
        const world = ctx.world;
        if (!world || !world.poison) {
          this.poison = null;
          this.poisonImage.setVisible(false);
          return;
        }
        const bytes = Uint8Array.from(atob(world.poison), (c) => c.charCodeAt(0));
        if (bytes.length !== MASK_COLS * MASK_ROWS) return;
        this.poison = bytes;
        const canvas = this.textures.get('poison').getSourceImage();
        const g = canvas.getContext('2d');
        const image = g.createImageData(MASK_COLS, MASK_ROWS);
        for (let i = 0; i < bytes.length; i++) {
          const level = bytes[i];
          image.data[i * 4] = 110 - level * 0.2; // purple at the edge, toxic green where it is thick
          image.data[i * 4 + 1] = 30 + level * 0.55;
          image.data[i * 4 + 2] = 150 - level * 0.4;
          image.data[i * 4 + 3] = level ? 70 + level * 0.35 : 0;
        }
        g.putImageData(image, 0, 0);
        this.textures.get('poison').refresh();
        this.poisonImage.setVisible(true);
      };
      // A ring round every good village: blue while it has shield and keeps the
      // poison away, red when it has none. The students see who is in danger.
      this.shieldRings = this.add.graphics().setDepth(1.6);
      this.tweens.add({ targets: this.shieldRings, alpha: { from: 0.55, to: 1 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const drawRings = () => {
        this.shieldRings.clear();
        const shields = (ctx.world && ctx.world.shields) || {};
        if (!ctx.world || ctx.world.paused) return; // only while the poison spreads
        const radius = CELL * 6;
        for (const sign of this.signs) {
          if (sign.shadow) continue;
          const safe = (shields[sign.village.tribe.id] || 0) > 0;
          this.shieldRings.lineStyle(5, safe ? 0x9fd8ff : 0xff6a6a, safe ? 0.7 : 0.5);
          this.shieldRings.strokeCircle(sign.x, sign.y, radius);
        }
      };
      // The land of the villages: a soft colour for each village, and a line along every
      // border. The home regions and the land the councils have taken.
      const landTexture = this.textures.exists('land') ? this.textures.get('land') : this.textures.createCanvas('land', MASK_COLS, MASK_ROWS);
      landTexture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.landImage = this.add.image(0, 0, 'land').setOrigin(0, 0).setDisplaySize(W, H).setDepth(1.4).setVisible(false);
      const hueOf = (id) => {
        let h = 0;
        for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360;
        return h;
      };
      const rgb = (h) => {
        const f = (n) => {
          const k = (n + h / 30) % 12;
          return Math.round(255 * (0.55 - 0.3 * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
        };
        return [f(0), f(8), f(4)];
      };
      const drawLand = () => {
        const land = ctx.world && ctx.world.territory;
        if (!land) return;
        const bytes = Uint8Array.from(atob(land.grid), (c) => c.charCodeAt(0));
        if (bytes.length !== MASK_COLS * MASK_ROWS) return;
        const colours = land.ids.map((id) => rgb(hueOf(id)));
        const g = this.textures.get('land').getSourceImage().getContext('2d');
        const image = g.createImageData(MASK_COLS, MASK_ROWS);
        for (let y = 0; y < MASK_ROWS; y++) {
          for (let x = 0; x < MASK_COLS; x++) {
            const i = y * MASK_COLS + x;
            const owner = bytes[i];
            if (!owner) continue;
            const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
              const nx = x + dx;
              const ny = y + dy;
              return nx < 0 || ny < 0 || nx >= MASK_COLS || ny >= MASK_ROWS || bytes[ny * MASK_COLS + nx] !== owner;
            });
            const [r, gr, b] = colours[owner - 1] || [200, 200, 200];
            image.data[i * 4] = r;
            image.data[i * 4 + 1] = gr;
            image.data[i * 4 + 2] = b;
            image.data[i * 4 + 3] = edge ? 170 : 30;
          }
        }
        g.putImageData(image, 0, 0);
        this.textures.get('land').refresh();
        this.landImage.setVisible(true);
      };
      ctx.onWorld = () => {
        draw();
        drawRings();
        drawLand();
        this.updateVillageLooks();
      };
      draw();
      drawRings();
      drawLand();
      ctx.reloadWorld?.();
      this.poisonTimer = this.time.addEvent({ delay: 60000, loop: true, callback: () => ctx.reloadWorld?.() });
      this.events.once('shutdown', () => {
        ctx.onWorld = null;
      });
    }

    // ---- problems: things the villagers have lost ----

    // Where a thing a villager has lost lies on the map. It is decided from the
    // villager, so it is the same for every player: on ground that can be walked on, away
    // from the villages. The hint says which village it is near and which way to go.
    spotFor(villager, taken) {
      const rand = mulberry32(hashString(villager.id + ':spot'));
      let spot = null;
      for (let n = 0; n < 600 && !spot; n++) {
        const x = (0.08 + 0.84 * rand()) * this.worldW;
        const y = (0.1 + 0.8 * rand()) * this.worldH;
        if (this.terrain(x, y) !== 'land' && this.terrain(x, y) !== 'road') continue;
        if (this.signs.some((s) => Phaser.Math.Distance.Between(x, y, s.x, s.y) < 420)) continue;
        if (taken.some((t) => Phaser.Math.Distance.Between(x, y, t.x, t.y) < 300)) continue;
        spot = { x, y };
      }
      if (!spot) return null;
      let near = this.signs[0];
      for (const s of this.signs) {
        if (Phaser.Math.Distance.Between(spot.x, spot.y, s.x, s.y) < Phaser.Math.Distance.Between(spot.x, spot.y, near.x, near.y)) near = s;
      }
      const dx = spot.x - near.x;
      const dy = spot.y - near.y;
      const dirs = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      const dir = dirs[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
      const name = near.village.tribe.name;
      spot.hint = Math.hypot(dx, dy) < 1100 ? `Look close to ${name}, a little to the ${dir}.` : `Look a long way ${dir} of ${name}.`;
      return spot;
    }

    initQuestItems() {
      this.questItems = new Map();
      ctx.questSpots = ctx.questSpots || {};
      const taken = [];
      for (const { villager, quest } of allQuests(ctx.content)) {
        if (quest.kind !== 'find') continue;
        if (!ctx.questSpots[villager.id]) ctx.questSpots[villager.id] = this.spotFor(villager, taken);
        if (ctx.questSpots[villager.id]) taken.push(ctx.questSpots[villager.id]);
      }
      this.syncQuestItems();
    }

    // The things to find: one for every problem the player has heard about and not
    // yet solved. A thing disappears when it is picked up.
    syncQuestItems() {
      const open = new Map();
      for (const { villager, quest } of allQuests(ctx.content)) {
        const spot = ctx.questSpots && ctx.questSpots[villager.id];
        if (quest.kind === 'find' && spot && ctx.progress.quest(villager.id) === 'open') open.set(villager.id, { villager, quest, spot });
      }
      for (const [id, item] of this.questItems) {
        if (open.has(id)) continue;
        item.parts.forEach((part) => part.destroy());
        this.questItems.delete(id);
      }
      for (const [id, { villager, quest, spot }] of open) {
        if (this.questItems.has(id)) continue;
        const glow = this.add.ellipse(spot.x, spot.y + 4, 70, 28, 0xffe28a, 0.5).setDepth(1.8);
        const chest = this.add.image(spot.x, spot.y, 'd_chest').setOrigin(0.5, 0.9).setDepth(spot.y);
        chest.setScale(56 / Math.max(chest.width, chest.height));
        const label = this.add
          .text(spot.x, spot.y - 52, quest.item.name, { fontFamily: 'Georgia, serif', fontSize: '16px', color: '#fff7df', stroke: '#1b1712', strokeThickness: 5 })
          .setOrigin(0.5, 1)
          .setDepth(LABEL_DEPTH)
          .setAlpha(0);
        this.tweens.add({ targets: glow, alpha: { from: 0.35, to: 1 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: chest, y: spot.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.questItems.set(id, { parts: [glow, chest, label], label, spot, villager, quest });
      }
    }

    // Walking up to a thing picks it up.
    checkQuestItems() {
      for (const [id, item] of this.questItems) {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.spot.x, item.spot.y);
        item.label.setAlpha(d < 400 ? 1 : 0);
        if (d < 50) {
          this.pickUp(id);
          return;
        }
      }
    }

    pickUp(id) {
      const item = this.questItems.get(id);
      if (!item) return;
      ctx.progress.setQuest(id, 'found');
      ctx.refreshHud();
      this.syncQuestItems();
      ctx.ui.openNote(`You found ${item.quest.item.name}`, `For ${item.villager.name}`, `${item.quest.found}\n\nNow take it back to ${item.villager.name}.`);
    }

    // ---- the other students ----

    // The other students on the map: told where they are every few seconds, and
    // drawn walking towards that place. Walk up to one to talk or challenge them.
    startPeople() {
      this.others = new Map();
      let busy = false;
      const poll = async () => {
        if (busy || !ctx.presence || !ctx.presence.world || !this.player) return;
        busy = true;
        try {
          const look = ctx.look.texture === 'figures' ? ctx.look.frame : null;
          const r = await ctx.presence.world(this.player.x / this.worldW, this.player.y / this.worldH, look);
          this.syncOthers(r.players || []);
          if (r.invite) ctx.showInvite?.(r.invite);
          // Somebody said something: open the talk, once for each time.
          const speaker = (r.talk || [])[0];
          if (speaker && !ctx.ui.isOpen() && speaker.pid !== this.lastSpeaker) {
            this.lastSpeaker = speaker.pid;
            ctx.talkTo?.(speaker);
          }
          if (!speaker) this.lastSpeaker = null;
          if (r.unseen > 0 && !ctx.ui.isOpen()) ctx.refreshXp?.();
        } catch {
          // The others are only an extra; the game goes on without them.
        } finally {
          busy = false;
        }
      };
      poll();
      const timer = setInterval(poll, 2500);
      this.events.once('shutdown', () => {
        clearInterval(timer);
        for (const o of this.others.values()) {
          o.sprite.destroy();
          o.label.destroy();
        }
        this.others.clear();
      });
    }

    syncOthers(list) {
      const seen = new Set();
      for (const p of list) {
        seen.add(p.pid);
        const x = p.fx * this.worldW;
        const y = p.fy * this.worldH;
        let o = this.others.get(p.pid);
        if (!o) {
          const frame = Number.isInteger(p.look) ? p.look : PLAYER_FRAME;
          const sprite = this.add.sprite(x, y, Number.isInteger(p.look) ? 'figures' : 'heroes', frame).setOrigin(0.5, 1).setScale(3).setDepth(y);
          const label = this.add
            .text(x, y - 56, p.name, { fontFamily: 'Georgia, serif', fontSize: '15px', color: '#fff7df', stroke: '#1b1712', strokeThickness: 5 })
            .setOrigin(0.5, 1)
            .setDepth(LABEL_DEPTH);
          o = { pid: p.pid, name: p.name, sprite, label, x, y };
          this.others.set(p.pid, o);
        }
        o.name = p.name;
        o.tx = x;
        o.ty = y;
      }
      for (const [pid, o] of this.others) {
        if (seen.has(pid)) continue;
        o.sprite.destroy();
        o.label.destroy();
        this.others.delete(pid);
      }
    }

    // The student closest to the figure, if close enough to talk to.
    nearestOther() {
      let best = null;
      let bestDistance = 150;
      for (const o of this.others.values()) {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.sprite.x, o.sprite.y);
        if (d < bestDistance) {
          bestDistance = d;
          best = o;
        }
      }
      return best;
    }

    talk(other) {
      if (!other || ctx.ui.isOpen()) return;
      ctx.talkTo?.({ pid: other.pid, name: other.name });
    }

    challenge(other) {
      if (!other || ctx.ui.isOpen()) return;
      ctx.challengePlayer?.(other.pid);
    }

    // Starts the minigame of a place: the star run on the map, the others in a window.
    playGame(spot) {
      if (ctx.ui.isOpen() || this.starRun) return;
      this.target = null;
      if (spot.game === 'starrun') {
        startStarRun(this, spot, (n, total) => ctx.starRunDone(n, total, () => this.playGame(spot)));
        return;
      }
      ctx.playMinigame(spot.game);
    }

    // Open the tasks for the spot where the figure stands.
    startTask() {
      if (this.poisonAt(this.player.x, this.player.y) < 100) return;
      ctx.openTask(this.player.x / this.worldW, this.player.y / this.worldH);
    }

    // ---- the ground under a spot ----

    // How much poison is under a spot of the world: 0 to 255.
    poisonAt(x, y) {
      if (!this.poison) return 0;
      const cx = Math.floor((x / this.worldW) * MASK_COLS);
      const cy = Math.floor((y / this.worldH) * MASK_ROWS);
      return cx < 0 || cy < 0 || cx >= MASK_COLS || cy >= MASK_ROWS ? 0 : this.poison[cy * MASK_COLS + cx];
    }

    // 'land', 'road', 'sea', 'mountain' or 'frame' under a spot of the world.
    terrain(x, y) {
      const cx = Math.floor(x / CELL);
      const cy = Math.floor(y / CELL);
      const t = terrainAt(this.mask, cx, cy);
      if (t !== 'frame' && this.road[cy * MASK_COLS + cx]) return 'road';
      return t;
    }

    // The ground for gathering and trees: 'grass', 'forest', 'desert', 'coast', 'mountain', 'sea' or 'road'.
    groundAtCell(x, y) {
      return this.groundAt(x, y);
    }

    // Anywhere but the edge of the map: the sea can be swum and the mountains climbed.
    walkable(x, y) {
      return this.terrain(x, y) !== 'frame';
    }

    // Swimming: only the head and shoulders above the water, arms working, rings
    // spreading. Climbing: leaning in, pulling up hand over hand. On land: a hop.
    animate(time, moving, where) {
      const p = this.player;
      const swimming = where === 'sea';
      const climbing = where === 'mountain';
      if (swimming !== this.wasSwimming) {
        if (swimming) p.setCrop(0, 0, 16, 10);
        else p.setCrop();
        this.wasSwimming = swimming;
      }
      this.shadow.setVisible(!swimming);
      this.marker.setVisible(!swimming);
      for (const ring of this.rings) ring.setVisible(swimming);
      p.setScale(3, 3);

      if (swimming) {
        const t = time / 260;
        p.setAngle(Math.sin(t) * 7);
        this.rings.forEach((ring, i) => {
          const phase = (time / 900 + i / this.rings.length) % 1;
          ring.setPosition(p.x, p.y - 2);
          ring.setScale(0.7 + phase * 1.1, (0.7 + phase * 1.1) * 0.4);
          ring.setAlpha(0.55 * (1 - phase));
        });
      } else if (climbing) {
        if (moving) {
          const t = time / 210;
          p.setAngle(Math.sin(t) * 9 + (p.flipX ? 5 : -5));
          p.setScale(3 + Math.sin(t) * 0.15, 3 - Math.sin(t + 1) * 0.18);
        } else {
          p.setAngle(p.flipX ? 5 : -5);
        }
      } else if (moving) {
        p.setAngle(Math.sin(time / 70) * 4);
      } else {
        p.setAngle(0);
      }
    }

    // The waystone the figure is next to, if any.
    nearestWaystone() {
      return this.signs.find((s) => Math.hypot(this.player.x - s.stoneX, this.player.y - s.stoneY) < WAYSTONE_DISTANCE) || null;
    }

    // Points the arrow at the goal when it is off the screen.
    pointToGoal() {
      const goal = currentGoal(ctx, this);
      ctx.setGoal?.(goal);
      const cam = this.cameras.main;
      if (!goal || !Number.isFinite(goal.x) || Math.hypot(goal.x - this.player.x, goal.y - this.player.y) < 220) {
        this.goalArrow.setVisible(false);
        return;
      }
      const view = cam.worldView;
      const inside = goal.x > view.x + 40 && goal.x < view.right - 40 && goal.y > view.y + 40 && goal.y < view.bottom - 40;
      if (inside) {
        this.goalArrow.setVisible(false);
        return;
      }
      const cx = view.centerX;
      const cy = view.centerY;
      const angle = Math.atan2(goal.y - cy, goal.x - cx);
      const hw = cam.width / 2 - 60;
      const hh = cam.height / 2 - 70;
      const k = Math.min(Math.abs(hw / Math.cos(angle)), Math.abs(hh / Math.sin(angle)));
      this.goalArrow.setPosition(cam.width / 2 + Math.cos(angle) * k, cam.height / 2 + Math.sin(angle) * k);
      this.goalArrowShape.setRotation(angle);
      const metres = Math.round(Math.hypot(goal.x - this.player.x, goal.y - this.player.y) / 20) * 2;
      this.goalArrowText.setText(`${goal.short || ''} ${metres} m`.trim());
      this.goalArrow.setVisible(true);
    }

    update(time, delta) {
      if (ctx.look.key !== this.lookKey) {
        this.player.setTexture(ctx.look.texture, ctx.look.frame);
        this.lookKey = ctx.look.key;
        this.pet?.setText(ctx.petOf(ctx.look.villager));
      }
      this.tickGround(time);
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

      if (vx || vy) {
        this.target = null;
      } else if (this.target) {
        const dx = this.target.x - p.x;
        const dy = this.target.y - p.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 8) this.target = null;
        else {
          vx = dx / distance;
          vy = dy / distance;
        }
      }

      const where = this.terrain(p.x, p.y);
      if (vx || vy) {
        const length = Math.hypot(vx, vy) || 1;
        const poisoned = this.poisonAt(p.x, p.y) >= 100;
        const base = where === 'road' ? ROAD_SPEED : where === 'sea' ? SWIM_SPEED : where === 'mountain' ? CLIMB_SPEED : SPEED;
        const boots = ctx.economy && ctx.economy.wallet && ctx.economy.wallet.items && ctx.economy.wallet.items.boots ? 1.25 : 1;
        const step = base * dt * (poisoned ? 0.7 : 1) * boots;
        const nx = p.x + (vx / length) * step;
        const ny = p.y + (vy / length) * step;
        const before = { x: p.x, y: p.y };
        // Each direction on its own, so the figure slides along a coast.
        if (this.walkable(nx, p.y)) p.x = nx;
        if (this.walkable(p.x, ny)) p.y = ny;
        if (vx) p.setFlipX(vx < 0);
        // Walking toward a spot it cannot reach: give up after a moment.
        if (this.target && Math.hypot(p.x - before.x, p.y - before.y) < step * 0.2) {
          this.stuck = (this.stuck || 0) + dt;
          if (this.stuck > 0.35) this.target = null;
        } else {
          this.stuck = 0;
        }
      }
      p.setDepth(p.y);
      this.shadow.setPosition(p.x, p.y);
      this.marker.setPosition(p.x, p.y);
      const inPoison = this.poisonAt(p.x, p.y) >= 100;
      if (inPoison) p.setTint(0x9fe08a);
      else p.clearTint();
      for (const o of this.others.values()) {
        o.sprite.x += ((o.tx ?? o.sprite.x) - o.sprite.x) * 0.12;
        o.sprite.y += ((o.ty ?? o.sprite.y) - o.sprite.y) * 0.12;
        o.sprite.setDepth(o.sprite.y);
        o.label.setPosition(o.sprite.x, o.sprite.y - 56);
      }
      // The pet trots after the figure, a little behind it.
      if (this.pet) {
        const behind = p.flipX ? 34 : -34;
        this.pet.x += (p.x + behind - this.pet.x) * 0.08;
        this.pet.y += (p.y + 4 - this.pet.y) * 0.08;
        this.pet.setDepth(this.pet.y - 1);
        this.pet.setAngle(Math.sin(time / 120) * (Math.abs(p.x + behind - this.pet.x) > 4 ? 10 : 2));
        this.pet.setVisible(this.terrain(this.pet.x, this.pet.y) !== 'sea' || this.terrain(p.x, p.y) === 'sea');
      }

      const open = ctx.ui.isOpen();
      // Walking over a place to gather picks up what is there.
      if (!open) {
        for (const node of this.nodes) {
          if (node.away || Math.abs(node.x - p.x) > GATHER_DISTANCE || Math.abs(node.y - p.y) > GATHER_DISTANCE) continue;
          if (Math.hypot(node.x - p.x, node.y - p.y) < GATHER_DISTANCE) this.gather(node);
        }
      }

      // Every so often: trees near the camera, places that have grown back, the arrow to the goal.
      this.slowTimer -= delta;
      if (this.slowTimer <= 0) {
        this.slowTimer = 200;
        this.decor.update(this.cameras.main.worldView);
        this.pointToGoal();
        ctx.ui.setMinimapSpot?.(p.x / this.worldW, p.y / this.worldH);
        if (!this.regrowAt || time > this.regrowAt) {
          this.regrowAt = time + 5000;
          this.syncResources();
        }
      }

      const near = this.nearestOther();
      const runText = this.starRun ? tickStarRun(this) : null;
      const game = !open && !this.starRun ? nearestGame(this, this.gameSpots || []) : null;
      const stone = !open && !this.starRun ? this.nearestWaystone() : null;
      const shop = !open && !this.starRun && !stone ? this.nearestWorkshop() : null;
      const market = !open && !this.starRun && !stone && !shop ? this.nearestMarket() : null;
      const bank = !open && !this.starRun && !stone && !shop && !market ? this.nearBank() : false;
      this.action = null;
      if (runText) ctx.ui.setPrompt(runText, null);
      else if (near && !open) ctx.ui.setPrompt(`💬 Talk to ${near.name} (T or click here). B is a word battle.`, () => this.talk(near));
      else if (stone) {
        this.action = () => ctx.openMap?.(true);
        ctx.ui.setPrompt('🪨 Waystone: press E or click here to travel to a village you have visited', this.action);
      } else if (shop) {
        this.action = () => this.useWorkshop(shop);
        ctx.ui.setPrompt(
          shop.open
            ? `${shop.name}: press E or click here to make ${itemsText(shop.makes)} from ${itemsText(shop.takes)}${bagHas(ctx.progress.bag(), shop.takes) ? '' : ' (you need more)'}`
            : `🔒 The ${shop.name} opens when ${shop.sign.village.tribe.name} has ${'★'.repeat(shop.level)}`,
          this.action
        );
      } else if (market) {
        this.action = () => ctx.openMarket?.();
        ctx.ui.setPrompt('🛒 Market: press E or click here to sell and buy', this.action);
      } else if (bank) {
        this.action = () => ctx.openBank?.();
        ctx.ui.setPrompt('🏦 The World Bank: press E or click here to save, borrow and see the prices', this.action);
      } else if (game) {
        this.action = () => this.playGame(game);
        ctx.ui.setPrompt(`${GAMES[game.game].emoji} ${GAMES[game.game].name}: press E or click here to play`, this.action);
      } else if (inPoison && !open) {
        this.action = () => this.startTask();
        ctx.ui.setPrompt('☠ You are standing in poison. Press E or click here to clean it with tasks.', this.action);
      } else ctx.ui.setPrompt(null, null);
      if (!open) this.checkQuestItems();
      this.animate(time, Boolean(vx || vy), this.terrain(p.x, p.y));

      if (time > this.cooldownUntil && !open) {
        for (const sign of this.signs) {
          if (Math.abs(p.x - sign.x) < sign.enter && Math.abs(p.y - sign.y) < sign.enter * 0.8) {
            this.ask(sign);
            return;
          }
        }
      }
    }

    // A window about the village. Going in is the player's choice, and not
    // possible for a village the player's own village is at war with.
    ask(sign) {
      const tribe = sign.village.tribe;
      const shield = shieldOf(ctx.content, tribe.id);
      const charter = tribe.charter || {};
      const summary = (tribe.charter_type === 'shadow' && charter.ambition) || charter.main_resource || charter.place || tribe.resource || '';
      const enemy = isEnemy(ctx.content, tribe);
      this.target = null;
      const back = () => {
        // Step away from the village so the window does not open again at once.
        const spot = this.outside(sign);
        this.player.setPosition(spot.x, spot.y);
        this.cooldownUntil = this.time.now + 1500;
      };
      ctx.ui.openVillageGate(
        tribe,
        shield ? mediaUrl(shield.storage_path) : null,
        summary,
        villagersOf(ctx.content, tribe.id).length,
        enemy,
        () => this.enter(sign),
        back,
        ctx.homePanel?.(tribe.id)
      );
      ctx.progress.visit(tribe.id);
      this.updateVillageLooks();
    }

    enter(sign) {
      ctx.progress.visit(sign.village.tribe.id);
      const spot = this.outside(sign);
      ctx.progress.setPosition(spot.x / this.worldW, spot.y / this.worldH);
      ctx.progress.save();
      this.saveTimer?.remove();
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Village', { tribeId: sign.village.tribe.id }));
    }
  };
}
