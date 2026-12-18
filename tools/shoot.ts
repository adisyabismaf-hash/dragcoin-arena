// Dev-only screenshot taker: drives headless Chrome over the DevTools protocol (Node 22+, stdlib and the
// global WebSocket). The game itself renders every frame; this opens it with a ?shot= query, starts
// tools/stage.js in the page and saves what Chrome shows once the staging sets window.__SHOT_READY.
//   node tools/shoot.ts                         every entry of shots.json into screenshots/
//   node tools/shoot.ts "?shot=cover" out.jpg   one query into one file (optional width height after)
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const site = process.env.GAME_URL ?? 'http://127.0.0.1:8123/';
const debugPort = Number(process.env.DEBUG_PORT ?? 9333);
const quality = Number(process.env.Q ?? 85);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Job = { name: string; query: string; w: number; h: number };

async function main() {
  const args = process.argv.slice(2);
  const jobs: Job[] = args.length
    ? [{ query: args[0], name: args[1], w: Number(args[2] ?? 1280), h: Number(args[3] ?? 800) }]
    : JSON.parse(readFileSync('shots.json', 'utf8')).map((s: Job) => ({ ...s, name: 'screenshots/' + s.name, w: 1280, h: 800 }));
  const profile = mkdtempSync(join(tmpdir(), 'dca-shot-'));
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets: any[] = [];
    for (let i = 0; i < 60 && targets.length === 0; i++) {
      try { targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json(); } catch { await sleep(200); }
    }
    const page = targets.find((t) => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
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
    await send('Runtime.enable');
    for (const job of jobs) {
      await send('Emulation.setDeviceMetricsOverride', { width: job.w, height: job.h, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: site + job.query });
      let ready = false, started = false;
      for (let i = 0; i < 120 && !ready; i++) {
        await sleep(150);
        // Once the game has booted, import the staging script; then wait for it to finish its frame.
        const expression = started ? 'window.__SHOT_READY === true' : "!!window.__frames && (import('/tools/stage.js').then((m) => m.run()), true)";
        const r = await send('Runtime.evaluate', { expression, returnByValue: true });
        if (started) ready = r.result?.result?.value === true;
        else started = r.result?.result?.value === true;
      }
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality });
      const bytes = Buffer.from(shot.result.data, 'base64');
      writeFileSync(job.name, bytes);
      console.log(`${job.name}: ${ready ? 'ready' : 'TIMEOUT'}, ${bytes.length} bytes`);
    }
    ws.close();
  } finally {
    proc.kill();
    await sleep(400);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold a lock */ }
  }
}

main();
