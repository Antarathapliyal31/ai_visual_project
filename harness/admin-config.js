// The admin account (src/core/admin.js): on the menu, the name "admin" and this
// account's password open every difficulty, coat and collar, and its nights stay
// off the leaderboards. Only a salted hash of the password is here; set a new one
// with `node scripts/set-admin-password.mjs`. Set ADMIN to null to turn it off.
export const ADMIN = {
  salt: '7a4d6a1a4c0a67f2c282c6ad6becbcf2',
  iterations: 210000,
  hash: 'b9135d855d383671d027a77c6075a337f5c38ed9d40e277f22f4c9977095b6e6',
};
