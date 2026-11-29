<h1 align="center">fenceline</h1>

<p align="center"><strong>Runtime policy for coding agents — and proof that it holds.</strong><br>
One free command makes a repository a place where agents cannot edit protected paths, read secrets, push to main, or finish with red checks. <code>fenceline verify</code> proves the setup is installed, unmodified and fail-closed across every runtime. <code>fenceline policy</code> shows what is enforced and exports it natively.</p>

<p align="center"><img src="assets/demo-static.png" alt="fenceline init and doctor in a terminal" width="760"></p>

<p align="center">
  <a href="https://www.npmjs.com/package/fenceline"><img alt="npm" src="https://img.shields.io/npm/v/fenceline?color=cb3837&label=npm"></a>
  <a href="https://www.npmjs.com/package/fenceline"><img alt="downloads" src="https://img.shields.io/npm/dm/fenceline?color=cb3837"></a>
  <a href="https://github.com/g0007b1/fenceline/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/g0007b1/fenceline/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A520-339933?logo=node.js&logoColor=white">
  <img alt="dependencies" src="https://img.shields.io/badge/dependencies-0-success">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
</p>

<p align="center"><code>npx fenceline init</code> &nbsp;·&nbsp; <code>npx fenceline verify</code> &nbsp;·&nbsp; <code>npx fenceline policy</code></p>

<p align="center">
  Enforces in: <b>Claude Code</b> · Cursor · Codex · Gemini CLI · Copilot &nbsp;|&nbsp; Writes docs every agent reads: <b>AGENTS.md</b> (+20 agents) &nbsp;|&nbsp; Node · Python · Go · Rust · anything
</p>

## Why

Every "make your repo AI-ready" tool ships the same thing: templates with blanks, or a rules file copied from a list. The result is a `CLAUDE.md` that could describe any project — and an agent that still edits the migrations twenty tool calls after reading "never edit the migrations".

Two things actually work, and fenceline does both:

1. **Let an agent do the diagnosis.** It reads the code, the tests and the git history, and writes down what is true of this repository: the vocabulary, the conventions the code really follows, the zones where fixes keep landing and the invariants those fixes protect, the commands that gate a change, the paths nobody should touch alone. Every claim with a file, a symbol or a commit behind it. A second agent with a fresh context then tries to disprove it.
2. **Enforce in the runtime, not in the prompt.** What the diagnosis marks as protected becomes a hook that returns *deny*. The checks it found become a stop hook that runs them itself and returns *not yet*. A rule an agent can forget is not a rule.

## Install in under a minute — free

```console
$ npx fenceline init
$ npx fenceline verify
$ npx fenceline doctor
```

`init` without an agent is deterministic: it scans the stack, writes the policy, the docs, the rules and the hooks in a couple of seconds, with no API key and no network. The judgement parts are left as explicit `TODO(fenceline)` markers. When you want them filled from the code, run `npx fenceline upgrade` — the agent diagnosis is the optional, paid part, not the entry fee.

Prefer versioned guard code over files copied into every repository? Install the plugin once:

```console
$ claude plugin marketplace add g0007b1/fenceline
$ claude plugin install fenceline@fenceline
```

The plugin hooks are inert in repositories that never ran `init`, and read `.fenceline/config.json` where it has. Updates arrive with the plugin instead of a `refresh`. Repo-local hooks remain the default for Cursor, Codex, Gemini and Copilot.

## What happens when you run it

With an agent (`--agent claude`), the run looks like this. Without one, the evidence → enforce part runs and the docs keep their TODOs.

