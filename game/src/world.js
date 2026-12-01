// The game's rules and state, with no drawing and no browser in it: the gardener, the
// 12 beds, the crops, the seasons and weather, the seed pouch and harvest basket, the
// shop and the bees. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns, except the short-lived particle
// list, which is capped.
import { BEDS, CROP_ORDER, CROPS, DAY_SECONDS, DAYS_PER_SEASON, GARDENER, SEASONS, START, WATER, YEAR_DAYS } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_FESTIVAL = 16;
export const EVENT_BUY = 32;
export const EVENT_SELL = 64;
export const EVENT_DENIED = 128;
export const EVENT_CLEAR = 256;

const MAX_PARTICLES = 240;

function bedRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.w + BEDS.gapX),
    y: BEDS.y + row * (BEDS.h + BEDS.gapY),
    w: BEDS.w,
    h: BEDS.h,
    cx: BEDS.x + col * (BEDS.w + BEDS.gapX) + BEDS.w / 2,
    cy: BEDS.y + row * (BEDS.h + BEDS.gapY) + BEDS.h / 2,
  };
}

/** 0 seed, 1 sprout, 2 leaves, 3 bloom, 4 ripe. */
export function growthStage(bed) {
  if (!bed.crop) return -1;
  if (bed.wilted) return 5;
  return Math.min(4, Math.floor(bed.growth * 5));
}

export function seasonOf(dayIndex) {
  return Math.floor(dayIndex / DAYS_PER_SEASON) % SEASONS.length;
}

export function seasonFactor(cropKey, seasonIndex) {
  const crop = CROPS[cropKey];
  const season = SEASONS[seasonIndex];
  if (crop.seasons.includes(season)) return 1.3;
  if (season === 'Winter') return 0;
  return 0.5;
}

