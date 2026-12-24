# Hobby Bingo

A web app from Midnight Sun Studio that gives model builders and painters a year of hobby goals as a bingo card.

Use it at https://hobbybingo.midnightsunstudio.uk/.

## Documentation

- [Requirements](docs/requirements.md)
- [User guide](https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki)
- [Coding standards](https://github.com/Midnight-Sun-Studio/Hobby-Bingo/wiki/Coding-Standard)

## Development

The app is plain HTML, CSS and JavaScript modules in `src/`, with no build step. Pushing changes to `src/` on `main` publishes it to GitHub Pages, stamps the app version shown in the footer, and creates a tagged GitHub release. It also copies the notes of every release into the app's change log (see "Versions and Releases" in `docs/standards/pull-requests.md`).

You need Node.js 22.22.2 or later, or 24.15 or later if you use Node.js 24. Install the test tools once:

```
npm install
npx playwright install
```

| Command | What it does |
| --- | --- |
| `npm start` | Serves the app at http://localhost:4173/, from the site root as on the live site |
| `npm run start:offline` | Serves a copy that works offline at http://localhost:4174/. Restarting it acts as releasing an update |
| `npm run lint` | Checks the JavaScript against the coding standard with ESLint, including its formatting, file headers, JSDoc and file order. The rules are in `eslint.config.js`, and the project's own are in `scripts/eslint-rules/` |
| `npm run test:unit` | Runs every unit test in `tests/unit/` with Node's built-in test runner |
| `npm run test:e2e` | Runs the Playwright tests in `tests/e2e/` in Chromium, Firefox and WebKit, at phone and desktop sizes |
| `npm test` | Runs the ESLint check, the unit tests, then the Playwright tests |

`npm start` serves a copy that never works offline, so your edits always show after a reload. To try offline use, run `npm run start:offline`, open the app, then stop the site and reload the page.

A new file in `src/` must also be added to the list in `src/offline/app-files.js`, or it will be missing offline. A unit test fails until it is.

### Run everything on Windows

`scripts/run-tests.ps1` installs anything missing, starts the site, runs the ESLint check and the unit tests, then runs the browser tests in Chromium, Firefox and WebKit, plus Google Chrome and Microsoft Edge when they are installed, at phone and desktop sizes. It works even when PowerShell's execution policy blocks `npm`:

```
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1
```

Add `-KeepSiteRunning` to leave the site open at http://localhost:4173/ afterwards, or `-SkipBrowserInstall` to skip the browser install check.

### Tests on pull requests

The `Run tests` workflow (`.github/workflows/test.yml`) runs the ESLint check, the unit tests and the browser tests in Chromium, Firefox and WebKit on every pull request into `main`. A pull request cannot be merged until they all pass.
