# Working on Hobby Bingo

Instructions for anyone, human or AI agent, who implements changes in this repository.

## Project documents

- [Requirements](docs/requirements.md) describe what version 1 must do. Check new work against them.

## Definition of done for a feature

A feature is not finished until its user guide is written. Every time you implement a user-facing feature, also do the following.

1. **Write or update the user guide page in the GitHub wiki.** The wiki lives at https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki and is its own git repository, `https://github.com/Midnight-Sun-Studio/Hobby-Bingo.wiki.git`.
   - If a wiki page already covers the area of the app the feature touches, update that page with the new functionality. Do not create a second page for the same area.
   - If no page covers it, create a new page for the feature.
2. **Write for Hobby Bingo users, not developers.** The page tells a model builder or painter how to use the feature in the app:
   - what the feature does and why they would use it,
   - step by step instructions, using the names of buttons and screens exactly as the app shows them,
   - any limits or things to watch out for (for example, data that only lives in this browser),
   - screenshots where they make a step clearer.
   Leave out code, file names, and implementation details.
3. **Keep the wiki navigable.** Add a link to any new page on the wiki's `Home` page (and `_Sidebar`, if one exists), and fix any links or wording that the change makes out of date.
4. **Mention the wiki change in the pull request.** Link the new or updated wiki page in the pull request description. If you could not edit the wiki yourself, include the full page text in the pull request description under a "User guide" heading so a maintainer can paste it in.

Changes with no visible effect on users, such as refactors, tests, or build setup, do not need a wiki page.
