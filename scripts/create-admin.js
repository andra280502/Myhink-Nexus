import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve .env beside the project package, not relative to whichever directory ran npm/node.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(projectRoot, '.env');
const envResult = dotenv.config({ path: envPath });
if (envResult.error && envResult.error.code !== 'ENOENT') throw envResult.error;
const fileValues = envResult.parsed || {};
// For this explicit bootstrap command, values in the project .env are authoritative.
// This prevents an unrelated stale ADMIN_PASSWORD inherited by npm/shell from masking them.
const configured = (key) => Object.hasOwn(fileValues, key) ? fileValues[key] : process.env[key];

const username = String(configured('ADMIN_USERNAME') ?? '').trim();
const email = String(configured('ADMIN_EMAIL') ?? '').trim().toLowerCase();
// Do not trim passwords: spaces can be intentional password characters.
const password = String(configured('ADMIN_PASSWORD') ?? '');
const rawEnv = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const passwordLine = rawEnv.split(/\r?\n/).find((line) => line.trimStart().startsWith('ADMIN_PASSWORD=')) || '';
const passwordValueInFile = passwordLine.slice(passwordLine.indexOf('=') + 1).trimStart();
const passwordIsQuoted = passwordValueInFile.startsWith('"') || passwordValueInFile.startsWith("'");
const passwordHasUnquotedComment = !passwordIsQuoted && passwordValueInFile.includes('#');
const issues = [];
if (username.length < 3 || username.length > 40) issues.push('ADMIN_USERNAME must be 3–40 characters');
const emailParts = email.split('@');
if (emailParts.length !== 2 || !emailParts[0] || !emailParts[1]?.includes('.') || emailParts[1].startsWith('.') || emailParts[1].endsWith('.') || email.length > 254 || /\s/.test(email)) {
  issues.push('ADMIN_EMAIL must be a valid email address');
}
if (passwordHasUnquotedComment) issues.push('ADMIN_PASSWORD contains an unquoted #; quote the password value in .env');
if (password.length < 12 || password.length > 72) issues.push(`ADMIN_PASSWORD must be 12–72 characters (currently ${password.length})`);
if (issues.length) throw new Error(`${issues.join('; ')}. Check ${envPath} (or the environment variables passed to this process). Password content is not shown.`);

const { pool } = await import('../src/database.js');
const passwordHash = await bcrypt.hash(password, Math.min(14, Math.max(10, Number(process.env.BCRYPT_ROUNDS) || 12)));
try {
  await pool.execute(
    'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), password_hash = VALUES(password_hash)',
    [username, email, passwordHash, 'admin']
  );
  console.log(`Admin account "${username}" is ready. Password is not printed.`);
} finally { await pool.end(); }
