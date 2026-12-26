These are the coding standards for Hobby Bingo, a browser-only Progressive Web App for scale model builders and painters. It is served as a static site from GitHub Pages, with no server code, no accounts and no personal data.

**Contents:** [General rules](#general-rules) · [Privacy and data](#privacy-and-data) · [Browsers and devices](#browsers-and-devices) · [Project layout](#project-layout) · [JavaScript](#javascript) · [HTML and accessibility](#html-and-accessibility) · [CSS and themes](#css-and-themes) · [PWA and offline](#pwa-and-offline) · [Testing](#testing) · [Branches, commits and pull requests](#branches-commits-and-pull-requests)

## General rules

- **Deviations:** any deviation from this page needs a short inline comment giving a genuine reason. "It was easier" or "it was quicker" is not a reason.
- **DRY:** do not duplicate logic. Extract a shared function when that does not cause a large refactor. Do not start large DRY refactors unless asked.
- **Function size:** most new functions should stay under 40 lines. Flag a function over 80 lines when its size makes it hard to read. This is guidance, not a hard limit, and simple linear logic may be longer.
- **Parameters:** new functions should take no more than 4 parameters. Group more into an options object, unless they are truly independent and grouping adds nothing.

  ```javascript
  // Hard to read: what do true and 5 mean?
  createCard('My Models 2027', 2027, goals, true, 5, watermark);

  // Better
  createCard({ title: 'My Models 2027', year: 2027, goals, lockAtYearEnd: true, gridSize: 5, watermark });
  ```

- **Style:** use guard clauses and early returns over deep nesting, and names that explain themselves. Comment on why, not what.
- **No dead code:** every function must be called from somewhere.
- **Dependencies:** do not add or upgrade packages, script tags or CDN links without maintainer approval.

## Privacy and data

- All user data stays on the device (IndexedDB, Cache Storage or `localStorage`). Never send cards, photos, settings or anything identifying to a server.
- No analytics, tracking, telemetry, third-party fonts or CDN scripts. Nothing is loaded from another site. Anything that makes a network request to another site needs maintainer approval.
- All storage access goes through the `storage/` modules. No other module calls IndexedDB, `localStorage` or the Cache API directly.
- Every stored card and settings file carries a format version number.
- Every card, square and photo has a unique ID (`crypto.randomUUID()`). This keeps cloud sync and import possible without a data migration.
- Save a whole card object at a time. Do not track individual field changes unless saving the whole object proves too slow.
- Never delete or overwrite saved data until its replacement has been written successfully.
- Ask the user to confirm before any destructive action, such as deleting a card or clearing data.

## Browsers and devices

- Support the latest two versions of Chrome, Edge, Firefox and Safari, including Safari on iOS, on Windows, macOS, Android and iOS.
- Do not use an HTML, CSS or JavaScript feature that one of them lacks unless there is a fallback that works.
- The app must work offline once installed, on phones, tablets and desktops.

## Project layout

- Group files by feature, not by type: for example `card/`, `photo/`, `storage/` and `settings/`. CSS follows the same folders.
- A file used by several features goes under the main feature that uses it, or in `shared/` if it is truly general. Check `shared/` before writing a general-purpose helper.
- Keep pure logic (card generation, date rules, data validation) in modules that do not touch the DOM, storage or the network, so that it can be unit-tested. Modules that touch the DOM or storage stay thin.
- Tests mirror the source layout: `src/card/card-generator.js` is tested in `tests/unit/card/card-generator.test.js`.

## JavaScript

Plain modern JavaScript, with no framework and no jQuery. These rules apply to every `.js` file except third-party libraries.

ESLint checks the rules a tool can judge, including formatting, file headers, JSDoc and file order, using `eslint.config.js`. Run it with `npm run lint`. Code must pass with no errors before it is committed. To break a rule on purpose, use `// eslint-disable-next-line rule-name -- reason` with a genuine reason.

### File header

Every file starts with this header. Author and dates are left out because git records them.

```javascript
/*
 * Copyright (c) [YEAR] Midnight Sun Studio
 *
 * File:        [FILENAME]
 * Description: [BRIEF DESCRIPTION]
 *
 * This file is part of Hobby Bingo.
 */
```

### Language and modules

- Use ES2020 features freely. Check anything newer against all four browsers first.
- There is no build step. Do not use TypeScript, JSX or any syntax that needs a compiler.
- Every file is an ES module, which makes it strict automatically. Do not create global variables or attach anything to `window`.
- Use named exports, not default exports.
- Import paths are relative and include the `.js` extension.

### Formatting

- **Tabs** for indentation (tab size 4).
- Opening braces go on the same line. `else`, `catch` and `finally` start a new line.
- Always end statements with semicolons.
- Use single quotes for strings, and template literals for joining strings.
- Use `===` and `!==`, never `==` or `!=`.

### File order

Order each module as follows, alphabetically within each section. Put a new function in its alphabetical place, not at the end. A constant that uses another constant can come later, after the one it uses.

1. Imports
2. Constants
3. Module-level state, kept to a minimum
4. Classes
5. Functions (exported and private)

### Naming

| Kind | Style | Example |
| --- | --- | --- |
| Variable, function, parameter | camelCase | `cardTitle`, `generateCard()` |
| Class | PascalCase | `BingoCard` |
| Module-level constant | UPPER_SNAKE_CASE | `MAX_PHOTO_SIZE_PX` |
| Boolean | starts with `is`, `has`, `can` or `should` | `isLocked`, `hasPhoto` |
| File | kebab-case | `card-generator.js` |
| Variable holding a DOM element | ends in `El` | `titleEl` |

Do not use Hungarian notation. Types are described in JSDoc.

### Variables

- Use `const` by default and `let` only when the value is reassigned. Never use `var`.
- Declare each variable once, in the smallest scope that needs it.
- Prefer `Number()` for parsing whole values. When using `parseInt`, always pass a radix, normally 10.
- Prefer pure functions that return new values over changing their inputs.

### Comments and JSDoc

JSDoc is required on every exported function, class and constant. Say what it does, and document each parameter, the return value and, with `@throws`, any error it can throw.

```javascript
/**
 * Picks the goals for a new card, honouring each goal's min-max square range.
 * @param {Goal[]} goals - The goal list to draw from.
 * @param {number} squareCount - The number of squares to fill, not counting the centre.
 * @returns {Goal[]} The goals in square order.
 * @throws {RangeError} If the goals' ranges cannot fill squareCount squares.
 */
export function pickGoals(goals, squareCount) {
```

- Every class has a JSDoc block describing what it represents.
- Describe shared data shapes (card, square, photo) with `@typedef` in the module that owns them.
- Comment on complex logic, non-obvious choices and browser workarounds.

### UI text and DOM

- Keep user-facing text in a strings module (for example `strings/en.js`), not in logic modules.
- Insert text with `textContent`. Use `innerHTML` only for fixed markup that contains no user data.
- Never build HTML by joining strings that contain user data, such as card names, goal text or file names.
- Prefer a `<template>` element in the HTML, cloned with `template.content.cloneNode(true)` and then filled in.
- Attach events with `addEventListener`.

### Asynchronous code

- Use `async` / `await`, not `.then()` chains or callbacks.
- Every `await` that can fail (storage, image decoding, file reading) is inside a `try` / `catch` that shows the user a clear message. Never leave a rejection unhandled.
- Do not start an async task without awaiting or handling it, unless a comment says why.

### Forbidden patterns

- `eval()` and `new Function(string)`
- String arguments to `setTimeout` or `setInterval`
- `document.write`
- `var`, `==` and `!=`
- Any call that sends user data off the device

## HTML and accessibility

- Use the element that matches the meaning: `<button>` for actions, `<a>` for navigation, `<dialog>` for dialogs, and headings in order. Never make a `<div>` or `<span>` clickable.
- Every interactive element has an accessible name: a visible label, `aria-label` or `alt` text. Icon-only buttons also get a `title` tooltip.
- Everything works with keyboard and touch, with a visible focus outline. Do not remove focus styles without a replacement.
- Touch targets are at least 44 by 44 CSS pixels. The squares of a 7x7 or 9x9 card on a phone are the one exception, because the whole grid must fit the screen width. They may be narrower and use smaller text, as long as tapping a square shows its goal at full size.
- Clickable elements must look clickable (button styling, an icon or a hover state), not plain text with `cursor: pointer`.
- Never use `alert()`, `confirm()` or `prompt()`. Use the app's own themed `<dialog>`.
- Do not use inline `style` or `on…` attributes.
- Put repeated markup, such as a grid square, in a `<template>`.
- Keep app icons in `icons/`, as SVG where possible, named after their meaning (`delete.svg`).
- Decorative icons get `alt=""` or `aria-hidden="true"`.

## CSS and themes

### Layout

- Design for phones first, then add tablet and desktop layouts with `min-width` media queries.
- The bingo grid fits the width of a phone screen without sideways scrolling, at every supported grid size.
- Use relative units (`rem`, `%`, `fr`, viewport units). Do not use fixed pixel sizes for text or interactive elements.
- Use CSS Grid for the card and Flexbox for smaller layouts.
- Respect safe areas on notched phones (`env(safe-area-inset-*)`).
- Size user photos with `object-fit` so that they never stretch.
- Respect `prefers-reduced-motion` for any animation.

### Themes

- Both light and dark modes are supported.
- Define every colour as a CSS custom property in one theme file, with a light set and a dark set. No raw colour values anywhere else.
- Follow `prefers-color-scheme` by default, and let the user's setting override it.
- Text meets WCAG AA contrast (4.5:1 for normal text) in both themes.

### Organisation

- Split CSS by feature, plus a base file for the theme, reset and typography.
- Use class selectors. Avoid ID selectors and `!important`.
- Name classes in kebab-case after what they are (`card-square`), not how they look.
- A vendor-prefixed property (`-webkit-`, `-moz-`) must also have its standard version.
- Use a system font stack or a self-hosted font. Avoid fonts, icons or controls that differ between operating systems.

## PWA and offline

- `manifest.webmanifest` sets the name, icons (including maskable icons), theme colours, `display: standalone` and the start URL.
- Every page, style, script, icon and font is in the service worker's precache list, so the app works offline after the first visit.
- Use relative paths throughout, so the app works wherever it is served from: the site root on the custom domain, or a subfolder such as a fork's GitHub Pages site.
- Never link to a resource on another site.

## Testing

| Kind | Tool | Location |
| --- | --- | --- |
| Unit tests, for logic modules | Node's built-in test runner (`node:test`) | `tests/unit/` |
| UI tests, for what a user can do | Playwright in Chromium, Firefox and WebKit | `tests/e2e/` |

### Test first

Business logic and new or changed interactive behaviour are developed test-first:

1. **Red:** write a failing test for the behaviour you want.
2. **Green:** write the least code that makes it pass.
3. **Refactor:** tidy the code and test while everything stays green.

Do not write the logic first and add tests afterwards. If that happens, write the test that should have come first, confirm it fails against the old code, then carry on.

### Coverage

- Business logic includes card generation and goal ranges, dates and the year-end lock, data versions, IDs, import validation and migrations, photo cropping and resizing, and any mapping, sorting, filtering or transforming of data.
- Aim for as close to 100% coverage of business logic as practical. Every exported function and every branch needs at least one test. If a branch cannot be covered, comment why.
- DOM wiring needs no unit tests, but its behaviour needs UI tests. If it contains branching logic, move that into a logic module and unit-test it.
- Static content, layout and styling need no UI tests of their own.

### Conventions

- Name tests after behaviour: `pickGoals throws when the ranges cannot fill the card`.
- Name Playwright files after the feature: `mark-square.spec.js`.
- One concern per test. Tests do not depend on each other or on run order.
- Each Playwright test starts with empty storage.
- Inject the clock and random source so results are the same every run.
- Find elements by role and accessible name. Use a `data-testid` only when there is no good role or name.
- Playwright tests run at a phone size and a desktop size.
- Check UI changes in both themes, and check scrollbars, fonts and form controls by eye.
- Never skip, disable or delete a test to make the suite pass, or lower coverage to land a change faster.

### Definition of done

- The ESLint check (`npm run lint`) and the unit and Playwright suites pass locally.
- New or changed logic has new or updated unit tests.
- New or changed interactive behaviour has a Playwright test that passes in all three engines.
- The pull request's **Testing** section lists the tests added or changed.
- A user-facing feature has a new or updated user guide page in `docs/wiki/`, in the same pull request. A new page is linked from `Home.md`. Changes with no visible effect for users do not need one.

## Branches, commits and pull requests

### Issues and branches

Work is tracked as GitHub issues. Branch from `main` and keep branches short-lived.

| Work | Branch name |
| --- | --- |
| Feature | `feature/{issue}-{short-name}` |
| Bug | `bug/{issue}-{short-name}` |
| Documentation | `docs/{short-name}` |
| Build, tooling or other chores | `chore/{short-name}` |

### Commit messages

- The first line is a short imperative summary ("Add card title setting"), under about 70 characters.
- Add a blank line and a body when the reason for the change is not obvious.
- Do not hard-wrap commit messages, pull request descriptions or GitHub issue descriptions. Write each paragraph and bullet as one line.

### Pull requests

- Keep them small, with one concern each. Changes to the standards documents may go in any pull request.
- Link an issue on every pull request, except small documentation fixes.
- Title format: `[{Type} #{issue}] Short description`, where Type is `Feature`, `Bug`, `Docs` or `Chore`. Leave out `#{issue}` when there is none. Add `[WIP]` after the type tag for a draft.

```
[Feature #12] Generate a random 5x5 card
[Bug #31] Keep the date banner inside the square on iOS
[Docs] Update the JavaScript standards
```

Description template:

```markdown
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

### Versions and releases

- The app version is `VERSION.BUILD.ISSUE`, set by the deploy workflow when a pull request is merged to `main`. Only VERSION is changed by hand: the first number in `src/version.js` and `src/service-worker.js`, when work moves to the next requirements release.
- BUILD counts the merges to `main` that changed `src/`. ISSUE is the lowest-numbered Feature or Bug issue the pull request closes, or the pull request's own number if it closes none. Task and untyped issues never count.
- Each new version gets a `v` tag and a GitHub release whose notes list the Feature and Bug issues (or pull requests) merged since the previous release. Do not create release tags or releases by hand.
- The app's change log is a copy of the GitHub release notes, written by the deploy into its own copy of `src/change-log/release-history.js`. Never put real releases in that file by hand. An edit to a GitHub release reaches the app with the next version.
- Merge pull requests with a squash or a merge commit, never a rebase merge, which would miscount BUILD.

### Review and release

- Test UI changes at phone and desktop sizes, in both themes.
- A maintainer reviews and merges every pull request.
- After merging, check the live GitHub Pages site, including offline use after a reload.
