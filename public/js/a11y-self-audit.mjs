import fs from 'node:fs';

const pages = ['public/admin.html', 'public/dashboard.html', 'public/detail.html'];
const failures = [];
for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
    const src = tag.match(/\bsrc\s*=\s*(['"])(.*?)\1/i)?.[2] || '';
    if (!src.trim()) failures.push(`${file}: img has empty src`);
  }
}
const css = fs.readFileSync('public/css/style.css', 'utf8');
if (!/\.detail-subtitle,\s*\.synopsis\s*\{[^}]*font-size:\s*15px/s.test(css)) failures.push('detail description type floor missing');
if (/\.store-table\s+th\s*\{[^}]*font-size:\s*9px/s.test(css)) failures.push('store table headers still below 11px');
console.log(JSON.stringify({ failures, pagesChecked: pages.length }));
if (failures.length) process.exitCode = 1;
