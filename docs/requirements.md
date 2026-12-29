# Hobby Bingo requirements

Midnight Sun Studio · Last updated 29 December 2026

This file is the master copy of the requirements. Change it through pull requests.

## Overview and purpose

Hobby Bingo is a web app that gives model builders and painters a year of hobby goals in the form of a bingo card. Each square holds a short goal, such as a building or painting challenge, and the hobbyist works towards completing squares over the year.

The app generates cards at random from a list of goals, tracks progress on several cards at once, and lets people mark squares complete with a photo or a simple cross. Cards can be downloaded as images, both blank and in progress, so they can be shared or printed.

This is a hobby project from Midnight Sun Studio. The target for version 1 is January 2027.

## Version 1 scope

Version 1, due January 2027, includes every requirement marked v1 in the tables below. In summary, version 1 covers:

- Generating a 5×5 card at random from the default goal list, with a free centre square and repeats spread out
- Setting the card's title and year, and naming the card
- Adding an optional watermark at a fixed size and transparency
- Marking squares complete by photo or cross, with a completion date banner, photo cropping, automatic shrinking and HEIC conversion
- Downloading the card blank, in progress or complete
- Settings for date format and for locking cards when their year ends, with settings export and import
- Backing up, importing and sharing cards by file, persistent storage, a warning about clearing browser data, and a privacy notice
- All non-functional requirements, including the PWA, phone and tablet layouts, the four browsers and test framework support

## Version 2 scope

Version 2 follows version 1 and includes every requirement marked v2 in the tables below. In summary, version 2 covers:

- Keeping several cards at once, switching between them and deleting them
- Choosing a larger 7×7 or 9×9 grid, with the goal ranges scaled to fit
- Choosing a challenging goal for the centre square instead of the free one
- Making a card from a preset, with set goals in set squares
- Creating custom goal lists, which a setting shows or hides, mixing them with the default list, and extra default lists for specific categories
- Exporting and importing custom goal lists
- Editing a card after it is generated: its title, year, name and goals
- Editing completion dates, undoing completed squares, and replacing or moving their photos
- Detecting and celebrating a bingo, except for squares completed after the card's year has ended
- Adjusting the watermark's size and transparency
- A change log in the app that lists every release
- Collapsible sections, and an Edit Mode that hides the editing controls until they are needed

## Version 3 scope

Version 3 covers cloud sync (FR-13, FR-42 to FR-45, FR-48). Version 1 is designed to allow it (NFR-8).

## Users and usage model

The app is organised around bingo cards, not user accounts. Anyone using the app works with the same collection of cards.

- Several cards can be in progress at the same time.
- One person can run several cards, for example one per project or theme.
- Several people can each track their own card in the same app.
- Each card carries a name or nickname that says whose card it is or what it is for.

The app is for the public: any model hobbyist can use it. Cards, progress and photos are stored locally on the user's own device, never on the server. Each visitor therefore sees only their own cards, and nobody else can view or change them.

## Functional requirements

IDs are for reference in discussion and testing. New requirements take the next free number, so IDs are grouped by topic rather than in order. Version is v1, v2 or v3.

### Cards

| ID | Requirement | Version |
| --- | --- | --- |
| FR-1 | The user can generate a new bingo card with squares picked at random from a list of hobby goals. | v1 |
| FR-47 | Generation spreads repeated goals across rows, columns and diagonals where it can. A goal may still appear twice in one row. | v1 |
| FR-2 | Each card is intended for one calendar year, and that year is part of the card's title. | v1 |
| FR-3 | The user can set the card's title when the card is generated. | v1 |
| FR-4 | The user can give each card a name or nickname to identify it. | v1 |
| FR-16 | A card is a 5×5 grid. | v1 |
| FR-17 | The user can choose a larger grid of 7×7 or 9×9. | v2 |
| FR-18 | The centre square is a free square holding an easy goal, "Any Model" in the default list. | v1 |
| FR-19 | The user can choose a challenging goal for the centre square instead of "Any Model": "Named Hero or Character", "Lord of War or Behemoth" or "Army Centrepiece Model". These are offered when the default goal list is used (see FR-59). | v2 |
| FR-57 | The user can make a card from a preset, which has fixed goals in fixed squares. The presets are "White Dwarf Bunker Painting Bingo 2026" and "White Dwarf Bunker Gaming Bingo 2026". | v2 |
| FR-20 | The user can edit a card after it is generated. | v2 |
| FR-46 | An app setting chooses what happens when a card's year ends: the card locks, or stays editable. The default is to lock. | v1 |
| FR-5 | The app keeps several cards and lets the user work on more than one at a time. | v2 |
| FR-55 | The user can delete a card, with its photos and progress, after confirming. | v2 |

