// Screenshot scenes behind ?shot=start|play|harvest|end. Each plays the
// real rules forward from a fresh world (plant, water, sleep, harvest,
// deliver), so the frame is what a real garden looks like, and the same
// seed always gives the same frame.

import { STEP, bedRect } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageOf } from './world.js';

function steps(world, n) { for (let i = 0; i < n; i++) world.step(STEP); }
function waterAll(world, beds) { for (const i of beds) world.waterAt(i); }
function centre(i) { const r = bedRect(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

function stagePlay(world) {
  world.reset();
  // Day 1: eight beds planted.
  const day1 = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 0], [5, 2], [6, 1], [7, 3]];
  for (const [bed, crop] of day1) world.plantAt(bed, crop);
  waterAll(world, [0, 1, 2, 3, 4, 5, 6, 7]);
  world.sleepDay();
  steps(world, 90);
  // Day 2: tend six beds; two go thirsty.
  waterAll(world, [0, 1, 2, 3, 4, 5]);
  world.sleepDay();
  steps(world, 90);
  // Day 3: harvest a ripe sunmelon, replant, add two fresh beds.
  world.harvestAt(0);
  world.plantAt(0, 0);
  world.plantAt(8, 0);
  world.plantAt(9, 2);
  waterAll(world, [0, 1, 2, 3, 4, 5, 8, 9]);
  world.sleepDay();
  steps(world, 90);
  // Day 4 (today): fresh seeds in the last beds, sell one sunmelon, buy seeds.
  world.harvestAt(4);
  world.plantAt(4, 1);
  world.sellOne(0);
  world.buySeed(0);
  world.buySeed(1);
  world.buySeed(3);
  world.plantAt(10, 1);
  world.plantAt(11, 0);
  // Watering can in hand over the ripe ember peppers.
  world.selectTool(1);
  const c = centre(2);
  world.setMouse(c.x, c.y);
  steps(world, 80);
  world.waterAt(2);
  world.burst('petal', 640, 180, 14, 26, 4, 4.5, 8);
  steps(world, 14);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageHarvest(world) {
  world.reset();
  const day1 = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 1], [5, 2], [7, 3], [8, 1]];
  for (const [bed, crop] of day1) world.plantAt(bed, crop);
  waterAll(world, [0, 1, 2, 3, 4, 5, 7, 8]);
  world.sleepDay();
  steps(world, 90);
  waterAll(world, [0, 1, 2, 3, 4, 5, 7, 8]);
  world.plantAt(6, 3);
  world.waterAt(6);
  world.sleepDay();
  steps(world, 90);
  // Day 3: harvest three sunmelons and deliver Mira's order — coins fly.
  world.harvestAt(0);
  world.harvestAt(1);
  world.harvestAt(2);
  world.deliverOrder();
  // Replant the picked beds and fill the last row with the order money.
  world.buySeed(0);
  world.buySeed(0);
  world.buySeed(2);
  world.buySeed(3);
  world.plantAt(0, 0);
  world.plantAt(1, 2);
  world.plantAt(2, 3);
  world.plantAt(9, 1);
  world.plantAt(10, 0);
  world.plantAt(11, 2);
  world.selectTool(2);
  const c = centre(3);
  world.setMouse(c.x, c.y);
  world.burst('sparkle', c.x, c.y - 30, 10, 46, 0.9, 4, 40);
  steps(world, 20);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageEnd(world) {
  world.reset();
  const s = world.state;
  // A diligent gardener plays the whole 21-day season.
  for (let guard = 0; guard < 40 && !s.finished; guard++) {
    for (let i = 0; i < s.beds.length; i++) {
      if (stageOf(s.beds[i]) === 3) world.harvestAt(i);
      if (s.beds[i].dead) world.clearAt(i);
    }
    if (world.canDeliver()) world.deliverOrder();
    // Sell surplus, keeping what the current order needs.
    for (let c = 0; c < 4; c++) {
      const keep = s.order && s.order.cropIdx === c ? s.order.qty : 0;
      while (s.harvested[c] > keep) world.sellOne(c);
    }
    for (let c = 0; c < 4; c++) while (s.seeds[c] < 3 && s.coins >= 12) world.buySeed(c);
    for (let i = 0; i < s.beds.length; i++) {
      if (!s.beds[i].crop) {
        const orderCrop = s.order ? s.order.cropIdx : 0;
        const pick = s.seeds[orderCrop] > 0 ? orderCrop : s.seeds.findIndex((n) => n > 0);
        if (pick >= 0) world.plantAt(i, pick);
      }
    }
    for (let i = 0; i < s.beds.length; i++) if (s.beds[i].crop && !s.beds[i].dead) world.waterAt(i);
    world.sleepDay();
  }
  world.selectTool(2);
  const c = centre(5);
  world.setMouse(c.x, c.y);
  world.burst('sparkle', 640, 240, 22, 70, 1.4, 4.5, 50);
  world.burst('petal', 640, 160, 18, 30, 5, 4.5, 10);
  steps(world, 40);
  return { screen: SCREEN_END, best: s.coins };
}

export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'end') return stageEnd(world);
  world.decorateTitle();
  steps(world, 110);
  return { screen: SCREEN_TITLE, best: 0 };
}
