# JavaScript Coding Standards

Applies to every `.js` file in Hobby Bingo except third-party libraries.
Hobby Bingo is a browser-only PWA written in plain modern JavaScript, with no
framework and no jQuery.

## Automatic Checks

ESLint checks the parts of this standard that a tool can judge. Run it with
`npm run lint`; `npm test` and `scripts/run-tests.ps1` run it too. The rules
are in `eslint.config.js`, so change them there when this standard changes.

- Code must pass with no errors before it is committed. Warnings are guidance.
- To break a rule on purpose, use `// eslint-disable-next-line rule-name --
  reason` on that line, with a genuine reason. Do not switch a rule off for a
  whole file.
- A name that ESLint reports as undefined may be a browser feature the app has
  not used before. Check it against the supported browsers, then add it to the
  list in `eslint.config.js`.
- Formatting, file headers, JSDoc and file order are checked too. The formatting
  and JSDoc rules come from two ESLint plugins. The file header and file order
  rules are the project's own, in `scripts/eslint-rules/`.
- `npx eslint . --fix` corrects most formatting. The other problems have to be
  fixed by hand.
- A tool cannot tell whether a description or a name is a good one, so review
  those yourself.

## File Header (Required)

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

The author and the dates are left out because git records them.

## Language Level

- Target the latest two versions of Chrome, Edge, Firefox and Safari,
  including Safari on iOS. Use ES2020 features freely. Check anything newer
  against all four browsers before using it.
- No build step is assumed. Code runs in the browser as written, so do not
  use TypeScript, JSX or syntax that needs a compiler.
- Use `'use strict'` semantics. ES modules are strict automatically.

## Modules

- Every file is an ES module (`import` / `export`). Do not create global
  variables or attach anything to `window`.
- Use named exports. Do not use default exports.
- Import paths are relative and include the `.js` extension.
- Group files by feature, such as `card/`, `photo/`, `storage/` and
  `settings/`. Shared helpers go in `shared/`.
- Keep pure logic (card generation, date rules, data validation) in modules
  that do not touch the DOM, storage or the network, so that it can be
  unit-tested. Modules that touch the DOM or storage stay thin.

## Formatting

- **Tabs** for indentation (tab size 4).
- Opening braces on the same line. `else`, `catch` and `finally` go on a new
  line.
- Always end statements with semicolons.
- Use single quotes for strings and template literals for joining strings.
- Use `===` and `!==`, never `==` or `!=`.

## File Structure

Order each module as follows, with the names in each section in alphabetical
order, ignoring capitals:

1. Imports
2. Constants
3. Module-level state, kept to a minimum
4. Classes
5. Functions (exported and private)

Code that uses something which has to be defined first, such as a constant
worked out from another constant, may come later than its alphabetical place.
ESLint does not check the order within the imports or the module-level state.

## Naming

| Kind | Style | Example |
|------|-------|---------|
| Variable, function, parameter | camelCase | `cardTitle`, `generateCard()` |
| Class | PascalCase | `BingoCard` |
| Module-level constant | UPPER_SNAKE_CASE | `MAX_PHOTO_SIZE_PX` |
| Boolean | starts with `is`, `has`, `can` or `should` | `isLocked`, `hasPhoto` |
| File | kebab-case | `card-generator.js` |
| Element holding a DOM node | ends in `El` | `titleEl` |

Do not use Hungarian notation. Names should explain themselves, and types are
described in JSDoc.

## Variables

- Use `const` by default and `let` only when the value is reassigned. Never
  use `var`.
- Declare each variable once, in the smallest scope that needs it.
- Always pass a radix to `parseInt`, normally 10. Prefer `Number()` for
  parsing whole values.

## Comments

JSDoc is required on every exported function, class and constant. The
description says what the function does, not just the parameter names. Every
parameter and the return value are documented, and so is any error the
function can throw, with `@throws`:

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

- Every class has a JSDoc block that describes what it represents.
- Describe shared data shapes (a card, a square, a photo) with `@typedef` in
  the module that owns them.
- Comment on complex logic, non-obvious choices and browser workarounds. Do
  not comment on what the code plainly does.

## UI Text

- Do not hard-code user-facing text in logic modules. Keep it in a strings
  module (for example `strings/en.js`) and import it from there. That keeps
  wording in one place and allows translation later.
- Insert text with `textContent`. Use `innerHTML` only for fixed markup that
  contains no user data.

## Building HTML

- Prefer a `<template>` element in the HTML. Clone it with
  `template.content.cloneNode(true)`, then fill in the copy.
- Never build HTML by joining strings that contain user data, such as card
  names, goal text or file names.
- Attach events with `addEventListener`. Do not use inline `onclick`
  attributes.

## Asynchronous Code

- Use `async` / `await`, not `.then()` chains or callbacks.
- Every `await` that can fail (storage, image decoding, file reading) is
  inside a `try` / `catch` that shows the user a clear message. Never let a
  rejection go unhandled.
- Do not start an async task without awaiting or handling it, unless a
  comment says why.

## Storage and Data Changes

- All storage access goes through the `storage/` modules. No other module
  calls IndexedDB, `localStorage` or the Cache API directly.
- Stored objects carry a format version and unique IDs (`crypto.randomUUID()`)
  for cards, squares and photos.
- Write the new data before deleting the old data.
- Destructive actions, such as deleting a card or clearing data, always ask
  the user to confirm first.
- Save a whole card object at a time. Do not track individual field changes
  unless saving the whole object turns out to be too slow.

## Coding Principles

- Guard clauses and early returns over nested `if` / `else`.
- Prefer pure functions that return new values over changing their inputs.
- **No orphaned functions.** Every function must be called from somewhere.
- **Shared helpers:** before writing a general-purpose helper, check
  `shared/`. If a helper is generic and not there yet, add it to `shared/`,
  not to the feature module.

## Dependencies

- Do not add npm packages, script tags or CDN links without maintainer approval.
  The app must work offline and must not contact third-party sites.
- Do not upgrade package versions without maintainer approval.

## Forbidden Patterns

- `eval()` and `new Function(string)`.
- Passing strings to `setTimeout` or `setInterval`. Pass a function instead.
- `document.write`.
- `var`, `==` and `!=`.
- Any call that sends user data off the device.

## Agent Notes

This section applies to code written by AI agents.

- Add new functions in alphabetical order within their section of the file.
  Do not just append them to the end.
- Follow the test-first rules in `testing.md`. A new function in a logic
  module ships with its unit tests in the same change.
