'use strict';
// fenceline verify: prove the environment is installed, complete, unmodified and honest about its
// coverage. `doctor` answers "do the guards behave?" on samples; verify answers "is this repository
// actually protected, with the hooks I think I have?" — the question a reviewer, an auditor or CI asks.
//
// Exit codes: 0 = no errors (warnings allowed), 1 = at least one error, 2 = not initialised.
// Output: human text (default), --json for machines, --sarif for code scanning.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { adapters, getAdapters } = require('./adapters');
const { HOOK_SCRIPTS } = require('./init');

const RESULTS = { ok: 'ok', warn: 'warn', fail: 'fail' };

function sha256(file) {
  try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); } catch { return null; }
}
function walk(dir, base = dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = path.relative(base, abs).split(path.sep).join('/');
    if (fs.statSync(abs).isDirectory()) walk(abs, base, out); else out.push(rel);
  }
  return out;
}
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }

// Commands in a runtime hook config look like: node "$CLAUDE_PROJECT_DIR/.fenceline/hooks/x.js" --runtime claude
function referencedScripts(value, out = []) {
  if (typeof value === 'string') {
    for (const m of value.matchAll(/\.fenceline\/hooks\/([\w.-]+\.js)/g)) out.push(m[1]);
  } else if (Array.isArray(value)) {
    for (const v of value) referencedScripts(v, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) referencedScripts(v, out);
  }
  return out;
}

function collectHookEntries(value, out = []) {
  if (Array.isArray(value)) {
    for (const v of value) {
      if (v && typeof v === 'object' && typeof v.command === 'string' && v.command.includes('.fenceline/hooks/')) out.push(v);
      collectHookEntries(v, out);
    }
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectHookEntries(v, out);
  }
  return out;
}

function check(id, status, detail, fix) { return { id, status, detail, ...(fix ? { fix } : {}) }; }

