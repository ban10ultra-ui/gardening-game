// PETAL & PAIL renderer: paints the whole 1280x720 garden from world state.
// All art is canvas shapes — no images, no fonts beyond system-ui.

import { CROPS, DAYS_PER_SEASON, FIELD, FONT, GOAL_COINS, LAYOUT, PALETTE, SEASONS, TOOLS, bedRect, buyBtnRect, harvestRowRect, seedRowRect, toolRect } from './config.js';
import { STAGE_NAMES, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_JOURNAL = 'journal';
export const SCREEN_END = 'end';
export const SCREEN_PAUSED = 'paused';

const WEATHER_LABEL = { sunny: 'Sunny', rainy: 'Rainy — beds water themselves', windy: 'Windy' };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 600} ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH, align) {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const trial = line ? `${line} ${w}` : w;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, align);
      line = w; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, align);
  return yy;
}

function panel(ctx, r, title) {
  ctx.save();
  ctx.shadowColor = 'rgba(43,33,24,0.35)';
  ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.restore();
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  if (title) text(ctx, title, r.x + r.w / 2, r.y + 20, 15, PALETTE.ink, 'center', 800);
}

function coinIcon(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
  ctx.fillStyle = PALETTE.gold; ctx.fill();
  ctx.strokeStyle = PALETTE.goldDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 6.29);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, '¢', x, y + 1, r * 1.1, PALETTE.goldDark, 'center', 800);
}

function leaf(ctx, x, y, len, ang, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

// One crop plant at (cx, groundY). stage 0 seed .. 3 ripe, 4 wilted.
export function drawCrop(ctx, cropIdx, stage, cx, groundY, s, time, wilt) {
  const c = CROPS[cropIdx].colors;
  const sway = Math.sin(time * 1.6 + cx * 0.05) * (stage >= 2 ? 2.2 : 0.8);
  ctx.save();
  ctx.translate(cx + sway * 0.4, groundY);
  ctx.scale(s, s);
  if (stage === 4) {
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -20, 18, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -14, -16, -16); ctx.stroke();
    leaf(ctx, 16, -24, 22, 0.9, '#a98a5a');
    leaf(ctx, -14, -15, 19, 2.5, '#96754a');
    leaf(ctx, 4, -10, 17, 1.6, '#b59a68');
    leaf(ctx, -6, -2, 15, 0.2, '#a98a5a');
    ctx.restore();
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#6e4525';
    ctx.beginPath(); ctx.ellipse(0, -2, 16, 6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.arc(dx, -5, 2.2, 0, 6.29); ctx.fill(); }
    ctx.restore();
    return;
  }
  // Stem + leaves grow with stage.
  const hgt = stage === 1 ? 24 : stage === 2 ? 40 : 48;
  ctx.strokeStyle = c.leafDark; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sway, -hgt * 0.6, sway * 1.4, -hgt); ctx.stroke();
  leaf(ctx, 0, -8, 19 + stage * 3, -0.5 + (wilt ? 0.5 : 0), c.leaf);
  leaf(ctx, 0, -12, 17 + stage * 3, Math.PI + 0.5 - (wilt ? 0.5 : 0), c.leafDark);
  if (stage >= 2) leaf(ctx, sway, -hgt * 0.55, 18, -0.9, c.leaf);
  const topX = sway * 1.4, topY = -hgt;
  if (stage === 2) {
    // Bud / flower.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28 + 0.4;
      ctx.beginPath();
      ctx.ellipse(topX + Math.cos(a) * 6, topY + Math.sin(a) * 5, 5.5, 3.6, a, 0, 6.29);
      ctx.fillStyle = c.bud; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(topX, topY, 4, 0, 6.29);
    ctx.fillStyle = c.fruitDark; ctx.fill();
  }
  if (stage === 3) {
    if (cropIdx === 0) { // Sunmelon: big striped melon on the vine
      ctx.beginPath(); ctx.ellipse(topX, topY - 4, 17, 14, 0, 0, 6.29);
      ctx.fillStyle = c.fruit; ctx.fill();
      ctx.strokeStyle = c.fruitDark; ctx.lineWidth = 2.4;
      for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.ellipse(topX + dx, topY - 4, 4.5, 13, 0, 0, 6.29); ctx.stroke(); }
      leaf(ctx, topX - 4, topY - 18, 14, -1.2, c.leaf);
    } else if (cropIdx === 1) { // Moonberry: berry cluster + crescent
      for (const [dx, dy] of [[-9, -2], [8, -4], [0, 5], [-3, -11], [10, 4]]) {
        ctx.beginPath(); ctx.arc(topX + dx, topY + dy, 6.4, 0, 6.29);
        ctx.fillStyle = c.fruit; ctx.fill();
        ctx.beginPath(); ctx.arc(topX + dx - 2, topY + dy - 2, 1.8, 0, 6.29);
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(topX + 16, topY - 16, 6, 0, 6.29);
      ctx.fillStyle = '#ffe98a'; ctx.fill();
      ctx.beginPath(); ctx.arc(topX + 19, topY - 17.5, 5, 0, 6.29);
      ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
    } else if (cropIdx === 2) { // Ember pepper: two curved peppers
      for (const [dx, flip] of [[-8, 1], [9, -1]]) {
        ctx.save(); ctx.translate(topX + dx, topY); ctx.scale(flip, 1);
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.quadraticCurveTo(9, 2, 3, 16);
        ctx.quadraticCurveTo(0, 20, -3, 15);
        ctx.quadraticCurveTo(-7, 2, -3, -7);
        ctx.closePath();
        ctx.fillStyle = c.fruit; ctx.fill();
        ctx.strokeStyle = c.fruitDark; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = c.leafDark; ctx.fillRect(-4, -12, 8, 5);
        ctx.restore();
      }
    } else { // Cloud cabbage: layered pale rosette
      for (const [r, col] of [[17, c.fruitDark], [13, c.fruit], [9, '#dff2e9'], [5, '#ffffff']]) {
        ctx.beginPath(); ctx.arc(topX, topY + 2, r, 0, 6.29);
        ctx.fillStyle = col; ctx.fill();
      }
      ctx.strokeStyle = c.leafDark; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(topX, topY + 2, 13, 0.4, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(topX, topY + 2, 9, 3.4, 5.4); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWateringCan(ctx, x, y, s, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0); ctx.scale(s, s);
  // body
  rr(ctx, -16, -10, 32, 24, 6);
  ctx.fillStyle = '#4f9db8'; ctx.fill();
  ctx.strokeStyle = '#2f6d82'; ctx.lineWidth = 2; ctx.stroke();
  // spout + rose
  ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(30, -14); ctx.lineWidth = 6; ctx.strokeStyle = '#4f9db8'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(33, -15, 6, 4, -0.6, 0, 6.29); ctx.fillStyle = '#2f6d82'; ctx.fill();
  // handle + top
  ctx.beginPath(); ctx.arc(-4, -12, 11, Math.PI, 0); ctx.lineWidth = 3.5; ctx.strokeStyle = '#2f6d82'; ctx.stroke();
  ctx.fillStyle = '#7fc4d8'; ctx.fillRect(-16, -13, 32, 5);
  ctx.restore();
}

function drawSeedPacket(ctx, x, y, s, cropIdx) {
  const c = CROPS[cropIdx].colors;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rr(ctx, -13, -17, 26, 34, 3);
  ctx.fillStyle = '#fff3cf'; ctx.fill();
  ctx.strokeStyle = '#b08d4f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = c.fruit; ctx.fillRect(-13, -17, 26, 9);
  drawCrop(ctx, cropIdx, 3, 0, 13, 0.42, 0, false);
  ctx.restore();
}

function drawBasket(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, -4, 15, Math.PI, 0); ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-17, -4); ctx.lineTo(17, -4); ctx.lineTo(12, 13); ctx.lineTo(-12, 13); ctx.closePath();
  ctx.fillStyle = '#c49a5c'; ctx.fill();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,68,0.7)'; ctx.lineWidth = 1.4;
  for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(dx, -3); ctx.lineTo(dx * 0.7, 12); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(-6, -7, 5, 0, 6.29); ctx.fillStyle = '#ffd94d'; ctx.fill();
  ctx.beginPath(); ctx.arc(6, -7, 5, 0, 6.29); ctx.fillStyle = '#e4572e'; ctx.fill();
  ctx.restore();
}

