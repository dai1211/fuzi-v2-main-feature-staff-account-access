import { randomBytes, scryptSync } from 'node:crypto';

if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
  console.error('Run this command in an interactive terminal.');
  process.exit(1);
}

process.stdout.write('Password (minimum 12 characters): ');
process.stdin.setRawMode(true);
process.stdin.resume();

let password = '';
let hasUnsupportedCharacters = false;
process.stdin.on('data', (input) => {
  for (const byte of input) {
    if (byte === 3) {
      process.stdout.write('\nCancelled.\n');
      process.exit(1);
    }
    if (byte === 10 || byte === 13) {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      if (hasUnsupportedCharacters) {
        console.error('Use ASCII characters for the password.');
        process.exit(1);
      }
      if ([...password].length < 12) {
        console.error('Password must contain at least 12 characters.');
        process.exit(1);
      }

      const salt = randomBytes(16);
      const hash = scryptSync(password, salt, 64, {
        N: 32768,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024,
      });
      console.log(`scrypt$${salt.toString('hex')}$${hash.toString('hex')}`);
      process.exit(0);
    }
    if (byte === 8 || byte === 127) {
      password = password.slice(0, -1);
      continue;
    }
    if (byte >= 32 && byte <= 126) password += String.fromCharCode(byte);
    else if (byte >= 127) hasUnsupportedCharacters = true;
  }
});
