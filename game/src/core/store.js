// Saves: three slots plus an autosave in localStorage, and .json export/import.
const KEY = 'dragcoin-arena/';
export const SLOTS = ['auto', '1', '2', '3'];
const isProfile = (p) => !!p && p.v === 1 && Array.isArray(p.cards) && Array.isArray(p.deck) && Number.isFinite(p.level);
const parse = (raw) => { try { return JSON.parse(raw); } catch { return null; } };

export function writeSlot(slot, p) {
  try {
    localStorage.setItem(KEY + slot, JSON.stringify({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), p }));
    return true;
  } catch {
    return false;
  }
}

const readRaw = (slot) => { try { const r = JSON.parse(localStorage.getItem(KEY + slot)); return r && isProfile(r.p) ? r : null; } catch { return null; } };
export const readSlot = (slot) => readRaw(slot)?.p ?? null;
export const slotInfo = (slot) => { const r = readRaw(slot); return r && { at: r.at, level: r.p.level, coins: r.p.coins, badges: Object.keys(r.p.stars).length }; };
export const latestSlot = () => SLOTS.filter(slotInfo).sort((a, b) => (slotInfo(b).at > slotInfo(a).at ? 1 : -1))[0] ?? null;

export function exportFile(p) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' })), download: `dragcoin-arena-lv${p.level}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const importFile = () => new Promise((resolve) => {
  const input = document.getElementById('import-file');
  input.onchange = () => {
    const file = input.files[0], reader = new FileReader();
    input.value = '';
    if (!file) return resolve(null);
    reader.onload = () => { const p = parse(reader.result); resolve(isProfile(p) ? p : null); };
    reader.readAsText(file);
  };
  input.click();
});
