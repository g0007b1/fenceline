# Changelog

## 0.7.0 — policy you can prove

The release that makes the environment auditable, and stops the tool from ageing silently.

- **`fenceline verify`** — the missing half of `doctor`. Proves the setup instead of exercising samples: sha256 of every installed hook against the shipped version, every configured runtime wired and pointing at existing scripts, Claude `PreToolUse` guards carrying `onFailure:"block"`, gate commands resolving to real package scripts, runtime state ignored by git, and Gemini's context file actually importing AGENTS.md. `--json` for CI, `--sarif` for GitHub code scanning, `--strict` to fail on warnings, `--fix` to restore the shipped hooks and re-wire runtime configs. Exit `2` when the repository was never initialised.
- **`fenceline policy show | export | check`** — the effective policy as a reviewable document, a stable `fenceline/policy@1` JSON export for auditors, and native Claude `permissions.deny` rules for defense in depth. There is still one source of truth: `.fenceline/config.json`, committed and reviewed like code.
- **Claude Code plugin + marketplace** — `claude plugin marketplace add g0007b1/fenceline` installs the guard code once, with versioned updates and no settings-file surgery. Plugin hooks are inert in repositories that never ran `init`, and fail closed when a repository has `.fenceline/` but lost its policy. `npx fenceline plugin --install` does both steps.
- **Free first run** — `init` without `--agent` (and `-y`) is deterministic: scan, policy, docs, hooks, seconds, no API key. The wizard offers it first. `npx fenceline upgrade` runs the installed agent to replace the TODOs with verified facts; the paid diagnosis is an upgrade, not an entry fee.
- **Contract refresh against November 2026 docs**: Claude Code `onFailure:"block"` (a crashing guard no longer fails open), `.claude/commands` acknowledged as the legacy form of skills, Cursor's native import of Claude hooks plus concurrent-duplicate collapsing, Codex's `/hooks` trust gate surfaced at install, Gemini's non-existent `edit` tool removed and a `GEMINI.md` that imports AGENTS.md written for Gemini targets, and migrations protected from the `migrations/` path even without an ORM dependency.
- **Hardening**: `task` and the diagnosis verifier no longer build shell strings from task text, branch names or model-written commit ids — every `git`/`gh` call is `spawnSync` with an argv array. `verify` flags hooks modified after install.
- **GitHub Action** (`uses: g0007b1/fenceline@v0.7.0`) and a release workflow that publishes to npm with provenance.
- **Breaking**: Node ≥ 20. `fenceline init -y` no longer spends money by default; pass `--agent claude` for the diagnosis. Hook files installed by 0.6.x differ — run `fenceline verify --fix` (or `refresh --only hooks`) after upgrading.


## 0.6.0 — `fenceline task`: the environment does a job

- **`fenceline task "<text>"`** runs one business task through an agent runtime with the guardrails live: deterministic triage (HUMAN tasks are refused before any spend) → branch from the base (`agent/<slug>`) → the agent works with hooks denying protected paths and the stop hook re-running checks → fenceline re-runs the checks itself → commit with the agent's summary → draft PR with "How to test", checks, guardrail statistics (`--no-pr`, `--stay`, `--max-turns`, `--budget`, `--force`, `--allow-dirty`). The agent never commits or pushes.
- **Baseline-aware checks**: before the agent starts, the checks run on the untouched base; a check that already fails there is reported as pre-existing and only *new* error lines block the stop hook or the PR. Pre-existing failures in protected code no longer trap the agent.
- **Cheaper diagnosis**: reading-heavy phases default to `--area-model sonnet`; areas come from fragile zones and module roots (`src/features/x/`, `packages/x/`) instead of top-level directories; area agents get a focused evidence pack. Standard run on the demo repo: $14.26 → $6.07.
- **Deterministic verification before the critic**: every cited path / commit / script in the diagnosis is checked against the repo; unverifiable conventions become open questions, duplicates from parallel agents are merged, and the written docs are scanned for paths that do not exist so the review agent starts from facts.
- Enforce accepts only simple, existing, non-installing commands as stop-hook gates (no `npm ci && …`, no `build`), so `doctor` cannot fail on a gate the repo cannot run.
- `init --agent none` refuses to overwrite an agent-written environment without `--force`.

## 0.5.0 — agents do the diagnosis

The tool is now an orchestrator. `fenceline init` runs your agent runtime through evidence → diagnose → enforce → compose → review → prove, so the environment it writes is specific to the repository instead of a template with blanks.

- **Runners** drive agent CLIs non-interactively: Claude Code (`claude -p`, JSON-schema output, path-scoped tool permissions; verified), Cursor CLI, Codex, Gemini CLI (experimental). Zero dependencies — the CLIs are spawned, not imported.
- **Evidence pack**: deterministic facts (stack, checks, risky deps, git churn, tree, manifests, existing docs) as the agents' starting point.
- **Diagnosis** with a JSON Schema: purpose, architecture, entities + vocabulary, conventions with strength and evidence, fragile zones with invariants, protected paths, checks, safe tasks, landmines, open questions. `standard`/`deep` depth fan out per area and synthesize.
- **Enforce** turns the agent's protected globs / checks / branches / siblings into hook config; the hooks from 0.3 stay as the enforcement layer.
- **Compose** writes AGENTS.md, CLAUDE.md, rules, domain docs and the safe-list from the diagnosis, to an explicit quality bar; **review** (fresh agent) disproves and fixes; **prove** runs `doctor` and a canary task through the real runtime.
- `fenceline diagnose` (diagnosis only, `--json`), `--agent`, `--depth`, `--budget`, `--model`, `--skip-review`, `--skip-prove`; `--agent none` keeps the template mode.
- Fake runner + fixtures make the whole pipeline testable without an API key.