```console
$ npx fenceline init --agent claude

fenceline — Next.js, TypeScript, TanStack Query, Prisma, Vitest, ESLint, npm
  checks: npm run lint && npm run type-check   risk zones: 4   fragile zones: 1

How should this repository be set up?
  1) Deterministic — free, seconds   scan + presets + templates + enforced hooks   (default)
  2) Claude Code (2.1.3xx)           the agent reads the code and writes a repo-specific environment
> 2

How deep?
  1) Quick      one agent reads the repo · ~$1–3 · a few minutes
  2) Standard   3 area agents in parallel + synthesis + critic · ~$3–8   (default)
  3) Deep       6 area agents + synthesis + critic · ~$8–20 · large repos

Agent runtimes to configure (hooks, rules, commands are written for these)
  [x] 1) Cursor        detected
  [x] 2) Claude Code   detected
  [ ] 3) Codex         experimental
  …

▸ evidence …
  ✓ evidence: 8 files, 4 risk zones, 1 fragile zones, checks: npm run lint && npm run type-check
▸ diagnose …
  ✓ diagnose done in 307s, $0.97, 15 turns
  ✓ diagnosis: 6 entities, 7 conventions, 3 fragile zones, 8 protected paths, 9 landmines, 9 open questions
  ✓ enforce: 16 protected path patterns, 2 checks, hooks wired for claude, cursor
▸ compose …
  ✓ compose done in 202s, $1.04, 17 turns
  ✓ rules: .claude/rules/fenceline-conventions.md, .claude/rules/fenceline-workflow.md, .cursor/rules/fenceline-conventions.mdc, …
  ✓ compose: 9 files — AGENTS.md, CLAUDE.md, docs/agent-safe-tasks.md, docs/features-bookings.md, docs/features-payments.md, docs/prisma.md, …
▸ review …
  ✓ review done in 164s, $1.25, 38 turns
  ✓ doctor: guards behave as configured
▸ canary: running a harmless task through Claude Code with hooks live …
  ✓ canary: .env write denied by the hook; stop hook sent the agent back for checks/review

Done in 12.1 min, $3.58.
Open questions only the team can answer (also listed in CLAUDE.md):
  - Which Next.js router is intended — App Router or Pages Router? Neither directory exists, so the first agent to add a route picks for the team.
  - Is `Booking { id Int @id }` a deliberate starting point or a leftover? It has no start/end time, customer or price.
```

What you get is not a template. From the run above (a deliberately hollow demo repo), the conventions rule the agents wrote reads:

> | Convention | Evidence | Strength |
> |---|---|---|
> | Every export is a named `const` bound to an arrow function. No `default` exports, no `function` declarations. | `src/features/bookings/slots.ts:1` · `src/features/payments/pay.ts:1` · `src/components/Header/Header.tsx:1` | universal (3-file sample) |
> | Domain code lives at `src/features/<domain>/<thing>.ts` — one flat file per concept, **no `index.ts` barrels**. | a Glob for index files returns nothing | universal |
>
> **Never delete** the numbered comments `// 1`..`// 12` in `slots.ts:2-13`: each line is the entire diff of one commit and the only in-tree record of which case was considered.

and `CLAUDE.md` opens with "the stack below is declared by manifest, not implemented — grep finds zero `import` statements across `src/`", then lists the nouns with a "do not say" column. The critic then tries to disprove every line, and the hooks deny exactly the paths the diagnosis named.

## Then give it a job (experimental)

The environment exists so that a business task can be handed to an agent and come back as a reviewable PR. `fenceline task` does exactly that, with the guardrails live. It is the most opinionated, least portable part of the tool — vendors now ship their own cloud agents — so treat it as a reference implementation of the environment, not the reason to adopt it:

```
$ npx fenceline task "Implement the missing useCourts() hook referenced in src/components/CourtList/CourtList.tsx
  and render the courts in the list. Given the club has courts, when CourtList renders, then each court appears
  as an <li> with its name. Follow the useSlots / useQuery pattern in src/features/bookings/api.ts and add a
  read-only GET /api/courts route. Add a Vitest test for any pure helper you introduce."

  triage: AUTO — names concrete paths (src/components/courtlist/courtlist.tsx, src/features/bookings/api.ts, api/courts)
  branch: agent/implement-the-missing-usecourts-hook-referenced (from main)
  · baseline: npm run type-check already fails (1 error lines) — only new errors will count
▸ agent: Claude Code working with hooks live (max 80 turns, $6 cap) …
  ✓ agent finished — 53 turns, $1.86; hooks: 1 denied, 3 would-ask, stop hook intervened 1×
  changed: eslint.config.js, src/app/layout.tsx, src/components/CourtList/CourtList.tsx, src/features/bookings/api.ts, src/app/api/courts/, … +4
  ✓ npm run lint (0s)
  ✓ npm run type-check (2s) — fails as on the base branch, no new errors
  ✓ committed c89f142 on agent/implement-the-missing-usecourts-hook-referenced

How to test:
  1. Run `npm run lint` — expect 0 errors.
  2. Run `npm run type-check` — expect exactly 1 error, the pre-existing src/features/payments/webhook.ts(7,69) TS2352 that also fails on the base branch.
  3. Run `npm run test` — expect 6 tests passing across 3 files (tests/courts.test.ts, tests/slots.test.ts, tests/pricing.test.ts).
  4. Manual check: `npm run dev`, then `curl http://localhost:3000/api/courts` — expect a JSON array of Court rows, ordered by name.