### Watermark

| ID | Requirement | Version |
| --- | --- | --- |
| FR-15 | When generating a card, the user can optionally provide an image, shown as a centred watermark on the card. | v1 |
| FR-21 | The watermark sits in the background, in the app and in downloaded images. Completion photos cover it. | v1 |
| FR-22 | The watermark has a fixed size and transparency, chosen by eye during development. | v1 |
| FR-23 | The user can adjust the size and transparency of each card's watermark. A watermark that has not been adjusted has the look in FR-22. Goals stay readable over a watermark that is made more solid. | v2 |
| FR-24 | The user can add, change or remove the watermark after the card is generated. | v1 |

### Hobby goals

| ID | Requirement | Version |
| --- | --- | --- |
| FR-6 | Each square shows a short text phrase describing one hobby goal. | v1 |
| FR-7 | The app ships with the default goal list below. | v1 |
| FR-25 | Each default goal appears on a 5×5 card a number of times within its range, which sets how rare it is. | v1 |
| FR-8 | The user can create one or more custom goal lists, and change or delete them. If the chosen lists cannot fill the card, the app says why. Version 1 uses only the default list. | v2 |
| FR-26 | The user can mix a custom list with the default list, or any lists with each other. | v2 |
| FR-27 | The app offers extra default lists built around specific categories, listed below. | v2 |
| FR-58 | An app setting, "Use custom lists", shows or hides the custom goal lists. It is off by default. Hidden lists are kept, but are not offered or used. | v2 |
| FR-59 | The user chooses the centre square from the goals offered by the lists ticked for the card: those in FR-18 and FR-19 for the default list, the centre goal of each category list, and the first goal of each custom list. | v2 |
| FR-60 | The user can see the names of the goals in a goal list before making a card. Pointing at the list's name shows them separated by commas, and an "i" button beside it opens them, for touch and keyboard users too. | v2 |
| FR-61 | The user can export their custom goal lists to a file, and import them into the app on another device or into another person's app. | v2 |

Default goal list for a 5×5 card:

| Goal | Squares on a 5×5 card |
| --- | --- |
| Un-named Hero or Character | 1–4 |
| Named Hero or Character | 0–1 |
| Terrain Piece | 1–5 |
| Unit of 3+ Models | 1–5 |
| Unit of 5+ Models | 1–4 |
| Unit of 10+ Models | 1–3 |
| Vehicle or Monster | 1–4 |
| Lord of War or Behemoth | 0–1 |
| Kitbashed Model | 1–2 |
| Any Model (includes the centre free square) | 1–3 |

The minimums add up to 8 squares and the maximums to 32, so every card can fill all 25 squares within the ranges.

For the version 2 grids, every range is doubled for 7×7 and tripled for 9×9. On 7×7 the doubled ranges give 16 to 64 squares against 49 needed. On 9×9 the tripled ranges give 24 to 96 against 81 needed. Testing in December 2026 confirmed the balance: over many random cards, each goal fills about the same share of the squares on all three sizes. A larger card cannot avoid every repeat in a line, because there are only ten goals, but it stays close to the fewest repeats possible.

The centre square counts towards its goal's range. A goal that can be left off a card, such as Lord of War or Behemoth, always has at least one square when it is chosen for the centre. Army Centrepiece Model is not in the default goal list, so it only ever appears in the centre, when it is chosen.

Goal lists for categories, each with four common goals (1–5 squares on a 5×5 card), four usual goals (1–3) and two rare goals (0–1):

| List | Centre square | 1–5 squares | 1–3 squares | 0–1 square |
| --- | --- | --- | --- | --- |
| Terrain and Scenery | Scatter Terrain | Ruined Building, Scatter Terrain, Trees or Plants, Walls or Fences | Objective Marker, Hill or Rocks, Intact Building, Scenic Base | Bridge or Tower, Full Terrain Board |
| Vehicles and Machines | Bike or Light Vehicle | Battle Tank, Transport Vehicle, Walker or Mech, Bike or Light Vehicle | Aircraft, Artillery Piece, Cart or Chariot, Battle-damaged Vehicle | Super-heavy Vehicle, Vehicle with a Full Interior |
| Heroes and Villains | Warrior Hero | Warrior Hero, Wizard or Psyker, Rogue or Scout, Villain's Henchman | Mounted Hero, Army Leader, Standard Bearer, Monster Hunter | Main Villain, Two Heroes in a Duel |
| Skills and Techniques | Textured Base | Weathering, Edge Highlights, Painted Eyes, Textured Base | Freehand Design, Glow Effect, Wet Blending, New Colour Scheme | Non-metallic Metal, Sculpted Detail |
| Scale Models | Military Figure | Aircraft Kit, Tank or Armour Kit, Car or Truck Kit, Military Figure | Ship or Submarine, Small Diorama, Motorbike Kit, Kit with Decals | Large-scale Kit, Kit with Etched Parts |

