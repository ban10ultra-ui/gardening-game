// PETAL & PAIL tuning: crops, seasons, layout. Fixed 1280x720 logical field;
// the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'petal-pail.best-coins';

export const GOAL_COINS = 350;
export const START_COINS = 30;
export const DAYS_PER_SEASON = 7;

export const SEASONS = [
  { name: 'Spring', sky: ['#aee3ff', '#e8f9d8'], hill: '#8fd07a', grass: '#6fbf5e', tint: 'rgba(255,244,180,0.10)' },
  { name: 'Summer', sky: ['#7ec8ff', '#fff3b0'], hill: '#7cc46a', grass: '#57ad4c', tint: 'rgba(255,214,120,0.14)' },
  { name: 'Autumn', sky: ['#f7b267', '#f4845f'], hill: '#c98a4b', grass: '#a97c46', tint: 'rgba(244,132,95,0.16)' },
];

export const WEATHERS = ['sunny', 'rainy', 'windy'];

// grow: watered days to ripe. thrivingSeason grows 1.5x. value: order/sell value each.
export const CROPS = [
  { id: 'sunmelon', name: 'Sunmelon', plural: 'sunmelons', grow: 3, seedPrice: 4, value: 15, season: 0, startSeeds: 4,
    colors: { fruit: '#ffd94d', fruitDark: '#e8a91c', leaf: '#3e9e4f', leafDark: '#2c7a3a', bud: '#ffe98a' } },
  { id: 'moonberry', name: 'Moonberry', plural: 'moonberries', grow: 4, seedPrice: 6, value: 22, season: 1, startSeeds: 3,
    colors: { fruit: '#7b5ea7', fruitDark: '#563d7d', leaf: '#3a7d5c', leafDark: '#2a5c43', bud: '#cdb4f0' } },
  { id: 'emberpepper', name: 'Ember Pepper', plural: 'ember peppers', grow: 3, seedPrice: 5, value: 18, season: 1, startSeeds: 3,
    colors: { fruit: '#e4572e', fruitDark: '#b83a1c', leaf: '#4c9a45', leafDark: '#35702f', bud: '#ffb37a' } },
  { id: 'cloudcabbage', name: 'Cloud Cabbage', plural: 'cloud cabbages', grow: 5, seedPrice: 7, value: 28, season: 2, startSeeds: 2,
    colors: { fruit: '#bfe3d8', fruitDark: '#8fc3b2', leaf: '#7fb069', leafDark: '#5a8a4c', bud: '#e6f4ef' } },
];

export const VILLAGERS = ['Mira', 'Tomas', 'Priya', 'Old Bram', 'Lina', 'Fenna'];

export const TOOLS = [
  { id: 'seed', name: 'Seed Packet', key: '1' },
  { id: 'water', name: 'Watering Can', key: '2' },
  { id: 'harvest', name: 'Harvest Basket', key: '3' },
  { id: 'trowel', name: 'Trowel', key: '4' },
];

export const BED_COLS = 4;
export const BED_ROWS = 3;

// Shared layout: renderer draws from these rects, input hit-tests them.
export const LAYOUT = {
  calendar: { x: 440, y: 10, w: 400, h: 76 },
  coins: { x: 1060, y: 10, w: 204, h: 76 },
  inventory: { x: 14, y: 96, w: 216, h: 452 },
  orderCard: { x: 1050, y: 96, w: 216, h: 196 },
  journalCard: { x: 1050, y: 302, w: 216, h: 246 },
  beds: { x: 246, y: 104, w: 788, h: 444, gapX: 14, gapY: 14 },
  toolbar: { x: 330, y: 612, w: 620, h: 92, gap: 12 },
  sleepBtn: { x: 1050, y: 612, w: 216, h: 92 },
  hint: { x: 14, y: 612, w: 300, h: 92 },
  deliverBtn: { x: 1066, y: 232, w: 184, h: 44 },
};

export function bedRect(i) {
  const b = LAYOUT.beds;
  const w = (b.w - b.gapX * (BED_COLS - 1)) / BED_COLS;
  const h = (b.h - b.gapY * (BED_ROWS - 1)) / BED_ROWS;
  const col = i % BED_COLS;
  const row = Math.floor(i / BED_COLS);
  return { x: b.x + col * (w + b.gapX), y: b.y + row * (h + b.gapY), w, h, col, row };
}

export function toolRect(i) {
  const t = LAYOUT.toolbar;
  const w = (t.w - t.gap * 3) / 4;
  return { x: t.x + i * (w + t.gap), y: t.y, w, h: t.h };
}

export function seedRowRect(i) {
  const inv = LAYOUT.inventory;
  return { x: inv.x + 10, y: inv.y + 58 + i * 52, w: inv.w - 20, h: 46 };
}

export function buyBtnRect(i) {
  const r = seedRowRect(i);
  return { x: r.x + r.w - 62, y: r.y + 8, w: 54, h: 30 };
}

export function harvestRowRect(i) {
  const inv = LAYOUT.inventory;
  return { x: inv.x + 10, y: inv.y + 292 + i * 36, w: inv.w - 20, h: 32 };
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const PALETTE = {
  ink: '#2b2118', panel: 'rgba(255,250,235,0.94)', panelEdge: '#8a6a44',
  soil: '#8a5a35', soilDark: '#5e3b20', wood: '#a4713f', woodDark: '#7d5527',
  gold: '#f2b134', goldDark: '#c98a12', cream: '#fff7e0',
};
