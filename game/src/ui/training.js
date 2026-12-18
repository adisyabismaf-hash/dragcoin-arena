// Training and the collection: EXP, hidden abilities, merging, gear, and the 12-card deck.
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

function monsterPanel(g, p, c) {
  const sp = MONSTERS[c.id], ab = ABILITIES[sp.ability], L = (wt, maxW) => ({ al: 'left', wt, maxW });
  const dupes = p.cards.filter((x) => x.uid !== c.uid && x.id === c.id).length, owned = [...new Set(p.gear)];
  text(g, `Lv ${c.lv}/30`, 1010, 170, 26, '#fff1d8', { al: 'left', wt: 900, font: SERIF });
  bar(g, 1010, 190, 210, 12, c.lv >= 30 ? 1 : c.exp / monsterExpToNext(c.lv), '#7de0ff', '#3a7cff');
  text(g, `${c.exp}/${monsterExpToNext(c.lv)} EXP`, 1010, 216, 14, '#d8d0e8', L(700));
  text(g, 'HIDDEN ABILITY', 1010, 252, 14, GOLD, L(900));
  text(g, c.hidden ? ab.name : `${ab.name} (locked)`, 1010, 276, 18, c.hidden ? '#9dffb0' : '#c8c0d8', L());
  text(g, ab.text, 1010, 300, 13, '#d8d0e8', L(600, 220));
  text(g, c.acc ? `Gear: ${GEAR[c.acc].name}` : 'No gear', 1010, 336, 15, '#ffd8a0', L(700));
  if (c.fainted) text(g, 'FAINTED: plays at half HP until a potion heals it', 1000, 420, 14, '#ff9a9a');
  button(g, `TRAIN · ${PRICES.train} → +${PRICES.trainExp} EXP`, 780, 470, 440, 50, () => done(train(p, c.uid), `${sp.name} trained`), { disabled: p.coins < PRICES.train || c.lv >= 30 });
  button(g, c.hidden ? 'ABILITY UNLOCKED' : `UNLOCK ABILITY · ${HIDDEN_PRICE[sp.tier]}`, 780, 530, 440, 50, () => done(unlockHidden(p, c.uid), `${ab.name} unlocked`), { disabled: c.hidden || p.coins < HIDDEN_PRICE[sp.tier] });
  button(g, `MERGE DUPLICATE (${dupes}) → +2 LV`, 780, 590, 440, 50, () => done(merge(p, c.uid), `${sp.name} grows stronger`), { disabled: !dupes });
  button(g, owned.length ? `EQUIP ${GEAR[owned[0]].name.toUpperCase()}` : "NO GEAR (DRAGON'S HOARD)", 780, 650, 440, 50, () => done(equip(p, c.uid, owned[0]), 'Equipped'), { disabled: !owned.length });
}

export const trainingScene = {
  enter() { selUid = app.p.deck[0] ?? null; },
  draw(g) {
    const p = app.p, c = p.cards.find((x) => x.uid === selUid);
    drawArena(g, 'WIND', clock.t, 0, 0, 0.1);
    g.fillStyle = 'rgba(8,14,20,0.5)';
    g.fillRect(0, 0, W, H);
    topBar(g, 'TRAINING', W);
    panel(g, 30, 84, 700, 700, 18, 0.82);
    text(g, `COLLECTION ${p.cards.length}/${capacityAt(p.level)} · capacity 10 + 2 x (Lv - 1), max 50 · DECK ${p.deck.length}/${DECK_MAX}`, 380, 108, 15, '#ffe7a0', { wt: 900 });
    collectionGrid(g, 50, 126, (x) => { selUid = x.uid; }, selUid);
    panel(g, 750, 84, 500, 700, 18, 0.82);
    button(g, 'BACK TO MAP', 1060, 96, 176, 42, () => app.go('map'));
    if (c) {
      const inDeck = p.deck.includes(c.uid);
      drawCard(g, cardView(c), 880, 300, 1.4, { t: clock.t, live: true });
      if (c.magic) text(g, 'Magic cards are cast once per battle and burn.', 1000, 520, 16, '#bffff2', { wt: 700 });
      else monsterPanel(g, p, c);
      button(g, inDeck ? 'REMOVE FROM DECK' : 'ADD TO DECK', 780, 710, 440, 54, () => { toggleDeck(p, c.uid); if (!inDeck && !p.deck.includes(c.uid)) say(`The deck holds ${DECK_MAX} cards`); }, { primary: true });
    } else text(g, 'Pick a card from your collection.', 1000, 400, 18, '#d8d0e8', { wt: 700 });
    drawFinish(g, 0.5);
  },
};