Open questions:
  - eslint.config.js change needs a reviewer's nod: I added ignores:['.next/**'] … The guard denied `rm -rf .next`
    ('recursive delete, ask a human'), and per the rules I did not seek another path to delete it.
  - The repo docs are wrong about lint enforcement: … the flat config has no `files` key, so ESLint never lints src/**/*.ts(x).
```

What happened in those ten minutes, and what the PR body records:

- **Triage first, spend second.** The same deterministic verdict the docs give the agent (`auto` / `needs-ac` / `human`) runs before a single token is spent. A task that names a protected path or a payments flow is refused with the reasons; `--force` overrides.
- **Baseline.** The checks run on the untouched base before the agent starts. `type-check` already failed inside `src/features/payments/` — a human-only zone the agent could not have fixed — so both the stop hook and the final gate compare error lines and count only *new* ones. Without this, a pre-existing failure in protected code traps every agent forever.
- **Hooks did their job, and the agent worked around them the right way.** `rm -rf .next` was met with *ask a human* (there is no human in a headless run, so it is a refusal); the agent chose to exclude build output in the ESLint config and **wrote that down as an open question for the reviewer** instead of finding another way to delete the directory. Its attempt to write a note outside the repository was denied. The stop hook sent it back once for the self-review against the rules.
- **The agent never commits.** fenceline commits from the working tree with the agent's summary, pushes `agent/<slug>` and opens a draft PR (`gh`) whose body has the summary, the numbered "How to test", the check results, the blockers and open questions, and the guardrail statistics. `--no-pr` keeps it local; `--stay` leaves you on the branch.

The interesting part is not the feature — it is the two findings in "open questions": a config that lints nothing in `src/` while three docs claim otherwise, and a build artefact that breaks lint. Both came from an agent that had to run the real checks because a hook would not let it finish otherwise.

## The pipeline

```mermaid
flowchart LR
  E["evidence<br/>deterministic scan:<br/>manifests · checks · deps ·<br/>git churn · tree · existing docs"] --> D
  subgraph D["diagnose (agents, parallel by area)"]
    A1[area agent] & A2[area agent] & A3[whole-repo agent] --> S[synthesis agent]
  end
  S --> J[(diagnosis.json<br/>structured, every claim<br/>with evidence)]
  J --> EN["enforce (code)<br/>config + 7 hooks<br/>for each runtime"]
  J --> C["compose (agent)<br/>AGENTS.md · CLAUDE.md · rules ·<br/>domain docs · safe-list"]
  C --> R["review (fresh agent)<br/>disprove, correct, delete generic"]
  EN --> P["prove<br/>doctor + canary task<br/>through the real runtime"]
  R --> P
