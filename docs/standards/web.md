# Web (HTML/CSS) Coding Standards

Applies to every `.html` and `.css` file in Hobby Bingo, and to the PWA
manifest. JavaScript rules are in `javascript.md`.

## Browser and Device Support

- Support the latest two versions of Chrome, Edge, Firefox and Safari,
  including Safari on iOS, on Windows, macOS, Android and iOS.
- All HTML and CSS must work in all four browsers. Do not use a feature that
  one of them lacks unless there is a fallback that still works.
- A vendor-prefixed property (`-webkit-`, `-moz-`) must also have its
  standard version.
- Avoid fonts, icons or controls that look or behave differently between
  operating systems. Use a system font stack or a self-hosted font. Never
  load fonts from a third-party site.

## Layout and Responsiveness

- Design for phones first, then add layout for tablets and desktops with
  `min-width` media queries.
- The bingo grid must fit the screen width on a phone without scrolling
  sideways, at every supported grid size.
- Use relative units (`rem`, `%`, `fr`, viewport units) for sizes. Do not use
  fixed pixel sizes for interactive elements or text.
- Use CSS Grid for the card and Flexbox for smaller layouts.
- Respect the safe areas on phones with notches (`env(safe-area-inset-*)`).

## Themes

- Define every colour as a CSS custom property in one theme file, with a
  light set and a dark set. Do not use a raw colour value anywhere else.
- Follow `prefers-color-scheme` by default, and let the user's setting
  override it.
- Text must meet WCAG AA contrast (4.5:1 for normal text) in both themes.

## Semantic HTML and Accessibility

- Use the element that matches the meaning: `<button>` for actions, `<a>` for
  navigation, `<dialog>` for dialogs, and headings in order. Never make a
  `<div>` or `<span>` clickable.
- Every interactive element has an accessible name: a visible label,
  `aria-label` or `alt` text. Add a `title` tooltip on icon-only buttons.
- Everything must work with a keyboard, with a visible focus outline. Do not
  remove focus styles without a replacement.
- Touch targets are at least 44 by 44 CSS pixels. The squares of a 7x7 or 9x9
  card on a phone are the one exception, because the whole grid must fit the
  screen width. They may be narrower and use smaller text, as long as tapping a
  square shows its goal at full size.
- Clickable elements must look clickable (button styling, an icon or a hover
  state), not plain text with `cursor: pointer`.
- Respect `prefers-reduced-motion` for any animation.
- Never use the browser's `alert()`, `confirm()` or `prompt()`. Use the app's
  own themed `<dialog>` instead, so that messages and confirmations (such as
  deleting a card) follow the theme and look the same in every browser.

## Icons and Images

- Keep app icons in `icons/` as SVG where possible. Name files after their
  meaning, such as `delete.svg`, not after their look.
- Icons that only decorate get `alt=""` or `aria-hidden="true"`.
- Size user photos in CSS with `object-fit`, so that they never stretch.

## Building HTML

- Put repeated markup, such as a grid square, in a `<template>` element in the
  HTML. JavaScript clones and fills it, as `javascript.md` describes.
- Do not use inline `style` or `on…` attributes. Styles go in CSS files, and
  events are attached in JavaScript.

## CSS Organisation

- Split CSS by feature to match the JavaScript folders, plus a base file for
  the theme, reset and typography.
- Use class selectors. Avoid ID selectors and `!important` in CSS.
- Name classes in kebab-case after what they are (`card-square`,
  `square-date-banner`), not how they look.

## PWA and Offline

- `manifest.webmanifest` sets the name, icons (including maskable icons),
  theme colours, `display: standalone` and the start URL.
- Every page, style, script, icon and font must be in the service worker's
  precache list, so the app works fully offline after the first visit.
- Use relative paths throughout, so the app works wherever it is served from:
  the site root on the custom domain, or a subfolder such as a fork's GitHub
  Pages site.
- Never link to a resource on another site.

## Testing

- Check UI changes in Chromium, Firefox and WebKit with Playwright, at phone
  and desktop sizes, in both themes.
- Scrollbars, font rendering and form controls can differ between browsers
  and operating systems, so check them by eye too.