function drawTrowel(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); ctx.scale(s, s);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-3, -16, 6, 12);
  ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(7, -4); ctx.lineTo(0, 16); ctx.closePath();
  ctx.fillStyle = '#b9c4cc'; ctx.fill();
  ctx.strokeStyle = '#7d8a93'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function drawGardener(ctx, x, y, toolId, cropIdx, time, pouring) {
  // A small gardener standing at (x, y) feet, holding the current tool.
  ctx.save(); ctx.translate(x, y);
  const bob = Math.sin(time * 2.2) * 1.2;
  ctx.translate(0, bob);
  // shadow
  ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(43,33,24,0.25)'; ctx.fill();
  // legs + boots
  ctx.fillStyle = '#5a6e8c'; ctx.fillRect(-10, -26, 8, 24); ctx.fillRect(3, -26, 8, 24);
  ctx.fillStyle = '#4a3220'; ctx.fillRect(-12, -4, 11, 5); ctx.fillRect(2, -4, 11, 5);
  // overalls body
  rr(ctx, -13, -52, 26, 28, 6); ctx.fillStyle = '#6a9a5b'; ctx.fill();
  ctx.fillStyle = '#f4c95d'; ctx.fillRect(-13, -52, 26, 8);
  // head + hat
  ctx.beginPath(); ctx.arc(0, -62, 11, 0, 6.29); ctx.fillStyle = '#f2c49b'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -70, 17, 5, 0, 0, 6.29); ctx.fillStyle = '#e8b64c'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -72, 9, Math.PI, 0); ctx.fillStyle = '#f4c95d'; ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(-4, -62, 1.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -62, 1.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -59, 4, 0.3, 2.8); ctx.stroke();
  // arm reaching right, hand holds the tool
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(11, -46); ctx.lineTo(26, -36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, -46); ctx.lineTo(-19, -32); ctx.stroke();
  const hx = 30, hy = -34;
  if (toolId === 'water') {
    drawWateringCan(ctx, hx, hy, 0.95, pouring ? -0.5 : -0.12);
    if (pouring) {
      ctx.fillStyle = 'rgba(110,190,240,0.85)';
      for (let i = 0; i < 7; i++) {
        const px = hx + 34 + i * 5 + Math.sin(time * 9 + i) * 2;
        const py = hy - 6 + i * 6 + ((time * 60 + i * 13) % 14);
        ctx.beginPath(); ctx.arc(px, py, 2.2, 0, 6.29); ctx.fill();
      }
    }
  } else if (toolId === 'seed') drawSeedPacket(ctx, hx, hy, 0.9, cropIdx);
  else if (toolId === 'harvest') drawBasket(ctx, hx, hy + 4, 0.95);
  else drawTrowel(ctx, hx, hy, 0.95);
  ctx.restore();
}

