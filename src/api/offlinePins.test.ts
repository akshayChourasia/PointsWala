import { expect, it } from 'vitest';
import { hashPin } from './offlinePins';

it('makes the same hash as the server', async () => {
  // python: hashlib.pbkdf2_hmac("sha256", b"4821", bytes.fromhex("00ff10"), 1000).hex()
  expect(await hashPin('4821', '00ff10', 1000)).toBe('05ec6613a2eafdf66bfc22290e602bf2f65b77176818386e0405772df1536653');
});
