// The screenshot scenes behind ?shot=start|spring|summer|festival. Each one sets the real
// world state directly — beds planted at mixed growth stages, the seed pouch and basket
// filled, the calendar on a chosen day — then the renderer paints it, twice, and sets
// window.__shotReady. The same seed always gives the same frame: the weather for the
// staged day is fixed here, not rolled, so a shot never depends on the random stream.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plant `crop` in bed `index` at growth `growth` (0-1) with moisture `moisture`. */
function plant(world, index, crop, growth, moisture) {
  const bed = world.state.beds[index];
  bed.crop = crop;
  bed.growth = growth;
  bed.moisture = moisture;
  bed.wilted = false;
}

function fillBasket(world, counts) {
  for (const key of Object.keys(counts)) world.state.basket[key] = counts[key];
}

/** Stage the title scene: spring morning, beds already showing every growth stage. */
function stageStart(world) {
  world.reset();
  world.state.dayIndex = 0;
  world.state.weather = 'sunny';
  plant(world, 0, 'pea', 0.05, 80);
  plant(world, 1, 'lettuce', 0.35, 70);
  plant(world, 2, 'tomato', 0.55, 60);
  plant(world, 3, 'sunflower', 0.75, 65);
  plant(world, 4, 'pumpkin', 0.25, 75);
  plant(world, 5, 'carrot', 0.95, 55);
  plant(world, 6, 'lettuce', 0.95, 50);
  plant(world, 7, 'pea', 0.6, 40);
  world.state.gardener.x = 430;
  world.state.gardener.y = 330;
  world.state.gardener.dirX = 1;
  world.refreshBees();
  return { screen: SCREEN_TITLE, best: 0 };
}

/** Stage a spring work scene: the gardener watering a thirsty bed, droplets in the air. */
function stageSpring(world) {
  world.reset();
  world.state.dayIndex = 3;
  world.state.dayTime = 0.45;
  world.state.weather = 'cloudy';
  plant(world, 0, 'pea', 0.2, 15);
  plant(world, 1, 'lettuce', 0.5, 20);
  plant(world, 2, 'tomato', 0.65, 30);
  plant(world, 3, 'sunflower', 0.45, 18);
  plant(world, 4, 'pumpkin', 0.35, 22);
  plant(world, 5, 'carrot', 0.8, 28);
  plant(world, 6, 'pea', 0.95, 35);
  plant(world, 8, 'lettuce', 0.15, 70);
  plant(world, 9, 'tomato', 0.9, 45);
  world.state.coins = 34;
  world.state.earned = 14;
  world.state.seeds = { pea: 2, lettuce: 4, tomato: 1, sunflower: 3, pumpkin: 2, carrot: 1 };
  world.state.selected = 'tomato';
  // The gardener stands at the thirsty pea bed, can tipped, watering.
  const bed = world.state.beds[0];
  world.state.gardener.x = bed.rect.cx;
  world.state.gardener.y = bed.rect.cy + 105;
  world.state.gardener.dirX = 1;
  world.actOnBed(0);
  world.state.gardener.watering = 0.6;
  // Let the droplets fly a few frames so the shot catches them mid-air.
  for (let i = 0; i < 12; i += 1) world.step(STEP, { x: 0, y: 0 });
  world.state.gardener.watering = 0.6;
  world.refreshBees();
  return { screen: SCREEN_PLAY, best: 14 };
}

/** Stage a summer scene: ripe tomatoes and sunflowers, bees at work, a full basket. */
function stageSummer(world) {
  world.reset();
  world.state.dayIndex = 13;
  world.state.dayTime = 0.6;
  world.state.weather = 'sunny';
  plant(world, 0, 'tomato', 1, 60);
  plant(world, 1, 'tomato', 1, 55);
  plant(world, 2, 'sunflower', 1, 70);
  plant(world, 3, 'sunflower', 0.7, 65);
  plant(world, 4, 'tomato', 0.85, 50);
  plant(world, 5, 'sunflower', 0.6, 60);
  plant(world, 6, 'pea', 0.9, 40);
  plant(world, 7, 'carrot', 0.5, 45);
  plant(world, 9, 'tomato', 1, 58);
  plant(world, 10, 'sunflower', 0.95, 62);
  world.state.coins = 86;
  world.state.earned = 66;
  world.state.harvested = 9;
  world.state.seeds = { pea: 1, lettuce: 2, tomato: 3, sunflower: 2, pumpkin: 2, carrot: 3 };
  fillBasket(world, { tomato: 3, sunflower: 2, pea: 2, carrot: 1 });
  world.state.selected = 'sunflower';
  world.state.gardener.x = 620;
  world.state.gardener.y = 330;
  world.state.gardener.dirX = -1;
  world.refreshBees();
  for (let i = 0; i < 30; i += 1) world.step(STEP, { x: 0, y: 0 });
  return { screen: SCREEN_PLAY, best: 66 };
}

/** Stage the festival: the last winter day, pumpkins ripe, the results panel up. */
function stageFestival(world) {
  world.reset();
  world.state.dayIndex = 39;
  world.state.dayTime = 0.9;
  world.state.weather = 'cloudy';
  plant(world, 0, 'pumpkin', 1, 55);
  plant(world, 1, 'pumpkin', 1, 50);
  plant(world, 2, 'pumpkin', 0.85, 45);
  plant(world, 3, 'carrot', 1, 60);
  plant(world, 4, 'carrot', 0.9, 55);
  plant(world, 5, 'sunflower', 0.7, 40);
  plant(world, 6, 'tomato', 0.95, 35);
  plant(world, 8, 'pumpkin', 1, 52);
  world.state.coins = 148;
  world.state.earned = 168;
  world.state.harvested = 23;
  world.state.seeds = { pea: 0, lettuce: 1, tomato: 1, sunflower: 0, pumpkin: 2, carrot: 2 };
  fillBasket(world, { pumpkin: 2, carrot: 3, tomato: 1 });
  world.state.festival = true;
  world.state.gardener.x = 430;
  world.state.gardener.y = 620;
  world.refreshBees();
  return { screen: SCREEN_OVER, best: 168 };
}

/**
 * Set `world` to the named scene (start, spring, summer, festival; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'spring') return stageSpring(world);
  if (name === 'summer') return stageSummer(world);
  if (name === 'festival') return stageFestival(world);
  return stageStart(world);
}
