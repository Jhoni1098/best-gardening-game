// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one garden day; a season is 10 days, a year is 40 days. */
export const DAY_SECONDS = 9;
export const DAYS_PER_SEASON = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const YEAR_DAYS = 40;

export const GARDENER = { radius: 16, speed: 270 };

/** The 12 beds: 4 columns by 3 rows, in the garden left of the sidebar. */
export const BEDS = { cols: 4, rows: 3, x: 36, y: 96, w: 190, h: 140, gapX: 18, gapY: 16 };
export const SIDEBAR = { x: 880, w: 376 };

/**
 * The six crops. growDays is the days from seed to ripe at factor 1; seasons lists the
 * seasons a crop loves (factor 1.3), tolerates (1.0) or sulks in (0.5); in Winter every
 * crop but carrot stops growing and may wilt. Watering matters: a bed with moisture
 * under 20 grows at 0.15 speed, and a sunflower in bloom calls bees that boost its
 * neighbours 1.5x.
 */
export const CROPS = {
  pea:       { name: 'Pea',       key: '1', seedPrice: 3, sellPrice: 8,  growDays: 3, seasons: ['Spring', 'Autumn'], colour: '#5da244', ripe: '#7bc96f' },
  lettuce:   { name: 'Lettuce',   key: '2', seedPrice: 2, sellPrice: 6,  growDays: 2, seasons: ['Spring'],           colour: '#8fce62', ripe: '#a8d94e' },
  tomato:    { name: 'Tomato',    key: '3', seedPrice: 5, sellPrice: 14, growDays: 4, seasons: ['Summer'],           colour: '#3f8f3a', ripe: '#e2483d' },
  sunflower: { name: 'Sunflower', key: '4', seedPrice: 4, sellPrice: 12, growDays: 4, seasons: ['Summer'],           colour: '#4c9a3f', ripe: '#f2c230' },
  pumpkin:   { name: 'Pumpkin',   key: '5', seedPrice: 6, sellPrice: 18, growDays: 5, seasons: ['Autumn'],           colour: '#4e8f3c', ripe: '#e07b28' },
  carrot:    { name: 'Carrot',    key: '6', seedPrice: 3, sellPrice: 9,  growDays: 3, seasons: ['Autumn', 'Winter'], colour: '#5da244', ripe: '#e8821e' },
};
export const CROP_ORDER = ['pea', 'lettuce', 'tomato', 'sunflower', 'pumpkin', 'carrot'];

/** Starting purse and seed pouch. */
export const START = { coins: 20, seeds: { pea: 3, lettuce: 3, tomato: 2, sunflower: 2, pumpkin: 1, carrot: 2 } };

/** Moisture: water adds this much; a sunny day dries this much; rain adds this much. */
export const WATER = { can: 55, sunnyDry: 30, cloudyDry: 18, rain: 45, thirstyBelow: 25 };

export const PALETTE = {
  backdrop: '#1c2417',
  topbar: '#24301e',
  sidebar: '#2a3324',
  panel: '#26301f',
  text: '#f2f0e4',
  muted: '#b9c4a4',
  gold: '#f2c94c',
  soilDry: '#8a6a45',
  soilWet: '#5f4527',
  soilEdge: '#4a3520',
  grassSpring: '#7fae56',
  grassSummer: '#5d9c46',
  grassAutumn: '#a8843f',
  grassWinter: '#cfd6c9',
  path: '#cbb98a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best festival score is kept between visits (this browser only). */
export const BEST_KEY = 'petalbrook.best';
