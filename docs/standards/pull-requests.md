# Pull Request Standards

## Before You Commit or Push

- **Never commit or push without asking the user first.** This covers every
  branch and every repo. Ask for each commit and wait for a yes.
- Before each commit, write a draft commit message and have the user review
  it. Do not commit until they have approved the message.
- Never put links to Claude projects, threads or sessions in commit
  messages, pull requests, wiki pages or documents.
- Leave the "Requested by" line out of every pull request.

## Issues and Branches

Work is tracked as GitHub issues. Every pull request links to an issue,
except small documentation fixes.

**Never create a GitHub issue without the user's review.** This covers
features, bugs and every other kind of issue. Write a draft of the title,
description and labels, show it to the user, and create the issue only after
they have approved it.

| Work | Branch name |
|---|---|
| Feature | `feature/{issue}-{short-name}` |
| Bug | `bug/{issue}-{short-name}` |
| Documentation | `docs/{short-name}` |
| Build, tooling or other chores | `chore/{short-name}` |

Branch from `main`, and keep branches short-lived.

## Title Format

```
[{Type} #{issue}] Short description
```

Types are `Feature`, `Bug`, `Docs` and `Chore`. Leave out `#{issue}` when
there is no issue. Add `[WIP]` after the type tag for a draft.

Examples:
```
[Feature #12] Generate a random 5x5 card
[Bug #31] Keep the date banner inside the square on iOS
[Docs] Update the JavaScript standards
```

## Description Template

```
## Summary
<1-2 sentences on what changes and why>

## Issue
Closes #<issue>

## Changes
- <bullet points>

## Testing
- <unit and Playwright tests added or changed>
- <manual checks: browsers, phone or desktop, light or dark>

## Notes
- <optional>
```

## Commit Messages

- The first line is a short summary in the imperative ("Add card title
  setting"), under about 70 characters.
- Add a blank line and a body when the reason for the change is not obvious.
- Do not hard-wrap commit messages, pull request descriptions or GitHub issue
  descriptions. Write each paragraph and bullet as one line.

## Quality Gates

- The unit and Playwright tests pass locally (see `testing.md`).
- UI changes are checked at a phone size and a desktop size, in both themes.
- A maintainer reviews and merges every pull request.
- After merging, check the live GitHub Pages site, including offline use
  after a reload.

## PR Hygiene

- Keep pull requests **small and focused**, with one concern each.
- Do not mix unrelated changes in one pull request.
- The title must say clearly what the change does.
- Changes to `CLAUDE.md` or the files in `docs/standards/` may go in any pull
  request.
