/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        theme-colours.test.js
 * Description: Checks that every colour comes from the theme file and that text meets WCAG AA contrast in both themes.
 *
 * This file is part of Hobby Bingo.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { listLines } from '../../../src/bingo/bingo-lines.js';
import { GRID_SIZES } from '../../../src/card/grid-size.js';

import { needsGoalOutline, WATERMARK_LIMITS, watermarkOpacity } from '../../../src/watermark/watermark-look.js';

// The colour of each line of the largest card. Smaller cards use the first of these.
const FIREWORK_COLOURS = listLines(Math.max(...GRID_SIZES)).map(({ kind, number }) => `--colour-firework-${kind}-${number}`);
// WCAG sets no ratio for a hover change. 1.5:1 between a button's normal and hover colour is this project's own bar
// for a change that is plain to see at a glance, rather than a faint tint.
const HOVER_CONTRAST = 1.5;
// NON_TEXT_CONTRAST and TEXT_CONTRAST are from WCAG 2.2 AA: 4.5:1 for normal text (1.4.3) and 3:1 for focus outlines and
// control borders (1.4.11).
const NON_TEXT_CONTRAST = 3;
const NON_TEXT_PAIRS = [
	['--colour-focus', '--colour-background'],
	['--colour-focus', '--colour-surface'],
	['--colour-control-border', '--colour-surface'],
	// Fireworks fly over both the page and the card.
	...FIREWORK_COLOURS.flatMap((name) => [[name, '--colour-background'], [name, '--colour-surface']]),
];
const RAW_COLOUR_KEYWORD_PATTERN = /:\s*(?:black|white|red|green|blue|gray|grey|yellow|orange|purple)\s*[;!]/i;
// A hex colour, or a colour function such as rgb() or hsl(). Named colours are caught by the separate keyword check.
const RAW_COLOUR_PATTERN = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const SOURCE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src');
const SQUARE_PATH = join(SOURCE_DIR, 'square', 'square.css');
const TEXT_CONTRAST = 4.5;
// Each text colour and the backgrounds it is drawn on.
const TEXT_PAIRS = [
	['--colour-text', '--colour-background'],
	['--colour-text', '--colour-surface'],
	['--colour-text', '--colour-surface-hover'],
	['--colour-text-muted', '--colour-background'],
	['--colour-text-muted', '--colour-surface'],
	['--colour-accent', '--colour-background'],
	['--colour-accent', '--colour-surface'],
	['--colour-accent-text', '--colour-accent'],
	['--colour-accent-text', '--colour-accent-hover'],
	['--colour-error', '--colour-background'],
	['--colour-error', '--colour-surface'],
];
const THEME_PATH = join(SOURCE_DIR, 'base', 'theme.css');

