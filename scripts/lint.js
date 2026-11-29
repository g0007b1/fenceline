'use strict';
// Zero-dependency syntax lint: `node --check` every JavaScript file we ship. Catches the class of
// mistake that tests only reach if the file happens to be required.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dirs = ['bin', 'src', 'hooks', 'presets', 'scripts', 'test'];
const files = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (fs.statSync(abs).isDirectory()) walk(abs);
    else if (name.endsWith('.js')) files.push(abs);
  }
}
for (const dir of dirs) {
  const abs = path.join(root, dir);
  if (fs.existsSync(abs)) walk(abs);
}
files.push(path.join(root, 'bin', 'fenceline.js'));

let failed = 0;
for (const file of [...new Set(files)]) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) { failed += 1; console.error(`✖ ${path.relative(root, file)}\n${r.stderr}`); }
}
if (failed) { console.error(`\n${failed} file(s) failed to parse.`); process.exit(1); }
console.log(`ok — ${new Set(files).size} JavaScript files parse.`);
