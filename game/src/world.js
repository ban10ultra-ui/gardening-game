// PETAL & PAIL world: beds, crops, seasons, weather, orders, coins,
// particles. Pure logic + fixed-step updates; the renderer only paints.
// Actions return event names so main.js can play sounds and announce.

import { BED_COLS, BED_ROWS, CROPS, DAYS_PER_SEASON, GOAL_COINS, LAYOUT, SEASONS, START_COINS, TOOLS, VILLAGERS, bedRect, buyBtnRect, harvestRowRect, seedRowRect, toolRect } from './config.js';
import { createRandom, randInt } from './random.js';

export const EV_PLANT = 'plant';
export const EV_WATER = 'water';
export const EV_HARVEST = 'harvest';
export const EV_CLEAR = 'clear';
export const EV_BUY = 'buy';
export const EV_SELL = 'sell';
export const EV_ORDER = 'order';
export const EV_SLEEP = 'sleep';
export const EV_CLICK = 'click';
export const EV_DENY = 'deny';
export const EV_SEASON = 'season';
export const EV_END = 'end';

const BED_COUNT = BED_COLS * BED_ROWS;
const PARTICLE_MAX = 320;

function inside(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

export function stageOf(bed) {
  if (!bed.crop) return -1;
  if (bed.dead) return 4;
  const c = CROPS[bed.cropIdx];
  if (bed.progress >= c.grow) return 3;
  if (bed.progress >= c.grow * 0.55) return 2;
  if (bed.progress >= 0.75) return 1;
  return 0;
}
export const STAGE_NAMES = ['seed', 'sprout', 'bud', 'ripe', 'wilted'];

export function createWorld(seed) {
  const rng = createRandom(seed);
  const state = {
    time: 0,
    coins: START_COINS,
    day: 1, seasonIdx: 0, dayInSeason: 1, weather: 'sunny',
    tool: 0, selectedCrop: 0,
    seeds: CROPS.map((c) => c.startSeeds),
    harvested: CROPS.map(() => 0),
    beds: [],
    order: null,
    mouse: { x: 640, y: 360 },
    hoverBed: -1,
    particles: [],
    floats: [],
    journal: null,
    finished: false, won: false,
    stats: { planted: 0, watered: 0, harvestedCount: 0, ordersDone: 0, coinsEarned: 0, sold: 0, wilted: 0 },
    message: 'Pick a seed packet, then click a bed to plant.',
    decor: [],
  };
  for (let i = 0; i < BED_COUNT; i++) state.beds.push({ crop: false, cropIdx: 0, progress: 0, watered: false, wilt: 0, dead: false, sway: 0 });
  for (let i = 0; i < PARTICLE_MAX; i++) state.particles.push({ active: false, kind: 'petal', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, rot: 0 });
  // Fixed decorative scatter (flowers, tufts) — seeded once, never changes.
  for (let i = 0; i < 90; i++) state.decor.push({ x: rng() * 1280, y: 560 + rng() * 150, kind: randInt(rng, 0, 3), s: 0.6 + rng() * 0.9, hue: rng() });

  function newOrder(first) {
    if (first) {
      state.order = { villager: 'Mira', cropIdx: 0, qty: 3, reward: 45 };
      return;
    }
    const cropIdx = randInt(rng, 0, CROPS.length - 1);
    const qty = randInt(rng, 2, 4);
    state.order = {
      villager: VILLAGERS[randInt(rng, 0, VILLAGERS.length - 1)],
      cropIdx, qty,
      reward: qty * CROPS[cropIdx].value + randInt(rng, 0, 8),
    };
  }

  function spawn(kind, x, y, vx, vy, life, size) {
    const p = state.particles.find((q) => !q.active);
    if (!p) return;
    p.active = true; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.rot = rng() * 6.28;
  }

  function burst(kind, x, y, n, speed, life, size, up) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const v = speed * (0.4 + rng() * 0.8);
      spawn(kind, x + (rng() - 0.5) * 30, y + (rng() - 0.5) * 16, Math.cos(a) * v, Math.sin(a) * v - (up || 0), life * (0.6 + rng() * 0.7), size * (0.7 + rng() * 0.7));
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color || '#fff7e0', life: 1.6 });
    if (state.floats.length > 8) state.floats.shift();
  }

  function reset() {
    state.time = 0; state.coins = START_COINS;
    state.day = 1; state.seasonIdx = 0; state.dayInSeason = 1; state.weather = 'sunny';
    state.tool = 0; state.selectedCrop = 0;
    state.seeds = CROPS.map((c) => c.startSeeds);
    state.harvested = CROPS.map(() => 0);
    for (const b of state.beds) { b.crop = false; b.cropIdx = 0; b.progress = 0; b.watered = false; b.wilt = 0; b.dead = false; }
    for (const p of state.particles) p.active = false;
    state.floats.length = 0;
    state.journal = null; state.finished = false; state.won = false;
    state.stats = { planted: 0, watered: 0, harvestedCount: 0, ordersDone: 0, coinsEarned: 0, sold: 0, wilted: 0 };
    state.message = 'Pick a seed packet, then click a bed to plant.';
    newOrder(true);
  }

  // A lush pretend garden behind the title screen.
  function decorateTitle() {
    reset();
    const plan = [
      [0, 3.2], [1, 1.2], [2, 2.0], [3, 0.2],
      [1, 4.2], [0, 1.0], [3, 3.0], [2, 3.2],
      [2, 0.4], [3, 5.2], [0, 2.2], [1, 2.6],
    ];
    plan.forEach(([cropIdx, progress], i) => {
      const b = state.beds[i];
      b.crop = true; b.cropIdx = cropIdx; b.progress = progress; b.watered = i % 2 === 0;
    });
    state.coins = 86; state.seasonIdx = 0; state.dayInSeason = 4; state.day = 4;
    state.seeds = [5, 3, 4, 2]; state.harvested = [2, 1, 3, 0];
    state.tool = 1; state.mouse = { x: 430, y: 300 };
    burst('petal', 640, 200, 26, 30, 5, 5, 10);
  }

  function setMouse(x, y) {
    state.mouse.x = x; state.mouse.y = y;
    state.hoverBed = -1;
    for (let i = 0; i < BED_COUNT; i++) if (inside(x, y, bedRect(i))) { state.hoverBed = i; break; }
  }

  function selectTool(i) { state.tool = i; state.message = `${TOOLS[i].name} in hand.`; return [EV_CLICK]; }
  function selectCrop(i) { state.selectedCrop = i; state.tool = 0; state.message = `${CROPS[i].name} seeds selected (${state.seeds[i]} left). Click an empty bed.`; return [EV_CLICK]; }

  function plantAt(i, cropIdx) {
    const b = state.beds[i];
    if (b.crop || state.seeds[cropIdx] <= 0) return [EV_DENY];
    state.seeds[cropIdx]--;
    b.crop = true; b.cropIdx = cropIdx; b.progress = 0; b.watered = false; b.wilt = 0; b.dead = false;
    state.stats.planted++;
    const r = bedRect(i);
    burst('soil', r.x + r.w / 2, r.y + r.h - 26, 10, 40, 0.7, 4, 40);
    state.message = `${CROPS[cropIdx].name} planted. Water it today!`;
    return [EV_PLANT];
  }

  function waterAt(i) {
    const b = state.beds[i];
    if (!b.crop || b.dead) return [EV_DENY];
    if (!b.watered) { b.watered = true; state.stats.watered++; }
    const r = bedRect(i);
    for (let k = 0; k < 22; k++) {
      spawn('drop', r.x + r.w / 2 - 40 + rng() * 90, r.y + 6 + rng() * 10, 30 + rng() * 40, 90 + rng() * 70, 0.55 + rng() * 0.3, 2.5 + rng() * 2);
    }
    state.message = `${CROPS[b.cropIdx].name} watered. Soil is dark and happy.`;
    return [EV_WATER];
  }

  function harvestAt(i) {
    const b = state.beds[i];
    if (!b.crop || stageOf(b) !== 3) return [EV_DENY];
    const c = CROPS[b.cropIdx];
    state.harvested[b.cropIdx]++;
    state.stats.harvestedCount++;
    const r = bedRect(i);
    burst('sparkle', r.x + r.w / 2, r.y + 44, 16, 60, 0.9, 4, 50);
    addFloat(r.x + r.w / 2, r.y + 58, `+1 ${c.name}`, '#ffe98a');
    b.crop = false; b.progress = 0; b.watered = false; b.wilt = 0;
    state.message = `Harvested a ${c.name}! Fill an order or sell it from the basket.`;
    return [EV_HARVEST];
  }

  function clearAt(i) {
    const b = state.beds[i];
    if (!b.crop) return [EV_DENY];
    const r = bedRect(i);
    burst('soil', r.x + r.w / 2, r.y + r.h - 26, 8, 35, 0.6, 4, 30);
    b.crop = false; b.progress = 0; b.watered = false; b.wilt = 0; b.dead = false;
    state.message = 'Bed cleared and ready for new seeds.';
    return [EV_CLEAR];
  }

  function applyTool(i) {
    const tool = TOOLS[state.tool].id;
    if (tool === 'seed') return plantAt(i, state.selectedCrop);
    if (tool === 'water') return waterAt(i);
    if (tool === 'harvest') return harvestAt(i);
    return clearAt(i);
  }

  function buySeed(i) {
    const c = CROPS[i];
    if (state.coins < c.seedPrice) { state.message = `Not enough coins for ${c.name} seeds (${c.seedPrice}).`; return [EV_DENY]; }
    state.coins -= c.seedPrice; state.seeds[i]++;
    state.selectedCrop = i; state.tool = 0;
    state.message = `Bought ${c.name} seeds. ${state.seeds[i]} in the packet now.`;
    return [EV_BUY];
  }

  function sellOne(i) {
    if (state.harvested[i] <= 0) return [EV_DENY];
    state.harvested[i]--;
    state.coins += CROPS[i].value;
    state.stats.coinsEarned += CROPS[i].value; state.stats.sold++;
    const r = harvestRowRect(i);
    addFloat(r.x + 60, r.y, `+${CROPS[i].value}`, '#f2b134');
    state.message = `Sold a ${CROPS[i].name} for ${CROPS[i].value} coins.`;
    return [EV_SELL];
  }

  function canDeliver() { return state.order && state.harvested[state.order.cropIdx] >= state.order.qty; }

  function deliverOrder() {
    if (!canDeliver()) return [EV_DENY];
    const o = state.order;
    state.harvested[o.cropIdx] -= o.qty;
    state.coins += o.reward;
    state.stats.coinsEarned += o.reward; state.stats.ordersDone++;
    const from = { x: LAYOUT.orderCard.x + 108, y: LAYOUT.orderCard.y + 90 };
    for (let k = 0; k < 12; k++) {
      spawn('coin', from.x + (rng() - 0.5) * 60, from.y + (rng() - 0.5) * 30, 60 + rng() * 90, -70 - rng() * 60, 1.1 + rng() * 0.4, 5);
    }
    addFloat(from.x, LAYOUT.orderCard.y + 152, `+${o.reward} coins`, '#f2b134');
    burst('sparkle', from.x, from.y, 12, 50, 0.8, 4, 30);
    state.message = `${o.villager} paid ${o.reward} coins. Lovely!`;
    newOrder(false);
    return [EV_ORDER];
  }

  function sleepDay() {
    if (state.finished) return [EV_DENY];
    const rained = state.weather === 'rainy';
    let grew = 0, ripened = 0, thirsty = 0, died = 0;
    for (const b of state.beds) {
      if (!b.crop || b.dead) continue;
      const wasStage = stageOf(b);
      if (b.watered || rained) {
        const thriving = CROPS[b.cropIdx].season === state.seasonIdx;
        b.progress += thriving ? 1.5 : 1;
        b.wilt = 0; grew++;
        if (stageOf(b) === 3 && wasStage !== 3) ripened++;
      } else {
        b.wilt++; thirsty++;
        if (b.wilt >= 2) { b.dead = true; died++; state.stats.wilted++; }
      }
      b.watered = false;
    }
    const events = [EV_SLEEP];
    const prevSeason = state.seasonIdx;
    state.day++;
    state.dayInSeason++;
    if (state.dayInSeason > DAYS_PER_SEASON) {
      state.dayInSeason = 1;
      state.seasonIdx++;
      if (state.seasonIdx >= SEASONS.length) {
        state.seasonIdx = SEASONS.length - 1;
        state.dayInSeason = DAYS_PER_SEASON;
        state.finished = true;
        state.won = state.coins >= GOAL_COINS;
        events.push(EV_END);
      } else {
        events.push(EV_SEASON);
      }
    }
    // Tomorrow's weather: seeded pick, rain about one day in three.
    const roll = rng();
    state.weather = roll < 0.34 ? 'rainy' : roll < 0.62 ? 'windy' : 'sunny';
    state.journal = {
      dayEnded: state.day - 1,
      seasonEnded: SEASONS[prevSeason].name,
      grew, ripened, thirsty, died, rained,
      weather: state.weather,
      seasonChanged: prevSeason !== state.seasonIdx && !state.finished,
      newSeason: SEASONS[state.seasonIdx].name,
      coins: state.coins,
    };
    if (state.finished) {
      state.message = state.won ? 'Autumn ends — the garden fed the whole village!' : 'Autumn ends. The garden rests until next Spring.';
    } else {
      state.message = `Day ${state.day}: ${SEASONS[state.seasonIdx].name}, ${state.weather}. ${ripened ? `${ripened} crop(s) ripe!` : 'Tend your beds.'}`;
    }
    return events;
  }

  function clickAt(x, y) {
    setMouse(x, y);
    for (let i = 0; i < TOOLS.length; i++) if (inside(x, y, toolRect(i))) return selectTool(i);
    if (inside(x, y, LAYOUT.sleepBtn)) return sleepDay();
    if (inside(x, y, LAYOUT.deliverBtn)) return deliverOrder();
    for (let i = 0; i < CROPS.length; i++) {
      if (inside(x, y, buyBtnRect(i))) return buySeed(i);
      if (inside(x, y, seedRowRect(i))) return selectCrop(i);
      if (inside(x, y, harvestRowRect(i))) return sellOne(i);
    }
    for (let i = 0; i < BED_COUNT; i++) if (inside(x, y, bedRect(i))) return applyTool(i);
    return [];
  }

  function step(dt) {
    state.time += dt;
    for (const p of state.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      if (p.kind === 'drop') p.vy += 260 * dt;
      if (p.kind === 'coin') { p.vy += 60 * dt; p.vx += 130 * dt; }
      if (p.kind === 'petal') { p.vx += Math.sin(state.time * 1.7 + p.rot) * 12 * dt; p.vy += 6 * dt; }
      if (p.kind === 'sparkle') p.vy -= 26 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 2;
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      state.floats[i].life -= dt; state.floats[i].y -= 22 * dt;
      if (state.floats[i].life <= 0) state.floats.splice(i, 1);
    }
    // Ambient petals / rain / wind leaves.
    if (rng() < 0.10) spawn('petal', rng() * 1280, -8, -14 + rng() * 28, 14 + rng() * 16, 7, 3.5 + rng() * 2.5);
    if (state.weather === 'rainy' && rng() < 0.85) {
      spawn('rain', rng() * 1280, -6, -26, 330 + rng() * 70, 2.2, 2);
    }
    if (state.weather === 'windy' && rng() < 0.22) spawn('leaf', -8, 120 + rng() * 420, 130 + rng() * 90, 8 + rng() * 20, 9, 4);
  }

  newOrder(true);
  return { state, reset, decorateTitle, setMouse, selectTool, selectCrop, plantAt, waterAt, harvestAt, clearAt, applyTool, buySeed, sellOne, canDeliver, deliverOrder, sleepDay, clickAt, step, burst, addFloat, spawn };
}
