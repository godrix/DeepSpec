# [B] BUSINESS CONTEXT — Plugin README disclosure for directory submission

## Problem Statement

The maintainer wants to list DeepSpec in the Anthropic plugin directory (https://claude.ai/directory/manage → Plugin bundle). The pre-submission checklist requires the README to describe everything the plugin runs, sends, or fetches. A first submission that fails the security scan is rejected. The current README does not say what the hooks and scripts execute.

## Acceptance Criteria (TDD targets)

- **AC-1 — README discloses behavior**: the generated `plugin/README.md` names the SessionStart hook, the `.deepspec/` folder as the only write target, the local `git` commands of worktree mode, the opt-in `git push` / `gh pr create`, and states no network access and no telemetry.
- **AC-2 — Still valid**: README has ≥ 40 words and `claude plugin validate ./plugin` passes.

## Success Metric

The directory submission passes the automated scan on the first attempt.