// ---- scene pieces appended below ----

function drawSky(ctx, state) {
  const s = SEASONS[state.seasonIdx];
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, s.sky[0]); g.addColorStop(0.55, s.sky[1]); g.addColorStop(1, s.grass);
  ctx.fillStyle = g; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun (dimmer + lower in Autumn)
  const sunX = 1150, sunY = state.seasonIdx === 2 ? 130 : 74;
  ctx.save();
  ctx.globalAlpha = state.weather === 'rainy' ? 0.35 : 0.9;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
  sg.addColorStop(0, 'rgba(255,240,170,0.95)'); sg.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 90, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 6.29); ctx.fillStyle = '#ffe98a'; ctx.fill();
  ctx.restore();
  // Clouds drifting with time
  ctx.fillStyle = state.weather === 'rainy' ? 'rgba(120,135,155,0.85)' : 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 300 + state.time * (6 + i * 2)) % 1450) - 90;
    const cy = 40 + (i % 3) * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 17, 0, 0, 6.29);
    ctx.ellipse(cx + 34, cy + 5, 38, 13, 0, 0, 6.29);
    ctx.ellipse(cx - 36, cy + 6, 34, 12, 0, 0, 6.29);
    ctx.fill();
  }
  // Hills + ground
  ctx.fillStyle = s.hill;
  ctx.beginPath(); ctx.ellipse(240, 640, 560, 150, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1050, 660, 620, 170, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = s.grass; ctx.fillRect(0, 560, FIELD.width, 160);
  // Fence along the back of the beds
  ctx.fillStyle = '#a4713f';
  for (let x = 236; x < 1044; x += 42) ctx.fillRect(x, 88, 7, 26);
  ctx.fillRect(236, 96, 808, 5);
  // Trees at the sides
  for (const tx of [120, 1160]) {
    ctx.fillStyle = '#7d5527'; ctx.fillRect(tx - 7, 470, 14, 100);
    const leafCol = state.seasonIdx === 2 ? '#d98a3d' : '#4c9a45';
    ctx.fillStyle = leafCol;
    ctx.beginPath(); ctx.arc(tx, 440, 46, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(tx - 34, 462, 32, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 34, 462, 32, 0, 6.29); ctx.fill();
    ctx.fillStyle = state.seasonIdx === 2 ? '#f2b134' : '#e4572e';
    for (const [dx, dy] of [[-20, -10], [14, -22], [26, 8], [-8, 14]]) {
      ctx.beginPath(); ctx.arc(tx + dx, 448 + dy, 4.5, 0, 6.29); ctx.fill();
    }
  }
  // Decorative flowers + tufts on the grass strip
  for (const d of state.decor) {
    if (d.kind === 0) {
      ctx.strokeStyle = '#3e8a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3 * d.s, d.y - 8 * d.s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 3 * d.s, d.y - 9 * d.s); ctx.stroke();
    } else {
      const cols = ['#ff8fab', '#ffd94d', '#cdb4f0', '#ffffff'];
      ctx.fillStyle = cols[d.kind - 1] || '#ffffff';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28;
        ctx.beginPath(); ctx.arc(d.x + Math.cos(a) * 3.4 * d.s, d.y - 6 * d.s + Math.sin(a) * 3 * d.s, 2.4 * d.s, 0, 6.29); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(d.x, d.y - 6 * d.s, 1.8 * d.s, 0, 6.29); ctx.fillStyle = '#f2b134'; ctx.fill();
    }
  }
  if (state.weather === 'rainy') {
    ctx.fillStyle = 'rgba(110,170,220,0.35)';
    for (const [px, py] of [[360, 586], [700, 600], [980, 584], [120, 596]]) {
      ctx.beginPath(); ctx.ellipse(px, py, 46, 8, 0, 0, 6.29); ctx.fill();
    }
  }
}

function drawBed(ctx, state, i) {
  const r = bedRect(i);
  const b = state.beds[i];
  const wet = b.watered || state.weather === 'rainy';
  ctx.save();
  ctx.shadowColor = 'rgba(43,33,24,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = PALETTE.wood; ctx.fill();
  ctx.restore();
  rr(ctx, r.x + 7, r.y + 7, r.w - 14, r.h - 14, 9);
  ctx.fillStyle = wet ? PALETTE.soilDark : PALETTE.soil; ctx.fill();
  // Furrows
  ctx.strokeStyle = wet ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  for (let k = 1; k <= 3; k++) {
    const fy = r.y + 16 + k * ((r.h - 32) / 4);
    ctx.beginPath(); ctx.moveTo(r.x + 14, fy); ctx.lineTo(r.x + r.w - 14, fy); ctx.stroke();
  }
  // Wood planks
  ctx.strokeStyle = PALETTE.woodDark; ctx.lineWidth = 2;
  rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r.x, r.y + r.h - 10); ctx.lineTo(r.x + r.w, r.y + r.h - 10); ctx.stroke();

  // Soil mounds + speckles (deterministic per bed, no rng state touched).
  ctx.fillStyle = wet ? 'rgba(255,255,255,0.07)' : 'rgba(255,235,200,0.10)';
  for (const fx of [0.26, 0.5, 0.74]) {
    ctx.beginPath(); ctx.ellipse(r.x + r.w * fx, r.y + r.h - 20, 26, 7, 0, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let k = 0; k < 14; k++) {
    const sx = r.x + 14 + ((Math.sin(i * 37.7 + k * 91.3) * 0.5 + 0.5) * (r.w - 28));
    const sy = r.y + 34 + ((Math.cos(i * 53.1 + k * 47.9) * 0.5 + 0.5) * (r.h - 52));
    ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, 6.29); ctx.fill();
  }
  if (!b.crop) {
    text(ctx, 'empty bed', r.x + r.w / 2, r.y + r.h / 2, 13, 'rgba(255,247,224,0.55)', 'center', 600);
  } else {
    const stage = stageOf(b);
    const groundY = r.y + r.h - 20;
    // Three plants per bed for fullness (centre is the hero plant).
    drawCrop(ctx, b.cropIdx, stage, r.x + r.w * 0.26, groundY + 3, 0.88, state.time + i, b.wilt > 0);
    drawCrop(ctx, b.cropIdx, stage, r.x + r.w * 0.74, groundY + 3, 0.88, state.time + i + 2, b.wilt > 0);
    if (stage === 3) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(state.time * 3 + i) * 0.18;
      const g = ctx.createRadialGradient(r.x + r.w / 2, groundY - 40, 4, r.x + r.w / 2, groundY - 40, 52);
      g.addColorStop(0, 'rgba(255,240,170,0.9)'); g.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x + r.w / 2, groundY - 40, 52, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    drawCrop(ctx, b.cropIdx, stage, r.x + r.w / 2, groundY, 1.32, state.time + i, b.wilt > 0);
    // Name + stage tag
    const tag = stage === 3 ? 'READY!' : stage === 4 ? 'wilted — trowel it' : `${CROPS[b.cropIdx].name} · ${STAGE_NAMES[stage]}`;
    ctx.font = `700 11px ${FONT}`;
    const tw = ctx.measureText(tag).width + 14;
    rr(ctx, r.x + r.w / 2 - tw / 2, r.y + 8, tw, 18, 9);
    ctx.fillStyle = stage === 3 ? '#f2b134' : 'rgba(43,33,24,0.72)'; ctx.fill();
    text(ctx, tag, r.x + r.w / 2, r.y + 17.5, 11, stage === 3 ? '#2b2118' : '#fff7e0', 'center', 700);
    // Growth pips
    if (stage < 3) {
      const c = CROPS[b.cropIdx];
      const frac = Math.min(1, b.progress / c.grow);
      rr(ctx, r.x + 16, r.y + r.h - 14, r.w - 32, 5, 2.5);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
      rr(ctx, r.x + 16, r.y + r.h - 14, (r.w - 32) * frac, 5, 2.5);
      ctx.fillStyle = '#8fe388'; ctx.fill();
    }
    // Thirsty droplet
    if (!b.watered && state.weather !== 'rainy' && stage !== 4) {
      const dx = r.x + r.w - 20, dy = r.y + 22 + Math.sin(state.time * 2.4 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 8);
      ctx.quadraticCurveTo(dx + 6, dy + 2, dx, dy + 7);
      ctx.quadraticCurveTo(dx - 6, dy + 2, dx, dy - 8);
      ctx.fillStyle = '#6ec2f0'; ctx.fill();
      ctx.strokeStyle = '#2f7fb8'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (b.watered) text(ctx, 'watered ✓', r.x + 14, r.y + 36, 9.5, '#bfe8ff', 'left', 700);
  }
  if (state.hoverBed === i) {
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawCalendar(ctx, state) {
  const r = LAYOUT.calendar;
  panel(ctx, r, null);
  const s = SEASONS[state.seasonIdx];
  // Weather icon
  const ix = r.x + 34, iy = r.y + 34;
  if (state.weather === 'sunny') {
    ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28 + state.time * 0.15;
      ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * 13, iy + Math.sin(a) * 13); ctx.lineTo(ix + Math.cos(a) * 19, iy + Math.sin(a) * 19); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(ix, iy, 10, 0, 6.29); ctx.fillStyle = '#ffd94d'; ctx.fill();
  } else if (state.weather === 'rainy') {
    ctx.beginPath(); ctx.ellipse(ix, iy - 3, 15, 9, 0, 0, 6.29); ctx.fillStyle = '#8fa3b8'; ctx.fill();
    ctx.strokeStyle = '#4f9db8'; ctx.lineWidth = 2.2;
    for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(ix + dx, iy + 7); ctx.lineTo(ix + dx - 3, iy + 15); ctx.stroke(); }
  } else {
    ctx.strokeStyle = '#6a9a5b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const dy of [-6, 1, 8]) {
      ctx.beginPath(); ctx.moveTo(ix - 15, iy + dy);
      ctx.quadraticCurveTo(ix + 4, iy + dy - 5, ix + 15, iy + dy); ctx.stroke();
    }
  }
  text(ctx, `${s.name} · Day ${state.dayInSeason} of ${DAYS_PER_SEASON}`, r.x + r.w / 2 + 16, r.y + 24, 19, PALETTE.ink, 'center', 800);
  text(ctx, WEATHER_LABEL[state.weather], r.x + r.w / 2 + 16, r.y + 44, 12.5, '#6b5636', 'center', 600);
  // Day dots for this season + season dots
  for (let d = 0; d < DAYS_PER_SEASON; d++) {
    const dx = r.x + r.w / 2 - 60 + d * 20;
    ctx.beginPath(); ctx.arc(dx, r.y + 62, 6, 0, 6.29);
    ctx.fillStyle = d < state.dayInSeason ? '#57ad4c' : '#d9c9a8'; ctx.fill();
    if (d === state.dayInSeason - 1) { ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.6; ctx.stroke(); }
  }
  SEASONS.forEach((sn, i) => {
    const dx = r.x + r.w - 70 + i * 22;
    ctx.beginPath(); ctx.arc(dx, r.y + 62, 6, 0, 6.29);
    ctx.fillStyle = i <= state.seasonIdx ? ['#8fe388', '#ffd94d', '#f4845f'][i] : '#d9c9a8'; ctx.fill();
    text(ctx, sn.name[0], dx, r.y + 63, 8, '#2b2118', 'center', 800);
  });
}