export function createWorld(random) {
  const beds = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    beds.push({ crop: null, growth: 0, moisture: 50, wilted: false, beeBoost: false, rect: bedRect(index) });
  }
  const state = {
    dayIndex: 0,
    dayTime: 0,
    weather: 'sunny',
    coins: START.coins,
    earned: 0,
    harvested: 0,
    seeds: { ...START.seeds },
    basket: { pea: 0, lettuce: 0, tomato: 0, sunflower: 0, pumpkin: 0, carrot: 0 },
    beds,
    gardener: { x: 430, y: 620, dirX: 1, dirY: 0, moving: false, watering: 0, waterTarget: -1 },
    selected: 'pea',
    shopOpen: false,
    festival: false,
    particles: [],
    bees: [],
    hoverBed: -1,
  };

  function reset() {
    state.dayIndex = 0;
    state.dayTime = 0;
    state.weather = 'sunny';
    state.coins = START.coins;
    state.earned = 0;
    state.harvested = 0;
    state.seeds = { ...START.seeds };
    for (const key of CROP_ORDER) state.basket[key] = 0;
    for (const bed of beds) {
      bed.crop = null;
      bed.growth = 0;
      bed.moisture = 50;
      bed.wilted = false;
      bed.beeBoost = false;
    }
    state.gardener.x = 430;
    state.gardener.y = 620;
    state.gardener.watering = 0;
    state.gardener.waterTarget = -1;
    state.selected = 'pea';
    state.shopOpen = false;
    state.festival = false;
    state.particles.length = 0;
    state.bees.length = 0;
    state.hoverBed = -1;
  }

  function rollWeather() {
    const season = seasonOf(state.dayIndex);
    const roll = random();
    if (SEASONS[season] === 'Winter') {
      state.weather = roll < 0.35 ? 'snow' : roll < 0.6 ? 'cloudy' : 'sunny';
    } else {
      state.weather = roll < 0.2 ? 'rain' : roll < 0.45 ? 'cloudy' : 'sunny';
    }
  }

  function addParticles(kind, x, y, count) {
    for (let i = 0; i < count && state.particles.length < MAX_PARTICLES; i += 1) {
      state.particles.push({
        kind,
        x: x + (random() - 0.5) * 36,
        y: y + (random() - 0.5) * 10,
        vx: (random() - 0.5) * 30,
        vy: kind === 'drop' ? 90 + random() * 60 : -30 - random() * 40,
        life: 0.7 + random() * 0.5,
        age: 0,
      });
    }
  }

  /** Recompute which beds a bee is boosting: a sunflower in bloom (stage 3+) calls one bee. */
  function refreshBees() {
    state.bees.length = 0;
    for (const bed of beds) bed.beeBoost = false;
    for (let index = 0; index < beds.length; index += 1) {
      const bed = beds[index];
      if (bed.crop === 'sunflower' && growthStage(bed) >= 3 && !bed.wilted) {
        state.bees.push({ bed: index, x: bed.rect.cx, y: bed.rect.cy - 30, phase: random() * Math.PI * 2 });
        const col = index % BEDS.cols;
        const row = Math.floor(index / BEDS.cols);
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const c = col + dc;
            const r = row + dr;
            if (c < 0 || c >= BEDS.cols || r < 0 || r >= BEDS.rows) continue;
            beds[r * BEDS.cols + c].beeBoost = true;
          }
        }
      }
    }
  }

  /** One day passes at dawn: weather rolls, soil dries or is rained on, crops grow or wilt. */
  function advanceDay() {
    state.dayIndex += 1;
    state.dayTime = 0;
    if (state.dayIndex >= YEAR_DAYS) {
      state.festival = true;
      return EVENT_FESTIVAL;
    }
    rollWeather();
    const season = seasonOf(state.dayIndex);
    for (const bed of beds) {
      if (!bed.crop) {
        if (state.weather === 'rain') bed.moisture = Math.min(100, bed.moisture + WATER.rain);
        else bed.moisture = Math.max(0, bed.moisture - (state.weather === 'sunny' ? WATER.sunnyDry : WATER.cloudyDry));
        continue;
      }
      if (state.weather === 'rain') bed.moisture = Math.min(100, bed.moisture + WATER.rain);
      else if (state.weather === 'snow') bed.moisture = Math.max(0, bed.moisture - 4);
      else bed.moisture = Math.max(0, bed.moisture - (state.weather === 'sunny' ? WATER.sunnyDry : WATER.cloudyDry));
      if (bed.wilted) continue;
      if (SEASONS[season] === 'Winter' && bed.crop !== 'carrot') {
        // A winter night is hard on a summer crop: half the time it wilts outright.
        if (random() < 0.5) {
          bed.wilted = true;
          continue;
        }
      }
      const factor = seasonFactor(bed.crop, season) * (bed.moisture > WATER.thirstyBelow ? 1 : 0.15) * (bed.beeBoost ? 1.5 : 1);
      bed.growth = Math.min(1, bed.growth + (factor / CROPS[bed.crop].growDays) * 0.6);
      if (bed.growth >= 1) bed.growth = 1;
    }
    refreshBees();
    return EVENT_DAY;
  }

  function bedAt(x, y) {
    for (let index = 0; index < beds.length; index += 1) {
      const r = beds[index].rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return index;
    }
    return -1;
  }

  function nearestBed() {
    let best = -1;
    let bestDist = 130;
    for (let index = 0; index < beds.length; index += 1) {
      const r = beds[index].rect;
      const dx = state.gardener.x - r.cx;
      const dy = state.gardener.y - r.cy;
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        best = index;
      }
    }
    return best;
  }

  /**
   * The one context action on a bed: plant the selected seed in empty soil, water a
   * thirsty bed, harvest a ripe crop, or clear a wilted one. Returns its event flag.
   */
  function actOnBed(index) {
    if (index < 0) return EVENT_DENIED;
    const bed = beds[index];
    const g = state.gardener;
    if (bed.wilted) {
      bed.crop = null;
      bed.growth = 0;
      bed.wilted = false;
      bed.moisture = 50;
      refreshBees();
      return EVENT_CLEAR;
    }
    if (!bed.crop) {
      const key = state.selected;
      if (state.seeds[key] <= 0) return EVENT_DENIED;
      state.seeds[key] -= 1;
      bed.crop = key;
      bed.growth = 0;
      bed.moisture = 50;
      addParticles('sprout', bed.rect.cx, bed.rect.cy, 6);
      return EVENT_PLANT;
    }
    if (growthStage(bed) >= 4) {
      state.basket[bed.crop] += 1;
      state.harvested += 1;
      addParticles('spark', bed.rect.cx, bed.rect.cy - 20, 10);
      bed.crop = null;
      bed.growth = 0;
      bed.moisture = 45;
      refreshBees();
      return EVENT_HARVEST;
    }
    if (bed.moisture >= 100) return EVENT_DENIED;
    bed.moisture = Math.min(100, bed.moisture + WATER.can);
    g.watering = 0.6;
    g.waterTarget = index;
    addParticles('drop', bed.rect.cx, bed.rect.cy - 10, 12);
    return EVENT_WATER;
  }

  function buySeed(key) {
    const crop = CROPS[key];
    if (state.coins < crop.seedPrice) return EVENT_DENIED;
    state.coins -= crop.seedPrice;
    state.seeds[key] += 1;
    return EVENT_BUY;
  }

  function sellBasket() {
    let value = 0;
    for (const key of CROP_ORDER) {
      value += state.basket[key] * CROPS[key].sellPrice;
      state.basket[key] = 0;
    }
    if (value === 0) return EVENT_DENIED;
    state.coins += value;
    state.earned += value;
    return EVENT_SELL;
  }

  function basketValue() {
    let value = 0;
    for (const key of CROP_ORDER) value += state.basket[key] * CROPS[key].sellPrice;
    return value;
  }

  /** One fixed step: walk the gardener, age the day, drift the bees and particles. */
  function step(dt, direction) {
    let events = 0;
    const g = state.gardener;
    const len = Math.hypot(direction.x, direction.y);
    if (len > 0) {
      const nx = g.x + (direction.x / len) * GARDENER.speed * dt;
      const ny = g.y + (direction.y / len) * GARDENER.speed * dt;
      g.x = Math.min(856, Math.max(44, nx));
      g.y = Math.min(676, Math.max(100, ny));
      g.dirX = direction.x !== 0 ? direction.x : g.dirX;
      g.dirY = direction.y !== 0 ? direction.y : 0;
      g.moving = true;
    } else {
      g.moving = false;
    }
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);

    if (!state.festival) {
      state.dayTime += dt / DAY_SECONDS;
      if (state.dayTime >= 1) events |= advanceDay();
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) state.particles.splice(i, 1);
    }
    for (const bee of state.bees) {
      bee.phase += dt * 2.2;
      const bed = beds[bee.bed];
      bee.x = bed.rect.cx + Math.cos(bee.phase) * 46;
      bee.y = bed.rect.cy - 26 + Math.sin(bee.phase * 1.7) * 18;
    }
    return events;
  }

  reset();
  rollWeather();
  return {
    state, reset, step, actOnBed, bedAt, nearestBed, buySeed, sellBasket, basketValue,
    growthStage, seasonOf, seasonFactor, refreshBees, advanceDay,
  };
}