describe('theme colours', () => {
	const palettes = readPalettes();

	test('the theme file defines a light and a dark value for every colour', () => {
		assert.ok(Object.keys(palettes.light).length > 0, 'theme.css defines no light-dark() colours');
		assert.deepEqual(Object.keys(palettes.dark), Object.keys(palettes.light));
	});

	for (const themeName of ['light', 'dark']) {
		test(`every firework colour is different in the ${themeName} theme`, () => {
			assert.equal(new Set(FIREWORK_COLOURS.map((name) => palettes[themeName][name])).size, FIREWORK_COLOURS.length);
		});

		for (const [foreground, background] of TEXT_PAIRS) {
			test(`${foreground} on ${background} meets AA text contrast in the ${themeName} theme`, () => {
				assertContrast(palettes[themeName], [foreground, background], TEXT_CONTRAST);
			});
		}

		test(`the hovered main button stands out from its normal colour in the ${themeName} theme`, () => {
			assertContrast(palettes[themeName], ['--colour-accent-hover', '--colour-accent'], HOVER_CONTRAST);
		});

		for (const imageColour of ['#000000', '#ffffff']) {
			for (const background of ['--colour-surface', '--colour-surface-hover']) {
				test(`goals stay readable over the most solid ${imageColour} watermark with no outline on ${background} in the ${themeName} theme`, () => {
					const palette = palettes[themeName];
					const watermarked = blend(imageColour, palette[background], watermarkOpacity({ transparency: lowestPlainTransparency() }));

					assertContrast({ ...palette, watermarked }, ['--colour-text', 'watermarked'], TEXT_CONTRAST);
				});
			}
		}

		test(`goals stay readable over the cross on a crossed-off square in the ${themeName} theme`, () => {
			const palette = palettes[themeName];
			const crossed = blend(palette['--colour-accent'], palette['--colour-surface'], readOpacity(SQUARE_PATH));

			assertContrast({ ...palette, crossed }, ['--colour-text', 'crossed'], TEXT_CONTRAST);
		});

		test(`goals on a crossed-off square or over a more solid watermark have an outline they stand out from, whatever is behind them, in the ${themeName} theme`, () => {
			const outlineColours = readGoalOutline();

			// All eight directions, so every side of a letter is outlined.
			assert.equal(outlineColours.length, 8);
			outlineColours.forEach((name) => assertContrast(palettes[themeName], ['--colour-text', name], TEXT_CONTRAST));
		});

		for (const [foreground, background] of NON_TEXT_PAIRS) {
			test(`${foreground} on ${background} meets AA non-text contrast in the ${themeName} theme`, () => {
				assertContrast(palettes[themeName], [foreground, background], NON_TEXT_CONTRAST);
			});
		}
	}

	test('no style sheet other than the theme file uses a raw colour value', () => {
		const offenders = listCssFiles(SOURCE_DIR)
			.filter((file) => file !== THEME_PATH)
			.filter((file) => {
				const css = stripComments(readFileSync(file, 'utf8'));

				return RAW_COLOUR_PATTERN.test(css) || RAW_COLOUR_KEYWORD_PATTERN.test(css);
			})
			.map((file) => relative(SOURCE_DIR, file));

		assert.deepEqual(offenders, []);
	});

	test('the theme file can be switched to light or dark by the page', () => {
		const css = readFileSync(THEME_PATH, 'utf8');

		assert.match(css, /\[data-theme=['"]light['"]\][^{]*\{[^}]*color-scheme:\s*light\s*;/);
		assert.match(css, /\[data-theme=['"]dark['"]\][^{]*\{[^}]*color-scheme:\s*dark\s*;/);
	});
});

/**
 * Fails the test when two theme colours do not reach a contrast ratio.
 * @param {Object<string, string>} palette - Hex colours keyed by variable name.
 * @param {string[]} pair - The foreground and background variable names.
 * @param {number} minimum - The lowest acceptable ratio.
 */
function assertContrast(palette, [foreground, background], minimum) {
	assert.ok(palette[foreground], `${foreground} is not defined`);
	assert.ok(palette[background], `${background} is not defined`);

	const ratio = contrastRatio(palette[foreground], palette[background]);

	assert.ok(ratio >= minimum, `${foreground} on ${background} is ${ratio.toFixed(2)}:1, below ${minimum}:1`);
}

/**
 * Works out the colour seen when a see-through colour is drawn over a solid one.
 * @param {string} top - The hex colour drawn on top.
 * @param {string} bottom - The hex colour underneath.
 * @param {number} opacity - How solid the top colour is, from 0 to 1.
 * @returns {string} The hex colour seen.
 */
function blend(top, bottom, opacity) {
	const channels = [1, 3, 5].map((start) => {
		const [topChannel, bottomChannel] = [top, bottom].map((hex) => Number.parseInt(hex.slice(start, start + 2), 16));

		return Math.round((topChannel * opacity) + (bottomChannel * (1 - opacity))).toString(16).padStart(2, '0');
	});

	return `#${channels.join('')}`;
}

/**
 * Works out the WCAG contrast ratio between two colours.
 * @param {string} first - A hex colour such as #1d1e22.
 * @param {string} second - A hex colour.
 * @returns {number} The ratio, from 1 to 21.
 */
function contrastRatio(first, second) {
	const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);

	return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Lists the CSS files under a folder, including subfolders.
 * @param {string} dir - The folder to search.
 * @returns {string[]} Absolute file paths.
 */
function listCssFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);

		if (entry.isDirectory()) {
			return listCssFiles(path);
		}

		return entry.name.endsWith('.css') ? [path] : [];
	});
}

/**
 * Finds the lowest transparency a watermark can have without the goals over it being outlined.
 * @returns {number} The transparency, as a percentage.
 */
function lowestPlainTransparency() {
	const { max, min } = WATERMARK_LIMITS.transparency;
	let transparency = max;

	while (transparency > min && !needsGoalOutline({ transparency: transparency - 1 })) {
		transparency -= 1;
	}

	return transparency;
}

/**
 * Reads the colours of the outline round the goal on a crossed-off square, which goals over a more solid watermark share.
 * A cross over a light watermark can leave too little contrast for the goal by itself, so the outline is what keeps it
 * readable there.
 * @returns {string[]} The variable name of each shadow that makes up the outline.
 */
function readGoalOutline() {
	const css = stripComments(readFileSync(SQUARE_PATH, 'utf8'));
	const [, shadows] = css.match(/\[data-watermark='solid'\] \.card-square-goal,\s*\.square-button\[data-mark='cross'\] \.card-square-goal\s*\{[^}]*\btext-shadow:([^;]*);/) ?? [];

	assert.ok(shadows, 'the goal on a crossed-off square has no outline');

	return [...shadows.matchAll(/var\((--colour-[a-z-]+)\)/g)].map(([, name]) => name);
}

/**
 * Reads the first opacity a style sheet sets.
 * @param {string} path - The style sheet, which draws one see-through thing.
 * @returns {number} The opacity, from 0 to 1.
 */
function readOpacity(path) {
	const [, opacity] = stripComments(readFileSync(path, 'utf8')).match(/\bopacity:\s*([\d.]+)\s*;/) ?? [];

	assert.ok(Number(opacity) > 0, `${path} sets no opacity`);

	return Number(opacity);
}

/**
 * Reads the light and dark value of every light-dark() colour variable in the theme file.
 * @returns {{light: Object<string, string>, dark: Object<string, string>}} Hex colours keyed by variable name.
 */
function readPalettes() {
	const css = stripComments(readFileSync(THEME_PATH, 'utf8'));
	const palettes = { dark: {}, light: {} };

	for (const [, name, light, dark] of css.matchAll(/(--colour-[a-z0-9-]+)\s*:\s*light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)/gi)) {
		palettes.light[name] = light;
		palettes.dark[name] = dark;
	}

	return palettes;
}

/**
 * Works out the WCAG relative luminance of a colour.
 * @param {string} hex - A six-digit hex colour such as #1d1e22.
 * @returns {number} The luminance, from 0 for black to 1 for white.
 */
function relativeLuminance(hex) {
	const [red, green, blue] = [1, 3, 5].map((start) => {
		const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;

		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});

	return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue);
}

/**
 * Removes CSS comments, so colours named in comments are not mistaken for rules.
 * @param {string} css - Style sheet text.
 * @returns {string} The text without comments.
 */
function stripComments(css) {
	return css.replace(/\/\*[\s\S]*?\*\//g, '');
}
