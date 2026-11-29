'use strict';
// Agents that read AGENTS.md natively. fenceline can enforce hooks only where the runtime exposes a
// hook API, but the documents it writes (AGENTS.md at the root, nested ones per package) are read by
// all of these — so a repository set up by fenceline is useful to agents it cannot hook yet.
// Source: https://agents.md (checked 2026-11-29).
const AGENTS_MD_READERS = [
  { id: 'codex', label: 'Codex', note: 'native, hierarchical' },
  { id: 'cursor', label: 'Cursor', note: 'native alternative to .cursor/rules' },
  { id: 'gemini', label: 'Gemini CLI', note: 'via context.fileName or GEMINI.md import' },
  { id: 'copilot', label: 'GitHub Copilot', note: 'nearest AGENTS.md wins' },
  { id: 'amp', label: 'Amp', note: 'native' },
  { id: 'opencode', label: 'opencode', note: 'native' },
  { id: 'windsurf', label: 'Windsurf', note: 'native' },
  { id: 'zed', label: 'Zed', note: 'native' },
  { id: 'warp', label: 'Warp', note: 'project-scoped rules' },
  { id: 'junie', label: 'JetBrains Junie', note: 'native' },
  { id: 'devin', label: 'Devin', note: 'native' },
  { id: 'factory', label: 'Factory', note: 'native' },
  { id: 'jules', label: 'Jules', note: 'native' },
  { id: 'aider', label: 'Aider', note: 'read: AGENTS.md in .aider.conf.yml' },
  { id: 'goose', label: 'goose', note: 'native' },
  { id: 'roocode', label: 'Roo Code', note: 'native' },
  { id: 'kilo', label: 'Kilo Code', note: 'native' },
  { id: 'augment', label: 'Augment Code', note: 'native' },
  { id: 'ona', label: 'Ona', note: 'native' },
  { id: 'vs-code', label: 'VS Code', note: 'native' },
];

module.exports = { AGENTS_MD_READERS };