function drawCoins(ctx, state) {
  const r = LAYOUT.coins;
  panel(ctx, r, null);
  coinIcon(ctx, r.x + 30, r.y + 26, 14);
  text(ctx, `${state.coins}`, r.x + 54, r.y + 26, 24, PALETTE.ink, 'left', 800);
  text(ctx, 'coins', r.x + 54 + ctx.measureText(`${state.coins}`).width + 28, r.y + 28, 13, '#6b5636', 'left', 600);
  text(ctx, `Goal: ${GOAL_COINS} by end of Autumn`, r.x + 14, r.y + 52, 11.5, '#6b5636', 'left', 600);
  rr(ctx, r.x + 14, r.y + 60, r.w - 28, 8, 4);
  ctx.fillStyle = '#e5d9bd'; ctx.fill();
  rr(ctx, r.x + 14, r.y + 60, (r.w - 28) * Math.min(1, state.coins / GOAL_COINS), 8, 4);
  ctx.fillStyle = '#f2b134'; ctx.fill();
}

function drawInventory(ctx, state) {
  const r = LAYOUT.inventory;
  panel(ctx, r, 'Seed Packets & Basket');
  CROPS.forEach((c, i) => {
    const row = seedRowRect(i);
    const sel = state.selectedCrop === i && state.tool === 0;
    rr(ctx, row.x, row.y, row.w, row.h, 9);
    ctx.fillStyle = sel ? '#ffe9a8' : 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.strokeStyle = sel ? '#c98a12' : '#d9c9a8'; ctx.lineWidth = sel ? 2.4 : 1.2; ctx.stroke();
    drawSeedPacket(ctx, row.x + 22, row.y + 23, 0.78, i);
    text(ctx, c.name, row.x + 42, row.y + 15, 12.5, PALETTE.ink, 'left', 700);
    const thrive = c.season === state.seasonIdx ? ' ★now' : ` · ${SEASONS[c.season].name}`;
    text(ctx, `×${state.seeds[i]} · ${c.grow}d${thrive}`, row.x + 42, row.y + 32, 10.5, '#6b5636', 'left', 600);
    const buy = buyBtnRect(i);
    rr(ctx, buy.x, buy.y, buy.w, buy.h, 8);
    ctx.fillStyle = state.coins >= c.seedPrice ? '#57ad4c' : '#b9b0a0'; ctx.fill();
    text(ctx, `Buy ${c.seedPrice}¢`, buy.x + buy.w / 2, buy.y + buy.h / 2, 11.5, '#ffffff', 'center', 800);
  });
  text(ctx, 'Harvest Basket (click = sell 1)', r.x + r.w / 2, r.y + 276, 11.5, PALETTE.ink, 'center', 800);
  CROPS.forEach((c, i) => {
    const row = harvestRowRect(i);
    rr(ctx, row.x, row.y, row.w, row.h, 8);
    ctx.fillStyle = state.harvested[i] > 0 ? 'rgba(255,233,168,0.8)' : 'rgba(255,255,255,0.45)'; ctx.fill();
    ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 1.2; ctx.stroke();
    drawCrop(ctx, i, 3, row.x + 20, row.y + 28, 0.5, 0, false);
    text(ctx, c.name, row.x + 40, row.y + 11, 12, PALETTE.ink, 'left', 700);
    text(ctx, `×${state.harvested[i]} in basket · sell ${c.value}¢`, row.x + 40, row.y + 24, 10.5, '#6b5636', 'left', 600);
  });
}

