// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and the Harvest Festival at the year's end.
//
// ?seed=N fixes the weather rolls. ?shot=start|spring|summer|festival (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUY, EVENT_CLEAR, EVENT_DAY, EVENT_DENIED, EVENT_FESTIVAL, EVENT_HARVEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE_SEED, ACTION_PAUSE, ACTION_SELL, ACTION_SHOP, createInput } from './input.js';
import { createRenderer, BASKET_RECT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';
import { CROP_ORDER } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each day.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spring, day 1. Plant your seeds.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    sound.festival();
    announce(`Harvest Festival. You earned ${world.state.earned} coins and harvested ${world.state.harvested} crops. Best ${best}.`);
  }

  function react(events) {
    if (events & EVENT_PLANT) sound.plant();
    if (events & EVENT_WATER) sound.water();
    if (events & EVENT_HARVEST) sound.harvest();
    if (events & EVENT_BUY) sound.buy();
    if (events & EVENT_SELL) sound.coin();
    if (events & EVENT_DENIED) sound.denied();
    if (events & EVENT_DAY) {
      sound.day();
      announce(`Day ${world.state.dayIndex + 1} of 40. ${world.state.weather}.`);
    }
    if (events & EVENT_FESTIVAL) endGame();
  }

  function actOnNearestBed() {
    const index = world.nearestBed();
    if (index < 0) return;
    react(world.actOnBed(index));
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (world.state.shopOpen) {
        const row = renderer.shopRowAt(click.x, click.y);
        if (row) react(world.buySeed(row));
        continue;
      }
      if (click.x >= BASKET_RECT.x && click.x <= BASKET_RECT.x + BASKET_RECT.w && click.y >= BASKET_RECT.y && click.y <= BASKET_RECT.y + BASKET_RECT.h) {
        react(world.sellBasket());
        continue;
      }
      const bed = world.bedAt(click.x, click.y);
      if (bed >= 0) react(world.actOnBed(bed));
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const pick = input.takeSeedPick();
    if (pick) {
      world.state.selected = pick;
      world.state.shopOpen = false;
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY && !world.state.shopOpen) actOnNearestBed();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SHOP) world.state.shopOpen = !world.state.shopOpen;
      if (actions & ACTION_SELL) react(world.sellBasket());
      if (actions & ACTION_CYCLE_SEED) {
        const at = CROP_ORDER.indexOf(world.state.selected);
        world.state.selected = CROP_ORDER[(at + 1) % CROP_ORDER.length];
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP, input.direction());
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    // Hover highlight follows the mouse over the beds.
    world.state.hoverBed = input.mouse.inside ? world.bedAt(input.mouse.x, input.mouse.y) : -1;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting days pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Petalbrook Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
