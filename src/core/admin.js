// The admin account: the name "admin" plus a password. Playing as it opens
// everything (every difficulty, coat and collar), as ?unlock=all does, for
// demos and for whoever grades the game; its nights stay off the leaderboards.
//
// The password itself is never in the code: harness/admin-config.js holds a
// salted PBKDF2 hash of it (scripts/set-admin-password.mjs makes one), and the
// game hashes what is typed the same way and compares. The game is a static
// page, so this keeps the password out of the public repo; it guards nothing
// that matters (?unlock=all opens the same things).
//
// No Three.js, no DOM: Web Crypto, which browsers have on https and localhost,
// and Node has too.

import { cleanName } from './players.js';

export const ADMIN_NAME = 'admin';
export const ADMIN_ITERATIONS = 210000; // PBKDF2-SHA-256 rounds: about a tenth of a second to check

/** Is this the admin account's name, however it is typed ("Admin", " admin ")? */
export const isAdminName = (name) => cleanName(name).toLowerCase() === ADMIN_NAME;

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(String(hex).match(/../g)?.map((b) => parseInt(b, 16)) ?? []);

/** PBKDF2-SHA-256 of a password with this salt (hex): 32 bytes, as hex. */
export async function hashPassword(password, saltHex, iterations = ADMIN_ITERATIONS, subtle = globalThis.crypto?.subtle) {
  if (!subtle) throw new Error('admin: Web Crypto is not available (the page must be on https or localhost)');
  const key = await subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations }, key, 256);
  return toHex(bits);
}

/**
 * Is this the admin password? `config` is harness/admin-config.js's ADMIN
 * ({salt, iterations, hash}); with no config there is no admin account.
 */
export async function checkAdminPassword(password, config) {
  if (!config?.hash || !config.salt || !password) return false;
  const got = await hashPassword(password, config.salt, config.iterations ?? ADMIN_ITERATIONS);
  if (got.length !== config.hash.length) return false;
  let diff = 0; // every character compared, so the time taken says nothing
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ config.hash.charCodeAt(i);
  return diff === 0;
}