function drawOrder(ctx, state) {
  const r = LAYOUT.orderCard;
  panel(ctx, r, 'Villager Order');
  const o = state.order;
  if (!o) return;
  // Villager face
  const fx = r.x + 38, fy = r.y + 62;
  ctx.beginPath(); ctx.arc(fx, fy, 17, 0, 6.29); ctx.fillStyle = '#f2c49b'; ctx.fill();
  ctx.beginPath(); ctx.arc(fx, fy - 8, 17, Math.PI, 0); ctx.fillStyle = ['#8a5a35', '#563d7d', '#b83a1c', '#6a9a5b', '#2f6d82', '#c98a12'][o.cropIdx % 6]; ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(fx - 6, fy + 1, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(fx + 6, fy + 1, 1.7, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(fx, fy + 4, 6, 0.3, 2.8); ctx.stroke();
  wrap(ctx, `${o.villager} wants ${o.qty} ${CROPS[o.cropIdx].plural}`, r.x + 66, r.y + 52, 140, 14.5, PALETTE.ink, 18, 'left');
  coinIcon(ctx, r.x + 78, r.y + 92, 9);
  text(ctx, `pays ${o.reward} coins`, r.x + 92, r.y + 92, 13, '#6b5636', 'left', 700);
  const have = state.harvested[o.cropIdx];
  drawCrop(ctx, o.cropIdx, 3, r.x + 40, r.y + 126, 0.72, state.time, false);
  text(ctx, `in basket: ${have} / ${o.qty}`, r.x + 66, r.y + 116, 13, have >= o.qty ? '#35702f' : PALETTE.ink, 'left', 700);
  const btn = LAYOUT.deliverBtn;
  const ready = have >= o.qty;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fillStyle = ready ? '#f2b134' : '#cfc4ae'; ctx.fill();
  ctx.strokeStyle = ready ? '#c98a12' : '#a99c80'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, ready ? 'Deliver order ✓' : 'Deliver (need more)', btn.x + btn.w / 2, btn.y + btn.h / 2, 14, '#2b2118', 'center', 800);
}

function drawJournalCard(ctx, state) {
  const r = LAYOUT.journalCard;
  panel(ctx, r, 'Garden Journal');
  const st = state.stats;
  let y = r.y + 48;
  const lines = [
    `Planted: ${st.planted}   Watered: ${st.watered}`,
    `Harvested: ${st.harvestedCount}   Sold: ${st.sold}`,
    `Orders filled: ${st.ordersDone}`,
    `Coins earned: ${st.coinsEarned}`,
  ];
  for (const ln of lines) { text(ctx, ln, r.x + 16, y, 12.5, PALETTE.ink, 'left', 600); y += 20; }
  y += 6;
  const j = state.journal;
  if (j) {
    text(ctx, `Last night (day ${j.dayEnded}):`, r.x + 16, y, 12.5, PALETTE.ink, 'left', 800); y += 19;
    const bits = [];
    if (j.rained) bits.push('Rain watered everything.');
    if (j.grew) bits.push(`${j.grew} bed(s) grew.`);
    if (j.ripened) bits.push(`${j.ripened} turned ripe!`);
    if (j.thirsty) bits.push(`${j.thirsty} went thirsty.`);
    if (j.died) bits.push(`${j.died} wilted away.`);
    if (j.seasonChanged) bits.push(`${j.newSeason} has begun!`);
    y = wrap(ctx, bits.join(' ') || 'A quiet night.', r.x + 16, y, r.w - 32, 12, '#6b5636', 16, 'left') + 20;
  } else {
    y = wrap(ctx, 'Tip: water every planted bed each day. Rain does it for you. Crops grow faster in their favourite season.', r.x + 16, y, r.w - 32, 12, '#6b5636', 16, 'left') + 20;
  }
  text(ctx, 'Keys: 1–4 tools · Space sleep · M mute', r.x + r.w / 2, r.y + r.h - 16, 10.5, '#6b5636', 'center', 600);
}

function drawToolbar(ctx, state) {
  TOOLS.forEach((t, i) => {
    const r = toolRect(i);
    const sel = state.tool === i;
    const y = r.y - (sel ? 8 : 0);
    ctx.save();
    ctx.shadowColor = 'rgba(43,33,24,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    rr(ctx, r.x, y, r.w, r.h, 14);
    ctx.fillStyle = sel ? '#ffe9a8' : PALETTE.panel; ctx.fill();
    ctx.restore();
    rr(ctx, r.x, y, r.w, r.h, 14);
    ctx.strokeStyle = sel ? '#c98a12' : PALETTE.panelEdge; ctx.lineWidth = sel ? 3 : 2; ctx.stroke();
    const cx = r.x + r.w / 2, cy = y + 36;
    if (t.id === 'seed') drawSeedPacket(ctx, cx, cy, 1.05, state.selectedCrop);
    else if (t.id === 'water') drawWateringCan(ctx, cx, cy, 1.15, -0.1);
    else if (t.id === 'harvest') drawBasket(ctx, cx, cy, 1.15);
    else drawTrowel(ctx, cx, cy, 1.1);
    text(ctx, t.name, cx, y + 68, 13.5, PALETTE.ink, 'center', 800);
    text(ctx, `key ${t.key}`, cx, y + 82, 10.5, '#6b5636', 'center', 600);
  });
  // Sleep button
  const sb = LAYOUT.sleepBtn;
  ctx.save();
  ctx.shadowColor = 'rgba(43,33,24,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr(ctx, sb.x, sb.y, sb.w, sb.h, 14);
  ctx.fillStyle = '#3a4a7d'; ctx.fill();
  ctx.restore();
  rr(ctx, sb.x, sb.y, sb.w, sb.h, 14);
  ctx.strokeStyle = '#26325c'; ctx.lineWidth = 2; ctx.stroke();
  // moon
  ctx.beginPath(); ctx.arc(sb.x + 42, sb.y + 36, 15, 0, 6.29); ctx.fillStyle = '#ffe98a'; ctx.fill();
  ctx.beginPath(); ctx.arc(sb.x + 50, sb.y + 31, 12, 0, 6.29); ctx.fillStyle = '#3a4a7d'; ctx.fill();
  text(ctx, 'Sleep', sb.x + 70, sb.y + 30, 20, '#ffffff', 'left', 800);
  text(ctx, 'end the day (Space)', sb.x + 70, sb.y + 54, 12, '#cdd8ff', 'left', 600);
  const ripe = state.beds.filter((b) => stageOf(b) === 3).length;
  const thirsty = state.beds.filter((b) => b.crop && !b.dead && !b.watered && state.weather !== 'rainy').length;
  text(ctx, ripe ? `${ripe} ripe — harvest first?` : thirsty ? `${thirsty} bed(s) still thirsty` : 'all tended ✓', sb.x + sb.w / 2, sb.y + 78, 11.5, ripe || thirsty ? '#ffd94d' : '#bfe8c8', 'center', 700);
  // Hint panel
  const h = LAYOUT.hint;
  panel(ctx, h, null);
  wrap(ctx, state.message, h.x + 14, h.y + 22, h.w - 28, 13, PALETTE.ink, 17, 'left');
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    if (!p.active) continue;
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save(); ctx.globalAlpha = a;
    if (p.kind === 'drop') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fillStyle = '#6ec2f0'; ctx.fill();
    } else if (p.kind === 'rain') {
      ctx.strokeStyle = 'rgba(110,180,235,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4, p.y + 17); ctx.stroke();
    } else if (p.kind === 'petal') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 6.29);
      ctx.fillStyle = '#ffb7c9'; ctx.fill();
    } else if (p.kind === 'leaf') {
      leaf(ctx, p.x, p.y, p.size * 2.4, p.rot, '#d98a3d');
    } else if (p.kind === 'sparkle') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.8); ctx.lineTo(p.size * 0.5, 0); ctx.lineTo(0, p.size * 1.8); ctx.lineTo(-p.size * 0.5, 0);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === 'coin') {
      coinIcon(ctx, p.x, p.y, p.size);
    } else if (p.kind === 'soil') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fillStyle = '#6e4525'; ctx.fill();
    }
    ctx.restore();
  }
  for (const f of state.floats) {
    ctx.save(); ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = `800 16px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(43,33,24,0.8)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(29,43,26,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const r = { x: 290, y: 92, w: 700, h: 520 };
  panel(ctx, r, null);
  text(ctx, 'PETAL & PAIL', 640, 150, 52, '#35702f', 'center', 900);
  text(ctx, 'a cozy garden of three seasons', 640, 188, 17, '#6b5636', 'center', 600);
  // Crop parade
  CROPS.forEach((c, i) => {
    const x = 400 + i * 160;
    drawCrop(ctx, i, 3, x, 268, 1.15, state.time, false);
    text(ctx, c.name, x, 286, 13, PALETTE.ink, 'center', 700);
    text(ctx, `${c.grow} days · ${c.value}¢`, x, 303, 11, '#6b5636', 'center', 600);
  });
  const how = [
    '1  Pick a seed packet (left), click an empty bed to plant.',
    '2  Water every bed daily — dry crops wilt. Rain waters for you.',
    '3  Sleep to grow. Harvest ripe crops (glowing READY beds).',
    '4  Fill villager orders, buy seeds, reach 350 coins by Autumn\'s end.',
  ];
  how.forEach((ln, i) => text(ctx, ln, 640, 348 + i * 27, 15, PALETTE.ink, 'center', 600));
  text(ctx, 'Tools: keys 1–4 or click · Space sleeps · M mutes', 640, 472, 13, '#6b5636', 'center', 600);
  const pulse = 1 + Math.sin(state.time * 3) * 0.03;
  ctx.save(); ctx.translate(640, 526); ctx.scale(pulse, pulse);
  rr(ctx, -170, -26, 340, 52, 14);
  ctx.fillStyle = '#57ad4c'; ctx.fill();
  ctx.strokeStyle = '#35702f'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'Click or press Enter to garden', 0, 1, 17, '#ffffff', 'center', 800);
  ctx.restore();
  if (best > 0) text(ctx, `Best season so far: ${best} coins`, 640, 578, 13, '#6b5636', 'center', 600);
}

function drawJournal(ctx, state) {
  ctx.fillStyle = 'rgba(29,43,26,0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const r = { x: 390, y: 170, w: 500, h: 360 };
  panel(ctx, r, null);
  const j = state.journal;
  text(ctx, 'Garden Journal', 640, 212, 28, '#35702f', 'center', 900);
  if (j) {
    text(ctx, `Night of day ${j.dayEnded} · ${j.seasonEnded}`, 640, 244, 15, '#6b5636', 'center', 600);
    const lines = [];
    if (j.rained) lines.push('Rain watered every bed.');
    if (j.grew) lines.push(`${j.grew} bed(s) grew taller.`);
    if (j.ripened) lines.push(`${j.ripened} crop(s) are ripe and ready!`);
    if (j.thirsty) lines.push(`${j.thirsty} bed(s) went thirsty — water them today.`);
    if (j.died) lines.push(`${j.died} crop(s) wilted away. Trowel clears the bed.`);
    if (j.seasonChanged) lines.push(`${j.newSeason} has begun — new crops thrive now.`);
    lines.push(`Tomorrow's weather: ${j.weather}. Coins: ${j.coins} / ${GOAL_COINS}.`);
    lines.forEach((ln, i) => text(ctx, ln, 640, 292 + i * 30, 16, PALETTE.ink, 'center', 600));
  }
  rr(ctx, 500, 452, 280, 48, 12);
  ctx.fillStyle = '#57ad4c'; ctx.fill();
  text(ctx, 'Start the day (Space)', 640, 477, 16, '#ffffff', 'center', 800);
}

