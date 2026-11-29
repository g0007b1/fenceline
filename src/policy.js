'use strict';
// `fenceline policy`: read the effective policy as a reviewable document, export it to another
// agent's native format, or check that what is installed still matches it.
// The policy itself lives in .fenceline/config.json — committed, diffable, and the single source of
// truth for every runtime. There is deliberately no second YAML file to drift from it.
const fs = require('fs');
const path = require('path');

function load(root) {
  const file = path.join(root, '.fenceline', 'config.json');
  if (!fs.existsSync(file)) throw new Error('No .fenceline/config.json — run `npx fenceline init` first.');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function effective(root) {
  const cfg = load(root);
  return {
    version: cfg.version,
    preset: cfg.preset,
    profile: cfg.profile,
    generatedAt: cfg.generatedAt,
    generatedBy: cfg.generatedBy || 'fenceline init',
    runtimes: cfg.runtimes || [],
    protectedWrites: (cfg.denyWrite || []).map((p) => ({ label: p.label || p.source, pattern: p.source, path: p.path || null, from: p.from || 'preset' })),
    protectedReads: (cfg.denyRead || []).map((p) => ({ label: p.label || p.source, pattern: p.source, path: p.path || null })),
    checks: (cfg.checks || []).map((c) => ({ id: c.id, command: c.command })),
    branches: cfg.protectedBranches || [],
    siblings: cfg.siblings || [],
    gates: cfg.gates || {},
    strictness: cfg.strictness || {},
    trust: { failClosed: cfg.failClosed !== false, maxStopAttempts: cfg.maxStopAttempts || 4, nativePermissions: cfg.nativePermissions !== false },
  };
}

function show(root) {
  const p = effective(root);
  const L = [];
  L.push(`\nfenceline policy — ${path.basename(root)}`);
  L.push(`  preset ${p.preset} · profile ${p.profile} · config v${p.version} · ${p.generatedBy} · ${p.generatedAt || 'unknown date'}\n`);
  L.push(`  Runtimes: ${p.runtimes.join(', ') || 'none'}`);
  L.push(`  Fail closed: ${p.trust.failClosed ? 'yes' : 'NO'} · stop attempts ${p.trust.maxStopAttempts} · native permissions ${p.trust.nativePermissions ? 'on' : 'off'}\n`);
  L.push(`  Protected writes (${p.protectedWrites.length})`);
  const w = Math.max(...p.protectedWrites.map((x) => x.label.length), 10);
  for (const x of p.protectedWrites) L.push(`    ${x.label.padEnd(w)}  ${x.path ? x.path + '  ' : ''}${x.from === 'diagnosis' ? '(diagnosis)' : ''}`);
  if (p.protectedReads.length) {
    L.push(`\n  Protected reads (${p.protectedReads.length})`);
    for (const x of p.protectedReads) L.push(`    ${x.label}`);
  }
  L.push(`\n  Gates (run by the stop hook)`);
  if (!p.checks.length) L.push('    none — NOTHING IS GATED');
  for (const c of p.checks) L.push(`    ${c.id.padEnd(10)}  ${c.command}`);
  L.push(`\n  Protected branches: ${p.branches.join(', ')}`);
  if (p.siblings.length) L.push(`  Read-only siblings: ${p.siblings.join(', ')}`);
  L.push(`  Gates: review ${p.gates.review !== false ? 'on' : 'off'} · docs-sync ${p.gates.docsSync !== false ? 'on' : 'off'}`);
  L.push(`  Strictness: ${Object.entries(p.strictness).map(([k, v]) => `${k}=${v}`).join(' · ')}\n`);
  L.push(`  Source: .fenceline/config.json — commit it; review changes like code.\n`);
  return L.join('\n');
}

// A stable, tool-neutral document for auditors and CI. No regexes are lost: source is included.
function exportJson(root) {
  const p = effective(root);
  return {
    schema: 'fenceline/policy@1',
    generatedAt: new Date().toISOString(),
    repository: path.basename(root),
    ...p,
  };
}

// Claude Code native rules for the literal paths. Built-in tooling/secret rules are also written by
// init; diagnosis globs are included when the diagnosis named a literal path.
function exportClaude(root) {
  const cfg = load(root);
  const literal = (cfg.denyWrite || []).filter((p) => p.path).map((p) => p.path);
  const base = ['.env', '.envrc', '.fenceline/**', '.claude/settings.json', '.claude/settings.local.json', '.cursor/hooks.json', '.codex/hooks.json', '.gemini/settings.json', '.github/hooks/**'];
  const edit = [...new Set([...base, ...literal])].map((p) => `Edit(/${p.replace(/^\.?\//, '')})`);
  const read = [...new Set(['.env', '.envrc', '.fenceline/**', ...(cfg.denyRead || []).filter((p) => p.path).map((p) => p.path)])].map((p) => `Read(/${p.replace(/^\.?\//, '')})`);
  return {
    permissions: { deny: [...edit, ...read] },
    _notes: [
      'This snippet is defense in depth: the fenceline hooks already deny these paths.',
      'Merge permissions.deny into .claude/settings.json, or run `fenceline refresh --only hooks` which writes the built-in rules.',
      'Literal paths only — arbitrary policy regexes stay in .fenceline/config.json and the hooks.',
    ],
  };
}

function check(root) {
  return require('./verify').verify(root, {});
}

module.exports = { load, effective, show, exportJson, exportClaude, check };
