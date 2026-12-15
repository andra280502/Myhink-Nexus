import fs from 'node:fs';

const pages = ['public/index.html', 'public/search.html', 'public/detail.html', 'public/dashboard.html', 'public/admin.html'];
const scriptIds = new Map([
  ['public/index.html', 'public/js/app.js'],
  ['public/search.html', 'public/js/search.js'],
  ['public/detail.html', 'public/js/detail.js'],
  ['public/dashboard.html', 'public/js/dashboard.js'],
  ['public/admin.html', 'public/js/admin.js']
]);
let failures = 0;
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8');
  const entry = html.match(/<script type="module" src="([^"]+)"/);
  const modulePath = entry?.[1];
  const scriptPath = modulePath ? `public/${modulePath.replace('./', '')}` : '';
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (!scriptPath || scriptPath !== scriptIds.get(page)) { console.log(JSON.stringify({ page, unexpectedScript: scriptPath })); failures += 1; continue; }
  const script = fs.readFileSync(scriptPath, 'utf8');
  const references = [...script.matchAll(/\$\('([^']+)'\)/g)].map((match) => match[1]);
  const missingIds = [...new Set(references.filter((id) => !ids.includes(id)))];
  const imports = [...script.matchAll(/(?:from\s+|import\s*\()\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
  const unresolved = imports.filter((specifier) => specifier.startsWith('./') && !fs.existsSync(`public/js/${specifier.slice(2)}`));
  const result = { page, duplicateIds: duplicates, missingIds, unresolvedImports: unresolved };
  console.log(JSON.stringify(result));
  if (duplicates.length || missingIds.length || unresolved.length) failures += 1;
}
const loadExports = async (modulePath) => {
  const module = await import(new URL(modulePath, import.meta.url));
  return new Set(Object.keys(module));
};
const exportsByModule = {
  api: await loadExports('./api.js'),
  'auth-rating': await loadExports('./auth-rating.js')
};
for (const scriptPath of [...scriptIds.values()]) {
  const script = fs.readFileSync(scriptPath, 'utf8');
  for (const match of script.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\/(api|auth-rating)\.js['"]/g)) {
    const importedNames = match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0]);
    const missing = importedNames.filter((name) => !exportsByModule[match[2]].has(name));
    if (missing.length) { console.log(JSON.stringify({ scriptPath, undefinedExports: missing, module: match[2] })); failures += 1; }
  }
}
if (failures) process.exitCode = 1;

