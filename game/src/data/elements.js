// The five elements and their cycle: WATER > FIRE > WIND > EARTH > THUNDER > WATER (+/-15% damage).
export const ELEMENTS = ['WATER', 'FIRE', 'WIND', 'EARTH', 'THUNDER'];
export const BEATS = Object.fromEntries(ELEMENTS.map((el, i) => [el, ELEMENTS[(i + 1) % 5]]));
const BONUS = 0.15;

export const ELEMENT_STYLE = {
  WATER: { color: '#38b6ff', deep: '#0a3d78', light: '#c9f1ff', glyph: 'drop' },
  FIRE: { color: '#ff5a26', deep: '#7a1306', light: '#ffd9a1', glyph: 'flame' },
  WIND: { color: '#4fe08a', deep: '#0d5a3a', light: '#dcffe9', glyph: 'swirl' },
  EARTH: { color: '#c98a46', deep: '#4e2f10', light: '#ffe3b8', glyph: 'peak' },
  THUNDER: { color: '#ffd23a', deep: '#6b4a00', light: '#fff6c2', glyph: 'bolt' },
};

export const elementMultiplier = (attacker, defender) => (BEATS[attacker] === defender ? 1 + BONUS : BEATS[defender] === attacker ? 1 - BONUS : 1);

// The element that beats whatever beats el.
export const counterCover = (el) => ELEMENTS[(ELEMENTS.indexOf(el) + 3) % 5];
