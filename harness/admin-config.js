// The admin account (src/core/admin.js): on the menu, the name "admin" and this
// account's password open every difficulty, coat and collar, and its nights stay
// off the leaderboards. Only a salted hash of the password is here; set a new one
// with `node scripts/set-admin-password.mjs`. Set ADMIN to null to turn it off.
export const ADMIN = {
  salt: 'c3fdc6018d6c43845da690a2d6cd3ec2',
  iterations: 210000,
  hash: '8b3f45f80727600b9ce4ce28e29e059610eef3f4912bf5c969bb2b5cfa816076',
};