Each goal in a custom list fills 0 to 5 squares on a 5×5 card, scaled for larger grids like the default ranges, so every goal in it is equally likely. When lists are mixed, each goal keeps its maximum but loses its minimum, because the minimums of several lists could add up to more squares than the card has. Instead, one goal from each mixed list, up to 24 lists, is sure of a square outside the centre, so a long list cannot crowd out a short one. A goal that matches the centre goal apart from its capitals counts as the centre goal. Custom lists are stored on the device and are not part of card or settings files. They have a file of their own (FR-61). Importing it adds its lists to the user's own. The app asks before a list with the same ID and different contents is replaced, and a different list with a name already in use gets a number after its name.

### Marking progress

| ID | Requirement | Version |
| --- | --- | --- |
| FR-9 | The user can upload a photo and assign it to a square, which marks that square complete. | v1 |
| FR-10 | Instead of a photo, the user can cross off a square to mark it complete. | v1 |
| FR-14 | A completed square shows its completion date as a banner along the bottom, in the app and in downloaded images. | v1 |
| FR-28 | A square holds at most one photo and no notes. | v1 |
| FR-29 | The user can crop a photo when uploading it. | v1 |
| FR-30 | The app shrinks photos automatically when needed to fit browser storage. | v1 |
| FR-31 | The app accepts the usual photo formats from iOS and Android devices. iPhone HEIC photos are converted so every supported browser can show them. | v1 |
| FR-32 | A photo square's completion date is the photo's own date when it has one, otherwise the upload date. A crossed-off square's date is the day it was crossed off. | v1 |
| FR-33 | The user can edit a square's completion date. | v2 |
| FR-34 | The user can undo a completed square, replace its photo, or move the photo to a better-suited square. | v2 |
| FR-35 | The app detects and celebrates a bingo: a completed row, column or diagonal, or a full card. A firework display has a different colour for every row, column and diagonal, and a full card uses the colours of all its lines. A message at the top of the screen says what was completed. People whose device asks for reduced motion see the message without the fireworks. | v2 |
| FR-49 | Squares completed after the card's year has ended do not trigger bingo celebrations, and do not count towards a line or a full card. The square's completion date decides this (see FR-32). | v2 |

### Downloads

| ID | Requirement | Version |
| --- | --- | --- |
| FR-11 | The user can download the original, unmarked card as an image. | v1 |
| FR-12 | The user can download the card in its current state, in progress or complete, as an image showing the photos, crosses and dates. | v1 |

### Settings

| ID | Requirement | Version |
| --- | --- | --- |
| FR-36 | In the app settings, the user chooses the date format for all cards: day first, month first, ISO, or the browser's locale. | v1 |
| FR-37 | The user can export the app settings and import them into the app on another device. | v1 |

### Backup and sharing

| ID | Requirement | Version |
| --- | --- | --- |
| FR-38 | The user can export cards and photos to a backup file and import them again. | v1 |
| FR-39 | An exported card can be imported into another person's app, which is how cards are shared. | v1 |
| FR-40 | The app warns users that clearing browser data deletes their cards. | v1 |
| FR-41 | The app has a privacy notice, in the usual place for web apps or as its own main menu option. | v1 |
| FR-50 | The app requests persistent storage, and prompts iPhone and iPad users to add it to the Home Screen, to reduce the risk of the browser deleting their cards. | v1 |

### Page sections and Edit Mode

| ID | Requirement | Version |
| --- | --- | --- |
| FR-52 | The "Your cards", "Make a card", "Edit your card", "Download your card" and "Back up or share your card" sections can be collapsed, and the app remembers whether each was open or collapsed. | v2 |
| FR-53 | With no active card, the "Make a card" section is open. It collapses once a card is made or imported. | v2 |
| FR-54 | An Edit Mode toggle shows or hides the controls for editing a card and its completed squares. It is off by default, and the app remembers it. | v2 |

### Change log

