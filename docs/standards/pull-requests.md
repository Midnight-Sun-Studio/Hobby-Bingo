# Pull Request Standards

## Before You Commit or Push

- Make changes in the local clone and leave them uncommitted, so that the
  user can review them in their editor before anything is committed.
- **Never commit or push without asking the user first.** This covers every
  branch and every repo. Ask for each commit and wait for a yes.
- Before each commit, write a draft commit message and have the user review
  it. Do not commit until they have approved the message.
- Before opening a pull request, show the user the draft title and
  description. Do not open it until they have approved the text.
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

## Feature Workflow

Follow these steps, in order, whenever work starts on a Feature issue.

1. **Assign:** assign the Feature issue and each of its sub-issues to the
   contributor picking up the work.
2. **Set the status:** set the Status of the Feature issue and its sub-issues
   to **In progress**. This is GitHub's built-in issue status, not a Projects
   board.
3. **Create the branch:** create `feature/{issue}-{short-name}` from `main`
   for the Feature issue, push it while it is still empty, and link it to the
   Feature issue (for example with `gh issue develop`). Then pull it to the
   local clone and work there. A branch can be linked to only one issue, so
   the sub-issues are linked by the pull request's `Closes` lines.
4. **Make the changes:** carry out the changes for the Feature issue and all
   of its sub-issues, test-first as `testing.md` requires. Create or update
   the user guide pages in `docs/wiki/` for anything a user will see (see
   "User guide wiki" in `CLAUDE.md`).
5. **Run all tests:** run every unit and Playwright test with
   `scripts/run-tests.ps1` (or `npm test`), and confirm that they pass and
   that the changes do what the issues ask.
6. **Review the code:** read the instruction documents that apply
   (`CLAUDE.md`, the relevant files in `docs/standards/` and the relevant
   FR and NFR items in `docs/requirements.md`), then review the changes for
   the feature against them. Present the findings to the maintainer and
   wait for their approval before applying any fix.

After that, the rules in "Before You Commit or Push" apply: the maintainer
approves each commit message and the pull request text before anything is
committed, pushed or opened. Once the pull request is open, set the Status of
the Feature issue and its sub-issues to **In review**.

## Bug Workflow

Follow these steps, in order, whenever work starts on a Bug issue.

1. **Assign:** assign the Bug issue, and any sub-issues, to the contributor
   picking up the work.
2. **Set the status:** set the Status of the Bug issue and any sub-issues to
   **In progress**, as for a feature.
3. **Create the branch:** create `bug/{issue}-{short-name}` from `main`, push
   it while it is still empty, and link it to the Bug issue. Then pull it to
   the local clone and work there.
4. **Reproduce the bug:** find the cause, then write a test that fails because
   of the bug, and confirm that it fails before changing the code. Some bugs
   cannot be fully shown by an automated test, such as one that only appears
   on a real phone. For those, test as much of the cause or the new behaviour
   as you can, and record in the pull request's Testing section what the tests
   cannot show. If you cannot reproduce the bug or find its cause, tell the
   maintainer what you tried before attempting a fix.
5. **Fix the bug:** make the smallest change that fixes the cause and makes
   the test pass. Look for the same fault elsewhere in the app. Update any
   user guide page in `docs/wiki/` that the fix makes out of date.
6. **Run all tests:** run every unit and Playwright test with
   `scripts/run-tests.ps1` (or `npm test`), and confirm that they pass and
   that the fix does what the issue asks.
7. **Check the fix where the bug was reported:** repeat the steps in the issue
   on the affected device and browser, including the installed app if the bug
   was seen there. A test browser or a resized window does not replace a real
   phone. If you do not have the device, ask the maintainer to check it. If
   nobody can, say so in the Testing section.
8. **Review the code:** review the fix as in step 6 of the Feature Workflow.
   Present the findings to the maintainer and wait for their approval before
   applying any. If an approved change affects the fix, repeat steps 6 and 7.

After that, the rules in "Before You Commit or Push" apply, as for a feature.
Once the pull request is open, set the Status of the Bug issue and any
sub-issues to **In review**.

## Versions and Releases

The app shows its version in the page footer as `VERSION.BUILD.ISSUE`, for
example `1.4.83`. The deploy workflow sets it when a pull request is merged
to `main`, so never edit the number by hand except as described here.

- **VERSION** is the requirements release being built towards (1, 2 or 3 in
  `docs/requirements.md`). Change the first number in `src/version.js`
  and `src/service-worker.js` by hand, in a pull request, when work moves to
  the next release. Leave the other two numbers at `0`.
- **BUILD** counts the merges to `main` that changed `src/`. Merges that only
  change docs, tests or tooling leave it as it is.
- **ISSUE** is the lowest-numbered Feature or Bug issue the pull request
  closes, or the pull request's own number if it closes none. Task and
  untyped issues never count, so close user-facing work with a Feature or
  Bug issue.
- Each new version gets a `v` tag and a GitHub release, made by the deploy.
  Its notes list the Feature and Bug issues (or pull requests, as above)
  merged since the previous release, including docs-only merges. Do not
  create release tags or releases by hand.
- The app's change log is a copy of the GitHub release notes, written by the
  deploy into its own copy of `src/change-log/release-history.js`. Never put
  real releases in that file by hand. An edit to a GitHub release reaches the
  app with the next version.
- Merge pull requests with a squash or a merge commit, never a rebase merge.
  A rebase merge adds one commit per change to `main`, which miscounts BUILD
  and stops the deploy from finding the pull request.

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
- The `Run tests` workflow runs the same tests on every pull request into
  `main`. Its checks are required by the `main` ruleset, so a pull request
  cannot be merged until they all pass.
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
