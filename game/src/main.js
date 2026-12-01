// PETAL & PAIL boot module: owns the screen state machine and the frame
// loop, and wires the garden together — config for tuning, world for the
// rules, render for painting, input for mouse and keys, audio for the
// garden sounds, shots for the screenshot scenes.
//
// Screens: title -> play, with journal after each sleep, paused on Esc,
// and end when Autumn finishes. The world advances on a fixed step so
// particles and petals move the same on every machine; the rules
// themselves only change when the player acts or sleeps.
//
// Two query parameters matter: ?seed=<n> picks the garden's random seed
// (weather, orders, petals), and ?shot=start|play|harvest|end stages a
// screenshot scene, paints it once, and freezes it so the render is
// byte-identical on every run.

import { BEST_KEY, FIELD, LAYOUT, STEP, bedRect, buyBtnRect } from './config.js';
import {
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_SLEEP,
  createInput,
} from './input.js';
import {
  SCREEN_END,
  SCREEN_JOURNAL,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  EV_BUY,
  EV_CLEAR,
  EV_CLICK,
  EV_DENY,
  EV_END,
  EV_HARVEST,
  EV_ORDER,
  EV_PLANT,
  EV_SEASON,
  EV_SELL,
  EV_SLEEP,
  EV_WATER,
  createWorld,
  stageOf,
} from './world.js';
import { createAudio } from './audio.js';

// ---- page pieces -------------------------------------------------------

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const statusEl = document.getElementById('status');

// ---- query parameters --------------------------------------------------

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed');
const seedNumber = seedText === null ? NaN : Number(seedText);
const SEED = Number.isFinite(seedNumber) ? seedNumber | 0 : 1;
const SHOT = params.get('shot');

// ---- the garden ----------------------------------------------------------

const world = createWorld(SEED);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let best = loadBest();
let announced = '';

function loadBest() {
  try {
    const saved = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  best = Math.max(best, world.state.coins);
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // A garden that cannot remember its best season still plays fine.
  }
}

// ---- sounds for world events --------------------------------------------

// Each world event names the garden sound it should make. Selling reuses
// the coin ding; the end of Autumn gets its own little fanfare.
const SOUND_FOR_EVENT = {
  [EV_PLANT]: () => audio.plant(),
  [EV_WATER]: () => audio.water(),
  [EV_HARVEST]: () => audio.harvest(),
  [EV_CLEAR]: () => audio.clear(),
  [EV_BUY]: () => audio.buy(),
  [EV_SELL]: () => audio.coin(),
  [EV_ORDER]: () => audio.order(),
  [EV_SLEEP]: () => audio.sleep(),
  [EV_CLICK]: () => audio.click(),
  [EV_DENY]: () => audio.deny(),
  [EV_SEASON]: () => audio.season(),
};

/**
 * Play the sounds an action earned and follow its screen changes: a
 * sleep opens the journal, and the end of Autumn opens the end screen.
 */
function followEvents(events) {
  for (const event of events) {
    if (event === EV_END) {
      audio.end(world.state.won);
      saveBest();
      screen = SCREEN_END;
      continue;
    }
    const sound = SOUND_FOR_EVENT[event];
    if (sound) sound();
    if (event === EV_SLEEP && screen !== SCREEN_END) screen = SCREEN_JOURNAL;
  }
}

// ---- screen transitions ---------------------------------------------------

/** Leave the title (or the end screen) and start a fresh season. */
function startSeason() {
  audio.unlock();
  world.reset();
  screen = SCREEN_PLAY;
  audio.click();
}

/** One frame's worth of mouse and keyboard, routed by the screen. */
function handleInput() {
  const actions = input.takeActions();
  const toolKey = input.takeToolKey();
  const clicks = input.takeClicks();
  const pointer = input.pointer();
  if (pointer) world.setMouse(pointer.x, pointer.y);
  if (actions !== 0 || clicks.length > 0) audio.unlock();
  if (actions & ACTION_MUTE) audio.toggleMute();

  if (screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM) startSeason();
    return;
  }

  if (screen === SCREEN_JOURNAL) {
    if (actions & (ACTION_CONFIRM | ACTION_SLEEP)) screen = SCREEN_PLAY;
    return;
  }

  if (screen === SCREEN_PAUSED) {
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
    return;
  }

  if (screen === SCREEN_END) {
    if (actions & ACTION_CONFIRM) startSeason();
    return;
  }

  // Play: pause first, then tools, clicks, and the sleep key.
  if (actions & ACTION_PAUSE) {
    screen = SCREEN_PAUSED;
    return;
  }
  if (toolKey >= 0) followEvents(world.selectTool(toolKey));
  for (const click of clicks) {
    followEvents(world.clickAt(click.x, click.y));
    if (screen !== SCREEN_PLAY) return; // the click slept or ended the season
  }
  if (actions & ACTION_SLEEP) followEvents(world.sleepDay());
}

// ---- accessibility announcements -------------------------------------------

/** Keep the polite live region saying what the garden last said. */
function announce() {
  const screenLine =
    screen === SCREEN_TITLE
      ? 'Petal and Pail title screen. Press Enter to garden.'
      : screen === SCREEN_JOURNAL
        ? 'Garden journal. Press Space to start the day.'
        : screen === SCREEN_END
          ? world.state.won
            ? 'The season is complete, and the garden reached its coin goal.'
            : 'The season is complete.'
          : screen === SCREEN_PAUSED
            ? 'Paused. Press Esc or Enter to continue.'
            : world.state.message;
  if (screenLine === announced) return;
  announced = screenLine;
  if (statusEl) statusEl.textContent = screenLine;
}

// ---- what the page exposes ---------------------------------------------------

// A small handle on the live garden: handy for checking the game from
// the console, and what the screenshot scenes are verified through.
window.__game = {
  state: world.state,
  world,
  stageOf,
  bedRect,
  buyBtnRect,
  layout: LAYOUT,
  get screen() {
    return screen;
  },
  get best() {
    return best;
  },
};

// ---- run ---------------------------------------------------------------------

if (SHOT) {
  // Screenshot mode: stage the scene from the real rules, paint it once,
  // and hold it still so two runs render the same bytes.
  const staged = stageShot(SHOT, world);
  screen = staged.screen;
  best = staged.best;
  renderer.draw(world.state, screen, best);
  announce();
  window.__shotReady = true;
} else {
  // A lush pretend garden behind the title screen.
  world.decorateTitle();

  let lastMs = performance.now();
  let carry = 0;

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((nowMs - lastMs) / 1000, 0.25);
    lastMs = nowMs;

    handleInput();

    if (screen !== SCREEN_PAUSED) {
      carry = Math.min(carry + elapsed, STEP * 5);
      while (carry >= STEP) {
        world.step(STEP);
        carry -= STEP;
      }
    }

    renderer.draw(world.state, screen, best);
    announce();
  }

  renderer.draw(world.state, screen, best);
  announce();
  requestAnimationFrame(frame);
}