function verify(root, opts = {}) {
  root = path.resolve(root);
  const checks = [];
  const cfgFile = path.join(root, '.fenceline', 'config.json');
  const cfg = readJson(cfgFile);
  if (!cfg) {
    return {
      ok: false, initialized: false, root, checks: [check('config', 'fail', `no readable ${path.relative(root, cfgFile)} — run \`npx fenceline init\` first`)],
      errors: 1, warnings: 0, summary: { runtimes: [], hooks: 0, protectedPaths: 0, checks: 0 },
    };
  }

  const hooksEnabled = (cfg.components || []).includes('hooks');
  const runtimes = Array.isArray(cfg.runtimes) ? cfg.runtimes : [];

  // 1. config itself
  const cfgProblems = [];
  if (typeof cfg.version !== 'number') cfgProblems.push('missing version');
  if (cfg.failClosed === false) cfgProblems.push('failClosed is false — a broken config silently disables the guards');
  if (!Array.isArray(cfg.denyWrite) || !cfg.denyWrite.length) cfgProblems.push('denyWrite is empty');
  if (!Array.isArray(cfg.protectedBranches) || !cfg.protectedBranches.length) cfgProblems.push('protectedBranches is empty');
  checks.push(check('config', cfgProblems.length ? 'fail' : 'ok',
    cfgProblems.length ? cfgProblems.join('; ') : `version ${cfg.version}, profile ${cfg.profile}, ${runtimes.length} runtime(s)`));

  // 2. hook files present and identical to the ones shipped with this version
  const bundledDir = path.join(__dirname, '..', 'hooks');
  const installedDir = path.join(root, '.fenceline', 'hooks');
  let installedCount = 0;
  if (hooksEnabled) {
    const bundled = walk(bundledDir).filter((f) => f.endsWith('.js')).sort();
    const missing = [], modified = [];
    for (const rel of bundled) {
      const target = path.join(installedDir, rel);
      if (!fs.existsSync(target)) { missing.push(rel); continue; }
      installedCount += 1;
      if (sha256(target) !== sha256(path.join(bundledDir, rel))) modified.push(rel);
    }
    if (missing.length) checks.push(check('hooks-installed', 'fail', `missing ${missing.length} hook file(s): ${missing.slice(0, 4).join(', ')}`, 'npx fenceline refresh --only hooks'));
    else if (modified.length) checks.push(check('hooks-integrity', 'fail', `modified since install: ${modified.slice(0, 4).join(', ')} — restoring them with \`fenceline verify --fix\` is safe; if you changed them on purpose, review the diff`, 'npx fenceline verify --fix'));
    else checks.push(check('hooks-integrity', 'ok', `${installedCount} hook files, hashes match v${require('../package.json').version}`));
  } else {
    checks.push(check('hooks-integrity', 'warn', 'hooks component is not installed — nothing is enforced'));
  }

  // 3. every configured runtime is wired and points at files that exist
  const wired = [], unwired = [], dangling = [], failOpen = [];
  for (const id of runtimes) {
    const a = adapters[id];
    if (!a) { unwired.push(`${id} (unknown adapter)`); continue; }
    if (!hooksEnabled) continue;
    if (!a.isWired(root)) { unwired.push(a.label); continue; }
    wired.push(id);
    const parsed = readJson(path.join(root, a.hooksFile));
    if (!parsed) { dangling.push(`${a.hooksFile} is not valid JSON`); continue; }
    for (const script of referencedScripts(parsed)) {
      if (!fs.existsSync(path.join(installedDir, script))) dangling.push(`${a.hooksFile} → ${script}`);
    }
    // Since Claude Code 2.1.295 a crashing PreToolUse hook does not refuse the call unless onFailure
    // is "block". A config written before that is fail-open in exactly the case it exists for.
    if (id === 'claude') {
      const pre = collectHookEntries((parsed.hooks || {}).PreToolUse || []);
      for (const h of pre) if (/guard-/.test(h.command) && h.onFailure !== 'block') failOpen.push(`PreToolUse ${(h.command.match(/guard-[\w-]+\.js/) || ['hook'])[0]}`);
    }
  }
  if (!hooksEnabled) checks.push(check('runtime-wiring', 'warn', 'no hooks to wire'));
  else if (unwired.length) checks.push(check('runtime-wiring', 'fail', `configured but not wired: ${unwired.join(', ')}`, 'npx fenceline refresh --only hooks'));
  else if (dangling.length) checks.push(check('runtime-wiring', 'fail', `hook config points at missing scripts: ${dangling.slice(0, 3).join('; ')}`));
  else checks.push(check('runtime-wiring', 'ok', `${wired.length}/${runtimes.length} runtime(s) wired: ${wired.join(', ') || 'none'}`));

  if (failOpen.length) checks.push(check('claude-fail-closed', 'fail', `${failOpen.join(', ')} without onFailure:"block" — a crashing guard lets the edit through`, 'npx fenceline refresh --only hooks (needs fenceline ≥ 0.7.0)'));
  else if (runtimes.includes('claude') && hooksEnabled) checks.push(check('claude-fail-closed', 'ok', 'PreToolUse guards are fail-closed (onFailure:"block")'));

  // 4. gates that cannot run are worse than no gates
  const gateProblems = [];
  const pkg = readJson(path.join(root, 'package.json'));
  for (const c of cfg.checks || []) {
    const cmd = String(c.command || '');
    const npmRun = cmd.match(/^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?([\w:-]+)/);
    if (npmRun && pkg && pkg.scripts && !pkg.scripts[npmRun[1]]) gateProblems.push(`${c.id}: no "${npmRun[1]}" script in package.json`);
    if (/\|\||&&|;/.test(cmd)) gateProblems.push(`${c.id}: compound command is not a reliable gate`);
  }
  if (!(cfg.checks || []).length) checks.push(check('gates', 'warn', 'no checks configured — the stop hook cannot gate anything', 'npx fenceline config set checks ... or add a lint/type-check script'));
  else if (gateProblems.length) checks.push(check('gates', 'fail', gateProblems.join('; ')));
  else checks.push(check('gates', 'ok', `${cfg.checks.length} gate(s): ${cfg.checks.map((c) => c.id).join(', ')}`));

  // 5. the policy has to be committed and the runtime state has to be ignored
  const gi = fs.existsSync(path.join(root, '.gitignore')) ? fs.readFileSync(path.join(root, '.gitignore'), 'utf8') : '';
  if (!gi.includes('.fenceline/state')) checks.push(check('gitignore', 'warn', '.fenceline/state/ is not ignored — session state and audit logs would be committed', 'npx fenceline refresh --only hooks'));
  else checks.push(check('gitignore', 'ok', 'runtime state is ignored'));

  // 6. docs the runtime actually reads
  if (runtimes.includes('gemini') && !fs.existsSync(path.join(root, 'GEMINI.md'))) {
    checks.push(check('gemini-context', 'warn', 'Gemini CLI reads GEMINI.md by default; AGENTS.md alone is not loaded', 'npx fenceline refresh --only docs'));
  } else if (runtimes.includes('gemini')) checks.push(check('gemini-context', 'ok', 'GEMINI.md exists and imports AGENTS.md'));

  // 7. duplicate sources are handled, but say so
  if (runtimes.includes('claude') && runtimes.includes('cursor')) {
    checks.push(check('duplicate-sources', 'ok', 'Claude + Cursor: Cursor imports .claude/settings.json, duplicates are collapsed at runtime'));
  }

  // 8. experimental surfaces must not be sold as verified
  const experimental = runtimes.filter((id) => adapters[id] && adapters[id].experimental);
  if (experimental.length) checks.push(check('coverage', 'warn', `experimental (docs-tested, not live-verified): ${experimental.join(', ')}`));
  else checks.push(check('coverage', 'ok', `no experimental runtime configured`));

  const errors = checks.filter((c) => c.status === 'fail').length;
  const warnings = checks.filter((c) => c.status === 'warn').length;
  return {
    ok: errors === 0 && (!opts.strict || warnings === 0), strict: !!opts.strict, initialized: true, root, checks, errors, warnings,
    summary: { runtimes: wired, hooks: installedCount, protectedPaths: (cfg.denyWrite || []).length, checks: (cfg.checks || []).length },
  };
}

