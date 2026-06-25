/**
 * Password hashing using Node's built-in crypto module (PBKDF2).
 * Avoids bcrypt's native compilation requirement, keeping setup to
 * a single `npm install` on any machine (Chapter 4.3 - Tools & Technology).
 */
const crypto = require('crypto');

const ITERATIONS = 100000;
const KEYLEN = 64;
const DIGEST = 'sha512';

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(plainPassword, salt, ITERATIONS, KEYLEN, DIGEST).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.pbkdf2Sync(plainPassword, salt, ITERATIONS, KEYLEN, DIGEST).toString('hex');
  return hash === originalHash;
}

module.exports = { hashPassword, verifyPassword };
