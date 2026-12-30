# Hobby Bingo: Agent Instructions

Hobby Bingo is a browser-only Progressive Web App for scale model builders and
painters. Each card is a yearly bingo grid of hobby goals. It is served as a
static site from GitHub Pages. There is no server code, no accounts and no
personal data. Cards, photos and settings are stored only on the user's device.

The requirements are in `docs/requirements.md`, with FR and NFR IDs and a
target version for each item. Read the relevant requirements before changing
behaviour, and do not build anything marked for a later version unless asked.

## Standards documents

Follow all of these. Each line imports the file, so it is loaded with these instructions.

- Coding standard (also published to the wiki): @docs/wiki/Coding-Standard.md
- General engineering: @docs/standards/general.md
- JavaScript: @docs/standards/javascript.md
- HTML, CSS and the PWA manifest: @docs/standards/web.md
- Testing: @docs/standards/testing.md
- Branches, commits and pull requests: @docs/standards/pull-requests.md

## Rules that always apply

1. **Never commit or push without asking the user first.** This covers every
   branch and every repo, including feature and PR branches. Ask for each
   commit, and wait for a yes before you commit or push. Before each commit,
   write a draft commit message and have the user review it. Do not commit
   until they have approved the message. Make changes in the local clone and
   leave them uncommitted so the user can review them first, and do not open
   a pull request until the user has approved its title and description.
2. **Never put links to Claude projects, threads or sessions** in commit
   messages, pull requests, wiki pages, code comments or documents.
3. **Leave the "Requested by" line out of every pull request.**
4. **Do not hard-wrap commit messages, pull request descriptions or GitHub
   issue descriptions.** Write each paragraph and bullet as one line.
5. **Never create a GitHub issue without the user's review.** This covers
   features, bugs and every other kind of issue. Write a draft of the title,
   description and labels, show it to the user, and create the issue only
   after they have approved it.
6. **Follow the feature workflow** in `docs/standards/pull-requests.md`
   whenever work starts on a Feature issue: assign it and its sub-issues,
   set them to In progress, create and link the branch, make the changes
   with their wiki pages, run all tests, then review the code and wait for
   approval of the findings before applying them.
7. **Follow the bug workflow** in `docs/standards/pull-requests.md` whenever
   work starts on a Bug issue. It follows the feature workflow, and adds two
   steps: reproduce the bug with a failing test before fixing it, and check
   the fix on the affected device or browser.

## Privacy and data

- All user data stays on the device (for example IndexedDB, Cache Storage or
  localStorage). Never send cards, photos or settings to any server.
- Do not add analytics, tracking, telemetry, third-party fonts or CDN scripts.
  Anything that makes a network request to another site needs maintainer approval.
- Every stored card and settings file carries a format version number, and
  every card, square and photo has a unique ID. This keeps cloud sync (v3)
  and import possible without a data migration.
- Never delete or overwrite saved data until its replacement has been written
  successfully. Ask the user to confirm before any destructive action, such as
  deleting a card or clearing data.

## Platform and browsers

- The app must work offline once installed, on phones, tablets and desktops.
- Supported browsers are the latest two versions of Chrome, Edge, Firefox and
  Safari, including Safari on iOS. Do not use an API that one of them lacks
  without a fallback. When a CSS rule uses a vendor prefix, also write the
  standard version.
- Both dark and light modes must be supported. Do not hard-code colours
  outside the theme variables.
- Interactive elements must look clickable, be reachable by keyboard and
  touch, and have an accessible name (a label, `aria-label` or `alt` text).

## Code standards

- **Deviations:** any deviation from these rules needs a short inline comment
  giving a genuine reason. "It was quicker" is not a reason.
- **DRY:** do not duplicate logic. Extract a shared function when it does not
  cause a large refactor. Do not start large DRY refactors unless asked.
- **Function size:** most new functions should stay under 40 lines. Flag
  functions over 80 lines when the size makes them hard to read. This is
  guidance, not a hard limit.
- **Parameters:** new functions should take no more than 4 parameters. Group
  more into an options object.
- **Style:** guard clauses and early returns over deep nesting, and names that
  explain themselves. Comment on why, not on what the code does.
- **JSDoc** on every exported function and class: what it does, each
  parameter, the return value and any error it throws.
- **No dead code:** every function must be called from somewhere.
- **Forbidden:** `eval()`, `new Function(string)` and string arguments to
  `setTimeout` or `setInterval`.
- **Dependencies:** do not add or upgrade packages without maintainer approval.
- **Files:** group files by feature (for example `card/`, `photo/`,
  `settings/`), not by type. Keep pure logic in modules separate from code
  that touches the DOM or storage, so that it can be unit-tested.

## Testing

All business logic is developed test-first (red, green, refactor), aiming for
as close to 100% coverage as practical. Business logic includes card
generation and goal ranges, date and year-end lock rules, data format and
import validation, and image resizing maths.

- Do not write production logic first and add tests afterwards. If that
  happens, write the test that should have come first, confirm it fails
  against the old code, then continue.
- Interactive UI behaviour is also developed test-first, with Playwright tests
  run in Chromium, Firefox and WebKit. Give each control a test needs a stable
  selector, such as a role and accessible name or a `data-testid`.
- Name tests after the behaviour they check. Keep one concern per test.
- If a branch cannot be covered, leave a short comment saying why.
- A change is done when the unit and Playwright suites pass, and the new or
  changed behaviour has its own tests.

## User guide wiki

The user guide is published to the GitHub wiki at
https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki, but its source is
`docs/wiki/` in this repository, with one Markdown file per page. The
`Publish wiki` workflow copies `docs/wiki/` to the wiki whenever it changes on
`main`. The wiki becomes an exact copy of that folder, so never edit the wiki
directly: changes made there are overwritten. A feature is not done until its
user guide is.

- Add or update wiki pages in `docs/wiki/` in the same pull request as the
  feature they describe.
- When you implement a user-facing feature, create a wiki page that tells a
  Hobby Bingo user how to use it. If a page already covers that part of the
  app, update that page with the new functionality instead of adding another.
- Write for model builders and painters, not developers: what the feature
  does and why they would use it, step-by-step instructions using the button
  and screen names the app shows, and any limits to watch for, such as data
  that is only stored on this device. Add screenshots where they make a step
  clearer. Leave out code and implementation details.
- Link a new page from `docs/wiki/Home.md` (and `docs/wiki/_Sidebar.md`, if
  there is one), and fix any wiki text the change makes out of date.
- Name the new or updated wiki page in the pull request's Notes section.
- Changes with no visible effect for users, such as refactors, tests or build
  setup, do not need a wiki page.

## Pull requests

- Keep pull requests small, with one concern each.
- The description has **Summary**, **Changes** and **Testing** sections. The
  Testing section lists the tests added or changed, not only manual checks.
- Link the GitHub issue when there is one.
