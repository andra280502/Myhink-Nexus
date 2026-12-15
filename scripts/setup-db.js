import 'dotenv/config';
import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';

const required = ['DB_HOST', 'DB_USER', 'DB_NAME'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing environment values: ${missing.join(', ')}. Copy .env.example to .env first.`);
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  multipleStatements: true,
  charset: 'utf8mb4'
});
try {
  const schema = await fs.readFile(new URL('../sql/schema.sql', import.meta.url), 'utf8');
  await connection.query(schema);
  console.log(`Schema applied to database "${process.env.DB_NAME}".`);
} finally { await connection.end(); }
