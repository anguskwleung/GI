#!/usr/bin/env node
/**
 * Encrypt a plaintext savings module into data/savings.enc.json.
 *
 * The plaintext calculator (data, rates and UI) must stay outside this
 * repository. This script refuses to read a source file that git already
 * tracks, and it also refuses a source file that sits inside a git repo
 * without being gitignored.
 *
 * Usage:
 *   SAVINGS_PASSWORD='…' node scripts/encrypt-savings.mjs --source /path/outside/savings-module.js
 *
 * The password is read from the SAVINGS_PASSWORD environment variable only.
 * Do not pass it as an argument, and do not commit the plaintext module.
 *
 * Output is AES-GCM. The key is PBKDF2-HMAC-SHA-256 with a random salt.
 * A wrong password fails authentication in the browser and shows an error.
 * Anyone can still download the blob and guess offline; a short password is weak.
 */
import { execFileSync } from 'node:child_process';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iterations = 600000;

function arg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? '' : process.argv[index + 1] || '';
}

function git(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function assertSourceIsNotCommitted(sourcePath) {
  let root = '';
  try {
    root = git(path.dirname(sourcePath), ['rev-parse', '--show-toplevel']);
  } catch {
    return;
  }
  const relative = path.relative(root, sourcePath);
  let tracked = false;
  try {
    git(root, ['ls-files', '--error-unmatch', '--', relative]);
    tracked = true;
  } catch {
    tracked = false;
  }
  if (tracked) {
    console.error('Refusing to encrypt: the plaintext source is tracked by git. Remove it from the repository, including history, before regenerating.');
    process.exit(1);
  }
  let ignored = false;
  try {
    git(root, ['check-ignore', '--', relative]);
    ignored = true;
  } catch {
    ignored = false;
  }
  if (!ignored) {
    console.error('Refusing to encrypt: the plaintext source is inside a git repo and is not gitignored. Keep it outside this repo.');
    process.exit(1);
  }
}

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString('base64');
}

const sourcePath = path.resolve(arg('--source'));
const outPath = path.resolve(repoRoot, arg('--out') || 'data/savings.enc.json');
const password = process.env.SAVINGS_PASSWORD || '';

if (!arg('--source') || !password) {
  console.error('Set SAVINGS_PASSWORD and pass --source /path/to/savings-module.js');
  process.exit(1);
}
if (password.length < 4) {
  console.error('Refusing an empty or tiny password value from the environment.');
  process.exit(1);
}

assertSourceIsNotCommitted(sourcePath);
const plain = readFileSync(sourcePath);
if (plain.includes(Buffer.from(password))) {
  console.error('Refusing: the plaintext module contains the password. Take it out of the source.');
  process.exit(1);
}

const crypto = webcrypto;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
  keyMaterial,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt'],
);
const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const id = createHash('sha256').update(ciphertext).digest('hex').slice(0, 16);
const payload = {
  v: 1,
  alg: 'AES-GCM',
  kdf: 'PBKDF2',
  hash: 'SHA-256',
  iterations,
  salt: bytesToBase64(salt),
  iv: bytesToBase64(iv),
  ct: bytesToBase64(ciphertext),
  id,
};

const banned = new Set([password]);
const text = plain.toString('utf8');
for (const match of text.matchAll(/\d{8,}/g)) banned.add(match[0]);
for (const match of text.matchAll(/\d+\.\d{2,}/g)) banned.add(match[0]);
for (const match of text.matchAll(/[\u4e00-\u9fff]{4,}/g)) banned.add(match[0]);
const encoded = JSON.stringify(payload);
const hit = [...banned].find((item) => item && encoded.includes(item));
if (hit) {
  console.error('Refusing to write the blob: ciphertext encoding still contains a plaintext marker. Run again for a new salt.');
  process.exit(1);
}

mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, encoded);
console.log(`Wrote ${path.relative(repoRoot, outPath)} (${encoded.length} bytes, ${iterations} PBKDF2 iterations). Plaintext was not copied into the repo.`);
