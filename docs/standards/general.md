# General Engineering Standards

These rules apply to all code and documents in Hobby Bingo.

## Deviating from Standards

Any deviation from these standards needs a short inline comment giving a
genuine reason. "It was easier" or "it was quicker" is not a reason.

## Standards Placement

Each standard lives in the file that owns its subject:

| File | Subject |
|---|---|
| `general.md` | Rules for all code |
| `javascript.md` | JavaScript |
| `web.md` | HTML, CSS and the PWA manifest |
| `testing.md` | Unit and Playwright tests |
| `pull-requests.md` | Branches, commits and pull requests |

Do not put a rule in an unrelated file just because you found it while working
there. If no file fits, extend the closest one or create a new one.

## File Organisation

Group files by feature, not by type. For example, everything about
generating and showing a card goes in `card/`, and everything about photos
goes in `photo/`. The folder is named after the feature. Nest folders for
sub-features when needed. A file used by several features goes under the main
feature that uses it, or in `shared/` if it is truly general.

Tests mirror this layout (see `testing.md`).

## DRY (Don't Repeat Yourself)

Do not duplicate logic. Extract a repeated pattern into a shared function
when that does not cause a large refactor across many files. Do not start
large DRY refactors unless asked.

## Function Size

New functions should be small enough to understand easily. As a guide, most
should stay under 40 lines. Flag a function over 80 lines when its size makes
it hard to read, especially with deep nesting, mixed jobs or duplication.

This is guidance, not a hard rule. A longer function is fine when its logic
is simple and linear, and splitting it would make it harder to follow.

## Function Parameters

New functions should take no more than 4 parameters. Long parameter lists
are fragile and hard to read where the function is called. Group extra
parameters into an options object:

```javascript
// Hard to read: what do true and 5 mean?
createCard('My Models 2027', 2027, goals, true, 5, watermark);

// Better
createCard({ title: 'My Models 2027', year: 2027, goals, lockAtYearEnd: true, gridSize: 5, watermark });
```

This is guidance, not a hard rule. More parameters are fine when they are
truly independent and grouping them adds nothing.

## Privacy

User data never leaves the device. No code may send cards, photos, settings
or anything identifying to a server, and no code may load anything from a
third-party site. See `CLAUDE.md`.