| ID | Requirement | Version |
| --- | --- | --- |
| FR-51 | The app has a change log window that lists every release, newest first, with a copy of its GitHub release notes. The copy is saved with the app's files, so it works offline and nothing is fetched from GitHub. | v2 |

### Cloud sync

| ID | Requirement | Version |
| --- | --- | --- |
| FR-13 | The user can connect their own cloud storage to move cards, progress and photos between devices. The data goes to the user's storage, never to the app's server. | v3 |
| FR-42 | Supported providers are Google Drive, Dropbox and OneDrive. Others may be added on request. | v3 |
| FR-43 | When a card has been changed on two devices, the app shows both versions side by side, highlights the conflicting squares, and the user picks the correct ones to build one card. | v3 |
| FR-44 | In the app settings, the user chooses automatic or manual sync. | v3 |
| FR-45 | Photos sync at their cropped and shrunk size. | v3 |
| FR-48 | An app setting lets the user agree to sign in again as part of loading and saving, with their details pre-filled, so syncing takes as few clicks as possible. | v3 |

## Non-functional requirements

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-1 | The UI offers a dark mode and a light mode. | Confirmed |
| NFR-2 | Cards, progress and uploaded photos are stored locally in the user's browser or device. Nothing is stored on the server. | Confirmed |
| NFR-3 | The UI works on phones, tablets and desktop browsers, with the layout tuned for each. | Confirmed |
| NFR-4 | Downloaded card images are legible when printed or shared on social media. | Confirmed |
| NFR-5 | The app has automated unit tests and browser UI tests. | Confirmed |
| NFR-6 | The app can be installed and used offline as a Progressive Web App. | Confirmed |
| NFR-9 | The app supports the latest two versions of Chrome, Edge, Firefox and Safari, including Safari on iPhone and iPad. | Confirmed |
| NFR-10 | Card images are drawn in the browser so downloads work offline. The server draws them only if the browser cannot. | Confirmed |

### Consequences of local storage

Storing everything on the device (NFR-2) settles privacy and moderation, and brings these limits:

- **Privacy:** each visitor sees only their own cards. No accounts, passwords or sharing controls are needed.
- **Moderation:** photos never reach the server, so no other visitor sees them and no photo moderation is needed.
- **Server storage:** the server stores no user data, so no data retention policy is needed for it.
- **Data loss:** clearing browser data, using private browsing, or uninstalling the app deletes the user's cards and photos.
- **Sync only through the user's cloud:** cards stay on one device and browser unless the user connects their own cloud storage (FR-13). A connected cloud copy also protects against lost browser data.
- **Storage limits:** browsers cap how much a site can store, so photos will likely need resizing or compressing before they are saved.
- **Image generation:** card images are drawn in the browser (NFR-10), so photos stay on the device. If a server fallback is ever needed, the server must draw the image without keeping the data.

### Personal data

| ID | Requirement | Status |
| --- | --- | --- |
| NFR-7 | The app keeps no personal data on the server and requires none from the user, so that GDPR obligations do not arise. | Confirmed |
| NFR-8 | The first version's design allows cloud sync (FR-13) to be added later. | Confirmed |

These points can bring personal data in by accident and need checking during design. They are not legal advice, so confirm the GDPR position with a qualified source before launch.

- [ ] **Server access logs:** web servers usually log visitor IP addresses, which GDPR treats as personal data. Disable these logs, anonymise the IPs, or keep them only briefly. Checked December 2026: GitHub Pages logs and stores each visitor's IP address for security, whether or not they are signed in to GitHub ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)). Site owners cannot turn this off. The privacy notice (FR-41) tells visitors. Whether this needs anything more is for the GDPR confirmation above.
- [x] **Hosting provider:** check what the host logs or keeps by default, outside the app's control. GitHub Pages keeps visitor IP addresses, as above, under the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- [x] **Analytics:** most analytics tools send visitor data to a third party. Leave them out, or choose a cookieless option that stores no personal data. The app has none, and `tests/unit/storage/storage-boundaries.test.js` fails if code that sends data is added.
- [x] **Third-party fonts and CDNs:** loading fonts, scripts or styles from another domain sends the visitor's IP address there. Serve these files from the app's own server. The app uses the system fonts and loads nothing from another site: `tests/unit/shell/app-shell-files.test.js` and `tests/e2e/app-shell.spec.js` check this.
- [ ] **Cloud sync sign-in:** sign-in to the user's cloud provider happens in the browser, so no access tokens or account details reach the app's server. All three chosen providers support this (see Technical approach).
- [ ] **Image generation:** if card images are drawn on the server, the photos must be processed in memory and never stored or logged.