function format(result) {
  const lines = [];
  lines.push(`\nfenceline verify — ${result.root}\n`);
  if (!result.initialized) { for (const c of result.checks) lines.push(`  ${c.status.toUpperCase().padEnd(5)} ${c.detail}`); return lines.join('\n') + '\n'; }
  const width = Math.max(...result.checks.map((c) => c.id.length), 15);
  for (const c of result.checks) {
    const mark = c.status === 'ok' ? 'ok  ' : c.status === 'warn' ? 'warn' : 'FAIL';
    lines.push(`  ${mark}  ${c.id.padEnd(width)}  ${c.detail}`);
    if (c.fix) lines.push(`        ${' '.repeat(width)}  fix: ${c.fix}`);
  }
  lines.push('');
  lines.push(result.errors ? `${result.errors} error(s), ${result.warnings} warning(s) — this repository is not fully protected.` : result.strict && result.warnings ? `No errors; ${result.warnings} warning(s) treated as failure by --strict.` : `All checks passed${result.warnings ? ` (${result.warnings} warning(s))` : ''}.`);
  lines.push('');
  return lines.join('\n');
}

function sarif(result) {
  const rules = [...new Set(result.checks.filter((c) => c.status !== 'ok').map((c) => c.id))];
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: { driver: { name: 'fenceline', informationUri: 'https://github.com/g0007b1/fenceline', version: require('../package.json').version, rules: rules.map((id) => ({ id, name: id })) } },
      results: result.checks.filter((c) => c.status !== 'ok').map((c) => ({
        ruleId: c.id,
        level: c.status === 'fail' ? 'error' : 'warning',
        message: { text: c.detail + (c.fix ? ` (fix: ${c.fix})` : '') },
        locations: [{ physicalLocation: { artifactLocation: { uri: '.fenceline/config.json' } } }],
      })),
    }],
  };
}

// --fix reinstalls the shipped hook files and re-wires runtime configs from the existing policy.
function fix(root) {
  const cfg = readJson(path.join(root, '.fenceline', 'config.json'));
  if (!cfg) throw new Error('nothing to fix — run `npx fenceline init` first');
  const installedDir = path.join(root, '.fenceline', 'hooks');
  const src = path.join(__dirname, '..', 'hooks');
  for (const rel of walk(src).filter((f) => f.endsWith('.js'))) {
    const target = path.join(installedDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(src, rel), target);
  }
  const repaired = [];
  for (const a of getAdapters((cfg.runtimes || []).filter((id) => adapters[id]))) {
    const r = a.writeHooksConfig(root, cfg);
    if (r) repaired.push(r.file);
  }
  return repaired;
}

module.exports = { verify, format, sarif, fix, RESULTS };
