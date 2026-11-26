/* =========================================================
   npm run set-password

   Choose (or change) Fabiha's owner password.
   - The password is typed hidden and is NEVER saved anywhere.
   - Only a scrypt hash of it is written to your private .env file
     (OWNER_PASSWORD_HASH), plus a random SESSION_SECRET if needed.
   - Changing the password signs out every existing session.
   For the live site, copy those two values from .env into
   Netlify → Site configuration → Environment variables.
   ========================================================= */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { hashPassword } from '../netlify/lib/session.mjs';

const ENV = join(dirname(fileURLToPath(import.meta.url)), '..', '.env');
const MIN_LENGTH = 12;

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) { reject(new Error('Please run this in a terminal (npm run set-password).')); return; }
    process.stdout.write(question);
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') { process.stdout.write('\nCancelled.\n'); process.exit(1); } // Ctrl+C
        if (ch === '\u007f' || ch === '\b') { if (value.length) { value = value.slice(0, -1); process.stdout.write('\b \b'); } continue; }
        if (ch >= ' ') { value += ch; process.stdout.write('•'); }
      }
    };
    stdin.on('data', onData);
  });
}

function setEnvLines(text, updates, remove) {
  let lines = text.split(/\r?\n/);
  lines = lines.filter((line) => !remove.some((name) => line.startsWith(name + '=') || line.startsWith('# Phase 4 local testing')));
  for (const [name, value] of Object.entries(updates)) {
    const i = lines.findIndex((line) => line.startsWith(name + '='));
    if (i >= 0) lines[i] = `${name}=${value}`;
    else lines.push(`${name}=${value}`);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

console.log('\nThe Footnote — set the owner password');
console.log('--------------------------------------');
console.log(`Choose a password of at least ${MIN_LENGTH} characters. A short sentence works well,`);
console.log('e.g. four or five unrelated words. Nothing you type is shown or stored.\n');

const first = await askHidden('New password:     ');
if (first.length < MIN_LENGTH) {
  console.log(`\nThat is only ${first.length} characters. Please use at least ${MIN_LENGTH}. Nothing was changed.`);
  process.exit(1);
}
const second = await askHidden('Type it again:    ');
if (first !== second) {
  console.log('\nThe two passwords were different. Nothing was changed.');
  process.exit(1);
}

process.stdout.write('\nCreating a secure hash (this takes a moment)… ');
const hash = await hashPassword(first);
console.log('done.');

const current = existsSync(ENV) ? readFileSync(ENV, 'utf8') : '';
const existingSecret = (current.match(/^SESSION_SECRET=(.*)$/m) || [])[1] || '';
const secret = existingSecret.trim().length >= 32 ? existingSecret.trim() : randomBytes(48).toString('base64url');

writeFileSync(ENV, setEnvLines(current, { OWNER_PASSWORD_HASH: hash, SESSION_SECRET: secret }, ['OWNER_DEV_MODE']));

console.log('\n✓ Saved to your private .env file:');
console.log('    OWNER_PASSWORD_HASH  (a scrambled version of the password — not the password itself)');
console.log('    SESSION_SECRET       ' + (existingSecret.trim().length >= 32 ? '(kept the existing one)' : '(newly created)'));
console.log('\nNext:');
console.log('  1. Restart the site:  press Ctrl+C in the "npm run dev" terminal, then run  npm run dev');
console.log('  2. Sign in at http://localhost:8888/admin/');
console.log('  3. For the live site (later): copy OWNER_PASSWORD_HASH and SESSION_SECRET from .env');
console.log('     into Netlify → Site configuration → Environment variables. Never paste them into chat.\n');
