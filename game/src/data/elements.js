// The five elements and their cycle: WATER > FIRE > WIND > EARTH > THUNDER > WATER (+/-15% damage).

export const ELEMENTS = ['WATER', 'FIRE', 'WIND', 'EARTH', 'THUNDER'];

export const BEATS = { WATER: 'FIRE', FIRE: 'WIND', WIND: 'EARTH', EARTH: 'THUNDER', THUNDER: 'WATER' };
export const BEATEN_BY = { FIRE: 'WATER', WIND: 'FIRE', EARTH: 'WIND', THUNDER: 'EARTH', WATER: 'THUNDER' };

export const ELEMENT_BONUS = 0.15;

// color = the element everywhere; glyph = its shape on badges (never told apart by colour alone).
export const ELEMENT_STYLE = {
  WATER: { name: 'Water', color: '#38b6ff', deep: '#0a3d78', light: '#c9f1ff', glyph: 'drop', particle: 'droplet' },
  FIRE: { name: 'Fire', color: '#ff5a26', deep: '#7a1306', light: '#ffd9a1', glyph: 'flame', particle: 'ember' },
  WIND: { name: 'Wind', color: '#4fe08a', deep: '#0d5a3a', light: '#dcffe9', glyph: 'swirl', particle: 'leaf' },
  EARTH: { name: 'Earth', color: '#c98a46', deep: '#4e2f10', light: '#ffe3b8', glyph: 'peak', particle: 'dust' },
  THUNDER: { name: 'Thunder', color: '#ffd23a', deep: '#6b4a00', light: '#fff6c2', glyph: 'bolt', particle: 'spark' },
};

export function elementMultiplier(attacker, defender) {
  if (BEATS[attacker] === defender) return 1 + ELEMENT_BONUS;
  if (BEATS[defender] === attacker) return 1 - ELEMENT_BONUS;
  return 1;
}

// A stadium's deck: 50% its element, 30% the element that beats its counter, 20% a mix.
export function counterCover(element) {
  return BEATEN_BY[BEATEN_BY[element]];
}
