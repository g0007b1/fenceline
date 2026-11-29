# ADR-0008: Verify the installation, not only the behaviour

Status: accepted (2026-11-29)

## Context

`doctor` proves that the guards *behave*: it feeds each one synthetic payloads and drives a session
through the stop hook. It cannot see that the file which runs in production is the file that shipped.
Three failure modes survived `doctor`:

1. a hook file edited or truncated after install — the repository looks protected and is not;
2. a runtime config that points at a script which no longer exists (a rename, a partial upgrade);
3. a Claude Code config written before 2.1.295, where a crashing guard no longer refuses the call
   (`onFailure: "block"` is what keeps it fail-closed).

All three are silent. A security tool that fails silently is worse than no tool, because it buys
confidence it did not earn.

## Decision

Add `fenceline verify` as a separate command with a separate question:

- hash every installed hook against the version that ships it (sha256);
- parse every wired runtime config and assert the scripts it names exist;
- assert the contract-level properties the runtime needs for fail-closed behaviour (`onFailure`);
- resolve each gate command against the manifest, not just its text;
- report experimental coverage as a warning, never as "verified";
- emit `--json` and `--sarif`, and fail the process for CI;
- `--fix` restores the shipped hooks and re-wires configs from `.fenceline/config.json`.

## Consequences

- Upgrading the package now changes the hashes: an existing repository gets a precise, actionable
  finding ("modified since install") and a one-line fix, instead of silently running old guards.
- Deliberate local edits to a guard are possible but require acknowledging the finding; the policy
  (paths, checks, branches) stays editable in `config.json` without touching code.
- `verify` and `doctor` are complementary: behaviour vs. installation. CI runs both.
