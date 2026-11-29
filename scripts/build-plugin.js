'use strict';
// Builds the Claude Code plugin from the single source of truth (hooks/, skill/) so the plugin can
// never drift from the hooks that `fenceline init` copies into a repository.
//   node scripts/build-plugin.js          rewrite plugin/ and .claude-plugin/marketplace.json
//   node scripts/build-plugin.js --check  fail if the committed plugin is stale (CI)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const plugin = path.join(root, 'plugin');
const check = process.argv.includes('--check');
const problems = [];

function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function same(a, b) { return fs.existsSync(a) && fs.existsSync(b) && hash(a) === hash(b); }
function copy(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (check) { if (!same(src, dest)) problems.push(path.relative(root, dest)); return; }
  fs.copyFileSync(src, dest);
}
function list(dir, base = dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (fs.statSync(abs).isDirectory()) list(abs, base, out);
    else out.push(path.relative(base, abs).split(path.sep).join('/'));
  }
  return out;
}

const hookCmd = (script) => `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${script}" --runtime claude --plugin`;
const entry = (matcher, script, extra) => ({
  ...(matcher ? { matcher } : {}),
  hooks: [{ type: 'command', command: hookCmd(script), ...(extra || {}) }],
});
const guard = (matcher, script) => entry(matcher, script, { onFailure: 'block', timeout: 60 });

const hooksJson = {
  hooks: {
    SessionStart: [entry('startup|clear|resume|compact', 'session-start.js')],
    PreToolUse: [guard('Write|Edit|NotebookEdit', 'guard-write.js'), guard('Read', 'guard-read.js'), guard('Bash|PowerShell', 'guard-shell.js')],
    PostToolUse: [entry('Write|Edit|NotebookEdit', 'track-edit.js'), entry('Bash|PowerShell', 'track-checks.js')],
    Stop: [entry(null, 'ensure-checks.js', { timeout: 900 })],
  },
};

const pluginJson = {
  name: 'fenceline',
  version: pkg.version,
  description: 'Repository policy for coding agents: hooks that deny protected paths, keep secrets out of context, and run the repo\'s checks before the agent can finish.',
  author: { name: 'Dmitry Izgagin', url: 'https://github.com/g0007b1' },
  homepage: 'https://github.com/g0007b1/fenceline',
  repository: 'https://github.com/g0007b1/fenceline',
  license: 'MIT',
  keywords: ['hooks', 'guardrails', 'agents', 'policy', 'protected-paths'],
};

const marketplace = {
  name: 'fenceline',
  owner: { name: 'Dmitry Izgagin', url: 'https://github.com/g0007b1' },
  plugins: [{ name: 'fenceline', source: './plugin', description: pluginJson.description, version: pkg.version }],
};

// 1. hook implementation
for (const rel of list(path.join(root, 'hooks')).filter((f) => f.endsWith('.js'))) {
  copy(path.join(root, 'hooks', rel), path.join(plugin, 'hooks', rel));
}
// 2. skill (the procedure an agent follows when a repo is not initialised yet)
for (const rel of list(path.join(root, 'skill', 'fenceline'))) {
  copy(path.join(root, 'skill', 'fenceline', rel), path.join(plugin, 'skills', 'fenceline', rel));
}
// 3. manifests
for (const [file, value] of [
  [path.join(plugin, 'hooks', 'hooks.json'), hooksJson],
  [path.join(plugin, '.claude-plugin', 'plugin.json'), pluginJson],
  [path.join(root, '.claude-plugin', 'marketplace.json'), marketplace],
]) {
  const text = JSON.stringify(value, null, 2) + '\n';
  if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) problems.push(path.relative(root, file)); }
  else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
}

if (check && problems.length) {
  console.error(`plugin/ is out of date (${[...new Set(problems)].length} file(s)):\n  ${[...new Set(problems)].join('\n  ')}\nRun: node scripts/build-plugin.js`);
  process.exit(1);
}
if (!check) console.log(`plugin built for ${pkg.name}@${pkg.version}`);