function drawEnd(ctx, state, best) {
  ctx.fillStyle = 'rgba(29,43,26,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const r = { x: 340, y: 110, w: 600, h: 500 };
  panel(ctx, r, null);
  text(ctx, state.won ? 'A Bountiful Season!' : 'The Season Rests', 640, 162, 36, state.won ? '#35702f' : '#6b5636', 'center', 900);
  wrap(ctx, state.won
    ? 'You reached the coin goal — the village feasts, and the garden glows.'
    : `Autumn ended at ${state.coins} of ${GOAL_COINS} coins. The soil remembers your kindness; next Spring will be richer.`,
    640, 202, 520, 15.5, PALETTE.ink, 21, 'center');
  CROPS.forEach((c, i) => drawCrop(ctx, i, 3, 460 + i * 120, 300, 1.1, state.time, false));
  const st = state.stats;
  const rows = [
    ['Coins in purse', `${state.coins}`],
    ['Coins earned all season', `${st.coinsEarned}`],
    ['Seeds planted', `${st.planted}`],
    ['Crops harvested', `${st.harvestedCount}`],
    ['Villager orders filled', `${st.ordersDone}`],
    ['Crops sold singly', `${st.sold}`],
    ['Crops lost to wilt', `${st.wilted}`],
    ['Best season', `${Math.max(best, state.coins)} coins`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 340 + i * 27;
    text(ctx, k, 420, y, 15, '#6b5636', 'left', 600);
    text(ctx, v, 860, y, 15, PALETTE.ink, 'right', 800);
  });
  rr(ctx, 490, 548, 300, 46, 12);
  ctx.fillStyle = '#57ad4c'; ctx.fill();
  text(ctx, 'Garden again (Enter)', 640, 572, 16, '#ffffff', 'center', 800);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, screen, best) {
    drawSky(ctx, state);
    for (let i = 0; i < 12; i++) drawBed(ctx, state, i);
    // Gardener stands by the hovered bed (or follows the mouse), tool in hand.
    const toolId = TOOLS[state.tool].id;
    let gx, gy;
    if (state.hoverBed >= 0) {
      const r = bedRect(state.hoverBed);
      gx = Math.max(262, r.x - 6);
      gy = r.y + r.h + 4;
    } else {
      gx = Math.min(1030, Math.max(262, state.mouse.x - 34));
      gy = Math.min(600, Math.max(180, state.mouse.y + 30));
    }
    const pouring = toolId === 'water' && state.hoverBed >= 0 && state.beds[state.hoverBed].crop;
    drawGardener(ctx, gx, gy, toolId, state.selectedCrop, state.time, pouring);
    // Cursor tool ghost at the mouse itself, so the can reads "in hand".
    if (screen === SCREEN_PLAY) {
      if (toolId === 'water') drawWateringCan(ctx, state.mouse.x + 18, state.mouse.y + 14, 0.8, pouring ? -0.5 : -0.12);
      else if (toolId === 'seed') drawSeedPacket(ctx, state.mouse.x + 14, state.mouse.y + 14, 0.7, state.selectedCrop);
      else if (toolId === 'harvest') drawBasket(ctx, state.mouse.x + 14, state.mouse.y + 16, 0.75);
      else drawTrowel(ctx, state.mouse.x + 12, state.mouse.y + 12, 0.75);
    }
    // Season light tint
    ctx.fillStyle = SEASONS[state.seasonIdx].tint;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // HUD
    text(ctx, 'PETAL & PAIL', 122, 34, 21, '#2b2118', 'center', 900);
    text(ctx, 'plant · water · harvest', 122, 56, 11.5, '#4a3a26', 'center', 600);
    drawCalendar(ctx, state);
    drawCoins(ctx, state);
    drawInventory(ctx, state);
    drawOrder(ctx, state);
    drawJournalCard(ctx, state);
    drawToolbar(ctx, state);
    drawParticles(ctx, state);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_JOURNAL) drawJournal(ctx, state);
    else if (screen === SCREEN_END) drawEnd(ctx, state, best);
    else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(29,43,26,0.5)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(ctx, { x: 490, y: 300, w: 300, h: 120 }, null);
      text(ctx, 'Paused', 640, 348, 26, PALETTE.ink, 'center', 900);
      text(ctx, 'Press Esc or Enter to continue', 640, 384, 13, '#6b5636', 'center', 600);
    }
  }
  return { draw };
}
