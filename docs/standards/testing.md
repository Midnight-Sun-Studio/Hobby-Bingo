# Testing Standards

Applies to all business logic and interactive UI in Hobby Bingo.

- **Unit tests** cover logic modules. They use Node's built-in test runner
  (`node:test`), which needs no extra package. They live in `tests/unit/`.
- **UI tests** cover what a user can do in the browser. They use Playwright in
  Chromium, Firefox and WebKit (Safari's engine). They live in `tests/e2e/`.

## TDD Is Mandatory for Business Logic

Every function that holds business logic is developed **test-first** and
ships with unit tests. Business logic includes calculations, validation, state
changes, parsing and formatting, data transformation, and rules.

**Workflow for every business-logic change:**
1. **Red:** write a failing unit test for the behaviour you want, before you
   write or change the code.
2. **Green:** write the least code that makes the test pass.
3. **Refactor:** tidy the code and the test while every test stays green.
4. Never write the logic first and add tests afterwards. If that happens,
   stop, write the test the change should have started from, confirm that it
   fails against the old code, then carry on.

Skipping test-first development is a deviation under `general.md`, so it needs
a genuine reason in an inline comment.

## TDD Also Applies to the UI

New or changed interactive behaviour is developed test-first with a Playwright
test, using the same red, green, refactor steps. Interactive behaviour
includes generating a card, marking a square with a photo or a cross,
downloading a card, changing settings, importing and exporting, and anything
that shows, hides or changes because of state.

- Find elements by role and accessible name (`getByRole('button', { name:
  'Download card' })`) where possible. Use a `data-testid` only when there is
  no good role or name, and add it in the same change as the test.
- Static content, layout and styling do not need their own UI tests.
- UI tests check the page's own behaviour. The logic it calls still needs its
  own unit tests.

## Coverage Expectations

- Aim for as close to **100% coverage** as practical on business logic. Every
  exported function and every branch (if and else, switch cases, guard
  clauses, error paths, loop edge cases) needs at least one test.
- Code that only wires the DOM to logic needs no unit tests, but it does need
  UI tests for its behaviour. If it contains branching logic, move that logic
  into a logic module and unit-test it there.
- If a branch cannot be covered, such as an unreachable safety check, leave a
  short comment saying why.

## What Counts as Business Logic

Tests are required for:
- Card generation, including goal min-max ranges and the centre square.
- Dates: completion dates, the calendar year and the year-end lock.
- The data format: versions, IDs, import validation and migrations.
- Photo maths: cropping, resizing and the size limits.
- Anything that maps, sorts, filters or transforms data.

Unit tests are optional (but welcome) for:
- DOM wiring that only attaches events and updates elements.
- Plain data objects with no logic.

## Test Conventions

- Unit test files mirror the source layout:
  `src/card/card-generator.js` is tested in
  `tests/unit/card/card-generator.test.js`.
- Playwright files are named after the feature: `tests/e2e/mark-square.spec.js`.
- Test names describe behaviour, for example
  `pickGoals throws when the ranges cannot fill the card` or
  `crossing a square shows today's date banner`.
- One concern per test. Prefer several small tests to one large test.
- Tests do not depend on each other or on the order they run in. Each
  Playwright test starts with empty storage.
- Fix dates and random numbers in tests (inject the clock and the random
  source) so that results are the same every run.
- Playwright tests run at a phone size and a desktop size.

## Definition of Done

- The ESLint check, the unit tests and the Playwright tests all pass locally.
- New or changed logic has new or updated unit tests, not just a green suite.
- New or changed interactive behaviour has a Playwright test that passes in
  all three browser engines.
- The pull request's **Testing** section lists the tests added or changed.

## Agent Notes

This section applies to code written by AI agents.

- Never submit a logic change without its tests in the same change. Tests
  written afterwards do not count, even if coverage ends up the same.
- Do not lower coverage to land a change faster. If code is hard to test,
  refactor it (for example, separate the logic from storage or the DOM).
- Never skip, disable or delete a test to make the suite pass.