## Technical approach

The whole app can run in the browser: storage (NFR-2), image drawing (NFR-10), offline use (NFR-6) and cloud sign-in. The server then only delivers the app's files, so a static file host is enough and no server-side language is needed. A server language would only be needed if a server-side image fallback ever is.

| Area | Direction | Status |
| --- | --- | --- |
| Language | JavaScript or TypeScript in the browser. No server-side language unless a server fallback is needed; PHP is not required. | Recommended |
| Hosting | GitHub Pages, since the code will be on GitHub. See Hosting options. | Confirmed |
| Card images | Drawn in the browser, for example with the HTML Canvas API | NFR-10 |
| Testing | Playwright for UI tests across the four browsers, and a JavaScript unit test framework for browser code | NFR-5 |
| Installable app | Progressive Web App with offline support | NFR-6 |

### Hosting options

All three hosts below serve static files free, with free HTTPS and custom domains. Any host sees visitor IP addresses when it serves files, so check each one's logging against NFR-7.

| Host | Free plan limits | Notes |
| --- | --- | --- |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits) | 500 builds a month, 20,000 files, 25 MiB per file. Cloudflare states unlimited [bandwidth and requests](https://www.cloudflare.com/products/pages). | Best headroom if the app gets popular |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | 1 GB site, soft limit of 100 GB bandwidth a month, 10 builds an hour | Simplest if the code is on GitHub. Not for commercial sites. |
| [Netlify](https://netlify.com/pricing.md) | 300 credits a month. Bandwidth costs 20 credits per GB, so about 15 GB a month. | Paid plans from $9 a month |

Chosen: GitHub Pages, because the code repository will be on GitHub. Its free limits suit a hobby app. If traffic ever nears 100 GB a month, Cloudflare Pages can serve the same files straight from the GitHub repository.

### Photo storage

The stored photo size depends on how large squares are drawn, which is not set yet. This estimate is agreed as the starting point, to revisit once the card design exists.

- A downloaded card about 2,400 pixels wide gives 5×5 squares of about 480 pixels.
- Storing photos at up to 1,000 pixels on the long edge keeps them sharp when enlarged, and covers future grids.
- As JPEG or WebP, that is roughly 100–250 KB a photo, or about 2.5–6 MB for a full 5×5 card.

Browser storage limits are generous: Chrome, Edge and current Safari allow up to about 60% of disk, and Firefox 10% ([MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). The bigger risk is deletion. Safari can delete a site's stored data if the user has not used the site for seven days, unless the app has persistent storage. Safari is more likely to grant persistent storage to apps added to the Home Screen ([WebKit](https://webkit.org/?p=14403)). This makes backup (FR-38) and the warning (FR-40) more important.

### Cloud sign-in without the server

All three chosen providers let a browser-only app sign in with OAuth 2.0, with no client secret on a server. Each needs the app registered once with the provider.

| Provider | Browser-only sign-in | Staying signed in |
| --- | --- | --- |
| Google Drive | Yes, with the Google Identity Services token model ([source](https://developers.google.cn/identity/oauth2/web/guides/choose-authorization-model?hl=en)) | No refresh tokens. The user clicks and consents again when the token expires. The drive.file scope is non-sensitive, so only basic app verification is needed, not a security assessment ([source](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)). |
| Dropbox | Yes, with PKCE ([source](https://docs.dropboxapi.com/dropbox-api/docs/oauth)) | Dropbox advises browser apps to use short-lived tokens without refresh tokens, so the user signs in again per session. |
| OneDrive | Yes, with MSAL.js and PKCE ([source](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/token-lifetimes)) | Access tokens last about 1 hour and refresh tokens 24 hours, then the user signs in again. |

The re-sign-in setting (FR-48) fits this. Browsers only open sign-in pop-ups after a click, so the Load or Save click itself can start sign-in, with the user's account pre-filled. Each sync then needs one confirmation in a pop-up, not a separate sign-in step.

### Designing version 1 for sync

Sync arrives in version 3, but version 1 stores cards so it can be added without rework. Agreed:

- A versioned card data format, so older cards can be upgraded
- A unique ID for every card, so the same card is recognised on two devices
- A record of when each square last changed, which the conflict view (FR-43) needs
- A separate ID for each photo, stored apart from the card data, so photos sync only when they change
- One file format for backup (FR-38), sharing (FR-39) and sync

## Open questions

All open questions are answered. One check remains for setup: what GitHub logs about visitors, against NFR-7 (see the Personal data checklist).
