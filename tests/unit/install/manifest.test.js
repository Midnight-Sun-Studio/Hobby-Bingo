/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        manifest.test.js
 * Description: Checks the web app manifest, its icons and the page's links to them, so browsers offer to install the app.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src');
const HTML = readText('index.html');
const MANIFEST = JSON.parse(readText('manifest.webmanifest'));
// The first 8 bytes of every PNG file. Its width and height follow at bytes 16 and 20.
const PNG_SIGNATURE = '89504e470d0a1a0a';

describe('web app manifest', () => {
	test('the page links to the manifest', () => {
		assert.match(HTML, /<link rel="manifest" href="manifest\.webmanifest">/);
	});

	test('the installed app is called Hobby Bingo', () => {
		assert.equal(MANIFEST.name, 'Hobby Bingo');
		assert.equal(MANIFEST.short_name, 'Hobby Bingo');
	});

	test('the installed app opens in its own window, at the app\'s page', () => {
		assert.equal(MANIFEST.display, 'standalone');
		assert.equal(MANIFEST.start_url, './');
		assert.equal(MANIFEST.scope, './');
	});

	test('the manifest\'s colours are the light theme\'s, as a manifest holds only one of each', () => {
		assert.equal(MANIFEST.background_color, themeColour('--colour-background').light);
		assert.equal(MANIFEST.theme_color, themeColour('--colour-surface').light);
	});

	test('there are ordinary icons at the two sizes browsers need to install an app', () => {
		const sizes = MANIFEST.icons.filter(({ purpose, type }) => purpose === 'any' && type === 'image/png').map((icon) => icon.sizes);

		assert.deepEqual(sizes.sort(), ['192x192', '512x512']);
	});

	test('there is a maskable icon, which Android can cut to its own shape', () => {
		assert.ok(MANIFEST.icons.some(({ purpose, sizes }) => purpose === 'maskable' && sizes === '512x512'));
	});

	test('every icon is a PNG of the size the manifest gives', () => {
		for (const { sizes, src, type } of MANIFEST.icons) {
			assert.equal(type, 'image/png');
			assert.equal(pngSize(src), sizes, src);
		}
	});
});

describe('page icons and colours', () => {
	test('the page has an icon for the browser tab', () => {
		assert.match(HTML, /<link rel="icon" href="icons\/app-icon\.svg" type="image\/svg\+xml" sizes="any">/);
	});

	test('the tab icon is drawn only in the theme\'s colours, with a dark version for dark devices', () => {
		const icon = readText('icons/app-icon.svg');

		assert.match(icon, /@media \(prefers-color-scheme: dark\)/);
		assert.deepEqual(unknownColours(icon), []);
	});

	test('the icon in the page header has the same shapes as the icon file', () => {
		const [headerIcon] = HTML.match(/<svg class="app-icon"[\s\S]*?<\/svg>/) ?? [];

		assert.ok(headerIcon, 'the header has no icon');
		assert.deepEqual(listShapes(headerIcon), listShapes(readText('icons/app-icon.svg')));
	});

	test('the page has a 180 pixel icon for the iPhone and iPad Home Screen', () => {
		const [, path] = HTML.match(/<link rel="apple-touch-icon" href="([^"]+)">/) ?? [];

		assert.equal(pngSize(path), '180x180');
	});

	for (const scheme of ['light', 'dark']) {
		test(`the browser's bars match the header in the ${scheme} theme`, () => {
			const [, colour] = HTML.match(new RegExp(`<meta name="theme-color" content="([^"]+)" media="\\(prefers-color-scheme: ${scheme}\\)"`)) ?? [];

			assert.equal(colour, themeColour('--colour-surface')[scheme]);
		});
	}
});

/**
 * Lists the shapes in a drawing, without the class names that colour them.
 * @param {string} svg - The drawing.
 * @returns {string[]} The shape and group tags, in order.
 */
function listShapes(svg) {
	return [...svg.matchAll(/<(?:g|path|rect)\b[^>]*>/g)].map(([tag]) => tag.replace(/ class="[^"]*"/, ''));
}

/**
 * Reads the size of a PNG image from its file.
 * @param {string} path - The image's path from src/.
 * @returns {string} The size as a manifest writes it, such as 192x192.
 */
function pngSize(path) {
	const bytes = readFileSync(join(SOURCE_DIR, path));

	assert.equal(bytes.subarray(0, 8).toString('hex'), PNG_SIGNATURE, `${path} is not a PNG`);

	return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

/**
 * Reads a text file of the app.
 * @param {string} path - The file's path from src/.
 * @returns {string} Its text.
 */
function readText(path) {
	return readFileSync(join(SOURCE_DIR, path), 'utf8');
}

/**
 * Reads one of the theme's colours from theme.css.
 * @param {string} name - The colour's CSS variable.
 * @returns {{dark: string, light: string}} Its value in each theme.
 */
function themeColour(name) {
	const [, light, dark] = readText('base/theme.css').match(new RegExp(`${name}: light-dark\\((#[0-9a-f]+), (#[0-9a-f]+)\\)`)) ?? [];

	assert.ok(light && dark, `${name} is not in theme.css`);

	return { dark, light };
}

/**
 * Lists the colours in some text that are not in the theme.
 * @param {string} text - An SVG file.
 * @returns {string[]} The colours.
 */
function unknownColours(text) {
	const known = readText('base/theme.css').match(/#[0-9a-f]{3,8}\b/g);

	return text.match(/#[0-9a-f]{3,8}\b/g).filter((colour) => !known.includes(colour));
}
