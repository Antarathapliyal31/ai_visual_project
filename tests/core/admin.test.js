import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { isAdminName, hashPassword, checkAdminPassword, ADMIN_NAME } from '../../src/core/admin.js';
import { ADMIN } from '../../harness/admin-config.js';
import { createPlayers } from '../../src/core/players.js';
import { localBoard } from '../../src/core/board.js';

const SALT = '00112233445566778899aabbccddeeff';
const config = async (password, iterations = 1000) => ({ salt: SALT, iterations, hash: await hashPassword(password, SALT, iterations) });

describe('the admin account', () => {
  it('is the name "admin", however it is typed', () => {
    expect(ADMIN_NAME).toBe('admin');
    for (const name of ['admin', 'Admin', ' ADMIN ', 'admin  ']) expect(isAdminName(name)).toBe(true);
    for (const name of ['admin2', 'ad min', 'administrator', '', null, undefined]) expect(isAdminName(name)).toBe(false);
  });

  it('takes the right password and nothing else', async () => {
    const cfg = await config('purr-purr-42');
    expect(await checkAdminPassword('purr-purr-42', cfg)).toBe(true);
    for (const wrong of ['purr-purr-43', 'PURR-PURR-42', 'purr-purr-42 ', '', null]) expect(await checkAdminPassword(wrong, cfg)).toBe(false);
  });

  it('is off without a config', async () => {
    expect(await checkAdminPassword('anything', null)).toBe(false);
    expect(await checkAdminPassword('anything', { salt: SALT })).toBe(false);
  });

  it('the same password with another salt hashes differently', async () => {
    expect(await hashPassword('x', SALT, 1000)).not.toBe(await hashPassword('x', 'ffeeddccbbaa99887766554433221100', 1000));
    expect(await hashPassword('x', SALT, 1000)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("the game's config holds a salted hash, not a password", () => {
    expect(ADMIN).not.toBeNull();
    expect(ADMIN.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(ADMIN.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(ADMIN.iterations).toBeGreaterThanOrEqual(100000);
    expect(Object.keys(ADMIN).sort()).toEqual(['hash', 'iterations', 'salt']);
  });

  // The password lives only in a file git ignores (scripts/set-admin-password.mjs --generate);
  // where it is, it must still open the config's account.
  const local = new URL('../../admin-password.local.txt', import.meta.url).pathname;
  it.runIf(existsSync(local))('the saved password opens the account', async () => {
    const password = readFileSync(local, 'utf8').match(/^password: (.+)$/m)?.[1];
    expect(await checkAdminPassword(password, ADMIN)).toBe(true);
  });

  it("stays off this computer's leaderboard when it is filtered out, as play.html does", async () => {
    const data = new Map();
    const players = createPlayers({ get: (k) => data.get(k), set: (k, v) => data.set(k, v) });
    players.choose('Ada'); players.record('a', 3);
    players.choose('admin'); players.record('a', 3); players.record('b', 3);
    const board = localBoard({ list: () => players.list().filter((p) => !isAdminName(p.name)) });
    expect((await board.top(10)).map((e) => e.name)).toEqual(['Ada']);
  });
});
