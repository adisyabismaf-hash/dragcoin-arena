// Training Grounds and the collection: turn dragcoin into EXP, unlock a monster's hidden ability, merge a
// duplicate for +2 levels, equip gear, and choose the 12 cards of your deck. Capacity grows 10 + 2 x (Lv - 1).
import { app } from '../app.js';
import { clock } from '../core/tween.js';
import { MONSTERS, ABILITIES, monsterExpToNext } from '../data/monsters.js';
import { PRICES, HIDDEN_PRICE, GEAR, train, unlockHidden, merge, equip } from '../meta/economy.js';
import { capacityAt, toggleDeck, DECK_MAX } from '../meta/progress.js';
import { drawArena, drawFinish, W, H } from '../gfx/backdrop.js';
import { drawCard } from '../gfx/cards.js';
import { burst } from '../gfx/particles.js';
import { SERIF, GOLD, text, panel, bar } from '../gfx/paint.js';
import { button, say, topBar, cardView, collectionGrid } from './widgets.js';

let selUid = null;
const done = (r, msg) => { say(r.ok ? msg : r.why); if (r.ok) burst('star', 1000, 330, 24, { color: '#ffe27a', speed: 260, size: 9 }); };

export const trainingScene = {
  enter() { selUid = app.p.deck[0] ?? null; },
  draw(ctx) {
    const p = app.p;
    drawArena(ctx, 'WIND', clock.t, 0, 0, 0.1);
    ctx.fillStyle = 'rgba(8,14,20,0.5)';
    ctx.fillRect(0, 0, W, H);
    topBar(ctx, 'TRAINING', W);
    panel(ctx, 30, 84, 700, 700, 18, 0.82);
    text(ctx, `COLLECTION ${p.cards.length}/${capacityAt(p.level)} · capacity 10 + 2 x (Lv - 1), max 50 · DECK ${p.deck.length}/${DECK_MAX}`, 380, 108, { size: 15, weight: 900, color: '#ffe7a0' });
    collectionGrid(ctx, 50, 126, (c) => { selUid = c.uid; }, selUid);
    panel(ctx, 750, 84, 500, 700, 18, 0.82);
    button(ctx, 'BACK TO MAP', 1060, 96, 176, 42, () => app.go('map'));
    const c = p.cards.find((x) => x.uid === selUid);
    if (!c) { text(ctx, 'Pick a card from your collection.', 1000, 400, { size: 18, weight: 700, color: '#d8d0e8' }); drawFinish(ctx, 0.5); return; }
    const inDeck = p.deck.includes(c.uid);
    drawCard(ctx, cardView(c), 880, 300, 1.4, { t: clock.t, live: true });
    if (c.magic) {
      text(ctx, 'Magic cards are cast once per battle and burn.', 1000, 520, { size: 16, weight: 700, color: '#bffff2' });
    } else {
      const sp = MONSTERS[c.id];
      const ab = ABILITIES[sp.ability];
      text(ctx, `Lv ${c.lv}/30`, 1010, 170, { size: 26, weight: 900, font: SERIF, align: 'left', color: '#fff1d8' });
      bar(ctx, 1010, 190, 210, 12, c.lv >= 30 ? 1 : c.exp / monsterExpToNext(c.lv), '#7de0ff', '#3a7cff');
      text(ctx, `${c.exp}/${monsterExpToNext(c.lv)} EXP`, 1010, 216, { size: 14, weight: 700, align: 'left', color: '#d8d0e8' });
      text(ctx, 'HIDDEN ABILITY', 1010, 252, { size: 14, weight: 900, align: 'left', color: GOLD });
      text(ctx, c.hidden ? ab.name : `${ab.name} (locked)`, 1010, 276, { size: 18, weight: 800, align: 'left', color: c.hidden ? '#9dffb0' : '#c8c0d8' });
      text(ctx, ab.text, 1010, 300, { size: 13, weight: 600, align: 'left', color: '#d8d0e8', maxW: 220 });
      text(ctx, c.acc ? `Gear: ${GEAR[c.acc].name}` : 'No gear', 1010, 336, { size: 15, weight: 700, align: 'left', color: '#ffd8a0' });
      if (c.fainted) text(ctx, 'FAINTED: plays at half HP until a potion heals it', 1000, 420, { size: 14, weight: 800, color: '#ff9a9a' });
      const dupes = p.cards.filter((x) => x.uid !== c.uid && x.id === c.id).length;
      button(ctx, `TRAIN · ${PRICES.train} → +${PRICES.trainExp} EXP`, 780, 470, 440, 50, () => done(train(p, c.uid), `${sp.name} trained`), { disabled: p.coins < PRICES.train || c.lv >= 30 });
      button(ctx, c.hidden ? 'ABILITY UNLOCKED' : `UNLOCK ABILITY · ${HIDDEN_PRICE[sp.tier]}`, 780, 530, 440, 50, () => done(unlockHidden(p, c.uid), `${ab.name} unlocked`), { disabled: c.hidden || p.coins < HIDDEN_PRICE[sp.tier] });
      button(ctx, `MERGE DUPLICATE (${dupes}) → +2 LV`, 780, 590, 440, 50, () => done(merge(p, c.uid), `${sp.name} grows stronger`), { disabled: !dupes });
      const owned = [...new Set(p.gear)];
      button(ctx, owned.length ? `EQUIP ${GEAR[owned[0]].name.toUpperCase()}` : 'NO GEAR (BAZAAR)', 780, 650, 440, 50, () => done(equip(p, c.uid, owned[0]), 'Equipped'), { disabled: !owned.length });
    }
    button(ctx, inDeck ? 'REMOVE FROM DECK' : 'ADD TO DECK', 780, 710, 440, 54, () => { toggleDeck(p, c.uid); if (!inDeck && !p.deck.includes(c.uid)) say(`The deck holds ${DECK_MAX} cards`); }, { primary: true });
    drawFinish(ctx, 0.5);
  },
};
