// Set the admin account's password (src/core/admin.js): writes a salted hash of
// it to harness/admin-config.js. The password itself goes nowhere in the repo.
//
//   node scripts/set-admin-password.mjs              type a new password (twice, not shown)
//   node scripts/set-admin-password.mjs --generate   make a random one and save it in
//                                                    admin-password.local.txt (git ignores it)
//   node scripts/set-admin-password.mjs --from-file  use the password written in that file
//                                                    (after editing it by hand: the file alone
//                                                    changes nothing, the hash is what the game checks)
//
// Then reload the game and log in on the menu with the name "admin".

import { writeFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { hashPassword, ADMIN_ITERATIONS, ADMIN_NAME } from '../src/core/admin.js';

const ROOT = new URL('../', import.meta.url).pathname;
const CONFIG = `${ROOT}harness/admin-config.js`;
const LOCAL = `${ROOT}admin-password.local.txt`;

/** Read a line from the terminal without showing it. */
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error('Run this in a terminal, or use --generate.'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let typed = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') { done(); return; }
        if (ch === '\u0003') { done(); process.exit(130); }
        if (ch === '\u007f' || ch === '\b') typed = typed.slice(0, -1);
        else typed += ch;
      }
    };
    const done = () => { stdin.off('data', onData); stdin.setRawMode(false); stdin.pause(); stdout.write('\n'); resolve(typed); };
    stdin.on('data', onData);
  });
}

/** Three groups of four letters and digits that can't be mistaken for each other. */
function generated() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join('')).join('-');
}

let password;
if (process.argv.includes('--from-file')) {
  const { readFileSync } = await import('node:fs');
  password = readFileSync(LOCAL, 'utf8').match(/^password: (.+)$/m)?.[1]?.trim();
  if (!password) { console.error(`No "password: ..." line in ${LOCAL}.`); process.exit(1); }
} else if (process.argv.includes('--generate')) {
  password = generated();
  writeFileSync(LOCAL, `Last One Awake admin login (keep this file out of git; .gitignore has it)\nname: ${ADMIN_NAME}\npassword: ${password}\n`, { mode: 0o600 });
} else {
  password = await askHidden('New admin password: ');
  if (password.length < 8) { console.error('At least 8 characters, please.'); process.exit(1); }
  if ((await askHidden('Again: ')) !== password) { console.error('They differ; nothing changed.'); process.exit(1); }
}

const salt = randomBytes(16).toString('hex');
const hash = await hashPassword(password, salt, ADMIN_ITERATIONS);
writeFileSync(CONFIG, `// The admin account (src/core/admin.js): on the menu, the name "${ADMIN_NAME}" and this
// account's password open every difficulty, coat and collar, and its nights stay
// off the leaderboards. Only a salted hash of the password is here; set a new one
// with \`node scripts/set-admin-password.mjs\`. Set ADMIN to null to turn it off.
export const ADMIN = {
  salt: '${salt}',
  iterations: ${ADMIN_ITERATIONS},
  hash: '${hash}',
};
`);
console.log(`Admin password set: harness/admin-config.js has its hash.${process.argv.includes('--generate') || process.argv.includes('--from-file') ? ` The password is the one in ${LOCAL}.` : ''}`);