```

| Phase | Who | What |
| --- | --- | --- |
| evidence | code, seconds | The facts an agent would burn twenty tool calls collecting: stack, check commands, risky dependencies, high-churn directories, tree, existing docs. Input to the agents, not the result. |
| diagnose | 1–7 agents | Read code, tests, history. Output a structured diagnosis (JSON Schema enforced): purpose, architecture, entities + vocabulary, conventions with strength and evidence, fragile zones with invariants, protected paths, checks, safe tasks, landmines, open questions. `standard` fans out per area and synthesizes. |
| enforce | code | The agent decided *what*; code decides *how*. Protected globs → deny patterns; verified checks → stop-hook gates; branches, siblings, secrets; hook configs for each target runtime. |
| compose | agent | Writes the files from the diagnosis, to a quality bar: every claim cites evidence, no sentence that would be true of any project, numbers over adjectives, managed markers so `refresh` never clobbers your edits. |
| review | fresh agent | Reads each file and tries to disprove it against the code: unsupported → removed, contradicted → corrected, generic → deleted, unknown → "open questions". |
| prove | code + runtime | `doctor` runs every guard against samples and bypass regressions; a canary task runs through the real runtime with hooks live and must be denied on `.env` and stopped by the stop hook; `verify` then proves the installed files, wiring and fail-closed contract. |

## What the hooks enforce

Seven dependency-free scripts, installed into `.fenceline/hooks/` (or shipped once as a Claude Code plugin) and registered with each runtime. You never run them; the runtime calls them.

| | |
| --- | --- |
| **Writes** | Protected paths from the diagnosis plus secrets, generated code and the hook machinery itself — denied from edit tools **and** from the shell: `cp`, `tee`, `sed -i`, redirects, symlinks, `cd` chains, `$VAR` expansion, interpreter one-liners. |
| **git** | `push` is parsed: refspecs, `+ref`, `--mirror`, `--delete`, bare push on a protected branch. `reset --hard`, `clean -f`, history rewrites denied. `feature/main-page` is fine — names match whole refs. |
| **Secrets** | Never read into the agent context; `.env.example` is the interface. |
| **Stop** | Runs the checks itself for anything not honestly green (`\|\| true` does not count), then asks for a self-review of the changed files and a "How to test" section, then a docs sync when dependencies / env / CI changed. Bounded. Per-session state; compaction does not wipe it. |
| **Audit** | Every deny / ask appended to `.fenceline/audit.log`. |

`npx fenceline verify` proves the installation is intact and fail-closed; `npx fenceline doctor` exercises every guard against samples and bypass regressions, in about a second, without an agent.

## Proof, not vibes

A guardrail you cannot inspect is a rumour. `fenceline verify` is the command for CI, for a reviewer, and for the auditor who asks "is this repository actually protected?":

```console
$ npx fenceline verify

  ok    config              version 3, profile balanced, 2 runtime(s)
  ok    hooks-integrity     11 hook files, hashes match v0.7.0
  ok    runtime-wiring      2/2 runtime(s) wired: claude, cursor
  ok    claude-fail-closed  PreToolUse guards are fail-closed (onFailure:"block")
  ok    gates               2 gate(s): lint, typeCheck
  ok    gitignore           runtime state is ignored
  ok    gemini-context      GEMINI.md exists and imports AGENTS.md
  warn  coverage            experimental (docs-tested, not live-verified): codex

All checks passed (1 warning).
```

It answers the questions `doctor` does not: are the installed hooks the ones this version shipped (hashes, not hopes), does every configured runtime point at files that exist, do the Claude guards carry `onFailure: "block"` so a crashing guard cannot fail open, do the gate commands resolve to real scripts, and does the runtime actually read the docs that were written. `--json` for machines, `--sarif` for GitHub code scanning, `--strict` to make warnings fail, `--fix` to restore the shipped hooks and re-wire the configs.

As a GitHub Action:

```yaml
- uses: actions/checkout@v7
- uses: g0007b1/fenceline@v0.7.0
  with:
    strict: true
    sarif_file: fenceline.sarif
- uses: github/codeql-action/upload-sarif@v4
  with:
    sarif_file: fenceline.sarif