## 0.4.1

- `fenceline --help` / `-h` / `--version` work as the first argument.
- Windows: temp-dir detection handles 8.3 short names; CRLF-safe templates; `.gitattributes`.
- Renamed from agent-ready (npm similarity rule) — everything is `fenceline` now.

## 0.4.0 — you choose what gets installed

- **Interactive `init`** (readline, zero deps): stack preset, which runtimes (only detected ones pre-selected), strictness profile, components, read-only neighbours, base branch / prefix. `-y` or CI → defaults, no questions. `--dry-run` shows the plan.
- **Components**: `hooks`, `rules`, `commands`, `docs`, `domain-docs`, `templates`, `skill` via `--only` / `--skip`. Docs without hooks get an explicit "nothing is enforced" note.
- **Profiles** `strict` / `balanced` / `light` bundle `runChecksOnStop`, `maxStopAttempts`, tests-required, the review / docs-sync **gates** and the **strictness** knobs (`rmRecursive`, `secretsRead`, `inlineScripts`, `gitCheckoutPaths`: deny | ask | allow).
- `--no-review`, `--no-docs-sync`, `--check "<cmd>"`, `--protected-branches`, and **`fenceline config get|set`** for any knob afterwards; `fenceline runtimes` shows what is detected.
- `refresh` reuses the previous answers (runtimes, profile, components, siblings, branches, overridden checks); flags override.

## 0.3.0 — hardening after adversarial review

Every finding of an adversarial review became a regression test. Highlights:

- **Shell guard rewritten around a quote-aware command reader** (`hooks/lib/shell.js`): every write target (redirects, `cp` / `mv` / `tee` / `sed -i` / `rm` …) is expanded (`$VAR`, `~`), resolved through symlinks and `cd` chains, and classified exactly like an edit-tool write. Words inside quotes and heredocs never trigger rules.
- **`git push` is parsed**: refspecs (`HEAD:main`, `+main`, `--mirror`, `--delete`), bare `push` resolved against the current branch, protected names matched as whole refs — `feature/main-page` no longer trips it.
- **Stop hook runs the checks itself** for anything not honestly green; `|| true`, `echo npm run lint` and spoofed state files no longer count. Failing output is quoted back to the agent.
- **Fail-closed on tooling**: `.fenceline/**` and every runtime hook config are protected from edit tools and shell; an unparsable config denies everything.
- **Per-session state** (`.fenceline/state/<id>.json`); `SessionStart(compact|resume)` no longer wipes it. **Audit log** of every deny / ask.
- **`guard-read`**: secrets never enter the agent context; reading them from the shell asks.
- **Runtimes**: Cursor matchers and exit-code source corrected against current docs; Claude Code `SessionStart` matcher, `PowerShell`, `@AGENTS.md` import; **Codex** (hooks + `apply_patch` parsing), **Gemini CLI** and **GitHub Copilot** adapters (experimental).
- **Scanner**: fragile-zone score fixed (was NaN), commit subjects with `|` handled, `.env*` visible to the secrets signal, PEP 621 optional dependencies parsed, primary ecosystem chosen by evidence (Django + Tailwind stays Python), migrations module attached whenever an ORM is detected regardless of preset, monorepo as a layer on top of the language preset.
- Siblings are opt-in (`--siblings`), `.gitignore` entries live in a delimited block, unparsable runtime configs are never overwritten, managed-block corruption is refused, CLI validates its arguments, `/tmp` writable on macOS.
- Repo: SECURITY.md, issue / PR templates, CITATION, ADRs, `docs/why.md`, VHS tape, social preview.

## 0.2.0 — universal core

- **Stack-agnostic core.** Ecosystem detectors for Node, Python (uv / poetry / pipenv / pip), Go, Rust and Makefile / justfile / Taskfile repos. Checks are full shell commands (`uv run ruff check .`, `go vet ./...`, `cargo clippy`), not npm script names.
- **Presets as data directories.** `presets/<id>/preset.js` + `rules/`, all extending `presets/_base`. New presets: `node`, `python`, `go`, `rust`. Expo-specific material lives only in `presets/expo/`.
- **Codex adapter** (docs-only, explicit "not enforced" banner) next to Cursor and Claude Code. Claude Code rules are now path-scoped (`paths:` frontmatter).
- **Slash commands** installed per runtime: `/fenceline-review`, `/fenceline-pr`, `/fenceline-handoff`, `/fenceline-domain-doc`, `/fenceline-triage`.
- **`fenceline triage`** — deterministic auto / needs-ac / human verdict from the repo's own risk zones, protected paths, fragile zones and keyword heuristics; scriptable exit codes.
- **`fenceline doctor`** now also simulates a full session through the stop-hook on a scratch state file, and tests sibling-repo guards for the repo's actual siblings.
- **`fenceline uninstall`** — exact inverse of init; `--docs` strips managed blocks.
- **`fenceline skill`** — installs the skill into `.agents/skills` / `.claude/skills`.
- Hooks: runtime passed as `--runtime` argv (Windows-friendly); sibling repos read-only from the shell with a read-only command allow-list; temp dirs writable; a code edit after review re-arms the gates; richer failure markers for runtimes without exit codes.
- Scanner: risk signals for jobs / queues and outbound email; cross-ecosystem dependency matching; test and docs directories excluded from fragile zones; source paths preferred over test paths as evidence.
- Docs: ADR template, "Task intake" section in AGENTS.md, "How to ask for a change" in CLAUDE.md.

## 0.1.0

- Initial extraction: scan, init / refresh, check, doctor; Cursor + Claude Code adapters; expo / react-web / node-api / monorepo / generic presets; managed-block docs; fragile zones from git churn; the skill.
