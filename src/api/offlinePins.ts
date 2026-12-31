import type { Staff } from './shopTypes';

/** Slow hashes of the staff PINs. The server never sends the owner's. */
export interface SavedPins {
  salt: string;
  rounds: number;
  staff: (Staff & { check: string })[];
}

const KEY = 'pointswala.pins.v1';

export function savePins(pins: SavedPins | null) {
  try {
    if (pins) localStorage.setItem(KEY, JSON.stringify(pins));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked. Then the counter needs signal to open.
  }
}

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('');

export async function hashPin(pin: string, salt: string, rounds: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bytes = Uint8Array.from(salt.match(/../g) ?? [], (h) => parseInt(h, 16));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: rounds }, key, 256));
}

/** Who has this PIN, going by what the phone saved when it last had signal. */
export async function checkOffline(pin: string): Promise<Staff | null> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedPins | null;
    if (!saved) return null;
    const check = await hashPin(pin, saved.salt, saved.rounds);
    const found = saved.staff.find((s) => s.check === check);
    return found ? { id: found.id, name: found.name } : null;
  } catch {
    return null;
  }
}
