// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
// Flat shapes and canvas text: the grass changes with the season, each crop draws its own
// five growth stages, the gardener carries the watering can in hand, and the sidebar always
// shows the season calendar, the seed pouch and the harvest basket.
import { BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, FIELD, FONT, PALETTE, SEASONS, SIDEBAR, WATER, YEAR_DAYS } from './config.js';
import { growthStage, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Shop panel geometry, shared with main.js hit-testing (exported below). */
export const SHOP = { x: 380, y: 110, w: 520, h: 480, rowY: 218, rowH: 52 };
export const BASKET_RECT = { x: 892, y: 456, w: 352, h: 196 };

const GRASS = ['#7fae56', '#5d9c46', '#a8843f', '#cfd6c9'];
const SKY = ['#bfe3c0', '#a8dba0', '#e8c88a', '#dfe6ea'];

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('Coins ');
  const dayLabel = cachedLabel('Day ');
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const earnedLabel = cachedLabel('Coins earned ');
  const harvestLabel = cachedLabel('Crops harvested ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawGrass(state) {
    const season = seasonOf(state.dayIndex);
    context.fillStyle = GRASS[season];
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sky strip above the beds, tinted by season.
    context.fillStyle = SKY[season];
    context.fillRect(0, 72, FIELD.width, 24);
    // A few decorative wildflowers along the bottom path, fixed positions.
    const flowers = [[60, 660, '#e86a8a'], [180, 676, '#f2f2f2'], [320, 656, '#e86a8a'], [520, 676, '#f2c94c'], [700, 660, '#e86a8a'], [820, 676, '#f2f2f2']];
    for (const [fx, fy, colour] of flowers) {
      context.fillStyle = '#3f7a34';
      context.fillRect(fx - 1, fy - 10, 2, 10);
      context.fillStyle = colour;
      ellipse(fx, fy - 12, 5, 5);
    }
    // Fence along the top of the garden.
    context.fillStyle = '#a8845a';
    context.fillRect(28, 84, 836, 6);
    for (let i = 0; i < 12; i += 1) context.fillRect(36 + i * 72, 76, 8, 16);
  }

  function drawBed(state, index) {
    const bed = state.beds[index];
    const r = bed.rect;
    const wet = bed.moisture > 40;
    context.fillStyle = bed.beeBoost ? 'rgba(242, 201, 76, 0.35)' : 'rgba(0,0,0,0)';
    if (bed.beeBoost) {
      roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 12);
      context.fill();
    }
    roundRect(r.x, r.y, r.w, r.h, 10);
    context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
    context.fill();
    context.strokeStyle = PALETTE.soilEdge;
    context.lineWidth = 2;
    context.stroke();
    // Furrows.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (let f = 1; f <= 3; f += 1) {
      context.beginPath();
      context.moveTo(r.x + 12, r.y + (f * r.h) / 4);
      context.lineTo(r.x + r.w - 12, r.y + (f * r.h) / 4);
      context.stroke();
    }
    if (bed.crop) drawCrop(bed, r);
    else {
      text('empty', r.cx, r.cy + 6, 16, 'rgba(255,255,255,0.45)', 'center');
    }
    if (bed.wilted) text('wilted — click to clear', r.cx, r.y + r.h - 10, 13, '#ffd9a0', 'center');
    // Moisture bar.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(r.x + 14, r.y + r.h - 8, r.w - 28, 5);
    context.fillStyle = bed.moisture > WATER.thirstyBelow ? '#4fa8e0' : '#e07b28';
    context.fillRect(r.x + 14, r.y + r.h - 8, (r.w - 28) * (bed.moisture / 100), 5);
    if (bed.crop && !bed.wilted && bed.moisture <= WATER.thirstyBelow && growthStage(bed) < 4) {
      // Thirsty droplet above the bed.
      context.fillStyle = '#4fa8e0';
      context.beginPath();
      context.arc(r.cx + 70, r.y - 8, 6, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(r.cx + 70, r.y - 20);
      context.lineTo(r.cx + 64, r.y - 8);
      context.lineTo(r.cx + 76, r.y - 8);
      context.closePath();
      context.fill();
    }
    if (state.hoverBed === index) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
      context.stroke();
    }
  }

  function leaf(x, y, size, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x, y, size, size * 0.55, -0.5, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(x, y, size, size * 0.55, 0.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawCrop(bed, r) {
    const crop = CROPS[bed.crop];
    const stage = growthStage(bed);
    const cx = r.cx;
    const base = r.y + r.h - 26;
    if (stage === 5) {
      // Wilted: brown drooping stems.
      context.strokeStyle = '#6b4a26';
      context.lineWidth = 3;
      for (const off of [-24, 0, 24]) {
        context.beginPath();
        context.moveTo(cx + off, base);
        context.quadraticCurveTo(cx + off + 8, base - 18, cx + off + 16, base - 8);
        context.stroke();
      }
      return;
    }
    if (stage === 0) {
      context.fillStyle = '#3a2c18';
      for (const off of [-20, 0, 20]) ellipse(cx + off, base - 4, 3, 3);
      context.strokeStyle = '#5da244';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, base - 4);
      context.lineTo(cx, base - 12);
      context.stroke();
      return;
    }
    // Stem.
    context.strokeStyle = crop.colour;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx, base);
    context.lineTo(cx, base - 34 - stage * 8);
    context.stroke();
    if (stage === 1) {
      leaf(cx - 8, base - 18, 9, crop.colour);
      leaf(cx + 8, base - 22, 9, crop.colour);
      return;
    }
    if (stage === 2) {
      leaf(cx - 14, base - 20, 13, crop.colour);
      leaf(cx + 14, base - 26, 13, crop.colour);
      leaf(cx, base - 34, 12, crop.colour);
      return;
    }
    if (stage === 3) {
      leaf(cx - 16, base - 22, 14, crop.colour);
      leaf(cx + 16, base - 28, 14, crop.colour);
      if (bed.crop === 'sunflower') {
        context.fillStyle = crop.ripe;
        ellipse(cx, base - 52, 14, 14);
        context.fillStyle = '#6b4a26';
        ellipse(cx, base - 52, 6, 6);
      } else {
        context.fillStyle = bed.crop === 'pumpkin' ? '#f2c94c' : '#f2f2f2';
        for (let p = 0; p < 5; p += 1) {
          const a = (p / 5) * Math.PI * 2;
          ellipse(cx + Math.cos(a) * 9, base - 50 + Math.sin(a) * 9, 6, 6);
        }
        context.fillStyle = '#f2c94c';
        ellipse(cx, base - 50, 5, 5);
      }
      return;
    }
    // Stage 4: ripe produce.
    if (bed.crop === 'tomato') {
      leaf(cx - 16, base - 20, 13, crop.colour);
      leaf(cx + 16, base - 26, 13, crop.colour);
      context.fillStyle = crop.ripe;
      ellipse(cx - 16, base - 40, 11, 11);
      ellipse(cx + 14, base - 46, 11, 11);
      ellipse(cx, base - 30, 10, 10);
    } else if (bed.crop === 'pumpkin') {
      leaf(cx - 30, base - 14, 14, crop.colour);
      leaf(cx + 30, base - 14, 14, crop.colour);
      context.fillStyle = crop.ripe;
      ellipse(cx, base - 24, 30, 24);
      context.strokeStyle = '#b85a14';
      context.lineWidth = 2;
      for (const off of [-12, 0, 12]) {
        context.beginPath();
        context.moveTo(cx + off, base - 46);
        context.quadraticCurveTo(cx + off, base - 24, cx + off, base - 4);
        context.stroke();
      }
    } else if (bed.crop === 'sunflower') {
      context.strokeStyle = crop.colour;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 62);
      context.stroke();
      leaf(cx - 14, base - 26, 12, crop.colour);
      context.fillStyle = crop.ripe;
      ellipse(cx, base - 70, 20, 20);
      context.fillStyle = '#6b4a26';
      ellipse(cx, base - 70, 10, 10);
    } else if (bed.crop === 'pea') {
      context.strokeStyle = crop.colour;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 52);
      context.stroke();
      leaf(cx - 14, base - 22, 12, crop.colour);
      leaf(cx + 14, base - 30, 12, crop.colour);
      context.fillStyle = crop.ripe;
      roundRect(cx - 24, base - 52, 12, 30, 6);
      context.fill();
      roundRect(cx + 12, base - 48, 12, 28, 6);
      context.fill();
    } else if (bed.crop === 'lettuce') {
      context.fillStyle = crop.ripe;
      ellipse(cx - 14, base - 16, 18, 14);
      ellipse(cx + 14, base - 16, 18, 14);
      ellipse(cx, base - 24, 20, 16);
    } else if (bed.crop === 'carrot') {
      leaf(cx - 10, base - 26, 12, crop.colour);
      leaf(cx + 10, base - 26, 12, crop.colour);
      context.fillStyle = crop.ripe;
      ellipse(cx - 12, base - 8, 8, 10);
      ellipse(cx + 10, base - 8, 8, 10);
      ellipse(cx, base - 6, 9, 11);
    }
  }

  function drawGardener(state, timeMs) {
    const g = state.gardener;
    const bob = g.moving ? Math.sin(timeMs / 90) * 2 : 0;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g.x, g.y + 16, 18, 6);
    // Legs.
    context.fillStyle = '#5a4632';
    context.fillRect(g.x - 9, g.y + 4 + bob, 6, 12);
    context.fillRect(g.x + 3, g.y + 4 - bob, 6, 12);
    // Body: green apron.
    context.fillStyle = '#4c7a3d';
    roundRect(g.x - 13, g.y - 12, 26, 20, 6);
    context.fill();
    // Arm + the watering can, always in hand on the facing side.
    const side = g.dirX >= 0 ? 1 : -1;
    const canX = g.x + side * 20;
    const canY = g.y - 2;
    context.strokeStyle = '#e8e4d8';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(g.x + side * 8, g.y - 6);
    context.lineTo(canX, canY);
    context.stroke();
    context.save();
    context.translate(canX, canY);
    if (g.watering > 0) context.rotate(side * -0.5);
    context.fillStyle = '#9aa5ad';
    roundRect(-11, -8, 22, 15, 4);
    context.fill();
    context.fillStyle = '#7d8891';
    context.fillRect(-14, -4, 6, 5);
    context.strokeStyle = '#7d8891';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(11, -4);
    context.lineTo(20, 2);
    context.stroke();
    context.beginPath();
    context.arc(-13, -2, 5, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
    // Head + straw hat.
    context.fillStyle = '#f2c9a0';
    ellipse(g.x, g.y - 20, 10, 10);
    context.fillStyle = '#e8c95a';
    ellipse(g.x, g.y - 26, 15, 4);
    context.beginPath();
    context.arc(g.x, g.y - 27, 8, Math.PI, 0);
    context.fill();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = 1 - p.age / p.life;
      if (p.kind === 'drop') context.fillStyle = `rgba(79,168,224,${alpha})`;
      else if (p.kind === 'spark') context.fillStyle = `rgba(242,201,76,${alpha})`;
      else context.fillStyle = `rgba(125,200,90,${alpha})`;
      ellipse(p.x, p.y, p.kind === 'drop' ? 3 : 4, p.kind === 'drop' ? 4 : 4);
    }
  }

  function drawBees(state) {
    for (const bee of state.bees) {
      context.fillStyle = '#f2c230';
      ellipse(bee.x, bee.y, 6, 4);
      context.strokeStyle = '#3a2c18';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(bee.x - 2, bee.y - 4);
      context.lineTo(bee.x - 2, bee.y + 4);
      context.moveTo(bee.x + 2, bee.y - 4);
      context.lineTo(bee.x + 2, bee.y + 4);
      context.stroke();
      context.fillStyle = 'rgba(255,255,255,0.7)';
      ellipse(bee.x - 2, bee.y - 6, 4, 3);
    }
  }

  function drawWeather(state, timeMs) {
    if (state.weather === 'rain') {
      context.strokeStyle = 'rgba(140,180,220,0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 97 + timeMs * 0.35) % 1300 - 10;
        const y = (i * 173 + timeMs * 0.55) % 720;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 6, y + 16);
        context.stroke();
      }
    } else if (state.weather === 'snow') {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 48; i += 1) {
        const x = (i * 113 + timeMs * 0.03) % 1300 - 10;
        const y = (i * 151 + timeMs * 0.09) % 720;
        ellipse(x, y, 3, 3);
      }
    } else if (state.weather === 'sunny') {
      context.fillStyle = '#f2c94c';
      ellipse(1200, 120, 26, 26);
      context.strokeStyle = 'rgba(242,201,76,0.8)';
      context.lineWidth = 3;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(1200 + Math.cos(a) * 32, 120 + Math.sin(a) * 32);
        context.lineTo(1200 + Math.cos(a) * 42, 120 + Math.sin(a) * 42);
        context.stroke();
      }
    }
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, 0, FIELD.width, 72);
    text('Petalbrook Garden', 24, 46, 30, PALETTE.text, 'left');
    text(coinsLabel(state.coins), 400, 46, 26, PALETTE.gold, 'left');
    const season = SEASONS[seasonOf(state.dayIndex)];
    const dayInSeason = (state.dayIndex % DAYS_PER_SEASON) + 1;
    text(`${season} · Day ${dayInSeason}/10`, 620, 46, 24, PALETTE.text, 'left');
    const weatherIcon = state.weather === 'rain' ? 'Rain' : state.weather === 'snow' ? 'Snow' : state.weather === 'cloudy' ? 'Cloud' : 'Sun';
    text(weatherIcon, 880, 46, 24, PALETTE.muted, 'left');
    text(dayLabel(state.dayIndex + 1), 1000, 46, 24, PALETTE.text, 'left');
    text(`/ ${YEAR_DAYS}`, 1075, 46, 24, PALETTE.muted, 'left');
    text(scoreLabel(state.earned), 1150, 46, 24, PALETTE.gold, 'left');
    // Day-progress sun arc: the day's light draining left to right.
    context.fillStyle = 'rgba(255,255,255,0.15)';
    context.fillRect(24, 62, 1232, 4);
    context.fillStyle = PALETTE.gold;
    context.fillRect(24, 62, 1232 * state.dayTime, 4);
  }

  function drawCalendar(state) {
    const x = SIDEBAR.x + 12;
    text('Season calendar', x, 108, 20, PALETTE.text, 'left');
    const cellW = 28;
    const cellH = 20;
    const labelW = 64;
    for (let s = 0; s < 4; s += 1) {
      const y = 120 + s * 26;
      text(SEASONS[s], x, y + 15, 14, seasonOf(state.dayIndex) === s ? PALETTE.gold : PALETTE.muted, 'left');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayIndex = s * DAYS_PER_SEASON + d;
        const cx = x + labelW + d * (cellW + 2);
        const isCurrent = dayIndex === state.dayIndex;
        const isPast = dayIndex < state.dayIndex;
        context.fillStyle = isCurrent ? PALETTE.gold : isPast ? '#5d7a44' : '#3a4632';
        roundRect(cx, y, cellW, cellH, 3);
        context.fill();
        if (isCurrent) {
          context.strokeStyle = '#fff';
          context.lineWidth = 2;
          roundRect(cx, y, cellW, cellH, 3);
          context.stroke();
        }
        text(String(d + 1), cx + cellW / 2, y + 15, 11, isCurrent ? '#1c2417' : PALETTE.text, 'center');
      }
    }
  }

  function drawSeeds(state) {
    const x = SIDEBAR.x + 12;
    text('Seed pouch  (press 1–6)', x, 252, 20, PALETTE.text, 'left');
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const crop = CROPS[key];
      const y = 262 + i * 30;
      const selected = state.selected === key;
      if (selected) {
        context.fillStyle = 'rgba(242,201,76,0.2)';
        roundRect(x, y, 352, 26, 5);
        context.fill();
      }
      context.fillStyle = crop.ripe;
      ellipse(x + 12, y + 13, 7, 7);
      text(`${crop.key} · ${crop.name}`, x + 28, y + 19, 16, selected ? PALETTE.gold : PALETTE.text, 'left');
      text(`× ${state.seeds[key]}`, x + 190, y + 19, 16, PALETTE.text, 'left');
      text(`${crop.seedPrice}c`, x + 270, y + 19, 16, PALETTE.muted, 'left');
    }
  }

  function drawBasket(state) {
    const x = BASKET_RECT.x;
    text('Harvest basket  (V sells)', x, BASKET_RECT.y + 16, 20, PALETTE.text, 'left');
    let any = false;
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      if (state.basket[key] === 0) continue;
      any = true;
      const y = BASKET_RECT.y + 26 + i * 24;
      const crop = CROPS[key];
      context.fillStyle = crop.ripe;
      ellipse(x + 10, y + 8, 6, 6);
      text(`${crop.name} × ${state.basket[key]}`, x + 24, y + 14, 15, PALETTE.text, 'left');
      text(`${state.basket[key] * crop.sellPrice}c`, x + 200, y + 14, 15, PALETTE.muted, 'left');
    }
    if (!any) text('Empty — harvest a ripe crop.', x, BASKET_RECT.y + 48, 15, PALETTE.muted, 'left');
    text(`Basket value: ${basketValueOf(state)}c`, x, BASKET_RECT.y + 182, 16, PALETTE.gold, 'left');
  }

  function basketValueOf(state) {
    let value = 0;
    for (const key of CROP_ORDER) value += state.basket[key] * CROPS[key].sellPrice;
    return value;
  }

  function drawToolLine(state) {
    const x = SIDEBAR.x + 12;
    context.fillStyle = 'rgba(242,201,76,0.15)';
    roundRect(x, 668, 352, 20, 5);
    context.fill();
    text('Can in hand — click a bed: plant / water / harvest', x + 8, 683, 12, PALETTE.gold, 'left');
  }

  function drawSidebar(state) {
    context.fillStyle = PALETTE.sidebar;
    context.fillRect(SIDEBAR.x, 72, SIDEBAR.w, 620);
    drawCalendar(state);
    drawSeeds(state);
    drawBasket(state);
    drawToolLine(state);
  }

  function drawHints() {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, 692, FIELD.width, 28);
    text('WASD / arrows move · Click a bed: plant / water / harvest · 1–6 pick a seed · B shop · V sell basket · P pause', 24, 711, 15, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, width) {
    const w = width || 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(x, y, w, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 116 + index * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center');
  }

  function drawShop(state) {
    const s = SHOP;
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(s.x, s.y, s.w, s.h, 14);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(s.x, s.y, s.w, s.h, 14);
    context.stroke();
    text('Seed shop', FIELD.width / 2, s.y + 52, 34, PALETTE.text, 'center');
    text(`Your coins: ${state.coins}`, FIELD.width / 2, s.y + 84, 20, PALETTE.gold, 'center');
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const crop = CROPS[key];
      const y = s.rowY + i * s.rowH;
      context.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(s.x + 24, y, s.w - 48, 44, 8);
      context.fill();
      context.fillStyle = crop.ripe;
      ellipse(s.x + 48, y + 22, 9, 9);
      text(`${crop.key} · ${crop.name}`, s.x + 68, y + 29, 19, PALETTE.text, 'left');
      text(`loves ${crop.seasons.join(', ')}`, s.x + 240, y + 29, 15, PALETTE.muted, 'left');
      text(`${crop.seedPrice} coins`, s.x + s.w - 40, y + 29, 19, PALETTE.gold, 'right');
    }
    text('Click a row or press 1–6 to buy · B closes', FIELD.width / 2, s.y + s.h - 24, 18, PALETTE.muted, 'center');
  }

  /** Which shop row, if any, sits under logical point (x, y); else null. */
  function shopRowAt(x, y) {
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const rowY = SHOP.rowY + i * SHOP.rowH;
      if (x >= SHOP.x + 24 && x <= SHOP.x + SHOP.w - 24 && y >= rowY && y <= rowY + 44) return CROP_ORDER[i];
    }
    return null;
  }

  const TITLE_LINES = [
    'Twelve beds, six crops, four seasons, one watering can.',
    'Plant seeds, keep the soil moist, and harvest before the year ends.',
    'Sunflowers in bloom call bees — bees boost nearby beds.',
    'Winter is hard on summer crops. Only carrots love the cold.',
    '',
  ];
  const PAUSED_LINES = ['The garden waits for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the garden, then the HUD, sidebar and the panel for the screen. */
  function draw(state, screen, best, timeMs) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGrass(state);
    for (let index = 0; index < state.beds.length; index += 1) drawBed(state, index);
    drawBees(state);
    drawGardener(state, timeMs);
    drawParticles(state);
    drawWeather(state, timeMs);
    drawTopBar(state);
    drawSidebar(state);
    drawHints();
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('Petalbrook Garden', TITLE_LINES, 'Press Space or click to start', 680);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const rating = state.earned >= 150 ? 'Master Gardener' : state.earned >= 90 ? 'Fine Gardener' : state.earned >= 40 ? 'Keen Sprout' : 'First Season';
      OVER_LINES[0] = earnedLabel(state.earned);
      OVER_LINES[1] = harvestLabel(state.harvested);
      OVER_LINES[2] = `Festival rank: ${rating}`;
      OVER_LINES[3] = bestLabel(best);
      drawPanel('Harvest Festival!', OVER_LINES, 'Press Space or click to plant a new year');
    }
    if (state.shopOpen && screen === SCREEN_PLAY) drawShop(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, shopRowAt };
}
