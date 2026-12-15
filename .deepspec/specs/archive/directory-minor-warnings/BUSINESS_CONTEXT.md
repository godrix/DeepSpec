# [B] BUSINESS CONTEXT — Directory portal minor warnings

## Problem Statement

The Anthropic directory portal flagged two minor issues in `plugin/`: `skills/list/SKILL.md` frontmatter "may be read wrong" (the value should be quoted), and the SessionStart hook is a one-line shell command instead of `command` + `args`. It also flagged "May use a credential from the user's machine" without naming the line. These should be clean before the Verified request is decided.

## Acceptance Criteria (TDD targets)

- **AC-1 — Generated frontmatter is valid YAML**: every `SKILL.md` and command file under `plugin/` and `deep-spec/` parses as YAML; `skills/list` `argument-hint` equals `Optional stage filter: drafts, active, or archive`.
- **AC-2 — Exec-form hook**: `plugin/hooks/hooks.json` SessionStart has `"command": "node"` and `"args": ["${CLAUDE_PLUGIN_ROOT}/scripts/session-start.mjs"]`, and no shell one-liner.
- **AC-3 — Credential source documented**: COMPLETION_REPORT names the exact lines behind the credential flag and a proposed fix as a follow-up.

## Success Metric

A re-validation in the portal shows neither minor finding.
