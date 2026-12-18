// Saves: three slots plus an autosave after every battle, in localStorage, and export/import of a .json
// file. Nothing leaves the machine.
const KEY = 'dragcoin-arena/';
export const SLOTS = ['auto', '1', '2', '3'];

export function writeSlot(slot, p) {
  try {
    localStorage.setItem(KEY + slot, JSON.stringify({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), p }));
    return true;
  } catch {
    return false;
  }
}

function readRaw(slot) {
  try {
    const raw = localStorage.getItem(KEY + slot);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const isProfile = (p) => !!p && p.v === 1 && Array.isArray(p.cards) && Array.isArray(p.deck) && Number.isFinite(p.level);
export const readSlot = (slot) => { const r = readRaw(slot); return r && isProfile(r.p) ? r.p : null; };
export const slotInfo = (slot) => { const r = readRaw(slot); return r && isProfile(r.p) ? { at: r.at, level: r.p.level, coins: r.p.coins, badges: Object.keys(r.p.stars).length } : null; };
export const latestSlot = () => SLOTS.filter(slotInfo).sort((a, b) => (slotInfo(b).at > slotInfo(a).at ? 1 : -1))[0] ?? null;

export function exportFile(p) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `dragcoin-arena-lv${p.level}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function importFile() {
  return new Promise((resolve) => {
    const input = document.getElementById('import-file');
    input.onchange = () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const p = JSON.parse(reader.result);
          resolve(isProfile(p) ? p : null);
        } catch {
          resolve(null);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}