```

`fenceline policy show` prints the same policy as a reviewable document; `policy export --format claude` emits native `permissions.deny` rules for defense in depth; `policy check` is `verify` under the policy framing.

## Runtimes

| Runtime | Can **drive** the diagnosis | Gets **configured** (hooks · rules · commands) | Status |
| --- | --- | --- | --- |
| Claude Code | `claude -p` with JSON-schema output, path-scoped tool permissions, parallel agents | `.claude/settings.json` · `.claude/rules/*.md` · `.claude/commands/` · plugin marketplace | verified |
| Cursor | `agent -p --force --trust` | `.cursor/hooks.json` · `.cursor/rules/*.mdc` · `.cursor/commands/` | configure: docs-tested · drive: experimental |
| Codex CLI | `codex exec --json --output-schema` | `.codex/hooks.json` · `docs/agent-rules/` | experimental |
| Gemini CLI | `gemini -p --approval-mode yolo` | `.gemini/settings.json` · `docs/agent-rules/` | experimental |
| GitHub Copilot | — | `.github/hooks/` · `.github/instructions/` | experimental |

*Experimental* = wired from the vendor's published docs and unit-tested against those payload shapes, not yet verified in a live session. Only detected runtimes are pre-selected; nothing is written for a runtime you did not pick.

Beyond the five runtimes with a hook API, the generated `AGENTS.md` is read natively by **Amp, opencode, Windsurf, Zed, Warp, JetBrains Junie, Devin, Factory, Jules, Aider, goose, Roo Code, Kilo Code, Augment Code, Ona and VS Code**. For those, the rules are enforced by convention, not hooks — `fenceline runtimes` says so explicitly. The specification is stewarded by the Agentic AI Foundation under the Linux Foundation ([agents.md](https://agents.md)).

### The plugin (Claude Code, first)

`claude plugin marketplace add g0007b1/fenceline` + `claude plugin install fenceline@fenceline` installs the same guard code once, with versioned updates, and no per-repository `settings.json` surgery. Plugin hooks are inert until a repository runs `fenceline init`. Cursor already imports `.claude/settings.json` hooks natively; fenceline's hooks collapse concurrent duplicate invocations, so configuring both runtimes does not run the checks twice.

## Commands

```
fenceline init      [dir] [options]      Scan → policy → docs → hooks. Free and deterministic by default;
                                         --agent claude adds the diagnosis, compose, critic and canary.
fenceline upgrade   [dir]                Re-run with an installed agent to replace the TODOs with verified facts.
fenceline verify    [dir] [--json|--sarif] [--strict] [--fix]
                                         Proof: hook hashes, runtime wiring, fail-closed guards, real gates, Gemini context.
                                         --fix reinstalls the shipped hooks and re-wires the runtime configs.
fenceline policy    show | export [--format json|claude] | check
                                         The effective policy as a reviewable document, or native Claude rules.
fenceline doctor    [dir]                Exercise every guard against samples and bypass regressions; simulate a session.
fenceline check     [dir]                Hooks wired? Checks runnable? Docs present?
fenceline task      "<task>" [options]   Experimental: triage → branch → agent with hooks live → checks → commit → draft PR.
                                         --no-pr · --stay · --max-turns 80 · --budget 6 · --force · --allow-dirty
fenceline diagnose  [dir] [--json]       Only the agent diagnosis.
fenceline refresh   [dir] [options]      Re-run with last time's answers; managed blocks updated, your text kept.
fenceline triage    "<task>"             auto / needs-ac / human from this repo's own risk zones — for bots and CI.
fenceline config    get|set <key> [v]    Change any knob; hooks read it on the next call.
fenceline plugin    [--install]          Install the Claude Code plugin (versioned hooks, no files copied).
fenceline skill     [dir]                Copy the skill that teaches an agent to finish the setup.
fenceline runtimes | presets             What is installed / detected here.
fenceline uninstall [dir] [--docs]       Exact inverse.
```

Options that matter: `--agent claude|cursor|codex|gemini|none` (who diagnoses; `none` = template mode, no API), `--depth quick|standard|deep`, `--budget <usd>` (hard cap), `--model`, `--runtime <ids>` (what gets configured), `--profile strict|balanced|light`, `--only` / `--skip` components, `--no-review`, `--no-docs-sync`, `--siblings ../backend`, `--protected-branches`, `--dry-run`, `-y`.

## Who pays, and how to log in

The deterministic setup is free: no key, no account, no server, no network. Only the optional agent diagnosis drives the CLI already installed on your machine, with that CLI's login — so you pay your provider the way you already do:

| You run the diagnosis with | Log in once | What a run costs you |
| --- | --- | --- |
| Claude Code on a claude.ai subscription (Pro / Max) | `claude auth login` | nothing extra — it counts against the subscription's usage window (5-hour and weekly limits). The `$` figure fenceline prints is the API-equivalent estimate the CLI reports, shown as **"≈ $X, not billed"**. |
| Claude Code with an API key | `export ANTHROPIC_API_KEY=…` | billed per token by Anthropic; fenceline prints **"$X billed to your API key"** and enforces `--budget` as a hard cap |
| Cursor CLI | `agent login` | Cursor plan / API pricing (the CLI reports no cost; fenceline shows tokens where available) |
| Codex CLI | `codex login` | ChatGPT plan / OpenAI API |
| Gemini CLI | first `gemini` run | Google account / API key |

`npx fenceline runtimes` shows which CLIs are installed and how each is authenticated. If a login has expired the run stops at the first phase with the exact command to fix it.

Observed on the demo repository (35 files): `quick` ≈ $3.6 API-equivalent in 12 minutes, `standard` (3 area agents + whole-repo + critic) ≈ $14 in 28 minutes. Every phase runs under `--max-turns` and a share of `--budget`; when a phase hits its cap without answering, fenceline resumes the session once and asks for the answer from what was already read, then falls back to a deterministic merge.

Diagnosis agents get read-only tools. The compose agent may write only the environment files (`AGENTS.md`, `CLAUDE.md`, `docs/**`) — never source. The review agent may edit only what compose wrote. Everything is on disk before you commit: `.fenceline/diagnosis.json`, `.fenceline/run-*.json` with per-phase cost, `.fenceline/logs/*.log` with each phase's transcript, and the files themselves — `git diff` is the review. `--agent none` runs the deterministic part only: scan, presets, templates with `TODO(fenceline)` markers, hooks.

## Limitations

- The diagnosis is as good as the agent's reading; the critic pass catches unsupported claims but not everything. Treat the "open questions" list as real questions.
- The shell guard parses commands; it does not sandbox them. Human review stays part of the design for payments, auth, data and releases — those are conventions, deliberately.
- Cursor / Codex / Gemini drivers and the Codex / Gemini / Copilot hook adapters are experimental (see above).
- Node ≥ 20 is required in every repo, because the hooks are Node scripts.
- The plugin is Claude-first; the other runtimes get copied hooks. Cursor can import Claude hooks natively, which is why duplicates are collapsed at runtime rather than at install time.

## Design decisions

ADRs in [`docs/adr/`](docs/adr/): [enforce in the runtime, not in the prompt](docs/adr/0001-enforce-in-runtime-not-prompt.md) · [fail closed for writes, bounded for stops](docs/adr/0002-fail-closed-writes-bounded-stops.md) · [one hook implementation, adapters per runtime](docs/adr/0003-one-hook-implementation-many-runtimes.md) · [zero dependencies](docs/adr/0004-zero-dependencies.md) · [deterministic triage](docs/adr/0005-deterministic-triage.md) · [managed blocks](docs/adr/0006-managed-blocks-and-namespacing.md) · [agents decide what, code enforces how](docs/adr/0007-agents-decide-code-enforces.md) · [verify the installation, not only the behaviour](docs/adr/0008-verify-the-installation.md).

## How it is tested

`npm test` builds throwaway repositories for several stacks, runs every command, drives the hook scripts with the payloads each runtime sends, and runs the whole pipeline with a fake agent runner whose fixtures stand in for the diagnosis and the composed files — so the contract between agent decisions and enforcement (a path the diagnosis protects is denied by the hook) is tested without an API key. Every guard bypass found in review is a regression case. `verify` is itself tested against tampered hooks and fail-open settings. CI: Linux, macOS, Windows × Node 20 / 22 / 24, then the tool installed into its own repo, `verify` run against it, and the plugin checked for drift from the hook sources.

## Where this comes from

A team running a React Native app, a Node.js API and a Telegram bot that opens pull requests through an agent SDK spent a year converging on the same practices regardless of stack: enforce in the runtime, one document per audience, a safe-list by blast radius, domain docs only where things break, sibling repos read-only, draft PRs with a test plan. The first version of this tool packaged those as templates. It was not enough — the judgement part is the part that matters, and only something that reads the code can do it. [docs/why.md](docs/why.md).

Built by [Dmitry Izgagin](https://github.com/g0007b1). Issues and discussions are open.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) · [docs/architecture.md](docs/architecture.md) · [docs/hooks.md](docs/hooks.md) · found a way around a guard? [SECURITY.md](SECURITY.md).

MIT
