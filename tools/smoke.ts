// Dev-only smoke test in headless Chrome: plays whole battles through the real battle scene (both sides on the
// AI), clicks through the other scenes, summons at the gate, and checks that save -> reload -> load gives the
// same profile. Prints page errors. Needs `node tools/serve.ts` running. The page is opened with ?shot=smoke, so
// the game leaves the frames to this script (window.__frames) until it starts a normal loop for the clicks.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const site = process.env.GAME_URL ?? 'http://127.0.0.1:8123/';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const BATTLES = `(async () => {
  const { app } = await import('/src/app.js');
  const { newProfile } = await import('/src/meta/progress.js');
  const { NODE, foeOf } = await import('/src/data/world.js');
  const { step, render } = window.__frames;
  const B = await import('/src/ui/battle.js');
  const { chooseAction } = await import('/src/rules/ai.js');
  const { playCard } = await import('/src/rules/battle.js');
  const out = [];
  for (const id of ['d1', 'earth', 'fire', 'hall']) {
    app.p = newProfile(7);
    app.go('battle', { foe: foeOf(NODE[id]), seed: 11 });
    let i = 0;
    for (; i < 30000 && app.scene === app.scenes.battle; i++) {
      const S = B.S;
      if (S.b.active === 'P' && !S.busy && !S.b.over) {
        const act = chooseAction(S.b, 'P');
        if (act) { playCard(S.b, 'P', act.card, act.target); S.busy = true; B.playEvents().then(() => { S.busy = false; }); }
        else dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      }
      step(0.05);
      if (i % 40 === 0) render();
      for (let j = 0; j < 4; j++) await null;
    }
    render();
    out.push({ id, steps: i, reachedResult: app.scene === app.scenes.result, winner: B.S.b.winner, turns: B.S.b.turn, captures: B.S.b.captures, coins: app.p.coins, level: app.p.level, blocked: Object.keys(app.p.blocked), fainted: app.p.cards.filter((c) => c.fainted).length });
  }
  for (const name of ['title', 'map', 'hall', 'shop', 'training']) { app.go(name); render(); }
  const { writeSlot } = await import('/src/core/store.js');
  app.p = newProfile(3); app.p.coins = 5000; app.p.level = 9;
  localStorage.setItem('smoke-expect', JSON.stringify(app.p));
  writeSlot('2', app.p);
  app.go('shop'); render();
  let last = performance.now();
  const frame = (now) => { step(Math.min(0.05, (now - last) / 1000)); last = now; render(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  return JSON.stringify(out, null, 1);
})()`;

async function main() {
  const profile = mkdtempSync(join(tmpdir(), 'dca-smoke-'));
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets: any[] = [];
    for (let i = 0; i < 60 && !targets.length; i++) { try { targets = await (await fetch('http://127.0.0.1:9334/json/list')).json(); } catch { await sleep(200); } }
    const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    let seq = 0;
    const pending = new Map<number, (m: any) => void>();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)!(msg); pending.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
      if (msg.method === 'Runtime.consoleAPICalled') console.log('console.' + msg.params.type, msg.params.args.map((a: any) => a.value ?? a.description).join(' '));
    });
    const send = (method: string, params: object = {}) => new Promise<any>((r) => { const n = ++seq; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const evaluate = async (expression: string) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      return r.result?.exceptionDetails ? 'EXCEPTION ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text) : r.result?.result?.value;
    };
    const click = async (x: number, y: number) => {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      await sleep(120);
    };
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: site + '?shot=smoke' });
    await sleep(1500);
    console.log(await evaluate(BATTLES));
    await click(318, 105);
    await click(290, 650);
    await click(560, 650);
    await sleep(600);
    console.log('after gate:', await evaluate(`(async () => { const { app } = await import('/src/app.js'); return JSON.stringify({ cards: app.p.cards.length, coins: app.p.coins, pity: app.p.pity }); })()`));
    await click(508, 105);
    await click(93, 230);
    await sleep(300);
    await send('Page.reload');
    await sleep(1500);
    console.log('save/load same:', await evaluate(`(async () => { const { readSlot } = await import('/src/core/store.js'); return JSON.stringify(readSlot('2')) === localStorage.getItem('smoke-expect'); })()`));
    ws.close();
  } finally {
    proc.kill();
    await sleep(400);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may hold a lock */ }
  }
}

main();
